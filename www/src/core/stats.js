/* Forge — everything derived from state: XP, weekly progress, history. Nothing here is stored. */
(function (root) {
  'use strict';
  const Forge = (root.Forge = root.Forge || {});
  const { AREA_IDS, ENERGY_IDS, XP, LIMITS, DAY_INTENSITY_STEPS } = Forge.constants;
  const { weekStart, rangeEndingAt, rangeBetween, addDays } = Forge.dates;

  function emptyAreaTotals() {
    return Object.fromEntries(AREA_IDS.map((id) => [id, 0]));
  }

  function addTo(totals, areaId, amount) {
    return AREA_IDS.includes(areaId) ? { ...totals, [areaId]: totals[areaId] + amount } : totals;
  }

  function dayAreaXp(day) {
    const fromCheckIn = day.energy ? addTo(emptyAreaTotals(), 'health', XP.ENERGY_CHECKIN) : emptyAreaTotals();
    return Object.values(day.completions).reduce((totals, completion) => addTo(totals, completion.area, completion.xp), fromCheckIn);
  }

  function sumTotals(a, b) {
    return Object.fromEntries(AREA_IDS.map((id) => [id, a[id] + b[id]]));
  }

  function sumValues(totals) {
    return Object.values(totals).reduce((sum, value) => sum + value, 0);
  }

  function areaXpForDays(state, dateKeys) {
    return dateKeys.reduce((totals, key) => (state.days[key] ? sumTotals(totals, dayAreaXp(state.days[key])) : totals), emptyAreaTotals());
  }

  function xpByArea(state) {
    const fromDays = areaXpForDays(state, Object.keys(state.days));
    const withEvidence = addTo(fromDays, 'confidence', state.evidence.length * XP.EVIDENCE_ENTRY);
    const reviewBonus = state.reviews.length * XP.WEEKLY_REVIEW_PER_AREA;
    return Object.fromEntries(AREA_IDS.map((id) => [id, withEvidence[id] + reviewBonus]));
  }

  function totalXp(state) {
    return sumValues(xpByArea(state));
  }

  function dayXp(state, dateKey) {
    return state.days[dateKey] ? sumValues(dayAreaXp(state.days[dateKey])) : 0;
  }

  function didShowUp(state, dateKey) {
    const day = state.days[dateKey];
    return Boolean(day && (day.energy || Object.keys(day.completions).length > 0));
  }

  /* Own-property lookup, so a quest id like "constructor" can never match something inherited. */
  function completionOn(state, dateKey, questId) {
    const day = state.days[dateKey];
    return day && Object.hasOwn(day.completions, questId) ? day.completions[questId] : null;
  }

  function weekKeysUpTo(dateKey) {
    return rangeBetween(weekStart(dateKey), dateKey);
  }

  /* How a quest stands in the week containing `dateKey`. */
  function weekProgress(state, quest, dateKey) {
    const doneDays = weekKeysUpTo(dateKey).filter((key) => completionOn(state, key, quest.id));
    return {
      done: doneDays.length,
      target: quest.weeklyTarget,
      isTargetMet: doneDays.length >= quest.weeklyTarget,
      todayCompletion: completionOn(state, dateKey, quest.id),
    };
  }

  function intensityFor(xp) {
    return DAY_INTENSITY_STEPS.filter((step) => xp >= step).length;
  }

  function history(state, endKey, dayCount) {
    return rangeEndingAt(endKey, dayCount).map((dateKey) => {
      const xp = dayXp(state, dateKey);
      return {
        dateKey,
        xp,
        intensity: intensityFor(xp),
        energy: state.days[dateKey] ? state.days[dateKey].energy : null,
        showedUp: didShowUp(state, dateKey),
      };
    });
  }

  function weekSummary(state, dateKey) {
    const keys = weekKeysUpTo(dateKey);
    const weekKey = weekStart(dateKey);
    const energyCounts = Object.fromEntries(
      ENERGY_IDS.map((id) => [id, keys.filter((key) => state.days[key] && state.days[key].energy === id).length]),
    );
    const areaXp = areaXpForDays(state, keys);
    return {
      weekKey,
      daysElapsed: keys.length,
      daysShownUp: keys.filter((key) => didShowUp(state, key)).length,
      energyCounts,
      areaXp,
      xp: sumValues(areaXp),
      quests: state.quests.filter((quest) => quest.enabled).map((quest) => ({ quest, ...weekProgress(state, quest, dateKey) })),
      evidenceCount: state.evidence.filter((entry) => entry.dateKey >= weekKey && entry.dateKey <= dateKey).length,
      review: state.reviews.find((review) => review.weekKey === weekKey) || null,
    };
  }

  /* Everything logged since the start. */
  function totals(state) {
    const dateKeys = Object.keys(state.days);
    return {
      daysShownUp: dateKeys.filter((key) => didShowUp(state, key)).length,
      questsLogged: dateKeys.reduce((count, key) => count + Object.keys(state.days[key].completions).length, 0),
      evidenceEntries: state.evidence.length,
      reviews: state.reviews.length,
    };
  }

  /* The seven days of the week containing `dateKey`, Monday first. */
  function weekDays(state, dateKey) {
    const monday = weekStart(dateKey);
    return Array.from({ length: LIMITS.WEEK_DAYS }, (_, index) => {
      const key = addDays(monday, index);
      return { dateKey: key, showedUp: didShowUp(state, key), isToday: key === dateKey, isFuture: key > dateKey };
    });
  }

  /* Notes written when logging quests, newest first. */
  function recentNotes(state, limit) {
    const cap = limit || LIMITS.RECENT_NOTES;
    return Object.keys(state.days)
      .sort()
      .reverse()
      .flatMap((dateKey) =>
        Object.values(state.days[dateKey].completions)
          .filter((completion) => completion.note)
          .map((completion) => ({ dateKey, area: completion.area, title: completion.title, note: completion.note })),
      )
      .slice(0, cap);
  }

  Forge.stats = Object.freeze({ xpByArea, totalXp, dayXp, didShowUp, weekProgress, history, weekSummary, recentNotes, totals, weekDays });
})(typeof window !== 'undefined' ? window : globalThis);
