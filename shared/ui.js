// Интерфейс көмекшілері. Маңызды ереже: пайдаланушы мәтіні тек textContent арқылы шығады,
// мәтінді HTML ретінде енгізу мүлдем қолданылмайды — бұл бөтен кодтың бетке енуінен (XSS) қорғайды.

/**
 * Элемент жасау: h('button', { class: 'btn', onclick: fn }, 'Мәтін')
 * Мәтін балалар әрқашан мәтін түйіні ретінде қосылады.
 */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = !!v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'style') Object.assign(el.style, v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

// SVG элементі (диаграммалар үшін)
export function svg(tag, attrs = {}, ...children) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) el.setAttribute(k, String(v));
  for (const c of children.flat()) if (c) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}

// Теңгені пішімдеу: 1250000 → "1 250 000 ₸"
export function money(n) {
  const v = Math.trunc(Number(n) || 0);
  const s = Math.abs(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  return `${v < 0 ? '−' : ''}${s}\u00a0₸`;
}

// Тек http/https сілтемелер. Басқасы (javascript:, data: т.б.) → null
export function safeUrl(raw) {
  try {
    const u = new URL(String(raw).trim());
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch (_) {
    return null;
  }
}

// Сыртқы сілтеме: жаңа бетте, noopener noreferrer
export function extLink(url, text) {
  const safe = safeUrl(url);
  if (!safe) return h('span', { class: 'muted' }, text || url);
  return h('a', { href: safe, target: '_blank', rel: 'noopener noreferrer' }, text || safe);
}

// Қысқа хабарлама төменде
export function toast(msg, kind = '') {
  const box = document.getElementById('toasts') || document.body.appendChild(h('div', { id: 'toasts', 'aria-live': 'polite' }));
  const t = h('div', { class: `toast ${kind}` }, msg);
  box.append(t);
  setTimeout(() => t.remove(), 3500);
}

/**
 * Модаль терезе. actions: [{ label, value, kind }]. Таңдалған value қайтарылады.
 * body функция болса, оған close(value) беріледі.
 */
export function modal(title, body, actions = [{ label: 'Жабу', value: null }]) {
  return new Promise((resolve) => {
    const back = h('div', { class: 'modal-back', role: 'dialog', 'aria-modal': 'true' });
    const close = (v) => { back.remove(); document.removeEventListener('keydown', onKey); resolve(v); };
    const onKey = (e) => { if (e.key === 'Escape') close(null); };
    const content = typeof body === 'function' ? body(close) : body;
    const box = h('div', { class: 'modal' },
      h('h2', {}, title),
      h('div', { class: 'modal-body' }, content),
      actions.length ? h('div', { class: 'modal-actions' },
        actions.map((a) => h('button', { class: `btn ${a.kind || ''}`, onclick: () => close(typeof a.value === 'function' ? a.value() : a.value) }, a.label))) : null);
    back.append(box);
    back.addEventListener('click', (e) => { if (e.target === back) close(null); });
    document.addEventListener('keydown', onKey);
    document.body.append(back);
    const first = box.querySelector('input, textarea, select');
    if (first) setTimeout(() => first.focus(), 50);
  });
}

export async function confirmBox(text, okLabel = 'Иә', kind = 'primary') {
  const v = await modal('Растау', h('p', {}, text), [
    { label: 'Болдырмау', value: false },
    { label: okLabel, value: true, kind },
  ]);
  return v === true;
}

// Жапсырмасы бар өріс
export function field(label, input, hint) {
  return h('label', { class: 'field' }, h('span', { class: 'field-label' }, label), input, hint ? h('small', { class: 'muted' }, hint) : null);
}

// Бос экран хабары
export function empty(text, action) {
  return h('div', { class: 'empty' }, h('p', {}, text), action || null);
}

// Қатені пайдаланушыға қазақша көрсету
export function showError(err, prefix = 'Қате шықты') {
  console.error(err);
  const msg = err && err.name === 'QuotaExceededError'
    ? 'Телефонда орын жетпейді. Ескі деректерді экспорттап, тазалаңыз.'
    : `${prefix}: ${(err && err.message) || 'белгісіз себеп'}`;
  toast(msg, 'error');
}

// Сегменттелген таңдау (табтар)
export function segmented(options, current, onChange) {
  return h('div', { class: 'seg', role: 'tablist' }, options.map(([value, label]) =>
    h('button', { class: `seg-btn ${value === current ? 'on' : ''}`, role: 'tab', 'aria-selected': String(value === current), onclick: () => onChange(value) }, label)));
}
