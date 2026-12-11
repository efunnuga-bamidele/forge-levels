/* Forge — the words on the Today banner, and noticing when a level goes up.
   The tone is deliberate: name what was done, never what was missed. */
(function (root) {
  'use strict';
  const Forge = (root.Forge = root.Forge || {});
  const { AREAS } = Forge.constants;
  const { areaLevel, overallLevel } = Forge.levels;
  const { xpByArea, totalXp, dayXp, weekSummary } = Forge.stats;

  const MORNING_STARTS = 5;
  const AFTERNOON_STARTS = 12;
  const EVENING_STARTS = 17;

  function plural(count, word) {
    return `${count} ${word}${count === 1 ? '' : 's'}`;
  }

  function greetingFor(hour, name) {
    const isNight = hour < MORNING_STARTS;
    const partOfDay = hour >= EVENING_STARTS || isNight ? 'evening' : hour >= AFTERNOON_STARTS ? 'afternoon' : 'morning';
    return name ? `Good ${partOfDay}, ${name}` : `Good ${partOfDay}`;
  }

  function nextLevelLine(state) {
    const overall = overallLevel(totalXp(state));
    return `${overall.toNext} XP to level ${overall.level + 1}.`;
  }

  /* One headline and one supporting line for the state of today and this week. */
  function messageFor(state, dateKey) {
    const day = state.days[dateKey];
    const loggedToday = day ? Object.keys(day.completions).length : 0;
    const week = weekSummary(state, dateKey);
    const hasHistory = Object.keys(state.days).length > 0;

    if (loggedToday > 0) {
      return { headline: 'That counts.', detail: `${dayXp(state, dateKey)} XP earned today. ${nextLevelLine(state)}` };
    }
    if (day && day.energy === 'low') {
      return { headline: 'Rest is part of the plan.', detail: 'You checked in, and that is showing up. Nothing more is owed today.' };
    }
    if (day && day.energy) {
      return { headline: 'You are here.', detail: 'Pick one thing that fits tonight. The smallest version counts in full.' };
    }
    if (!hasHistory) {
      return { headline: 'Day one.', detail: 'Check in your energy and pick one small action. That is all it takes to start.' };
    }
    if (week.daysShownUp > 0) {
      return {
        headline: `You have shown up on ${plural(week.daysShownUp, 'day')} this week.`,
        detail: 'Check in when you are ready. The suggested sizes will follow your energy.',
      };
    }
    return { headline: 'A new week, a clean slate.', detail: 'Nothing is carried over. Start with a check-in.' };
  }

  /* Levels gained between two states, overall first. Empty when nothing went up. */
  function levelUps(before, after) {
    const gains = [];
    const overallBefore = overallLevel(totalXp(before));
    const overallAfter = overallLevel(totalXp(after));
    if (overallAfter.level > overallBefore.level) {
      gains.push({ scope: 'overall', name: 'Overall', level: overallAfter.level, rank: overallAfter.rank, isNewRank: overallAfter.rank !== overallBefore.rank });
    }
    const xpBefore = xpByArea(before);
    const xpAfter = xpByArea(after);
    AREAS.forEach((area) => {
      const levelBefore = areaLevel(xpBefore[area.id]);
      const levelAfter = areaLevel(xpAfter[area.id]);
      if (levelAfter.level > levelBefore.level) {
        gains.push({ scope: area.id, name: area.name, level: levelAfter.level, rank: levelAfter.rank, isNewRank: levelAfter.rank !== levelBefore.rank });
      }
    });
    return gains;
  }

  Forge.encouragement = Object.freeze({ greetingFor, messageFor, levelUps, plural });
})(typeof window !== 'undefined' ? window : globalThis);
