/* Forge — shared constants. No logic lives here. */
(function (root) {
  'use strict';
  const Forge = (root.Forge = root.Forge || {});

  const AREAS = Object.freeze([
    Object.freeze({ id: 'health', name: 'Energy & health', purpose: 'Energy is the fuel for everything else.' }),
    Object.freeze({ id: 'family', name: 'Family', purpose: 'Being present, even from a distance.' }),
    Object.freeze({ id: 'craft', name: 'Engineering & learning', purpose: 'Learning by building — your fast channel.' }),
    Object.freeze({ id: 'confidence', name: 'Confidence', purpose: 'Composure built from small reps and evidence.' }),
    Object.freeze({ id: 'wealth', name: 'Finances & business', purpose: 'A safety net first, then income streams.' }),
  ]);

  const SIZES = Object.freeze([
    Object.freeze({ id: 'min', name: 'Minimum' }),
    Object.freeze({ id: 'standard', name: 'Standard' }),
    Object.freeze({ id: 'stretch', name: 'Stretch' }),
  ]);

  const ENERGY_LEVELS = Object.freeze([
    Object.freeze({
      id: 'low',
      label: 'Low',
      hint: 'Drained',
      size: 'min',
      guidance:
        'Take the evening off, or spend up to five minutes on one action you choose. Minimum versions count in full, and rest is part of the plan.',
    }),
    Object.freeze({
      id: 'okay',
      label: 'Okay',
      hint: 'Steady',
      size: 'standard',
      guidance: 'Put about 25 minutes into the one thing you choose today. Stop with a clear next action.',
    }),
    Object.freeze({
      id: 'good',
      label: 'Good',
      hint: 'Charged',
      size: 'stretch',
      guidance: 'If you want more, spend up to 45 minutes and capture a tangible result. Standard still counts.',
    }),
  ]);

  const RANKS = Object.freeze([
    Object.freeze({ minLevel: 1, title: 'Apprentice' }),
    Object.freeze({ minLevel: 3, title: 'Technician' }),
    Object.freeze({ minLevel: 6, title: 'Engineer' }),
    Object.freeze({ minLevel: 10, title: 'Senior Engineer' }),
    Object.freeze({ minLevel: 15, title: 'Specialist' }),
    Object.freeze({ minLevel: 21, title: 'Architect' }),
    Object.freeze({ minLevel: 28, title: 'Master Builder' }),
  ]);

  /* The build method from the toolkit notes: one system, four passes. */
  const BUILD_PASSES = Object.freeze([
    Object.freeze({ title: 'Predict and observe', detail: 'Write what you expect, then build the smallest version that shows it.' }),
    Object.freeze({ title: 'Change one variable', detail: 'Alter one thing and compare the results.' }),
    Object.freeze({ title: 'Recall and teach', detail: 'Sketch it from memory, explain it aloud, fill one gap.' }),
    Object.freeze({ title: 'Improve and show', detail: 'Run a fresh test and show or record a short explanation.' }),
  ]);

  const REVIEW_PROMPTS = Object.freeze([
    Object.freeze({ id: 'energy', label: 'Energy pattern and one adjustment' }),
    Object.freeze({ id: 'family', label: 'One meaningful family moment and the next touchpoint' }),
    Object.freeze({ id: 'craft', label: 'One thing I built, learned, explained, or attempted' }),
    Object.freeze({ id: 'confidence', label: 'One confidence action and what happened' }),
    Object.freeze({ id: 'money', label: 'One money or business action' }),
    Object.freeze({ id: 'next', label: "Next week's main action, time, and smallest useful version" }),
  ]);

  const EVIDENCE_PROMPTS = Object.freeze([
    Object.freeze({ id: 'noticed', label: 'What did I notice?' }),
    Object.freeze({ id: 'did', label: 'What did I do?' }),
    Object.freeze({ id: 'changed', label: 'What changed?' }),
  ]);

  const XP = Object.freeze({
    AREA_BASE: 60,
    OVERALL_BASE: 200,
    GROWTH: 1.5,
    ENERGY_CHECKIN: 5,
    EVIDENCE_ENTRY: 15,
    WEEKLY_REVIEW_PER_AREA: 10,
    MIN: 1,
    MAX: 100,
    MIN_SIZE_FACTOR: 0.5,
    STRETCH_SIZE_FACTOR: 1.5,
  });

  const LIMITS = Object.freeze({
    TEXT_SHORT: 120,
    TEXT_LONG: 600,
    MIN_WEEKLY_TARGET: 1,
    MAX_WEEKLY_TARGET: 7,
    WEEK_DAYS: 7,
    HISTORY_DAYS: 14,
    RECENT_NOTES: 20,
    MAX_IMPORT_BYTES: 2 * 1024 * 1024,
    MAX_SET_ASIDE_COPIES: 5,
  });

  const WEEKDAYS = Object.freeze(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']);

  /* One evening check-in and one weekly review reminder; both can be changed or switched off. */
  const DEFAULT_REMINDERS = Object.freeze({ isEnabled: true, checkInTime: '19:30', reviewDay: 0, reviewTime: '18:00' });

  /* XP thresholds for the shading of a day in the history strip. */
  const DAY_INTENSITY_STEPS = Object.freeze([1, 15, 40]);

  Forge.constants = Object.freeze({
    AREAS,
    AREA_IDS: Object.freeze(AREAS.map((area) => area.id)),
    SIZES,
    SIZE_IDS: Object.freeze(SIZES.map((size) => size.id)),
    ENERGY_LEVELS,
    ENERGY_IDS: Object.freeze(ENERGY_LEVELS.map((level) => level.id)),
    RANKS,
    BUILD_PASSES,
    REVIEW_PROMPTS,
    EVIDENCE_PROMPTS,
    XP,
    LIMITS,
    DAY_INTENSITY_STEPS,
    WEEKDAYS,
    DEFAULT_REMINDERS,
    TIME_PATTERN: /^([01]\d|2[0-3]):[0-5]\d$/,
    ID_PATTERN: /^[a-z0-9][a-z0-9-]{0,59}$/,
    STATE_VERSION: 1,
    STORAGE_KEY: 'forge.state.v1',
    CORRUPT_BACKUP_KEY: 'forge.state.unreadable',
  });
})(typeof window !== 'undefined' ? window : globalThis);
