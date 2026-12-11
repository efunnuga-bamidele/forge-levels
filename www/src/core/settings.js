/* Forge — reminder settings: validation for input, and repair for saved data. */
(function (root) {
  'use strict';
  const Forge = (root.Forge = root.Forge || {});
  const { DEFAULT_REMINDERS, TIME_PATTERN, WEEKDAYS } = Forge.constants;
  const { isPlainObject, isIntegerInRange } = Forge.util;

  const ENABLED_VALUES = Object.freeze([true, 'true', 'on']);

  /* Accepts form values (strings, "on" for a ticked box) or stored values. */
  function validateReminders(input) {
    const source = isPlainObject(input) ? input : {};
    const checkInTime = String(source.checkInTime || '');
    const reviewTime = String(source.reviewTime || '');
    const reviewDay = Number(source.reviewDay);
    if (!TIME_PATTERN.test(checkInTime)) return { ok: false, error: 'Choose a time for the evening check-in.' };
    if (!TIME_PATTERN.test(reviewTime)) return { ok: false, error: 'Choose a time for the weekly review.' };
    if (!isIntegerInRange(reviewDay, 0, WEEKDAYS.length - 1)) return { ok: false, error: 'Choose a day for the weekly review.' };
    return {
      ok: true,
      value: { isEnabled: ENABLED_VALUES.includes(source.isEnabled), checkInTime, reviewDay, reviewTime },
    };
  }

  /* Saved settings that are missing or malformed fall back to the defaults. */
  function repairReminders(raw) {
    const result = validateReminders(raw);
    return result.ok ? result.value : { ...DEFAULT_REMINDERS };
  }

  function splitTime(time) {
    const [hour, minute] = time.split(':').map(Number);
    return { hour, minute };
  }

  Forge.settings = Object.freeze({ validateReminders, repairReminders, splitTime });
})(typeof window !== 'undefined' ? window : globalThis);
