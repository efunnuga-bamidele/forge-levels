/* Forge — optional sync. When Forge is opened as a published Claude artifact, state is kept in the
   viewer's private space in that artifact's database, so a phone and a computer see the same data.
   Opened as a plain file there is no `claude` object, and Forge stays on this device only. */
(function (root) {
  'use strict';
  const Forge = (root.Forge = root.Forge || {});

  const DOCUMENT_NAME = 'state';
  const LOAD_TIMEOUT_MS = 10000;
  const RETRY_BASE_MS = 1500;
  const RETRY_JITTER_MS = 1500;

  /* The one document that holds this viewer's state, or null when this view cannot sync. */
  async function openDocument(claude) {
    if (!claude || typeof claude.use !== 'function') return null;
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    if (!db || !user) return null;
    const viewerId = await user.id();
    return viewerId ? db.doc(`data/users/${viewerId}/${DOCUMENT_NAME}`) : null;
  }

  /* Writes one at a time. Changes made while a write is in flight collapse into the latest one. */
  function createWriter(doc, onStatus, timers) {
    let queued = null;
    let isWriting = false;

    async function write(body, canRetry) {
      try {
        await doc.set(body);
        return true;
      } catch (error) {
        if (!canRetry || !error || error.code !== 'unavailable') return false;
        await new Promise((resolve) => timers.setTimeout(resolve, RETRY_BASE_MS + Math.random() * RETRY_JITTER_MS));
        return write(body, false);
      }
    }

    async function flush() {
      if (isWriting) return;
      isWriting = true;
      let isSaved = true;
      while (queued !== null) {
        const body = queued;
        queued = null;
        onStatus('saving');
        isSaved = await write(body, true);
      }
      isWriting = false;
      onStatus(isSaved ? 'synced' : 'failed');
    }

    return {
      push(state) {
        queued = { state, savedAt: new Date().toISOString() };
        return flush();
      },
      isBusy: () => isWriting || queued !== null,
    };
  }

  /* Connects to the synced document. Resolves a writer, or null when this view is local-only.
     handlers.onState(rawState) must return whether the state was readable.
     handlers.onReady() fires once the store has confirmed what it holds; nothing should be
     written before then, or a new device could overwrite existing data with an empty state. */
  async function connect(claude, handlers, timers) {
    const clock = timers || root;
    let doc = null;
    try {
      doc = await openDocument(claude);
    } catch (error) {
      doc = null;
    }
    if (!doc) {
      handlers.onStatus('local');
      return null;
    }
    handlers.onStatus('connecting');
    const writer = createWriter(doc, handlers.onStatus, clock);
    const timeout = clock.setTimeout(() => handlers.onStatus('unreachable'), LOAD_TIMEOUT_MS);
    let isConfirmed = false;

    doc.onSnapshot((snapshot) => {
      if (snapshot.metadata.hasPendingWrites || writer.isBusy()) return;
      const isFresh = !snapshot.metadata.fromCache;
      if (isFresh) clock.clearTimeout(timeout);
      const isReadable = snapshot.exists ? handlers.onState(snapshot.data().state) : true;
      if (!isReadable) {
        handlers.onStatus('invalid');
        return;
      }
      if (!isFresh) return;
      if (!isConfirmed) {
        isConfirmed = true;
        handlers.onReady();
      }
      handlers.onStatus('synced');
    }, () => {
      clock.clearTimeout(timeout);
      handlers.onStatus('failed');
    });
    return writer;
  }

  Forge.sync = Object.freeze({ connect });
})(typeof window !== 'undefined' ? window : globalThis);
