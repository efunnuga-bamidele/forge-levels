/* Forge — what the surrounding app can do. The same page runs in a browser, in the Windows app
   (Electron, which exposes `forgeDesktop`) and in the Android app (Capacitor plugins). Every call
   here resolves; a platform that cannot do something reports that instead of throwing. */
(function (root) {
  'use strict';
  const Forge = (root.Forge = root.Forge || {});
  const { splitTime } = Forge.settings;

  const CHECK_IN_NOTIFICATION_ID = 1;
  const REVIEW_NOTIFICATION_ID = 2;
  const CAPACITOR_FIRST_WEEKDAY = 1; /* Capacitor counts Sunday as 1; Forge counts it as 0. */
  const COPY = Object.freeze({
    checkIn: { title: 'Forge check-in', body: 'How was your energy today? A rest evening counts too.' },
    review: { title: 'Weekly review', body: 'Fifteen minutes to look at your week and choose the next one.' },
  });

  async function attempt(action, fallback) {
    try {
      return await action();
    } catch (error) {
      return fallback;
    }
  }

  function createDesktop(bridge) {
    return {
      kind: 'desktop',
      name: 'this laptop',
      canRemind: true,
      applyReminders: (reminders, status) => attempt(() => bridge.setReminders({ ...reminders, ...status, copy: COPY }), false),
      background: {
        label: 'Start with Windows',
        description: 'Forge opens quietly in the system tray when you sign in to this laptop, so reminders work without you opening it.',
        isEnabled: () => attempt(() => bridge.getStartAtLogin(), false),
        setEnabled: (isEnabled) => attempt(() => bridge.setStartAtLogin(Boolean(isEnabled)), false),
      },
    };
  }

  /* Reminders are deliberately not exact-time alarms: a few minutes either way is fine, and
     exact alarms would send the owner to a system settings page for an extra permission. */
  function androidNotifications(reminders) {
    const checkIn = splitTime(reminders.checkInTime);
    const review = splitTime(reminders.reviewTime);
    return [
      { id: CHECK_IN_NOTIFICATION_ID, ...COPY.checkIn, isExactNotification: false, schedule: { on: checkIn } },
      {
        id: REVIEW_NOTIFICATION_ID,
        ...COPY.review,
        isExactNotification: false,
        schedule: { on: { weekday: reminders.reviewDay + CAPACITOR_FIRST_WEEKDAY, ...review } },
      },
    ];
  }

  function createAndroid(plugins) {
    const notifications = plugins.LocalNotifications;
    const service = plugins.ForgeBackground;

    /* Android is asked once, the first time, and again only when the owner saves the reminder form. */
    async function hasPermission(isUserAction) {
      const current = await notifications.checkPermissions();
      if (current.display === 'granted') return true;
      if (!isUserAction && !String(current.display).startsWith('prompt')) return false;
      return (await notifications.requestPermissions()).display === 'granted';
    }

    async function applyReminders(reminders, isUserAction) {
      if (!notifications) return false;
      await notifications.cancel({ notifications: [{ id: CHECK_IN_NOTIFICATION_ID }, { id: REVIEW_NOTIFICATION_ID }] });
      if (!reminders.isEnabled) return true;
      if (!(await hasPermission(isUserAction))) return false;
      await notifications.schedule({ notifications: androidNotifications(reminders) });
      return true;
    }

    return {
      kind: 'android',
      name: 'this phone',
      canRemind: Boolean(notifications),
      applyReminders: (reminders, _status, isUserAction) => attempt(() => applyReminders(reminders, isUserAction), false),
      background: service ? {
        label: 'Keep Forge running',
        description: 'Runs a small always-on service and restarts it when the phone boots. Android shows a permanent notification for this, and it uses a little more battery.',
        isEnabled: () => attempt(async () => (await service.getStatus()).enabled === true, false),
        setEnabled: (isEnabled) => attempt(async () => (await service.setEnabled({ enabled: Boolean(isEnabled) })).enabled === true, false),
      } : null,
    };
  }

  function createWeb() {
    return { kind: 'web', name: 'this browser', canRemind: false, applyReminders: async () => false, background: null };
  }

  function detect() {
    if (root.forgeDesktop) return createDesktop(root.forgeDesktop);
    const capacitor = root.Capacitor;
    if (capacitor && typeof capacitor.isNativePlatform === 'function' && capacitor.isNativePlatform()) {
      return createAndroid(capacitor.Plugins || {});
    }
    return createWeb();
  }

  Forge.platform = Object.freeze(detect());
})(window);
