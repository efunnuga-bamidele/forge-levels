/* Forge — Progress: level per area and the last two weeks. */
(function (root) {
  'use strict';
  const Forge = (root.Forge = root.Forge || {});
  const { el } = Forge.dom;
  const { panel, gauge } = Forge.components;
  const { AREAS, ENERGY_LEVELS, LIMITS } = Forge.constants;

  function areasPanel(ctx) {
    const xp = Forge.stats.xpByArea(ctx.state);
    const cards = AREAS.map((area) =>
      el('li', { class: 'area-card', dataset: { area: area.id } }, [
        gauge(Forge.levels.areaLevel(xp[area.id]), area.name, area.id),
        el('p', { class: 'area-card__purpose', text: area.purpose }),
      ]));
    return panel('Where you stand', [el('ul', { class: 'area-grid' }, cards)], { aside: `${Forge.stats.totalXp(ctx.state)} XP in total` });
  }

  function totalsPanel(ctx) {
    const totals = Forge.stats.totals(ctx.state);
    const overall = Forge.levels.overallLevel(Forge.stats.totalXp(ctx.state));
    const next = Forge.levels.nextRank(overall.level);
    const items = [
      [totals.daysShownUp, 'days shown up'],
      [totals.questsLogged, 'quests logged'],
      [totals.evidenceEntries, 'pieces of proof'],
      [totals.reviews, 'weekly reviews'],
    ];
    return panel('Since you started', [
      el('ul', { class: 'totals' }, items.map(([value, label]) =>
        el('li', { class: 'totals__item' }, [el('span', { class: 'totals__value', text: String(value) }), el('span', { class: 'totals__label', text: label })]))),
      next
        ? el('p', { class: 'next-rank' }, ['Your rank: ', el('strong', { text: overall.rank }), '. Next: ', el('strong', { text: next.title }), ` at level ${next.minLevel}.`])
        : el('p', { class: 'next-rank' }, ['You hold the highest rank: ', el('strong', { text: overall.rank }), '.']),
    ], { aside: 'None of this can be taken back' });
  }

  function energyLabel(energyId) {
    const level = ENERGY_LEVELS.find((item) => item.id === energyId);
    return level ? level.label : 'No check-in';
  }

  function dayCell(day, todayKey) {
    const description = `${Forge.dates.formatLong(day.dateKey)}: ${day.xp} XP, energy ${energyLabel(day.energy).toLowerCase()}`;
    return el('li', {
      class: 'day',
      title: description,
      'aria-label': description,
      dataset: { intensity: String(day.intensity), energy: day.energy || 'none', today: String(day.dateKey === todayKey) },
    }, [
      el('span', { class: 'day__weekday', 'aria-hidden': 'true', text: Forge.dates.formatWeekday(day.dateKey) }),
      el('span', { class: 'day__cell', 'aria-hidden': 'true', text: day.xp ? String(day.xp) : '' }),
      el('span', { class: 'day__energy', 'aria-hidden': 'true', text: day.energy ? energyLabel(day.energy) : '·' }),
    ]);
  }

  function historyPanel(ctx) {
    const days = Forge.stats.history(ctx.state, ctx.todayKey, LIMITS.HISTORY_DAYS);
    const shownUp = days.filter((day) => day.showedUp).length;
    return panel(`Last ${LIMITS.HISTORY_DAYS} days`, [
      el('p', { class: 'panel__lede', text: 'Each cell is a day: the number is XP earned, the word below is your energy. Empty days are rest, not failure.' }),
      el('ol', { class: 'day-strip' }, days.map((day) => dayCell(day, ctx.todayKey))),
    ], { aside: `Shown up on ${shownUp} of ${days.length}` });
  }

  function renderProgress(ctx) {
    return el('div', { class: 'stack' }, [totalsPanel(ctx), areasPanel(ctx), historyPanel(ctx)]);
  }

  Forge.views = Forge.views || {};
  Forge.views.progress = renderProgress;
})(window);
