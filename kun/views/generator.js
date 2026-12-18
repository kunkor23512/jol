// Жоспар генераторы терезесі: уақытты енгізіп, бүгінгі уақыт блоктарын құрады.

import { h, modal, field, toast, confirmBox } from '../../shared/ui.js';
import { uid } from '../../shared/db.js';
import { generatePlan } from '../logic/planner.js';
import { getSettings, saveSettings, getDay, saveDay } from '../data.js';

export async function openGenerator(ctx) {
  const s = await getSettings(ctx.db);
  const wake = h('input', { type: 'time', value: s.wakeTarget });
  const sleep = h('input', { type: 'time', value: s.sleep });
  const study = h('input', { type: 'number', min: '0', max: '720', step: '5', inputmode: 'numeric', value: s.studyMinutes });
  const content = h('input', { type: 'number', min: '0', max: '480', step: '5', inputmode: 'numeric', value: s.contentMinutes });
  const sport = h('input', { type: 'number', min: '0', max: '120', step: '1', inputmode: 'numeric', value: s.sportMinutes });
  const preview = h('div', { class: 'stack' });
  let plan = null;

  const build = () => {
    try {
      plan = generatePlan({ wake: wake.value, sleep: sleep.value, studyMinutes: study.value, contentMinutes: content.value, sportMinutes: sport.value });
      preview.replaceChildren(
        ...plan.warnings.map((w) => h('p', { class: 'error-text' }, w)),
        h('ul', { class: 'list' }, plan.blocks.map((b) => h('li', {}, h('span', { class: `badge k-${b.kind}` }, `${b.start}–${b.end}`), h('span', { class: 'grow' }, b.title)))));
    } catch (e) { plan = null; preview.replaceChildren(h('p', { class: 'error-text' }, e.message)); }
  };
  [wake, sleep, study, content, sport].forEach((i) => i.addEventListener('input', build));
  build();

  const ok = await modal('Күнделікті жоспар генераторы', h('div', { class: 'stack' },
    h('p', { class: 'muted small' }, 'Ереже: разминка → оқу (25 мин блоктар) → контент → кешкі шолу. Кейін әр блокты қолмен өзгертуге болады.'),
    h('div', { class: 'grid2' }, field('Тұру', wake), field('Жату', sleep)),
    h('div', { class: 'grid2' }, field('Оқу, мин', study), field('Контент, мин', content)),
    field('Разминка, мин', sport),
    h('h3', {}, 'Алдын ала қарау'), preview),
  [{ label: 'Болдырмау', value: false }, { label: 'Бүгінге сақтау', value: true, kind: 'primary' }]);
  if (!ok || !plan) return;

  await saveSettings(ctx.db, { ...s, wakeTarget: wake.value, sleep: sleep.value, studyMinutes: Number(study.value) || 0, contentMinutes: Number(content.value) || 0, sportMinutes: Number(sport.value) || 0 });
  const day = await getDay(ctx.db, ctx.today);
  if (day.blocks.length && !(await confirmBox('Бүгінгі уақыт блоктары жаңа жоспармен ауыстырылады. Келісесің бе?', 'Ауыстыру'))) return;
  day.blocks = plan.blocks.map((b) => ({ ...b, id: uid(), done: false }));
  await saveDay(ctx.db, day);
  toast('Бүгінгі жоспар құрылды');
  ctx.go('today');
}
