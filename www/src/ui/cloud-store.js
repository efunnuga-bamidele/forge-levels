/* Forge — keeping this device and the account's saved copy in step.
   The account holds one row: the whole state plus a version number that goes up on every save.
   A device may only save over the version it last saw. If another device saved first, that copy
   wins, and the app is told so it can keep this device's copy aside rather than lose it.
   The device remembers the last version it saw, so it keeps working with no connection and
   catches up when one returns.

   remote: { fetch() -> { state, version } | null, insert(state), update(state, expectedVersion) -> boolean }
   handlers.onState(rawState, reason) returns whether the state was readable.
     reason: 'first-load' (this device's first sight of the account), 'conflict', or 'update'.
   handlers.shouldKeepLocal(rawState) is asked on a first load: true means the account's copy is
     empty and this device's is not, so this device's copy should become the account's. */
(function (root) {
  'use strict';
  const Forge = (root.Forge = root.Forge || {});
  const FIRST_VERSION = 1;

  function create(remote, handlers, remembered) {
    let version = remembered ? remembered.version : null;
    let isReady = remembered !== null && remembered !== undefined;
    let pending = null;
    let isBusy = false;
    let isStopped = false;
    /* Set when the account's copy could not be read; nothing is reported as synced while it holds. */
    let isUnreadable = false;

    /* Once stopped (signed out, or another account signed in) nothing more may reach the app. */
    function report(status) {
      if (!isStopped) handlers.onStatus(status);
    }

    function reportSynced() {
      if (!isUnreadable) report('synced');
    }

    function remember() {
      if (!isStopped) handlers.onMeta({ version, hasUnsaved: pending !== null });
    }

    /* Runs one piece of work at a time. Returns false when it could not run or failed. */
    async function exclusively(work) {
      if (isBusy || isStopped) return false;
      isBusy = true;
      try {
        await work();
        return true;
      } catch (error) {
        if (!isStopped) report(isReady ? 'failed' : 'unreachable');
        return false;
      } finally {
        isBusy = false;
      }
    }

    function adopt(row, reason) {
      if (isStopped) return false;
      isUnreadable = !handlers.onState(row.state, reason);
      if (isUnreadable) {
        report('invalid');
        return false;
      }
      version = row.version;
      return true;
    }

    /* First contact from this device: take the account's copy, or seed the account with this one. */
    async function firstLoad(getLocalState) {
      report('connecting');
      const row = await remote.fetch();
      if (isStopped) return;
      if (row === null) {
        await remote.insert(getLocalState());
        version = FIRST_VERSION;
      } else if (handlers.shouldKeepLocal(row.state)) {
        /* The account holds nothing yet but this device does: send this device's copy up. */
        version = row.version;
        pending = getLocalState();
      } else if (!adopt(row, 'first-load')) {
        return;
      }
      isReady = true;
      remember();
      reportSynced();
    }

    async function saveOnce(state) {
      report('saving');
      const isSaved = await remote.update(state, version);
      if (isSaved) {
        version += 1;
        return;
      }
      /* Another device saved first. Its copy wins; unsaved changes here are dropped from the queue. */
      pending = null;
      const row = await remote.fetch();
      if (row !== null) adopt(row, 'conflict');
    }

    async function savePending() {
      while (pending !== null && !isStopped) {
        const state = pending;
        pending = null;
        try {
          await saveOnce(state);
        } catch (error) {
          if (pending === null) pending = state;
          remember();
          throw error;
        }
      }
      remember();
      reportSynced();
    }

    async function checkForNewer() {
      const row = await remote.fetch();
      /* A change made on this device while the check was in flight must go through the save path,
         where the version check catches a newer account copy. Taking the newer copy here first
         would let that save through and overwrite the other device's work. */
      if (isStopped || pending !== null || row === null || row.version === version) return;
      if (adopt(row, 'update')) remember();
    }

    /* Brings this device and the account into step: load, then save anything waiting, then look for news. */
    async function sync(getLocalState) {
      await exclusively(async () => {
        if (!isReady) await firstLoad(getLocalState);
        if (!isReady) return;
        if (pending !== null) await savePending();
        else {
          await checkForNewer();
          reportSynced();
        }
      });
      if (pending !== null && isReady && !isBusy && !isStopped) await exclusively(savePending);
    }

    return {
      /* Call once after creating. A device with unsaved changes from last time sends them first. */
      start(getLocalState) {
        if (remembered && remembered.hasUnsaved) pending = getLocalState();
        return sync(getLocalState);
      },
      /* Before the first load nothing may be saved: this device does not yet know what the account holds. */
      push(state) {
        if (!isReady) return Promise.resolve(false);
        pending = state;
        remember();
        return exclusively(savePending);
      },
      sync,
      stop() {
        isStopped = true;
      },
      isReady: () => isReady,
    };
  }

  Forge.cloudStore = Object.freeze({ create });
})(typeof window !== 'undefined' ? window : globalThis);
