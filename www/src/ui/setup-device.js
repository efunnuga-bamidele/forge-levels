/* Forge — Setup panels for this device: reminders, and running in the background. */
(function (root) {
  'use strict';
  const Forge = (root.Forge = root.Forge || {});
  const { el, readForm } = Forge.dom;
  const { panel, field } = Forge.components;
  const { WEEKDAYS } = Forge.constants;

  const REMINDERS_LEDE = 'Two gentle prompts and nothing else: an evening check-in and a weekly review. Change the times or switch them off. You decide.';
  const NO_REMINDERS_NOTE = 'Reminders work in the Forge apps for Windows and Android. A browser tab cannot notify you once it is closed.';

  function timeInput(name, value) {
    return el('input', { class: 'input', type: 'time', name, value, required: true, dataset: { draft: name } });
  }

  function remindersPanel(ctx) {
    if (!Forge.platform.canRemind) {
      return panel('Reminders', [el('p', { class: 'panel__lede', text: NO_REMINDERS_NOTE })]);
    }
    const reminders = ctx.state.settings.reminders;
    const daySelect = el('select', { class: 'input', name: 'reviewDay', dataset: { draft: 'reviewDay' } },
      WEEKDAYS.map((day, index) => el('option', { value: index, selected: index === reminders.reviewDay, text: day })));
    const form = el('form', {
      class: 'form',
      onSubmit: (event) => {
        event.preventDefault();
        const values = readForm(event.currentTarget);
        ctx.dispatch((state) => Forge.state.updateReminders(state, values), 'Reminders saved', { settledForm: event.currentTarget });
      },
    }, [
      el('label', { class: 'switch' }, [
        el('input', { type: 'checkbox', class: 'switch__input', id: 'reminders-enabled', name: 'isEnabled', checked: reminders.isEnabled }),
        el('span', { class: 'switch__body' }, [el('span', { class: 'switch__title', text: 'Remind me' })]),
      ]),
      field('Evening check-in at', timeInput('checkInTime', reminders.checkInTime)),
      el('div', { class: 'form__pair' }, [
        field('Weekly review on', daySelect),
        field('at', timeInput('reviewTime', reminders.reviewTime)),
      ]),
      el('button', { type: 'submit', class: 'btn btn--primary', text: 'Save reminders', dataset: { focusId: 'reminders-save' } }),
    ]);
    return panel('Reminders', [el('p', { class: 'panel__lede', text: REMINDERS_LEDE }), form]);
  }

  /* The switch reflects what the device reports, so it is filled in once the device answers. */
  function backgroundPanel(ctx) {
    const background = Forge.platform.background;
    if (!background) return null;
    const toggle = el('input', { type: 'checkbox', class: 'switch__input', id: 'background-enabled', disabled: true, dataset: { focusId: 'background-enabled' } });
    const reflect = (isEnabled) => {
      toggle.checked = isEnabled;
      toggle.disabled = false;
    };
    background.isEnabled().then(reflect);
    toggle.addEventListener('change', async () => {
      const wanted = toggle.checked;
      toggle.disabled = true;
      const isEnabled = await background.setEnabled(wanted);
      reflect(isEnabled);
      ctx.notify(isEnabled === wanted ? `${background.label}: ${isEnabled ? 'on' : 'off'}` : 'That setting could not be changed on this device.', isEnabled === wanted ? 'info' : 'error');
    });
    return panel('Running in the background', [
      el('label', { class: 'switch' }, [
        toggle,
        el('span', { class: 'switch__body' }, [
          el('span', { class: 'switch__title', text: background.label }),
          el('span', { class: 'quest-row__why', text: background.description }),
        ]),
      ]),
    ]);
  }

  function devicePanels(ctx) {
    return [remindersPanel(ctx), backgroundPanel(ctx)].filter(Boolean);
  }

  Forge.views = Forge.views || {};
  Forge.views.devicePanels = devicePanels;
})(window);
