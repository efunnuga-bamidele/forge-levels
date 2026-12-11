/* Forge — Review: the week's numbers, six prompts, and past reviews. */
(function (root) {
  'use strict';
  const Forge = (root.Forge = root.Forge || {});
  const { el, readForm } = Forge.dom;
  const { panel, field, textArea, pips, areaName, emptyNote } = Forge.components;
  const { REVIEW_PROMPTS, ENERGY_LEVELS, AREAS, XP, LIMITS } = Forge.constants;

  const REVIEW_XP = XP.WEEKLY_REVIEW_PER_AREA * AREAS.length;

  function numbersPanel(week) {
    const energy = ENERGY_LEVELS.map((level) => `${level.label} ${week.energyCounts[level.id]}`).join(' · ');
    const rows = week.quests.map((item) =>
      el('li', { class: 'tally', dataset: { area: item.quest.area, met: String(item.isTargetMet) } }, [
        el('span', { class: 'tally__name' }, [el('span', { class: 'tag', text: areaName(item.quest.area) }), item.quest.title]),
        pips(item.done, item.target),
      ]));
    return panel('This week in numbers', [
      el('dl', { class: 'readout readout--wide' }, [
        el('div', {}, [el('dt', { text: 'Days shown up' }), el('dd', { text: `${week.daysShownUp}/${week.daysElapsed}` })]),
        el('div', {}, [el('dt', { text: 'XP earned' }), el('dd', { text: String(week.xp) })]),
        el('div', {}, [el('dt', { text: 'Evidence entries' }), el('dd', { text: String(week.evidenceCount) })]),
      ]),
      el('p', { class: 'review__energy' }, [el('span', { class: 'tag', text: 'Energy check-ins' }), energy]),
      rows.length ? el('ul', { class: 'tally-list' }, rows) : emptyNote('No quests are switched on.'),
    ], { aside: `Week of ${Forge.dates.formatShort(week.weekKey)}` });
  }

  function reviewForm(ctx, week) {
    const saved = week.review ? week.review.answers : {};
    const form = el('form', {
      class: 'form',
      onSubmit: (event) => {
        event.preventDefault();
        ctx.dispatch(
          (state) => Forge.state.saveReview(state, ctx.todayKey, readForm(event.currentTarget)),
          week.review ? 'Review updated' : `Review saved, +${REVIEW_XP} XP`,
          { settledForm: event.currentTarget },
        );
      },
    }, [
      ...REVIEW_PROMPTS.map((prompt) => field(prompt.label, textArea(prompt.id, saved[prompt.id], { rows: 2, maxlength: LIMITS.TEXT_LONG }))),
      el('button', {
        type: 'submit',
        class: 'btn btn--primary',
        dataset: { focusId: 'review-save' },
        text: week.review ? 'Update this week\'s review' : `Save review · +${REVIEW_XP} XP`,
      }),
    ]);
    return panel('15-minute review', [
      el('p', { class: 'panel__lede', text: 'You decide next week, not the app. If the plan felt too heavy twice in a row, shrink it: one family touchpoint, one build session, a five-minute review.' }),
      form,
    ], { aside: week.review ? 'Saved for this week' : 'Not yet done this week' });
  }

  function pastReview(review) {
    const lines = REVIEW_PROMPTS.filter((prompt) => review.answers[prompt.id]).map((prompt) =>
      el('div', { class: 'record__line' }, [el('dt', { text: prompt.label }), el('dd', { text: review.answers[prompt.id] })]));
    return el('li', { class: 'record' }, [
      el('p', { class: 'record__date', text: `Week of ${Forge.dates.formatLong(review.weekKey)}` }),
      el('dl', { class: 'record__body' }, lines),
    ]);
  }

  function pastPanel(ctx, week) {
    const past = ctx.state.reviews.filter((review) => review.weekKey !== week.weekKey);
    return panel('Earlier reviews', [
      past.length ? el('ul', { class: 'record-list' }, past.map(pastReview)) : emptyNote('Earlier weeks will appear here.'),
    ]);
  }

  function renderReview(ctx) {
    const week = Forge.stats.weekSummary(ctx.state, ctx.todayKey);
    return el('div', { class: 'split' }, [
      el('div', { class: 'split__narrow' }, [numbersPanel(week), pastPanel(ctx, week)]),
      el('div', { class: 'split__wide' }, [reviewForm(ctx, week)]),
    ]);
  }

  Forge.views = Forge.views || {};
  Forge.views.review = renderReview;
})(window);
