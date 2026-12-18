// "Сілтемелер" экраны: сала, күй (Көрдім → Жоспарладым → Қолдандым), сүзгі, іздеу,
// Android-та Share Target, басқа жағдайда "Буферден қою".

import { h, modal, field, toast, confirmBox, empty, extLink } from '../../shared/ui.js';
import { uid } from '../../shared/db.js';
import { AREAS, STATUSES, cleanUrl, firstUrl, fromShareParams, filterLinks } from '../logic/links.js';

const state = { area: 'all', unusedOnly: false, query: '' };

export async function renderLinks(ctx) {
  const all = (await ctx.db.all('links')).sort((a, b) => b.createdAt - a.createdAt);
  const list = filterLinks(all, state);
  const search = h('input', { type: 'search', placeholder: 'Іздеу…', value: state.query, 'aria-label': 'Сілтемелерден іздеу' });
  search.addEventListener('change', () => { state.query = search.value; ctx.refresh(); });

  const item = (l) => {
    const si = STATUSES.findIndex(([id]) => id === l.status);
    return h('li', { class: 'link-item' },
      h('div', { class: 'row between' }, h('strong', { class: 'grow' }, extLink(l.url, l.title || l.url)),
        h('button', { class: 'icon-btn', 'aria-label': 'Өзгерту', onclick: () => editLink(ctx, l) }, '✎')),
      h('div', { class: 'row wrap small' }, h('span', { class: 'badge' }, l.area), h('span', { class: 'muted url' }, hostOf(l.url))),
      l.howUse ? h('p', { class: 'small' }, `💡 ${l.howUse}`) : null,
      h('div', { class: 'stages three' }, STATUSES.map(([id, label], i) => h('button', {
        class: `stage ${i <= si ? 'on' : ''}`, 'aria-pressed': String(i === si),
        onclick: async () => { l.status = id; await ctx.db.put('links', l); ctx.refresh(); },
      }, label))));
  };

  return h('div', {},
    h('div', { class: 'grid2' },
      h('button', { class: 'btn primary', onclick: () => editLink(ctx, null) }, '+ Сілтеме'),
      h('button', { class: 'btn', onclick: () => pasteFromClipboard(ctx) }, '📋 Буферден қою')),
    h('div', { class: 'stack mt' }, search,
      h('div', { class: 'chips' },
        h('button', { class: `chip ${state.unusedOnly ? 'on' : ''}`, onclick: () => { state.unusedOnly = !state.unusedOnly; ctx.refresh(); } }, 'Қолданбағандар'),
        ['all', ...AREAS].map((a) => h('button', { class: `chip ${state.area === a ? 'on' : ''}`, onclick: () => { state.area = a; ctx.refresh(); } }, a === 'all' ? 'Барлығы' : a)))),
    list.length ? h('ul', { class: 'list cards mt' }, list.map(item))
      : empty(all.length ? 'Сүзгіге сай сілтеме жоқ.' : 'Пайдалы сілтемені сақта және «қалай қолданамын» деп бір жол жаз. Android-та басқа қосымшадан «Бөлісу → Қор» арқылы да қосуға болады.'),
    h('p', { class: 'muted small' }, `Барлығы: ${all.length} · Қолданылмаған: ${all.filter((l) => l.status !== 'used').length}`));
}

function hostOf(url) {
  try { return new URL(url).hostname; } catch (_) { return ''; }
}

async function pasteFromClipboard(ctx) {
  try {
    if (!navigator.clipboard || !navigator.clipboard.readText) throw new Error('no');
    const text = await navigator.clipboard.readText();
    const url = cleanUrl(text) || firstUrl(text);
    if (!url) { toast('Буферде сілтеме табылмады', 'error'); return; }
    editLink(ctx, null, { url });
  } catch (_) {
    toast('Буферді оқу мүмкін болмады. Сілтемені өріске қолмен қой.', 'error');
    editLink(ctx, null);
  }
}

export async function editLink(ctx, link, preset = {}) {
  const l = link || { id: uid(), status: 'seen', area: 'Басқа', createdAt: Date.now(), ...preset };
  const url = h('input', { type: 'url', inputmode: 'url', maxlength: '2000', value: l.url || preset.url || '', placeholder: 'https://…' });
  const title = h('input', { maxlength: '200', value: l.title || preset.title || '', placeholder: 'Атауы' });
  const area = h('select', {}, AREAS.map((a) => h('option', { value: a }, a))); area.value = l.area;
  const howUse = h('input', { maxlength: '300', value: l.howUse || preset.note || '', placeholder: 'Қалай қолданамын?' });
  const status = h('select', {}, STATUSES.map(([v, t]) => h('option', { value: v }, t))); status.value = l.status;
  const err = h('p', { class: 'error-text', 'aria-live': 'polite' });

  const res = await modal(link ? 'Сілтемені өзгерту' : 'Жаңа сілтеме', (close) => {
    const body = h('div', { class: 'stack' }, field('Сілтеме (URL)', url), field('Атауы', title), field('Сала', area), field('Қалай қолданамын', howUse), field('Күйі', status), err,
      h('div', { class: 'modal-actions' },
        link ? h('button', { class: 'btn danger', onclick: () => close('del') }, 'Өшіру') : null,
        h('button', { class: 'btn', onclick: () => close(null) }, 'Болдырмау'),
        h('button', { class: 'btn primary', onclick: () => {
          if (!cleanUrl(url.value)) { err.textContent = 'Тек http:// немесе https:// басталатын сілтеме қабылданады'; return; }
          close('save');
        } }, 'Сақтау')));
    return body;
  }, []);

  if (res === 'del') {
    if (!(await confirmBox('Бұл сілтемені өшіреміз бе?', 'Өшіру', 'danger'))) return;
    await ctx.db.del('links', l.id);
  } else if (res === 'save') {
    const clean = cleanUrl(url.value);
    Object.assign(l, { url: clean, title: title.value.trim() || hostOf(clean), area: area.value, howUse: howUse.value.trim(), status: status.value });
    await ctx.db.put('links', l);
    toast('Сақталды');
  } else return;
  ctx.refresh();
}

// Қосымша Share Target арқылы ашылса: параметрлерді оқып, форманы толтырып, мекенжайды тазалау
export async function handleShareTarget(ctx) {
  const params = new URLSearchParams(location.search);
  const shared = fromShareParams(params);
  if (!shared) return;
  // Мекенжайдан параметрлерді алып тастаймыз (қайта жүктегенде қайталанбасын)
  history.replaceState(null, '', location.pathname);
  ctx.go('links');
  await editLink(ctx, null, shared);
}
