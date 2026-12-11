/* Forge — the starting quest catalogue and custom-quest rules. */
(function (root) {
  'use strict';
  const Forge = (root.Forge = root.Forge || {});
  const { AREA_IDS, ENERGY_LEVELS, XP, LIMITS, ID_PATTERN } = Forge.constants;
  const { cleanText, isIntegerInRange, clamp } = Forge.util;

  function quest(id, area, title, weeklyTarget, enabled, why, notePrompt, sizes) {
    return {
      id,
      area,
      title,
      weeklyTarget,
      enabled,
      custom: false,
      why,
      notePrompt,
      sizes: {
        min: { label: sizes[0][0], xp: sizes[0][1] },
        standard: { label: sizes[1][0], xp: sizes[1][1] },
        stretch: { label: sizes[2][0], xp: sizes[2][1] },
      },
    };
  }

  /* The four switched on by default match the weekly starting points in the toolkit notes. */
  function createDefaultQuests() {
    return [
      quest('family-touchpoint', 'family', 'Family touchpoint', 2, true,
        'You want to be the father and husband who is there. From a distance that means small, regular contact rather than big occasional gestures.',
        'One meaningful moment (optional)',
        [['Send a voice note or message home', 10], ['15-minute call with your wife or the children', 20], ['Longer call with one-to-one time for each child', 35]]),
      quest('build-session', 'craft', 'Build session', 2, true,
        'You learn by interacting, not memorising. Hands-on time is your fast channel, and three or four passes at a system is how you come to see how it works.',
        'What did you build, test or figure out? (optional)',
        [['Up to 5 minutes: write down where to resume', 10], ['25 minutes hands-on with your project', 25], ['45 minutes, ending with a tangible result', 45]]),
      quest('confidence-action', 'confidence', 'Confidence action', 1, true,
        'Composure with people is a skill built by small reps, not a personality you lack. One deliberate action a week is enough to move it.',
        'What you did and how it went (optional)',
        [['Ask one thoughtful question in an ordinary setting', 15], ['Explain a finding to someone receptive', 30], ['Join a group or meetup and contribute once', 50]]),
      quest('money-action', 'wealth', 'Money action', 1, true,
        'A safety net is built from knowing your numbers. One clear figure or decision a week compounds faster than occasional big efforts.',
        'The figure, decision or problem (optional)',
        [['Clarify one figure', 10], ['10 minutes on this week\'s money review', 20], ['Make one decision and write it down', 30]]),
      quest('sleep-anchor', 'health', 'Sleep anchor', 5, false,
        'Sleep is where your brain files what you learned and refills your drive. A steady bedtime is the cheapest fix for feeling drained.',
        '',
        [['In bed within 30 minutes of your chosen bedtime', 5], ['In bed by your chosen bedtime', 10], ['Bedtime kept, with no screens for the last 30 minutes', 15]]),
      quest('move', 'health', 'Move', 3, false,
        'Movement raises energy and mood the same day. It gives back more than it costs.',
        '',
        [['5-minute walk or stretch', 5], ['20 minutes of movement', 15], ['40 minutes or a full workout', 25]]),
      quest('daylight', 'health', 'Daylight', 3, false,
        'UK winters are dark. Daylight early in the day sets your body clock and lifts mood.',
        '',
        [['Step outside for 5 minutes', 5], ['15 minutes outside before noon', 10], ['30-minute walk in daylight', 15]]),
      quest('teach-back', 'craft', 'Teach-back', 1, false,
        'Explaining something back, a day or two later, is what moves it into long-term memory. It closes the gap between understanding and retaining.',
        'Your explanation, in your own words (optional)',
        [['One sentence: what did I figure out?', 10], ['A two-minute explanation aloud, then check it', 20], ['Teach it to someone or write it up', 35]]),
      quest('attempt-first', 'craft', 'Attempt first, then AI', 2, false,
        'AI should be your assistant, not your brain. Trying first keeps you engaged, and asking for a hint rather than an answer keeps the thinking yours.',
        '',
        [['State your hypothesis before asking AI', 5], ['Try one problem yourself, then ask AI for one hint', 15], ['Solve it unaided, then use AI only to check', 25]]),
      quest('business-experiment', 'wealth', 'Business experiment', 1, false,
        'A business starts as one small tested bet. Planned for month two onward: one experiment at a time, finished, beats five ideas.',
        'What you learned (optional)',
        [['Write down one problem you have seen repeatedly', 10], ['25 minutes on your current experiment', 25], ['Have one conversation that tests whether the problem matters', 45]]),
    ];
  }

  function findQuest(quests, questId) {
    return quests.find((item) => item.id === questId) || null;
  }

  /* The size that fits an energy level; standard when no check-in has been made. */
  function suggestedSize(energyId) {
    const level = ENERGY_LEVELS.find((item) => item.id === energyId);
    return level ? level.size : 'standard';
  }

  function validateCustomQuest(input) {
    const title = cleanText(input && input.title, LIMITS.TEXT_SHORT);
    const why = cleanText(input && input.why, LIMITS.TEXT_LONG);
    const weeklyTarget = Number(input && input.weeklyTarget);
    const xp = Number(input && input.xp);
    if (!title) return { ok: false, error: 'Give the quest a name.' };
    if (!AREA_IDS.includes(input.area)) return { ok: false, error: 'Choose an area for the quest.' };
    if (!why) return { ok: false, error: 'Write why this quest is worth doing. You should not follow a rule without a reason.' };
    if (!isIntegerInRange(weeklyTarget, LIMITS.MIN_WEEKLY_TARGET, LIMITS.MAX_WEEKLY_TARGET)) {
      return { ok: false, error: `Times per week must be between ${LIMITS.MIN_WEEKLY_TARGET} and ${LIMITS.MAX_WEEKLY_TARGET}.` };
    }
    if (!isIntegerInRange(xp, XP.MIN, XP.MAX)) {
      return { ok: false, error: `XP must be a whole number between ${XP.MIN} and ${XP.MAX}.` };
    }
    return { ok: true, value: { title, area: input.area, why, weeklyTarget, xp } };
  }

  function buildCustomQuest(value, id) {
    if (!ID_PATTERN.test(id)) throw new Error('Quest id is not valid.');
    return {
      id,
      area: value.area,
      title: value.title,
      weeklyTarget: value.weeklyTarget,
      enabled: true,
      custom: true,
      why: value.why,
      notePrompt: 'A note (optional)',
      sizes: {
        min: { label: 'Smallest version: five minutes or less', xp: clamp(Math.round(value.xp * XP.MIN_SIZE_FACTOR), XP.MIN, XP.MAX) },
        standard: { label: value.title, xp: value.xp },
        stretch: { label: 'Go further than planned', xp: clamp(Math.round(value.xp * XP.STRETCH_SIZE_FACTOR), XP.MIN, XP.MAX) },
      },
    };
  }

  Forge.quests = Object.freeze({ createDefaultQuests, findQuest, suggestedSize, validateCustomQuest, buildCustomQuest });
})(typeof window !== 'undefined' ? window : globalThis);
