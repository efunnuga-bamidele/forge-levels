/* Forge — saving, loading and validating state. Anything read back is treated as untrusted. */
(function (root) {
  'use strict';
  const Forge = (root.Forge = root.Forge || {});
  const {
    AREA_IDS, SIZE_IDS, ENERGY_IDS, BUILD_PASSES, REVIEW_PROMPTS, EVIDENCE_PROMPTS,
    XP, LIMITS, ID_PATTERN, STATE_VERSION, STORAGE_KEY, CORRUPT_BACKUP_KEY,
  } = Forge.constants;
  const { isPlainObject, cleanText, isIntegerInRange } = Forge.util;
  const { isDateKey } = Forge.dates;
  const { createInitialState } = Forge.state;
  const { repairReminders } = Forge.settings;

  function check(condition, message) {
    if (!condition) throw new Error(message);
  }

  function parseId(value, what) {
    check(typeof value === 'string' && ID_PATTERN.test(value), `${what} has an id that is not valid.`);
    return value;
  }

  function parseXp(value, what) {
    check(isIntegerInRange(value, XP.MIN, XP.MAX), `${what} has an XP value that is not valid.`);
    return value;
  }

  function parseAnswers(prompts, raw) {
    const source = isPlainObject(raw) ? raw : {};
    return Object.fromEntries(prompts.map((prompt) => [prompt.id, cleanText(source[prompt.id], LIMITS.TEXT_LONG)]));
  }

  function parseQuest(raw) {
    check(isPlainObject(raw) && isPlainObject(raw.sizes), 'A quest is not in the expected shape.');
    check(AREA_IDS.includes(raw.area), 'A quest has an unknown area.');
    const title = cleanText(raw.title, LIMITS.TEXT_SHORT);
    check(title, 'A quest has no name.');
    check(isIntegerInRange(raw.weeklyTarget, LIMITS.MIN_WEEKLY_TARGET, LIMITS.MAX_WEEKLY_TARGET), 'A quest has a weekly target that is not valid.');
    const sizes = Object.fromEntries(
      SIZE_IDS.map((sizeId) => {
        const size = raw.sizes[sizeId];
        check(isPlainObject(size), 'A quest is missing one of its sizes.');
        return [sizeId, { label: cleanText(size.label, LIMITS.TEXT_SHORT), xp: parseXp(size.xp, 'A quest') }];
      }),
    );
    return {
      id: parseId(raw.id, 'A quest'),
      area: raw.area,
      title,
      weeklyTarget: raw.weeklyTarget,
      enabled: raw.enabled === true,
      custom: raw.custom === true,
      why: cleanText(raw.why, LIMITS.TEXT_LONG),
      notePrompt: cleanText(raw.notePrompt, LIMITS.TEXT_SHORT),
      sizes,
    };
  }

  function parseCompletion(raw) {
    check(isPlainObject(raw), 'A logged quest is not in the expected shape.');
    check(SIZE_IDS.includes(raw.size), 'A logged quest has an unknown size.');
    check(AREA_IDS.includes(raw.area), 'A logged quest has an unknown area.');
    return {
      size: raw.size,
      xp: parseXp(raw.xp, 'A logged quest'),
      area: raw.area,
      title: cleanText(raw.title, LIMITS.TEXT_SHORT),
      note: cleanText(raw.note, LIMITS.TEXT_LONG),
      at: cleanText(String(raw.at || ''), LIMITS.TEXT_SHORT),
    };
  }

  function parseDay(raw) {
    check(isPlainObject(raw) && isPlainObject(raw.completions), 'A day is not in the expected shape.');
    check(raw.energy === null || ENERGY_IDS.includes(raw.energy), 'A day has an unknown energy level.');
    const completions = Object.fromEntries(
      Object.entries(raw.completions).map(([questId, completion]) => [parseId(questId, 'A logged quest'), parseCompletion(completion)]),
    );
    return { energy: raw.energy, completions };
  }

  function parseDays(raw) {
    check(isPlainObject(raw), 'The day history is not in the expected shape.');
    return Object.fromEntries(
      Object.entries(raw).map(([dateKey, day]) => {
        check(isDateKey(dateKey), 'The day history contains a date that is not valid.');
        return [dateKey, parseDay(day)];
      }),
    );
  }

  function hasNoRepeats(values) {
    return new Set(values).size === values.length;
  }

  function parseEvidence(raw) {
    check(Array.isArray(raw), 'The evidence log is not in the expected shape.');
    const entries = raw.map((entry) => {
      check(isPlainObject(entry) && isDateKey(entry.dateKey), 'An evidence entry is not in the expected shape.');
      return { id: parseId(entry.id, 'An evidence entry'), dateKey: entry.dateKey, ...parseAnswers(EVIDENCE_PROMPTS, entry) };
    });
    check(hasNoRepeats(entries.map((entry) => entry.id)), 'Two evidence entries share the same id.');
    return entries;
  }

  function parseReviews(raw) {
    check(Array.isArray(raw), 'The reviews are not in the expected shape.');
    const reviews = raw.map((review) => {
      check(isPlainObject(review) && isDateKey(review.weekKey) && isDateKey(review.dateKey), 'A review is not in the expected shape.');
      return { weekKey: review.weekKey, dateKey: review.dateKey, answers: parseAnswers(REVIEW_PROMPTS, review.answers) };
    });
    check(hasNoRepeats(reviews.map((review) => review.weekKey)), 'Two reviews cover the same week.');
    return reviews;
  }

  function parseFocus(raw) {
    const source = isPlainObject(raw) ? raw : {};
    const passes = Array.isArray(source.passesDone) ? source.passesDone : [];
    return {
      buildProject: cleanText(source.buildProject, LIMITS.TEXT_SHORT),
      businessExperiment: cleanText(source.businessExperiment, LIMITS.TEXT_SHORT),
      passesDone: BUILD_PASSES.map((_, index) => passes[index] === true),
    };
  }

  function parseState(raw) {
    check(isPlainObject(raw), 'This is not a Forge backup.');
    check(raw.version === STATE_VERSION, 'This backup comes from a version of Forge that this copy cannot read.');
    check(Array.isArray(raw.quests), 'The quest list is not in the expected shape.');
    check(raw.quests.length > 0, 'The quest list is empty.');
    const quests = raw.quests.map(parseQuest);
    check(hasNoRepeats(quests.map((quest) => quest.id)), 'Two quests share the same id.');
    return {
      version: STATE_VERSION,
      profile: { name: cleanText(isPlainObject(raw.profile) ? raw.profile.name : '', LIMITS.TEXT_SHORT) },
      focus: parseFocus(raw.focus),
      settings: { reminders: repairReminders(isPlainObject(raw.settings) ? raw.settings.reminders : null) },
      quests,
      days: parseDays(raw.days),
      evidence: parseEvidence(raw.evidence),
      reviews: parseReviews(raw.reviews),
    };
  }

  function validateState(raw) {
    try {
      return { ok: true, state: parseState(raw) };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  }

  function exportJson(state) {
    return JSON.stringify(state, null, 2);
  }

  function importJson(text) {
    if (typeof text !== 'string' || text.length > LIMITS.MAX_IMPORT_BYTES) {
      return { ok: false, error: 'That file is too large to be a Forge backup.' };
    }
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      return { ok: false, error: 'That file is not valid JSON.' };
    }
    return validateState(parsed);
  }

  /* Copies data that is about to be replaced (unreadable, or superseded by the account's copy) to
     its own timestamped key, so an earlier copy is never overwritten. */
  function setAside(storage, text, stamp) {
    try {
      storage.setItem(`${CORRUPT_BACKUP_KEY}.${stamp}`, text);
    } catch (error) {
      return false;
    }
    pruneSetAside(storage);
    return true;
  }

  /* Keeps only the newest few copies, so they cannot slowly fill the device's storage. */
  function pruneSetAside(storage) {
    try {
      const keys = listSetAside(storage).map((copy) => copy.key);
      keys.slice(0, Math.max(0, keys.length - LIMITS.MAX_SET_ASIDE_COPIES)).forEach((key) => storage.removeItem(key));
    } catch (error) {
      /* Pruning is housekeeping; failing to prune must not undo the copy that was just kept. */
    }
  }

  /* Set-aside copies, oldest first. Empty when there are none or storage cannot be read. */
  function listSetAside(storage) {
    try {
      return Array.from({ length: storage.length }, (_, index) => storage.key(index))
        .filter((key) => typeof key === 'string' && key.startsWith(`${CORRUPT_BACKUP_KEY}.`))
        .sort()
        .map((key) => ({ key, text: storage.getItem(key) }));
    } catch (error) {
      return [];
    }
  }

  /* Reads saved state. Unreadable data is set aside, never silently discarded; if it cannot be
     set aside, the session becomes read-only so that nothing is saved over the only copy. */
  function load(storage, stamp) {
    let text;
    try {
      text = storage.getItem(STORAGE_KEY);
    } catch (error) {
      return { state: createInitialState(), isReadOnly: false, warning: 'This browser is blocking storage, so nothing will be saved between visits.' };
    }
    if (text === null) return { state: createInitialState(), isReadOnly: false, warning: null };
    const result = importJson(text);
    if (result.ok) return { state: result.state, isReadOnly: false, warning: null };
    const isKept = setAside(storage, text, stamp);
    const outcome = isKept
      ? 'Forge started fresh and kept the unreadable copy aside. You can download it from Setup.'
      : 'It could not be copied aside, so Forge will not save anything in this session rather than overwrite it. Free up browser storage and reload.';
    return {
      state: createInitialState(),
      isReadOnly: !isKept,
      warning: `Your saved data could not be read (${result.error}). ${outcome}`,
    };
  }

  function save(storage, state) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(state));
      return { ok: true };
    } catch (error) {
      return { ok: false, error: 'Could not save. Export a backup from Setup so you do not lose today\'s entries.' };
    }
  }

  Forge.storage = Object.freeze({ validateState, exportJson, importJson, load, save, listSetAside, keepCopy: setAside });
})(typeof window !== 'undefined' ? window : globalThis);
