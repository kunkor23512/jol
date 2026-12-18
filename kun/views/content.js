// "Контент" экраны: видео жобалары идеядан жариялауға дейін.
// Ереже: бір уақытта ең көбі 2 белсенді жоба. Аптасына 1 видео мақсаты.

import { h, modal, field, toast, confirmBox, empty, segmented } from '../../shared/ui.js';
import { uid } from '../../shared/db.js';
import { weekStart, formatShort } from '../../shared/logic/dates.js';

export const STAGES = [
  ['idea', 'Идея'], ['script', 'Сценарий'], ['shoot', 'Түсіру'], ['edit', 'Монтаж'], ['published', 'Жарияланды'],
];
const PLATFORMS = ['YouTube', 'Instagram', 'TikTok', 'Басқа'];
export const MAX_ACTIVE = 2;
let filter = 'active';

export async function renderContent(ctx) {
  const { db, today } = ctx;
  const all = await db.all('videos');
  const wk = weekStart(today);
  const active = all.filter((v) => v.stage !== 'published');
  const publishedWeek = all.filter((v) => v.stage === 'published' && v.doneAt && weekStart(v.doneAt) === wk).length;
  const list = (filter === 'active' ? active : all.filter((v) => v.stage === 'published'))
    .sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));

  const card = (v) => {
    const si = STAGES.findIndex(([id]) => id === v.stage);
    const overdue = v.due && v.due < today && v.stage !== 'published';
    return h('li', { class: 'video' },
      h('div', { class: 'row between' }, h('strong', { class: 'grow' }, v.title), h('button', { class: 'icon-btn', 'aria-label': 'Өзгерту', onclick: () => editVideo(ctx, v, all) }, '✎')),
      h('div', { class: 'row wrap small' },
        h('span', { class: 'badge' }, v.platform || '—'),
        v.due ? h('span', { class: `badge ${overdue ? 'late' : ''}` }, `${overdue ? '⚠ кешікті: ' : 'мерзім: '}${formatShort(v.due)}`) : null),
      h('div', { class: 'stages', role: 'group', 'aria-label': 'Кезең' }, STAGES.map(([id, label], i) => h('button', {
        class: `stage ${i <= si ? 'on' : ''}`, 'aria-pressed': String(i === si),
        onclick: async () => {
          v.stage = id;
          v.doneAt = id === 'published' ? today : null;
          await db.put('videos', v);
          if (id === 'published') toast('Жарияланды! Керемет 🎉');
          ctx.refresh();
        },
      }, label))));
  };

  return h('div', {},
    h('section', { class: 'card' },
      h('h2', {}, 'Аптаның мақсаты: 1 видео'),
      h('div', { class: 'bar', role: 'progressbar', 'aria-valuenow': String(publishedWeek), 'aria-valuemax': '1' }, h('span', { style: { width: `${Math.min(100, publishedWeek * 100)}%` } })),
      h('p', { class: 'small' }, publishedWeek ? `Осы апта ${publishedWeek} видео жарияланды ✓` : 'Осы апта әлі жарияланған видео жоқ.'),
      h('p', { class: 'muted small' }, `Белсенді жоба: ${active.length}/${MAX_ACTIVE}. Жаңасын бастамас бұрын біреуін аяқта.`)),
    segmented([['active', 'Белсенді'], ['done', 'Жарияланған']], filter, (f) => { filter = f; ctx.refresh(); }),
    list.length ? h('ul', { class: 'list cards' }, list.map(card)) : empty(filter === 'active' ? 'Белсенді жоба жоқ. Бір видео идеясын қос.' : 'Әлі жарияланған видео жоқ.'),
    h('button', { class: 'btn primary block', onclick: () => editVideo(ctx, null, all) }, '+ Жаңа видео'));
}

async function editVideo(ctx, video, all) {
  const isNew = !video;
  if (isNew) {
    const active = all.filter((v) => v.stage !== 'published').length;
    if (active >= MAX_ACTIVE) {
      const go = await modal('Алдымен біреуін аяқта', h('p', {}, `Қазір ${active} белсенді жоба бар. Көп жобаны қатар бастау — аяқтамаудың басты себебі. Алдымен біреуін жариялап ал.`),
        [{ label: 'Түсіндім', value: false, kind: 'primary' }, { label: 'Бәрібір қосу', value: true }]);
      if (!go) return;
    }
  }
  const v = video || { id: uid(), stage: 'idea', platform: 'YouTube', createdAt: ctx.today };
  const title = h('input', { maxlength: '150', value: v.title || '', placeholder: 'Видео тақырыбы' });
  const platform = h('select', {}, PLATFORMS.map((p) => h('option', { value: p, selected: p === v.platform }, p)));
  platform.value = v.platform || 'YouTube';
  const due = h('input', { type: 'date', value: v.due || '' });
  const notes = h('textarea', { maxlength: '3000', placeholder: 'Сценарий, ойлар…' });
  notes.value = v.notes || '';

  const res = await modal(isNew ? 'Жаңа видео' : 'Видеоны өзгерту', h('div', { class: 'stack' },
    field('Тақырыбы', title), h('div', { class: 'grid2' }, field('Платформа', platform), field('Мерзімі', due)), field('Жазба', notes)),
  [!isNew ? { label: 'Өшіру', value: 'del', kind: 'danger' } : null, { label: 'Болдырмау', value: null }, { label: 'Сақтау', value: 'save', kind: 'primary' }].filter(Boolean));
  if (res === 'del') {
    if (!(await confirmBox(`«${v.title}» жобасын өшіреміз бе?`, 'Өшіру', 'danger'))) return;
    await ctx.db.del('videos', v.id);
  } else if (res === 'save') {
    if (!title.value.trim()) { toast('Тақырыбын жаз', 'error'); return; }
    Object.assign(v, { title: title.value.trim(), platform: platform.value, due: due.value || null, notes: notes.value.trim() });
    await ctx.db.put('videos', v);
  } else return;
  ctx.refresh();
}
