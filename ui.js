import { icons } from './icons.js';
export const $ = (x) => globalThis.document?.querySelector(x),
  main = $('main'),
  dlg = $('dialog'),
  esc = (v) =>
    String(v)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;'),
  cap = (w) => w.charAt(0).toUpperCase() + w.slice(1),
  num = (x) => x.toLocaleString('en-US'),
  uniq = (a) => [...new Set(a)],
  shuffle = (a) => {
    a = [...a];
    for (let i = a.length - 1; i > 0; i--) {
      let j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
export const fmt = (d) =>
    new Date(d + 'T12:00').toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
    }),
  I = (n, s = 20, fill = false) =>
    '<svg aria-hidden="true" width="' +
    s +
    '" height="' +
    s +
    '" viewBox="0 0 24 24" stroke="currentColor" fill="' +
    (fill ? 'currentColor' : 'none') +
    '" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">' +
    (icons[n] || icons.star) +
    '</svg>';
export const button = (
  text,
  action,
  icon = '',
  cls = '',
  label = '',
  attrs = '',
) =>
  `<button type="button" class="${cls}" data-do="${esc(action)}" ${label ? 'aria-label="' + esc(label) + '" title="' + esc(label) + '"' : ''} ${attrs}>${icon ? I(icon, 20) : ''}${text}</button>`;
export const select = (name, label, options, val) =>
  `<label class="select"><span class="sr">${label}</span><select name="${name}" aria-label="${label}">${options
    .map((v) => {
      let [key, str] = Array.isArray(v) ? v : [v, v];
      return (
        '<option value="' +
        esc(key) +
        '" ' +
        (key == val ? 'selected' : '') +
        '>' +
        esc(str) +
        '</option>'
      );
    })
    .join('')}</select>${I('chevron-down', 16)}</label>`;
export const title = (h, p, extra = '') =>
  `<div class="between head"><div><h1>${h}</h1><p>${p}</p></div>${extra}</div>`;
export const icon = (action, i, label, cls = '') =>
  button('', action, i, 'icon ' + cls, label);
export const countBar = (v, max) =>
  `<progress value="${Math.min(v, max)}" max="${max}" aria-label="${v} of ${max}"></progress>`;
export const blank = (h, p) =>
  `<div class="box empty">${I('book-open', 32)}<h2>${h}</h2><p>${p}</p>${button('Explore words', 'go:explore', 'compass', 'primary')}</div>`;
