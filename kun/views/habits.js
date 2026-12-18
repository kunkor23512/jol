// "Әдеттер" экраны: бүгінгі белгілеу, streak, апталық пайыз, спорт.

import { h, toast } from '../../shared/ui.js';
import { weekDays, WEEKDAYS_SHORT, addDays } from '../../shared/logic/dates.js';
import { HABITS, habitDone, streak, weekPercent, bestStreak } from '../logic/habits.js';
import { getDay, saveDay, getSettings, allDays } from '../data.js';
import { sportCard } from './sport.js';

export async function renderHabits(ctx) {
  const { db, today } = ctx;
  const settings = await getSettings(db);
  const day = await getDay(db, today);
  const days = await allDays(db);
  days.set(today, day);
  const save = async () => { await saveDay(db, day); ctx.refresh(); };

  // Бүгінгі белгілеу
  const wakeIn = h('input', { type: 'time', value: day.habits.wake || '', 'aria-label': 'Бүгін тұрған уақыт' });
  wakeIn.addEventListener('change', async () => { day.habits.wake = wakeIn.value || null; await save(); });
  const target = day.wakeTarget || settings.wakeTarget;

  const controls = {
    wake: h('div', { class: 'row' }, wakeIn, h('button', { class: 'btn small', onclick: async () => {
      const n = new Date(); day.habits.wake = `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`; await save(); toast('Тұрған уақыт жазылды');
    } }, 'Қазір тұрдым')),
    sport: h('span', { class: 'muted small' }, `${day.habits.sport || 0} мин (кемінде 3)`),
    study: toggle(day.habits.study, async (v) => { day.habits.study = v; await save(); }),
    content: toggle(day.habits.content, async (v) => { day.habits.content = v; await save(); }),
  };

  const wd = weekDays(today);
  const rows = HABITS.map((hb) => {
    const isDone = (k) => habitDone(days.get(k), hb.id, settings);
    const first = [...days.keys()].sort()[0] || today;
    return h('li', { class: 'habit' },
      h('div', { class: 'row between' },
        h('strong', {}, `${hb.icon} ${hb.label}`),
        h('span', { class: `badge ${isDone(today) ? 'ok' : ''}` }, isDone(today) ? 'Бүгін ✓' : 'Бүгін —')),
      hb.id === 'wake' ? h('small', { class: 'muted' }, `Мақсат: ${target}-ге дейін`) : null,
      controls[hb.id],
      h('div', { class: 'week-dots', 'aria-label': 'Осы апта' }, wd.map((k, i) => h('span', {
        class: `dot ${isDone(k) ? 'on' : ''} ${k === today ? 'today' : ''} ${k > today ? 'future' : ''}`, title: k,
      }, WEEKDAYS_SHORT[i]))),
      h('div', { class: 'row between small' },
        h('span', {}, `🔥 Streak: ${streak(isDone, today)} күн`),
        h('span', { class: 'muted' }, `Рекорд: ${bestStreak(isDone, first, today)}`),
        h('span', {}, `Апта: ${weekPercent(isDone, today)}%`)));
  });

  return h('div', {},
    h('section', { class: 'card' }, h('h2', {}, 'Әдеттер'), h('ul', { class: 'list habits' }, rows),
      h('p', { class: 'muted small' }, `Streak бүгін белгіленбесе де кешеден бастап саналады — күн біткенше үлгересің. Кеше: ${addDays(today, -1)}.`)),
    sportCard(ctx, day));
}

function toggle(on, onChange) {
  return h('label', { class: 'row' },
    h('input', { type: 'checkbox', checked: on, onchange: (e) => onChange(e.target.checked) }),
    h('span', {}, on ? 'Орындалды' : 'Белгілеу'));
}
