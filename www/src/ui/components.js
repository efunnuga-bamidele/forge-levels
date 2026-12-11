/* Forge — small shared interface pieces. */
(function (root) {
  'use strict';
  const Forge = (root.Forge = root.Forge || {});
  const { el, svg } = Forge.dom;
  const { AREAS } = Forge.constants;

  const GAUGE_RADIUS = 50;
  const GAUGE_ARC_LENGTH = Math.PI * GAUGE_RADIUS;
  const GAUGE_PATH = 'M 10 62 A 50 50 0 0 1 110 62';
  const CONFIRM_WINDOW_MS = 5000;

  function areaName(areaId) {
    const area = AREAS.find((item) => item.id === areaId);
    return area ? area.name : areaId;
  }

  function panel(title, children, options) {
    const settings = options || {};
    return el('section', { class: `panel ${settings.class || ''}`.trim(), dataset: settings.area ? { area: settings.area } : null }, [
      el('header', { class: 'panel__head' }, [
        el('h2', { class: 'panel__title', text: title }),
        settings.aside ? el('p', { class: 'panel__aside', text: settings.aside }) : null,
      ]),
      ...children,
    ]);
  }

  /* A half-dial showing progress through the current level. */
  function gauge(info, caption, areaId) {
    const filled = Math.max(0, Math.min(1, info.ratio)) * GAUGE_ARC_LENGTH;
    const label = `${caption}: level ${info.level}, ${info.rank}, ${info.toNext} XP to the next level`;
    return el('figure', { class: 'gauge', dataset: areaId ? { area: areaId } : null }, [
      svg('svg', { class: 'gauge__dial', viewBox: '0 0 120 70', role: 'img', 'aria-label': label }, [
        svg('path', { class: 'gauge__track', d: GAUGE_PATH }),
        svg('path', { class: 'gauge__value', d: GAUGE_PATH, 'stroke-dasharray': `${filled.toFixed(2)} ${GAUGE_ARC_LENGTH.toFixed(2)}` }),
      ]),
      el('p', { class: 'gauge__level', 'aria-hidden': 'true' }, [el('span', { class: 'gauge__level-label', text: 'LV' }), String(info.level)]),
      el('figcaption', { class: 'gauge__caption' }, [
        el('span', { class: 'gauge__name', text: caption }),
        el('span', { class: 'gauge__rank', text: info.rank }),
        el('span', { class: 'gauge__next', text: `${info.intoLevel} / ${info.span} XP` }),
      ]),
    ]);
  }

  function pips(done, target) {
    const shown = Math.max(done, target);
    const dots = Array.from({ length: shown }, (_, index) =>
      el('span', { class: 'pips__dot', dataset: { state: index < done ? (index < target ? 'done' : 'extra') : 'open' } }));
    return el('p', { class: 'pips', role: 'img', 'aria-label': `${done} of ${target} this week` }, [
      ...dots,
      el('span', { class: 'pips__count', 'aria-hidden': 'true', text: `${done}/${target}` }),
    ]);
  }

  function field(label, control) {
    const id = `field-${control.getAttribute('name')}`;
    control.setAttribute('id', id);
    return el('div', { class: 'field' }, [el('label', { class: 'field__label', for: id, text: label }), control]);
  }

  function textInput(name, value, attributes) {
    return el('input', { class: 'input', type: 'text', name, value: value || '', autocomplete: 'off', dataset: { draft: name }, ...attributes });
  }

  function textArea(name, value, attributes) {
    const node = el('textarea', { class: 'input input--area', name, rows: 3, dataset: { draft: name }, ...attributes });
    node.value = value || '';
    return node;
  }

  function button(label, attributes) {
    return el('button', { type: 'button', class: 'btn', ...attributes, text: label });
  }

  /* A button that acts on the second press. The first press arms it and changes its label;
     it disarms by itself after a few seconds or when focus moves away. */
  function confirmButton(label, armedLabel, onConfirm, attributes) {
    let disarmTimer = null;
    const node = button(label, { ...attributes, dataset: { armed: 'false' } });
    const disarm = () => {
      root.clearTimeout(disarmTimer);
      node.dataset.armed = 'false';
      node.textContent = label;
    };
    node.addEventListener('click', () => {
      if (node.dataset.armed === 'true') {
        disarm();
        onConfirm();
        return;
      }
      node.dataset.armed = 'true';
      node.textContent = armedLabel;
      disarmTimer = root.setTimeout(disarm, CONFIRM_WINDOW_MS);
    });
    node.addEventListener('blur', disarm);
    return node;
  }

  function emptyNote(text) {
    return el('p', { class: 'empty', text });
  }

  Forge.components = Object.freeze({ areaName, panel, gauge, pips, field, textInput, textArea, button, confirmButton, emptyNote });
})(window);
