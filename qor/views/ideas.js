// "Идеялар" экраны: жылдам жазу, белгілер, бекіту, іздеу, мұрағат.

import { h, modal, field, toast, confirmBox, empty, segmented } from '../../shared/ui.js';
import { uid } from '../../shared/db.js';

export const TAGS = ['контент', 'бизнес', 'оқу', 'жеке'];
const state = { view: 'active', tag: 'all', query: '' };

export async function renderIdeas(ctx) {
  const all = await ctx.db.all('ideas');
  const q = state.query.trim().toLowerCase();
  const list = all
    .filter((i) => (state.view === 'archive' ? i.archived : !i.archived))
    .filter((i) => state.tag === 'all' || (i.tags || []).includes(state.tag))
    .filter((i) => !q || `${i.title} ${i.text}`.toLowerCase().includes(q))
    .sort((a, b) => (b.pinned - a.pinned) || (b.updatedAt - a.updatedAt));

  // Жылдам жазу: бір жол жазып Enter — идея сақталды
  const quick = h('input', { placeholder: 'Идея келді ме? Жаз да Enter…', maxlength: '200', enterkeyhint: 'done', 'aria-label': 'Жылдам идея' });
  const saveQuick = async () => {
    const t = quick.value.trim();
    if (!t) return;
    await ctx.db.put('ideas', { id: uid(), title: t, text: '', tags: state.tag !== 'all' ? [state.tag] : [], pinned: false, archived: false, createdAt: Date.now(), updatedAt: Date.now() });
    toast('Идея сақталды');
    ctx.refresh();
  };
  quick.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveQuick(); });

  const search = h('input', { type: 'search', placeholder: 'Іздеу…', value: state.query, 'aria-label': 'Идеялардан іздеу' });
  search.addEventListener('change', () => { state.query = search.value; ctx.refresh(); });

  const card = (i) => h('li', { class: 'idea' },
    h('div', { class: 'row between' },
      h('strong', { class: 'grow' }, i.pinned ? '📌 ' : '', i.title),
      h('button', { class: 'icon-btn', 'aria-label': i.pinned ? 'Бекітуді алу' : 'Бекіту', onclick: async () => { i.pinned = !i.pinned; await ctx.db.put('ideas', i); ctx.refresh(); } }, i.pinned ? '📌' : '📍'),
      h('button', { class: 'icon-btn', 'aria-label': 'Өзгерту', onclick: () => editIdea(ctx, i) }, '✎')),
    i.text ? h('p', { class: 'idea-text' }, i.text) : null,
    (i.tags || []).length ? h('div', { class: 'chips' }, i.tags.map((t) => h('span', { class: 'badge' }, `#${t}`))) : null);

  return h('div', {},
    h('div', { class: 'row' }, quick, h('button', { class: 'btn primary', 'aria-label': 'Сақтау', onclick: saveQuick }, '+')),
    h('div', { class: 'stack mt' },
      segmented([['active', 'Идеялар'], ['archive', 'Мұрағат']], state.view, (v) => { state.view = v; ctx.refresh(); }),
      search,
      h('div', { class: 'chips' }, ['all', ...TAGS].map((t) => h('button', { class: `chip ${state.tag === t ? 'on' : ''}`, onclick: () => { state.tag = t; ctx.refresh(); } }, t === 'all' ? 'Барлығы' : `#${t}`)))),
    list.length ? h('ul', { class: 'list cards mt' }, list.map(card))
      : empty(state.view === 'archive' ? 'Мұрағат бос.' : 'Идея жоқ. Жоғарыдағы жолға жаз — 2 секундта сақталады.'),
    h('button', { class: 'btn block', onclick: () => editIdea(ctx, null) }, '+ Толық идея (тақырып + мәтін)'));
}

async function editIdea(ctx, idea) {
  const i = idea || { id: uid(), tags: [], pinned: false, archived: false, createdAt: Date.now() };
  const title = h('input', { maxlength: '200', value: i.title || '', placeholder: 'Тақырып' });
  const text = h('textarea', { maxlength: '5000', placeholder: 'Толығырақ…' }); text.value = i.text || '';
  const tags = new Set(i.tags || []);
  const tagBox = h('div', { class: 'chips' });
  const drawTags = () => tagBox.replaceChildren(...TAGS.map((t) => h('button', { class: `chip ${tags.has(t) ? 'on' : ''}`, 'aria-pressed': String(tags.has(t)), onclick: () => { tags.has(t) ? tags.delete(t) : tags.add(t); drawTags(); } }, `#${t}`)));
  drawTags();

  const res = await modal(idea ? 'Идеяны өзгерту' : 'Жаңа идея', h('div', { class: 'stack' }, field('Тақырып', title), field('Мәтін', text), h('span', { class: 'field-label' }, 'Белгілер'), tagBox),
    [idea ? { label: 'Өшіру', value: 'del', kind: 'danger' } : null,
      idea ? { label: i.archived ? 'Мұрағаттан шығару' : 'Мұрағатқа', value: 'arch' } : null,
      { label: 'Сақтау', value: 'save', kind: 'primary' }].filter(Boolean));
  if (res === 'del') {
    if (!(await confirmBox(`«${i.title}» идеясын өшіреміз бе? Қайтару мүмкін емес. (Мұрағатқа жіберу де болады.)`, 'Өшіру', 'danger'))) return;
    await ctx.db.del('ideas', i.id);
  } else if (res === 'arch') {
    i.archived = !i.archived; i.updatedAt = Date.now();
    await ctx.db.put('ideas', i);
    toast(i.archived ? 'Мұрағатқа жіберілді' : 'Мұрағаттан шықты');
  } else if (res === 'save') {
    if (!title.value.trim()) { toast('Тақырыбын жаз', 'error'); return; }
    Object.assign(i, { title: title.value.trim(), text: text.value.trim(), tags: [...tags], updatedAt: Date.now() });
    await ctx.db.put('ideas', i);
  } else return;
  ctx.refresh();
}
