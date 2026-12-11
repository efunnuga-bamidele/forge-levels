/* Forge — XP to level and rank. */
(function (root) {
  'use strict';
  const Forge = (root.Forge = root.Forge || {});
  const { XP, RANKS } = Forge.constants;

  /* Total XP needed to reach `level`. Level 1 starts at zero. */
  function xpToReach(level, base) {
    return Math.round(base * Math.pow(level - 1, XP.GROWTH));
  }

  function rankFor(level) {
    return RANKS.reduce((current, rank) => (level >= rank.minLevel ? rank : current), RANKS[0]).title;
  }

  /* The next rank above `level`, or null at the top. */
  function nextRank(level) {
    return RANKS.find((rank) => rank.minLevel > level) || null;
  }

  function levelInfo(xp, base) {
    const safeXp = Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0));
    let level = 1;
    while (xpToReach(level + 1, base) <= safeXp) level += 1;
    const floor = xpToReach(level, base);
    const span = xpToReach(level + 1, base) - floor;
    return Object.freeze({
      level,
      xp: safeXp,
      intoLevel: safeXp - floor,
      span,
      toNext: span - (safeXp - floor),
      ratio: (safeXp - floor) / span,
      rank: rankFor(level),
    });
  }

  function areaLevel(xp) {
    return levelInfo(xp, XP.AREA_BASE);
  }

  function overallLevel(xp) {
    return levelInfo(xp, XP.OVERALL_BASE);
  }

  Forge.levels = Object.freeze({ xpToReach, rankFor, nextRank, levelInfo, areaLevel, overallLevel });
})(typeof window !== 'undefined' ? window : globalThis);
