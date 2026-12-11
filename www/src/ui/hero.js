/* Forge — the Today banner: a greeting, one encouraging line, where you stand, and the week so far. */
(function (root) {
  'use strict';
  const Forge = (root.Forge = root.Forge || {});
  const { el } = Forge.dom;
  const { gauge } = Forge.components;

  function weekStrip(ctx) {
    const days = Forge.stats.weekDays(ctx.state, ctx.todayKey);
    const shownUp = days.filter((day) => day.showedUp).length;
    return el('div', { class: 'week' }, [
      el('p', { class: 'week__label', text: 'This week' }),
      el('ol', { class: 'week__days', role: 'img', 'aria-label': `Shown up on ${Forge.encouragement.plural(shownUp, 'day')} this week` },
        days.map((day) => el('li', {
          class: 'week__day',
          dataset: { shown: String(day.showedUp), today: String(day.isToday), future: String(day.isFuture) },
        }, [
          el('span', { class: 'week__mark' }),
          el('span', { class: 'week__name', text: Forge.dates.formatWeekday(day.dateKey).slice(0, 1) }),
        ]))),
    ]);
  }

  function levelBar(overall) {
    const fill = el('span', { class: 'level-bar__fill' });
    fill.style.setProperty('--ratio', String(Math.max(0, Math.min(1, overall.ratio))));
    return el('div', { class: 'level-bar' }, [
      el('div', { class: 'level-bar__track', role: 'img', 'aria-label': `${overall.intoLevel} of ${overall.span} XP towards level ${overall.level + 1}` }, [fill]),
      el('p', { class: 'level-bar__caption' }, [
        el('span', { text: `Level ${overall.level}` }),
        el('span', { text: `${overall.toNext} XP to level ${overall.level + 1}` }),
      ]),
    ]);
  }

  function renderHero(ctx) {
    const overall = Forge.levels.overallLevel(Forge.stats.totalXp(ctx.state));
    const message = Forge.encouragement.messageFor(ctx.state, ctx.todayKey);
    const greeting = Forge.encouragement.greetingFor(new Date().getHours(), ctx.state.profile.name);
    return el('section', { class: 'hero', 'aria-labelledby': 'hero-headline' }, [
      el('div', { class: 'hero__words' }, [
        el('p', { class: 'hero__greeting', text: greeting }),
        el('h1', { class: 'hero__headline', id: 'hero-headline', text: message.headline }),
        el('p', { class: 'hero__detail', text: message.detail }),
        levelBar(overall),
      ]),
      el('div', { class: 'hero__standing' }, [
        gauge(overall, 'Overall'),
        weekStrip(ctx),
      ]),
    ]);
  }

  Forge.views = Forge.views || {};
  Forge.views.hero = renderHero;
})(window);
