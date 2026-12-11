/* Forge — Today: energy check-in, this week's quests, status. */
(function (root) {
  'use strict';
  const Forge = (root.Forge = root.Forge || {});
  const { el } = Forge.dom;
  const { panel, pips, areaName, button, emptyNote } = Forge.components;
  const { ENERGY_LEVELS, SIZES, BUILD_PASSES, LIMITS } = Forge.constants;

  const NO_CHECKIN_GUIDANCE = 'Check in first. The suggested size of each quest follows the day you actually had.';

  function energyPanel(ctx) {
    const day = Forge.state.getDay(ctx.state, ctx.todayKey);
    const current = ENERGY_LEVELS.find((level) => level.id === day.energy);
    const options = ENERGY_LEVELS.map((level) =>
      el('button', {
        type: 'button',
        class: 'energy__option',
        'aria-pressed': String(day.energy === level.id),
        dataset: { energy: level.id, focusId: `energy-${level.id}` },
        onClick: () => ctx.dispatch((state) => Forge.state.setEnergy(state, ctx.todayKey, level.id)),
      }, [el('span', { class: 'energy__label', text: level.label }), el('span', { class: 'energy__hint', text: level.hint })]));
    return panel('How is your energy today?', [
      el('div', { class: 'energy__options', role: 'group', 'aria-label': 'Energy level' }, options),
      el('p', { class: 'energy__guidance', text: current ? current.guidance : NO_CHECKIN_GUIDANCE }),
    ], { class: 'energy', aside: 'Step 1' });
  }

  function sizeButton(ctx, quest, size, isSuggested, noteInput) {
    const option = quest.sizes[size.id];
    return el('button', {
      type: 'button',
      class: 'size',
      'aria-label': `${quest.title}, ${size.name.toLowerCase()}${isSuggested ? ' (suggested)' : ''}: ${option.label}, ${option.xp} XP`,
      dataset: { suggested: String(isSuggested), focusId: `quest-${quest.id}` },
      onClick: () => ctx.dispatch(
        (state) => Forge.state.completeQuest(state, ctx.todayKey, quest.id, size.id, noteInput ? noteInput.value : '', new Date().toISOString()),
        `Logged: ${quest.title}, +${option.xp} XP`,
      ),
    }, [
      el('span', { class: 'size__name', text: isSuggested ? `${size.name} · suggested` : size.name }),
      el('span', { class: 'size__label', text: option.label }),
      el('span', { class: 'size__xp', text: `+${option.xp} XP` }),
    ]);
  }

  function openQuestBody(ctx, quest, suggested) {
    const noteInput = quest.notePrompt
      ? el('input', { class: 'input quest__note', id: `note-${quest.id}`, type: 'text', maxlength: LIMITS.TEXT_LONG, placeholder: quest.notePrompt, 'aria-label': `${quest.title}: ${quest.notePrompt}`, autocomplete: 'off', dataset: { draft: `note-${quest.id}` } })
      : null;
    return el('div', { class: 'quest__body' }, [
      noteInput,
      el('div', { class: 'quest__sizes' }, SIZES.map((size) => sizeButton(ctx, quest, size, size.id === suggested, noteInput))),
    ]);
  }

  function doneQuestBody(ctx, quest, completion) {
    const size = SIZES.find((item) => item.id === completion.size);
    return el('div', { class: 'quest__body quest__body--done' }, [
      el('p', { class: 'quest__done' }, [
        el('span', { class: 'quest__done-mark', 'aria-hidden': 'true', text: '✓' }),
        `Done today at ${size ? size.name.toLowerCase() : completion.size} · +${completion.xp} XP`,
      ]),
      completion.note ? el('p', { class: 'quest__done-note', text: completion.note }) : null,
      button('Undo', {
        class: 'btn btn--quiet',
        dataset: { focusId: `quest-${quest.id}` },
        'aria-label': `Undo ${quest.title}`,
        onClick: () => ctx.dispatch((state) => Forge.state.undoQuest(state, ctx.todayKey, quest.id), `Removed: ${quest.title}`),
      }),
    ]);
  }

  function questCard(ctx, quest, suggested) {
    const progress = Forge.stats.weekProgress(ctx.state, quest, ctx.todayKey);
    const isDoneToday = Boolean(progress.todayCompletion);
    const dataset = { area: quest.area, done: String(isDoneToday), met: String(progress.isTargetMet) };
    if (isDoneToday) dataset.freshKey = `done-${quest.id}`;
    return el('article', { class: 'quest', dataset }, [
      el('header', { class: 'quest__head' }, [
        el('div', {}, [
          el('p', { class: 'tag', text: areaName(quest.area) }),
          el('h3', { class: 'quest__title', text: quest.title }),
        ]),
        pips(progress.done, progress.target),
      ]),
      el('p', { class: 'quest__why' }, [el('span', { class: 'quest__why-label', text: 'Why' }), quest.why]),
      isDoneToday ? doneQuestBody(ctx, quest, progress.todayCompletion) : openQuestBody(ctx, quest, suggested),
    ]);
  }

  function questsPanel(ctx) {
    const day = Forge.state.getDay(ctx.state, ctx.todayKey);
    const suggested = Forge.quests.suggestedSize(day.energy);
    const active = ctx.state.quests.filter((quest) => quest.enabled);
    const body = active.length
      ? active.map((quest) => questCard(ctx, quest, suggested))
      : [emptyNote('No quests are switched on. Choose the ones you want in Setup.')];
    return panel('This week\'s quests', [
      el('p', { class: 'panel__lede', text: 'Pick what fits today. Nothing here is owed: a missed session is dropped, not carried.' }),
      el('div', { class: 'quest-list' }, body),
    ], { class: 'quests', aside: 'Step 2' });
  }

  function statusPanel(ctx) {
    const week = Forge.stats.weekSummary(ctx.state, ctx.todayKey);
    const targetsMet = week.quests.filter((item) => item.isTargetMet).length;
    return panel('Your week', [
      el('dl', { class: 'readout readout--wide' }, [
        el('div', {}, [el('dt', { text: 'XP today' }), el('dd', { text: String(Forge.stats.dayXp(ctx.state, ctx.todayKey)) })]),
        el('div', {}, [el('dt', { text: 'XP this week' }), el('dd', { text: String(week.xp) })]),
        el('div', {}, [el('dt', { text: 'Targets met' }), el('dd', { text: `${targetsMet}/${week.quests.length}` })]),
      ]),
    ], { class: 'status' });
  }

  function passItem(ctx, pass, index) {
    const isDone = ctx.state.focus.passesDone[index];
    const checkbox = el('input', {
      type: 'checkbox',
      class: 'pass__check',
      id: `pass-${index}`,
      checked: isDone,
      dataset: { focusId: `pass-${index}` },
      onChange: (event) => ctx.dispatch((state) => Forge.state.setPassDone(state, index, event.target.checked)),
    });
    return el('li', { class: 'pass', dataset: { done: String(isDone) } }, [
      el('label', { class: 'pass__label' }, [
        checkbox,
        el('span', {}, [el('span', { class: 'pass__title', text: `Pass ${index + 1}. ${pass.title}` }), el('span', { class: 'pass__detail', text: pass.detail })]),
      ]),
    ]);
  }

  function focusPanel(ctx) {
    const { buildProject, businessExperiment } = ctx.state.focus;
    return panel('Current build', [
      el('p', { class: 'focus__project', text: buildProject || 'No project chosen yet. Name one in Setup.' }),
      el('ol', { class: 'pass-list' }, BUILD_PASSES.map((pass, index) => passItem(ctx, pass, index))),
      businessExperiment
        ? el('p', { class: 'focus__experiment' }, [el('span', { class: 'tag', text: 'Business experiment' }), businessExperiment])
        : null,
    ], { class: 'focus', area: 'craft' });
  }

  function renderToday(ctx) {
    return el('div', { class: 'today-view' }, [
      Forge.views.hero(ctx),
      el('div', { class: 'today' }, [
        el('div', { class: 'today__main' }, [energyPanel(ctx), questsPanel(ctx)]),
        el('aside', { class: 'today__side', 'aria-label': 'Your week and current build' }, [statusPanel(ctx), focusPanel(ctx)]),
      ]),
    ]);
  }

  Forge.views = Forge.views || {};
  Forge.views.today = renderToday;
})(window);
