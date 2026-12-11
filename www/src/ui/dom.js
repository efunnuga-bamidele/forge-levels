/* Forge — DOM building. Text always goes in as text nodes, never as HTML. */
(function (root) {
  'use strict';
  const Forge = (root.Forge = root.Forge || {});
  const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

  function applyAttributes(node, attributes) {
    Object.entries(attributes || {}).forEach(([name, value]) => {
      if (value === null || value === undefined || value === false) return;
      if (name === 'text') node.textContent = value;
      else if (name === 'class') node.setAttribute('class', value);
      else if (name === 'dataset') Object.entries(value).forEach(([key, item]) => { node.dataset[key] = item; });
      else if (name.startsWith('on') && typeof value === 'function') node.addEventListener(name.slice(2).toLowerCase(), value);
      else node.setAttribute(name, value === true ? '' : String(value));
    });
  }

  function appendChildren(node, children) {
    (children || []).forEach((child) => {
      if (child === null || child === undefined || child === false) return;
      node.append(typeof child === 'string' ? root.document.createTextNode(child) : child);
    });
    return node;
  }

  function el(tag, attributes, children) {
    const node = root.document.createElement(tag);
    applyAttributes(node, attributes);
    return appendChildren(node, children);
  }

  function svg(tag, attributes, children) {
    const node = root.document.createElementNS(SVG_NAMESPACE, tag);
    applyAttributes(node, attributes);
    return appendChildren(node, children);
  }

  function clear(node) {
    node.replaceChildren();
    return node;
  }

  /* Reads a form's named fields into a plain object of strings. */
  function readForm(form) {
    return Object.fromEntries(Array.from(new root.FormData(form).entries()).map(([key, value]) => [key, String(value)]));
  }

  Forge.dom = Object.freeze({ el, svg, clear, readForm });
})(window);
