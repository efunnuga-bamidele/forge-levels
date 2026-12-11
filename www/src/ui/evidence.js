/* Forge — Evidence: a written record to weigh against impostor feelings. */
(function (root) {
  'use strict';
  const Forge = (root.Forge = root.Forge || {});
  const { el, readForm } = Forge.dom;
  const { panel, field, textArea, confirmButton, emptyNote, areaName } = Forge.components;
  const { EVIDENCE_PROMPTS, XP, LIMITS } = Forge.constants;

  function entryForm(ctx) {
    const form = el('form', {
      class: 'form',
      onSubmit: (event) => {
        event.preventDefault();
        ctx.dispatch(
          (state) => Forge.state.addEvidence(state, ctx.todayKey, readForm(event.currentTarget), ctx.newId('ev')),
          `Evidence saved, +${XP.EVIDENCE_ENTRY} XP`,
          { settledForm: event.currentTarget },
        );
      },
    }, [
      ...EVIDENCE_PROMPTS.map((prompt) => field(prompt.label, textArea(prompt.id, '', { rows: 2, maxlength: LIMITS.TEXT_LONG }))),
      el('button', { type: 'submit', class: 'btn btn--primary', text: `Save entry · +${XP.EVIDENCE_ENTRY} XP`, dataset: { focusId: 'evidence-save' } }),
    ]);
    return panel('Add an entry', [
      el('p', { class: 'panel__lede', text: 'For a useful experiment or a work problem you solved. Three short lines. Impostor feelings ignore evidence, so keep it where you can read it back.' }),
      form,
    ], { area: 'confidence' });
  }

  function entryCard(ctx, entry) {
    const lines = EVIDENCE_PROMPTS.filter((prompt) => entry[prompt.id]).map((prompt) =>
      el('div', { class: 'record__line' }, [el('dt', { text: prompt.label }), el('dd', { text: entry[prompt.id] })]));
    return el('li', { class: 'record', dataset: { area: 'confidence', freshKey: `evidence-${entry.id}` } }, [
      el('p', { class: 'record__date', text: Forge.dates.formatLong(entry.dateKey) }),
      el('dl', { class: 'record__body' }, lines),
      confirmButton('Remove', 'Tap again to remove', () => ctx.dispatch(
        (state) => Forge.state.removeEvidence(state, entry.id),
        'Entry removed',
      ), { class: 'btn btn--quiet', 'aria-label': `Remove the entry from ${Forge.dates.formatLong(entry.dateKey)}` }),
    ]);
  }

  function entriesPanel(ctx) {
    const entries = ctx.state.evidence;
    return panel('Evidence file', [
      entries.length
        ? el('ul', { class: 'record-list' }, entries.map((entry) => entryCard(ctx, entry)))
        : emptyNote('Nothing yet. Your first entry can be something small that worked today.'),
    ], { aside: entries.length ? `${Forge.encouragement.plural(entries.length, 'piece')} of proof` : 'Empty for now' });
  }

  function notesPanel(ctx) {
    const notes = Forge.stats.recentNotes(ctx.state);
    return panel('Notes from your quests', [
      notes.length
        ? el('ul', { class: 'record-list' }, notes.map((note) =>
          el('li', { class: 'record', dataset: { area: note.area } }, [
            el('p', { class: 'record__date', text: `${Forge.dates.formatShort(note.dateKey)} · ${note.title || areaName(note.area)}` }),
            el('p', { class: 'record__note', text: note.note }),
          ])))
        : emptyNote('Notes you add when logging a quest collect here.'),
    ], { aside: 'Most recent first' });
  }

  function renderEvidence(ctx) {
    return el('div', { class: 'split' }, [
      el('div', { class: 'split__narrow' }, [entryForm(ctx)]),
      el('div', { class: 'split__wide' }, [entriesPanel(ctx), notesPanel(ctx)]),
    ]);
  }

  Forge.views = Forge.views || {};
  Forge.views.evidence = renderEvidence;
})(window);
