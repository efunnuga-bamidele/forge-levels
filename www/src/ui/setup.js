/* Forge — Setup: your details, which quests are on, custom quests, and backups. */
(function (root) {
  'use strict';
  const Forge = (root.Forge = root.Forge || {});
  const { el, clear, readForm } = Forge.dom;
  const { panel, field, textInput, textArea, button, confirmButton, areaName } = Forge.components;
  const { AREAS, LIMITS, XP } = Forge.constants;

  const DEFAULT_CUSTOM_XP = 20;
  const DEFAULT_CUSTOM_TARGET = 1;
  const BACKUP_FILE_PREFIX = 'forge-backup';
  const LOCAL_DATA_NOTE = 'Everything is stored in this browser on this computer and is sent nowhere. Download a backup now and then; clearing the browser\'s site data would erase it.';
  const SYNCED_DATA_NOTE = 'Your entries are saved on this device and to your own private row in your sync account, so your phone and laptop show the same data. A backup file is still worth keeping.';

  function detailsPanel(ctx) {
    const form = el('form', {
      class: 'form',
      onSubmit: (event) => {
        event.preventDefault();
        const values = readForm(event.currentTarget);
        ctx.dispatch((state) => Forge.state.updateFocus(Forge.state.updateProfile(state, values), values), 'Details saved', { settledForm: event.currentTarget });
      },
    }, [
      field('Your name', textInput('name', ctx.state.profile.name, { maxlength: LIMITS.TEXT_SHORT })),
      field('Current build project', textInput('buildProject', ctx.state.focus.buildProject, { maxlength: LIMITS.TEXT_SHORT })),
      field('Business experiment (leave empty until month two)', textInput('businessExperiment', ctx.state.focus.businessExperiment, { maxlength: LIMITS.TEXT_SHORT })),
      el('button', { type: 'submit', class: 'btn btn--primary', text: 'Save details', dataset: { focusId: 'details-save' } }),
    ]);
    return panel('Your details', [form]);
  }

  function questRow(ctx, quest) {
    const toggle = el('input', {
      type: 'checkbox',
      class: 'switch__input',
      id: `toggle-${quest.id}`,
      checked: quest.enabled,
      dataset: { focusId: `toggle-${quest.id}` },
      onChange: (event) => ctx.dispatch(
        (state) => Forge.state.setQuestEnabled(state, quest.id, event.target.checked),
        `${quest.title} switched ${event.target.checked ? 'on' : 'off'}`,
      ),
    });
    return el('li', { class: 'quest-row', dataset: { area: quest.area, enabled: String(quest.enabled) } }, [
      el('label', { class: 'switch' }, [
        toggle,
        el('span', { class: 'switch__body' }, [
          el('span', { class: 'quest-row__title' }, [quest.title, el('span', { class: 'tag', text: `${areaName(quest.area)} · ${quest.weeklyTarget}× a week` })]),
          el('span', { class: 'quest-row__why', text: quest.why }),
        ]),
      ]),
      quest.custom
        ? confirmButton('Remove', 'Tap again to remove', () => ctx.dispatch(
          (state) => Forge.state.removeCustomQuest(state, quest.id),
          `${quest.title} removed. XP you earned from it is kept.`,
        ), { class: 'btn btn--quiet', 'aria-label': `Remove ${quest.title}` })
        : null,
    ]);
  }

  function questsPanel(ctx) {
    const activeCount = ctx.state.quests.filter((quest) => quest.enabled).length;
    return panel('Quests', [
      el('p', { class: 'panel__lede', text: 'Four are on to begin with. Add more only when the week feels light; switch any off when it feels heavy. Each one states its reason so you can judge it for yourself.' }),
      el('ul', { class: 'quest-rows' }, ctx.state.quests.map((quest) => questRow(ctx, quest))),
    ], { aside: `${activeCount} switched on` });
  }

  function customPanel(ctx) {
    const areaSelect = el('select', { class: 'input', name: 'area', dataset: { draft: 'area' } }, AREAS.map((area) => el('option', { value: area.id, text: area.name })));
    const form = el('form', {
      class: 'form',
      onSubmit: (event) => {
        event.preventDefault();
        const values = readForm(event.currentTarget);
        ctx.dispatch((state) => Forge.state.addCustomQuest(state, values, ctx.newId('custom')), `Added: ${values.title}`, { settledForm: event.currentTarget });
      },
    }, [
      field('Quest name', textInput('title', '', { maxlength: LIMITS.TEXT_SHORT, required: true })),
      field('Area', areaSelect),
      field('Why is it worth doing?', textArea('why', '', { rows: 2, maxlength: LIMITS.TEXT_LONG, required: true })),
      el('div', { class: 'form__pair' }, [
        field('Times a week', el('input', { class: 'input', type: 'number', inputmode: 'numeric', name: 'weeklyTarget', dataset: { draft: 'weeklyTarget' }, min: LIMITS.MIN_WEEKLY_TARGET, max: LIMITS.MAX_WEEKLY_TARGET, value: DEFAULT_CUSTOM_TARGET, required: true })),
        field('XP at standard size', el('input', { class: 'input', type: 'number', inputmode: 'numeric', name: 'xp', dataset: { draft: 'xp' }, min: XP.MIN, max: XP.MAX, value: DEFAULT_CUSTOM_XP, required: true })),
      ]),
      el('button', { type: 'submit', class: 'btn btn--primary', text: 'Add quest', dataset: { focusId: 'custom-add' } }),
    ]);
    return panel('Add your own quest', [form]);
  }

  async function downloadBackup(ctx, label) {
    const fileName = `${BACKUP_FILE_PREFIX}-${label || ctx.todayKey}.json`;
    const result = await Forge.files.saveText(fileName, Forge.storage.exportJson(ctx.state));
    ctx.notify(result.ok ? 'Backup saved' : result.error, result.ok ? 'info' : 'error');
    return result.ok;
  }

  /* Shows an in-page question before replacing everything; browsers' own dialogs are not
     available when Forge runs as a published page. */
  function askToRestore(ctx, prompt, fileName, backupState) {
    const dismiss = () => clear(prompt);
    clear(prompt).append(
      el('p', { class: 'restore__question', text: `Replace everything in Forge with "${fileName}"? You will be offered a copy of your current entries first.` }),
      el('div', { class: 'actions' }, [
        button('Replace my data', {
          class: 'btn btn--primary',
          dataset: { focusId: 'restore-confirm' },
          onClick: async () => {
            await downloadBackup(ctx, `before-restore-${ctx.todayKey}`);
            ctx.dispatch(() => backupState, 'Backup restored', { isQuiet: true });
          },
        }),
        button('Cancel', { onClick: dismiss }),
      ]),
    );
    prompt.querySelector('button').focus();
  }

  function readBackupFile(ctx, prompt, file) {
    if (!file) return;
    if (file.size > LIMITS.MAX_IMPORT_BYTES) {
      ctx.notify('That file is too large to be a Forge backup.', 'error');
      return;
    }
    file.text().then((text) => {
      const result = Forge.storage.importJson(text);
      if (result.ok) askToRestore(ctx, prompt, file.name, result.state);
      else ctx.notify(`Could not restore: ${result.error}`, 'error');
    }).catch(() => ctx.notify('Could not read that file.', 'error'));
  }

  function dataPanel(ctx) {
    const latestSetAside = ctx.setAside[ctx.setAside.length - 1] || null;
    const prompt = el('div', { class: 'restore', 'aria-live': 'polite' });
    const fileInput = el('input', {
      type: 'file',
      id: 'backup-file',
      accept: 'application/json,.json',
      class: 'visually-hidden',
      tabindex: '-1',
      'aria-hidden': 'true',
      onChange: (event) => {
        readBackupFile(ctx, prompt, event.target.files[0]);
        event.target.value = '';
      },
    });
    return panel('Your data', [
      el('p', { class: 'panel__lede', text: ctx.isSynced ? SYNCED_DATA_NOTE : LOCAL_DATA_NOTE }),
      el('div', { class: 'actions' }, [
        button('Download backup', { dataset: { focusId: 'backup-download' }, onClick: () => downloadBackup(ctx) }),
        button('Restore from backup', { dataset: { focusId: 'backup-restore' }, onClick: () => fileInput.click() }),
        latestSetAside
          ? button('Download set-aside copy', {
            dataset: { focusId: 'set-aside-download' },
            onClick: async () => {
              const result = await Forge.files.saveText(`${BACKUP_FILE_PREFIX}-set-aside.json`, latestSetAside.text);
              if (!result.ok) ctx.notify(result.error, 'error');
            },
          })
          : null,
        fileInput,
      ]),
      prompt,
    ]);
  }

  function renderSetup(ctx) {
    return el('div', { class: 'split' }, [
      el('div', { class: 'split__narrow' }, [detailsPanel(ctx), Forge.views.syncPanel(ctx), ...Forge.views.devicePanels(ctx), customPanel(ctx), dataPanel(ctx)]),
      el('div', { class: 'split__wide' }, [questsPanel(ctx)]),
    ]);
  }

  Forge.views = Forge.views || {};
  Forge.views.setup = renderSetup;
})(window);
