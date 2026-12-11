/* Forge — small shared helpers. */
(function (root) {
  'use strict';
  const Forge = (root.Forge = root.Forge || {});

  function isPlainObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  /* Trim, collapse runs of spaces, and cap the length of user-entered text. */
  function cleanText(value, maxLength) {
    if (typeof value !== 'string') return '';
    return value.replace(/[ \t]+/g, ' ').trim().slice(0, maxLength);
  }

  function isIntegerInRange(value, min, max) {
    return Number.isInteger(value) && value >= min && value <= max;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  Forge.util = Object.freeze({ isPlainObject, cleanText, isIntegerInRange, clamp });
})(typeof window !== 'undefined' ? window : globalThis);
