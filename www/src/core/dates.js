/* Forge — date keys ("YYYY-MM-DD", local time) and week maths. */
(function (root) {
  'use strict';
  const Forge = (root.Forge = root.Forge || {});

  const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
  const MONDAY = 1;
  const DAYS_IN_WEEK = 7;
  const LOCALE = 'en-GB';

  function pad(number) {
    return String(number).padStart(2, '0');
  }

  function toDateKey(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function fromDateKey(key) {
    const [year, month, day] = key.split('-').map(Number);
    return new Date(year, month - 1, day);
  }

  function isDateKey(value) {
    if (typeof value !== 'string' || !DATE_KEY_PATTERN.test(value)) return false;
    return toDateKey(fromDateKey(value)) === value;
  }

  function addDays(key, amount) {
    const date = fromDateKey(key);
    date.setDate(date.getDate() + amount);
    return toDateKey(date);
  }

  /* Weeks run Monday to Sunday. */
  function weekStart(key) {
    const weekday = fromDateKey(key).getDay();
    const daysSinceMonday = (weekday - MONDAY + DAYS_IN_WEEK) % DAYS_IN_WEEK;
    return addDays(key, -daysSinceMonday);
  }

  function isSameWeek(keyA, keyB) {
    return weekStart(keyA) === weekStart(keyB);
  }

  /* The `count` date keys ending at `endKey`, oldest first. */
  function rangeEndingAt(endKey, count) {
    return Array.from({ length: count }, (_, index) => addDays(endKey, index - (count - 1)));
  }

  /* Date keys from `startKey` to `endKey` inclusive, oldest first. */
  function rangeBetween(startKey, endKey) {
    const keys = [];
    for (let key = startKey; key <= endKey; key = addDays(key, 1)) keys.push(key);
    return keys;
  }

  function formatLong(key) {
    return fromDateKey(key).toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' });
  }

  function formatShort(key) {
    return fromDateKey(key).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' });
  }

  function formatWeekday(key) {
    return fromDateKey(key).toLocaleDateString(LOCALE, { weekday: 'short' });
  }

  Forge.dates = Object.freeze({
    toDateKey,
    fromDateKey,
    isDateKey,
    addDays,
    weekStart,
    isSameWeek,
    rangeEndingAt,
    rangeBetween,
    formatLong,
    formatShort,
    formatWeekday,
  });
})(typeof window !== 'undefined' ? window : globalThis);
