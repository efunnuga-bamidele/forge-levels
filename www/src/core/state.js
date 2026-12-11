/* Forge — state transitions. Every function returns a new state and never changes its input. */
(function (root) {
  'use strict';
  const Forge = (root.Forge = root.Forge || {});
  const { ENERGY_IDS, SIZE_IDS, BUILD_PASSES, REVIEW_PROMPTS, EVIDENCE_PROMPTS, LIMITS, STATE_VERSION, ID_PATTERN } = Forge.constants;
  const { cleanText } = Forge.util;
  const { isDateKey, weekStart } = Forge.dates;
  const { createDefaultQuests, findQuest, validateCustomQuest, buildCustomQuest } = Forge.quests;
  const { validateReminders } = Forge.settings;
  const { DEFAULT_REMINDERS } = Forge.constants;

  const DEFAULT_BUILD_PROJECT = 'Simulated temperature monitor with on/off alert thresholds';
  const EMPTY_DAY = Object.freeze({ energy: null, completions: Object.freeze({}) });

  function createInitialState() {
    return {
      version: STATE_VERSION,
      profile: { name: '' },
      focus: {
        buildProject: DEFAULT_BUILD_PROJECT,
        businessExperiment: '',
        passesDone: BUILD_PASSES.map(() => false),
      },
      settings: { reminders: { ...DEFAULT_REMINDERS } },
      quests: createDefaultQuests(),
      days: {},
      evidence: [],
      reviews: [],
    };
  }

  function requireDateKey(dateKey) {
    if (!isDateKey(dateKey)) throw new Error('That date is not valid.');
  }

  function getDay(state, dateKey) {
    return state.days[dateKey] || EMPTY_DAY;
  }

  function withDay(state, dateKey, day) {
    return { ...state, days: { ...state.days, [dateKey]: day } };
  }

  function setEnergy(state, dateKey, energyId) {
    requireDateKey(dateKey);
    if (!ENERGY_IDS.includes(energyId)) throw new Error('Choose low, okay or good.');
    return withDay(state, dateKey, { ...getDay(state, dateKey), energy: energyId });
  }

  function completeQuest(state, dateKey, questId, sizeId, note, completedAt) {
    requireDateKey(dateKey);
    const quest = findQuest(state.quests, questId);
    if (!quest) throw new Error('That quest no longer exists.');
    if (!SIZE_IDS.includes(sizeId)) throw new Error('Choose minimum, standard or stretch.');
    const day = getDay(state, dateKey);
    const completion = {
      size: sizeId,
      xp: quest.sizes[sizeId].xp,
      area: quest.area,
      title: quest.title,
      note: cleanText(note, LIMITS.TEXT_LONG),
      at: String(completedAt),
    };
    return withDay(state, dateKey, { ...day, completions: { ...day.completions, [questId]: completion } });
  }

  function undoQuest(state, dateKey, questId) {
    requireDateKey(dateKey);
    const day = getDay(state, dateKey);
    if (!Object.prototype.hasOwnProperty.call(day.completions, questId)) return state;
    const { [questId]: removed, ...remaining } = day.completions;
    return withDay(state, dateKey, { ...day, completions: remaining });
  }

  function setQuestEnabled(state, questId, isEnabled) {
    if (!findQuest(state.quests, questId)) throw new Error('That quest no longer exists.');
    return {
      ...state,
      quests: state.quests.map((quest) => (quest.id === questId ? { ...quest, enabled: Boolean(isEnabled) } : quest)),
    };
  }

  function addCustomQuest(state, input, id) {
    const result = validateCustomQuest(input);
    if (!result.ok) throw new Error(result.error);
    if (findQuest(state.quests, id)) throw new Error('A quest with that id already exists.');
    return { ...state, quests: [...state.quests, buildCustomQuest(result.value, id)] };
  }

  /* Only quests you added can be removed; logged history keeps its XP. */
  function removeCustomQuest(state, questId) {
    const quest = findQuest(state.quests, questId);
    if (!quest) return state;
    if (!quest.custom) throw new Error('Built-in quests can be switched off but not removed.');
    return { ...state, quests: state.quests.filter((item) => item.id !== questId) };
  }

  function updateProfile(state, profile) {
    return { ...state, profile: { name: cleanText(profile && profile.name, LIMITS.TEXT_SHORT) } };
  }

  function updateFocus(state, focus) {
    return {
      ...state,
      focus: {
        ...state.focus,
        buildProject: cleanText(focus && focus.buildProject, LIMITS.TEXT_SHORT),
        businessExperiment: cleanText(focus && focus.businessExperiment, LIMITS.TEXT_SHORT),
      },
    };
  }

  function updateReminders(state, input) {
    const result = validateReminders(input);
    if (!result.ok) throw new Error(result.error);
    return { ...state, settings: { ...state.settings, reminders: result.value } };
  }

  function setPassDone(state, passIndex, isDone) {
    if (!Number.isInteger(passIndex) || passIndex < 0 || passIndex >= BUILD_PASSES.length) {
      throw new Error('That build pass does not exist.');
    }
    const passesDone = state.focus.passesDone.map((done, index) => (index === passIndex ? Boolean(isDone) : done));
    return { ...state, focus: { ...state.focus, passesDone } };
  }

  function cleanAnswers(prompts, answers) {
    return Object.fromEntries(prompts.map((prompt) => [prompt.id, cleanText(answers && answers[prompt.id], LIMITS.TEXT_LONG)]));
  }

  function addEvidence(state, dateKey, answers, id) {
    requireDateKey(dateKey);
    if (!ID_PATTERN.test(id)) throw new Error('Evidence id is not valid.');
    const cleaned = cleanAnswers(EVIDENCE_PROMPTS, answers);
    if (!Object.values(cleaned).some(Boolean)) throw new Error('Write at least one line before saving.');
    return { ...state, evidence: [{ id, dateKey, ...cleaned }, ...state.evidence] };
  }

  function removeEvidence(state, id) {
    return { ...state, evidence: state.evidence.filter((entry) => entry.id !== id) };
  }

  /* One review per week; saving again in the same week replaces it. */
  function saveReview(state, dateKey, answers) {
    requireDateKey(dateKey);
    const cleaned = cleanAnswers(REVIEW_PROMPTS, answers);
    if (!Object.values(cleaned).some(Boolean)) throw new Error('Answer at least one prompt before saving.');
    const weekKey = weekStart(dateKey);
    const others = state.reviews.filter((review) => review.weekKey !== weekKey);
    return { ...state, reviews: [{ weekKey, dateKey, answers: cleaned }, ...others] };
  }

  Forge.state = Object.freeze({
    createInitialState,
    getDay,
    setEnergy,
    completeQuest,
    undoQuest,
    setQuestEnabled,
    addCustomQuest,
    removeCustomQuest,
    updateProfile,
    updateFocus,
    updateReminders,
    setPassDone,
    addEvidence,
    removeEvidence,
    saveReview,
  });
})(typeof window !== 'undefined' ? window : globalThis);
