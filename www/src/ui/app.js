/* Forge — the shell: holds state, saves on every change, and draws the active tab. */
(function (root) {
  'use strict';
  const Forge = root.Forge;
  const { el, clear } = Forge.dom;
  const { STORAGE_KEY } = Forge.constants;
  const doc = root.document;

  const TABS = Object.freeze([
    { id: 'today', label: 'Today', render: Forge.views.today },
    { id: 'evidence', label: 'Evidence', render: Forge.views.evidence },
    { id: 'progress', label: 'Progress', render: Forge.views.progress },
    { id: 'review', label: 'Review', render: Forge.views.review },
    { id: 'setup', label: 'Setup', render: Forge.views.setup },
  ]);
  const TOAST_DURATION_MS = 4000;
  const CELEBRATION_DURATION_MS = 4500;
  const ID_RADIX = 36;
  const READ_ONLY_MESSAGE = 'Not saved. Forge is protecting an unreadable copy of your data; see the notice at the top.';
  const REMINDERS_BLOCKED_MESSAGE = 'Reminders are saved, but notifications for Forge are switched off in this device\'s settings.';
  const CONFLICT_MESSAGE = 'Your other device saved newer data, so it replaced what was here. This device\'s copy was kept aside under Setup, Your data.';
  const REPLACED_MESSAGE = 'Loaded your account\'s data. What was on this device was kept aside under Setup, Your data.';
  const NO_ROOM_MESSAGE = 'This device has no room to keep a safety copy, so your account\'s data was not loaded. Free up storage and try again.';
  const SWITCHED_ACCOUNT_MESSAGE = 'This device held another account\'s data. It was kept aside under Setup, Your data, and this account starts from its own.';
  const SYNC_META_KEY = 'forge.sync.meta';
  const SYNC_OWNER_KEY = 'forge.sync.owner';
  const SYNC_INTERVAL_MS = 60 * 1000;
  const NEW_DAY_MESSAGE = 'A new day has started, so the page was refreshed. Please do that again.';
  const SYNC_LABELS = Object.freeze({
    local: 'Saved on this device only',
    connecting: 'Loading your saved data…',
    synced: 'Synced to your account',
    signedOut: 'Not signed in. Saved on this device only.',
    checking: 'Checking for changes from your other devices…',
    saving: 'Saving…',
    unreachable: 'Cannot reach your saved data yet. Changes are paused until it loads.',
    failed: 'Not synced. Your last change is on this device only; the next change will try again.',
    invalid: 'Your account\'s copy could not be used, so changes are paused to protect it. Sign out under Setup to keep working on this device.',
  });

  const nodes = {
    main: doc.getElementById('main'),
    tabs: doc.getElementById('tabs'),
    date: doc.getElementById('masthead-date'),
    sync: doc.getElementById('sync-status'),
    toast: doc.getElementById('toast'),
    celebration: doc.getElementById('celebration'),
    notice: doc.getElementById('notice'),
  };

  let state = null;
  let storage = null;
  let isReadOnly = false;
  let currentTabId = TABS[0].id;
  let renderedDateKey = null;
  let toastTimer = null;
  let celebrationTimer = null;
  let appliedReminders = null;
  let idCounter = 0;
  let syncStatus = 'local';
  /* isExpected: this page is hosted and should sync. isReady: the store has confirmed what it holds. */
  /* account and store are set only when syncing through a signed-in account. */
  const NO_CLOUD = Object.freeze({ isExpected: false, isReady: false, writer: null, account: null, store: null });
  let cloud = NO_CLOUD;

  function isCloudReady() {
    return cloud.store ? cloud.store.isReady() : cloud.isReady;
  }

  function todayKey() {
    return Forge.dates.toDateKey(new Date());
  }

  function requestedTab() {
    const requested = root.location.hash.replace('#', '');
    return TABS.find((tab) => tab.id === requested) || null;
  }

  /* An unknown hash (such as the skip link's #main) keeps the tab you are on. */
  function activeTab() {
    return requestedTab() || TABS.find((tab) => tab.id === currentTabId);
  }

  function notify(message, kind) {
    root.clearTimeout(toastTimer);
    nodes.toast.textContent = message;
    nodes.toast.dataset.kind = kind || 'info';
    nodes.toast.dataset.visible = 'true';
    toastTimer = root.setTimeout(() => { nodes.toast.dataset.visible = 'false'; }, TOAST_DURATION_MS);
  }

  function showNotice(message) {
    nodes.notice.hidden = !message;
    nodes.notice.textContent = message || '';
  }

  function setSyncStatus(status) {
    syncStatus = status;
    nodes.sync.textContent = SYNC_LABELS[status] || '';
    nodes.sync.dataset.status = status;
  }

  function endCelebration() {
    root.clearTimeout(celebrationTimer);
    nodes.celebration.hidden = true;
    clear(nodes.celebration);
  }

  /* Marks a level gained. One card, dismissed by a tap or after a few seconds. */
  function celebrate(gain) {
    const what = gain.scope === 'overall' ? 'Your overall level went up.' : `${gain.name} went up a level.`;
    clear(nodes.celebration).append(el('div', { class: 'celebration__card', dataset: gain.scope === 'overall' ? {} : { area: gain.scope } }, [
      el('p', { class: 'celebration__eyebrow', text: 'Level up' }),
      el('p', { class: 'celebration__level', text: String(gain.level) }),
      el('p', { class: 'celebration__what', text: what }),
      gain.isNewRank ? el('p', { class: 'celebration__rank', text: `New rank: ${gain.rank}` }) : null,
    ]));
    nodes.celebration.hidden = false;
    root.clearTimeout(celebrationTimer);
    celebrationTimer = root.setTimeout(endCelebration, CELEBRATION_DURATION_MS);
  }

  /* Tells the surrounding app (Windows or Android) about reminder settings when they change. */
  function syncReminders(isUserAction) {
    const platform = Forge.platform;
    if (!platform.canRemind) return;
    const status = platform.kind === 'desktop'
      ? { checkedInDateKey: Forge.state.getDay(state, todayKey()).energy ? todayKey() : null }
      : {};
    const signature = JSON.stringify([state.settings.reminders, status]);
    if (signature === appliedReminders) return;
    appliedReminders = signature;
    const { reminders } = state.settings;
    platform.applyReminders(reminders, status, Boolean(isUserAction)).then((isApplied) => {
      if (!isApplied && isUserAction && reminders.isEnabled) notify(REMINDERS_BLOCKED_MESSAGE, 'error');
    });
  }

  function newId(prefix) {
    idCounter += 1;
    return `${prefix}-${Date.now().toString(ID_RADIX)}-${idCounter}`;
  }

  /* Saves to this device and, when hosted, to the synced store. The device copy is only a cache
     when syncing, so its failure matters only when it is the sole copy. */
  function persist() {
    if (isReadOnly) return { ok: false, error: READ_ONLY_MESSAGE };
    const saved = Forge.storage.save(storage, state);
    if (!cloud.writer) return saved;
    cloud.writer.push(state);
    return { ok: true };
  }

  /* Applies a pure state change, saves it, and redraws. A rejected change is shown, not swallowed.
     options.settledForm: a form whose contents were just saved, so its fields are not kept as drafts.
     options.isQuiet: the change replaces everything (a restore), so no level-up is announced. */
  function dispatch(change, message, options) {
    const { settledForm = null, isQuiet = false } = options || {};
    if (cloud.isExpected && !isCloudReady()) {
      notify(SYNC_LABELS[syncStatus] || SYNC_LABELS.connecting, 'error');
      return;
    }
    if (todayKey() !== renderedDateKey) {
      render();
      notify(NEW_DAY_MESSAGE, 'error');
      return;
    }
    let next;
    try {
      next = change(state);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'That did not work.', 'error');
      return;
    }
    const gains = isQuiet ? [] : Forge.encouragement.levelUps(state, next);
    state = next;
    const saved = persist();
    if (!saved.ok) notify(saved.error, 'error');
    else if (message) notify(message);
    render(settledForm);
    syncReminders(true);
    if (gains.length) celebrate(gains[0]);
  }

  function renderTabs(current) {
    clear(nodes.tabs).append(...TABS.map((tab) =>
      el('a', { class: 'tabs__tab', href: `#${tab.id}`, 'aria-current': tab.id === current.id ? 'page' : null, text: tab.label })));
  }

  /* Half-typed text survives a redraw of the same view. */
  function captureDrafts(settledForm) {
    return Array.from(nodes.main.querySelectorAll('[data-draft]'))
      .filter((field) => !(settledForm && settledForm.contains(field)))
      .map((field) => [field.dataset.draft, field.value]);
  }

  function restoreDrafts(drafts) {
    drafts.forEach(([key, value]) => {
      const field = nodes.main.querySelector(`[data-draft="${root.CSS.escape(key)}"]`);
      if (field) field.value = value;
    });
  }

  function focusSelector(node) {
    if (node.dataset.focusId) return `[data-focus-id="${root.CSS.escape(node.dataset.focusId)}"]`;
    if (node.dataset.draft) return `[data-draft="${root.CSS.escape(node.dataset.draft)}"]`;
    return null;
  }

  /* Puts focus back where it was, or on the view itself when that control no longer exists. */
  function restoreFocus(selector) {
    const target = selector ? nodes.main.querySelector(selector) : null;
    (target || nodes.main).focus({ preventScroll: true });
  }

  function render(settledForm) {
    const tab = activeTab();
    const focused = doc.activeElement;
    const hadFocus = Boolean(focused && focused !== nodes.main && nodes.main.contains(focused));
    const selector = hadFocus ? focusSelector(focused) : null;
    const isSameView = nodes.main.dataset.view === tab.id;
    const drafts = isSameView ? captureDrafts(settledForm) : [];
    const seenBefore = new Set(Array.from(nodes.main.querySelectorAll('[data-fresh-key]'), (node) => node.dataset.freshKey));
    currentTabId = tab.id;
    renderedDateKey = todayKey();
    nodes.date.textContent = Forge.dates.formatLong(renderedDateKey);
    doc.title = `${tab.label} · Forge`;
    renderTabs(tab);
    clear(nodes.main).append(tab.render({
      state,
      todayKey: renderedDateKey,
      dispatch,
      notify,
      newId,
      isSynced: cloud.isExpected,
      account: cloud.account,
      syncNow: () => syncWithAccount(true),
      setAside: Forge.storage.listSetAside(storage),
    }));
    nodes.main.dataset.view = tab.id;
    restoreDrafts(drafts);
    if (isSameView) {
      nodes.main.querySelectorAll('[data-fresh-key]').forEach((node) => {
        if (!seenBefore.has(node.dataset.freshKey)) node.classList.add('is-fresh');
      });
    }
    if (hadFocus) restoreFocus(selector);
  }

  function openStorage() {
    try {
      return root.localStorage;
    } catch (error) {
      /* Some browsers refuse storage access outright; fall back to a store that reports the failure. */
      const refuse = () => { throw error; };
      return { getItem: refuse, setItem: refuse, removeItem: refuse, length: 0, key: () => null };
    }
  }

  function onHashChange() {
    const isUnknownHash = root.location.hash.length > 1 && !requestedTab();
    if (!isUnknownHash) render();
    nodes.main.focus({ preventScroll: true });
  }

  /* Another Forge tab saved: adopt its state so this one cannot overwrite it with a stale copy. */
  function onStorageChange(event) {
    if (event.key !== STORAGE_KEY) return;
    const reloaded = Forge.storage.load(storage, Date.now());
    if (reloaded.warning) return;
    state = reloaded.state;
    render();
  }

  /* State arriving from the synced store (this account on another device, or this one earlier).
     Returns whether it could be read; unreadable data is never adopted or overwritten. */
  /* Anything at all beyond a fresh install counts: entries, custom quests, names, settings. */
  function hasContent(candidate) {
    return JSON.stringify(candidate) !== JSON.stringify(Forge.state.createInitialState());
  }

  function keepLocalCopy() {
    return Forge.storage.keepCopy(storage, Forge.storage.exportJson(state), Date.now());
  }

  /* On a device's first contact with the account: if the account's copy is empty (or unreadable as
     content) and this device has real data, this device's copy should win. */
  function shouldKeepLocal(raw) {
    const result = Forge.storage.validateState(raw);
    return result.ok && !hasContent(result.state) && hasContent(state);
  }

  /* reason is 'first-load' or 'conflict' when the incoming copy replaces work done on this device;
     in both cases this device's copy is kept aside first. If it cannot be kept, nothing is replaced. */
  function adoptSyncedState(raw, reason) {
    const result = Forge.storage.validateState(raw);
    if (!result.ok) return false;
    if (JSON.stringify(result.state) === JSON.stringify(state)) return true;
    const isReplacingLocalWork = (reason === 'first-load' || reason === 'conflict') && hasContent(state);
    if (isReplacingLocalWork && !keepLocalCopy()) {
      notify(NO_ROOM_MESSAGE, 'error');
      return false;
    }
    state = result.state;
    if (!isReadOnly) Forge.storage.save(storage, state);
    render();
    syncReminders();
    if (reason === 'conflict') notify(CONFLICT_MESSAGE, 'error');
    else if (isReplacingLocalWork) notify(REPLACED_MESSAGE);
    return true;
  }

  /* What this device last knew about the account's copy, so it can work offline and catch up. */
  function readSyncMeta(accountId) {
    try {
      const meta = JSON.parse(storage.getItem(SYNC_META_KEY));
      const isUsable = meta && meta.accountId === accountId && Number.isInteger(meta.version) && meta.version > 0;
      return isUsable ? { version: meta.version, hasUnsaved: meta.hasUnsaved === true } : null;
    } catch (error) {
      /* Missing or unreadable: treated as a device that has never synced, which is the safe case. */
      return null;
    }
  }

  function writeSyncMeta(accountId, meta) {
    try {
      storage.setItem(SYNC_META_KEY, JSON.stringify({ accountId, ...meta }));
    } catch (error) {
      /* Storage is full or blocked. Syncing still works this session; the next start reloads from the account. */
    }
  }

  function readOwner() {
    try {
      return storage.getItem(SYNC_OWNER_KEY);
    } catch (error) {
      /* Unreadable storage: treated as no previous owner. */
      return null;
    }
  }

  /* Forgets what this device knew about the account, so the next sign-in compares copies afresh. */
  function forgetSyncMeta() {
    try {
      storage.removeItem(SYNC_META_KEY);
    } catch (error) {
      /* Nothing to forget if storage cannot be reached. */
    }
  }

  /* A device that last synced as someone else must not hand that person's data to this account.
     Returns false when the old data could not be kept aside, in which case sync must not start. */
  function separateFromPreviousOwner(account) {
    const previousOwner = readOwner();
    if (previousOwner && previousOwner !== account.id && hasContent(state)) {
      if (!keepLocalCopy()) return false;
      state = Forge.state.createInitialState();
      if (!isReadOnly) Forge.storage.save(storage, state);
      notify(SWITCHED_ACCOUNT_MESSAGE);
    }
    try {
      storage.setItem(SYNC_OWNER_KEY, account.id);
    } catch (error) {
      /* Storage is full or blocked; sync still works, the owner check just cannot be remembered. */
    }
    return true;
  }

  function syncWithAccount(isManual) {
    if (!cloud.store) return;
    cloud.store.sync(() => state).then(() => {
      if (isManual) notify(SYNC_LABELS[syncStatus] || SYNC_LABELS.synced);
    });
  }

  /* Called at start and whenever someone signs in or out. */
  function handleAccount(account) {
    const currentId = cloud.account ? cloud.account.id : null;
    if ((account ? account.id : null) === currentId) return;
    if (cloud.store) cloud.store.stop();
    if (!account) {
      cloud = NO_CLOUD;
      forgetSyncMeta();
      setSyncStatus('signedOut');
      render();
      return;
    }
    if (!separateFromPreviousOwner(account)) {
      notify(NO_ROOM_MESSAGE, 'error');
      Forge.cloud.signOut();
      return;
    }
    const store = Forge.cloudStore.create(Forge.cloud.createRemote(account.id), {
      shouldKeepLocal,
      onState: adoptSyncedState,
      onStatus: setSyncStatus,
      onMeta: (meta) => writeSyncMeta(account.id, meta),
    }, readSyncMeta(account.id));
    cloud = { isExpected: true, isReady: false, writer: { push: (next) => store.push(next) }, account, store };
    setSyncStatus(store.isReady() ? 'checking' : 'connecting');
    render();
    store.start(() => state).then(render);
  }

  function startAccountSync() {
    setSyncStatus('signedOut');
    Forge.cloud.onAccountChange(handleAccount);
    root.addEventListener('online', () => syncWithAccount(false));
    root.addEventListener('focus', () => syncWithAccount(false));
    root.setInterval(() => {
      if (!doc.hidden) syncWithAccount(false);
    }, SYNC_INTERVAL_MS);
  }

  function startSync() {
    if (Forge.cloud.isConfigured()) {
      startAccountSync();
      return;
    }
    const claude = root.claude;
    cloud = { ...cloud, isExpected: Boolean(claude && typeof claude.use === 'function') };
    setSyncStatus(cloud.isExpected ? 'connecting' : 'local');
    Forge.sync.connect(claude, {
      onState: adoptSyncedState,
      onStatus: setSyncStatus,
      onReady: () => {
        cloud = { ...cloud, isReady: true };
      },
    }).then((writer) => {
      cloud = { ...cloud, writer, isExpected: Boolean(writer) };
      render();
    });
  }

  function start() {
    storage = openStorage();
    const loaded = Forge.storage.load(storage, Date.now());
    state = loaded.state;
    isReadOnly = loaded.isReadOnly;
    showNotice(loaded.warning);
    root.addEventListener('hashchange', onHashChange);
    root.addEventListener('storage', onStorageChange);
    /* A tab left open overnight should roll over to the new day when you return to it. */
    doc.addEventListener('visibilitychange', () => {
      if (doc.hidden) return;
      if (renderedDateKey !== todayKey()) render();
      syncWithAccount(false);
    });
    nodes.celebration.addEventListener('click', endCelebration);
    render();
    syncReminders();
    startSync();
  }

  start();
})(window);
