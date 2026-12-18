// Спорт: разминка шаблондары және әр жаттығуға таймер.

import { h, modal, toast } from '../../shared/ui.js';
import { TEMPLATES, totalSeconds } from '../logic/sport-data.js';
import { Countdown, keepAwake, unlockAudio, beep, buzz, mmss } from './signals.js';
import { getDay, saveDay } from '../data.js';

export function sportCard(ctx, day) {
  return h('section', { class: 'card' },
    h('h2', {}, '🏃 Спорт', h('span', { class: 'badge' }, `Бүгін: ${day.habits.sport || 0} мин`)),
    h('p', { class: 'muted small' }, 'Күніне 3 минут та жеткілікті — streak үзілмейді.'),
    h('div', { class: 'stack' }, TEMPLATES.map((t) => h('button', { class: `btn block ${t.id === 'min3' ? 'primary' : ''}`, onclick: () => playWorkout(ctx, t) },
      `${t.title} · ${t.items.length} жаттығу`))),
    h('details', {}, h('summary', {}, 'Жаттығуды өзім жасадым (қолмен қосу)'),
      h('div', { class: 'row wrap mt' }, [3, 5, 10, 15, 30].map((m) => h('button', { class: 'chip', onclick: async () => {
        const d = await getDay(ctx.db, ctx.today);
        d.habits.sport = (d.habits.sport || 0) + m;
        await saveDay(ctx.db, d); toast(`+${m} мин спорт`); ctx.refresh();
      } }, `+${m} мин`)))));
}

// Жаттығу ойнатқышы
function playWorkout(ctx, tpl) {
  let idx = 0;
  let elapsed = 0; // аяқталған жаттығулардың секунды
  let finished = false;
  const name = h('div', { class: 'timer-phase' }, tpl.items[0].name);
  const tip = h('p', { class: 'muted center' }, tpl.items[0].tip);
  const big = h('div', { class: 'timer-big' }, mmss(tpl.items[0].sec));
  const progress = h('p', { class: 'center small' });
  const next = h('p', { class: 'muted small center' });
  const startBtn = h('button', { class: 'btn primary grow' }, 'Бастау');
  const skipBtn = h('button', { class: 'btn' }, 'Өткізу ⏭');

  const show = () => {
    const it = tpl.items[idx];
    name.textContent = it.name; tip.textContent = it.tip;
    progress.textContent = `${idx + 1} / ${tpl.items.length}`;
    next.textContent = tpl.items[idx + 1] ? `Келесі: ${tpl.items[idx + 1].name}` : 'Соңғы жаттығу';
  };
  const cd = new Countdown((s) => { big.textContent = mmss(s); }, () => advance(true));
  const advance = (fullDone) => {
    elapsed += fullDone ? tpl.items[idx].sec : tpl.items[idx].sec - cd.remaining();
    if (idx + 1 >= tpl.items.length) { finish(); return; }
    idx++; show(); cd.set(tpl.items[idx].sec); beep(1, 660); buzz([200]);
    if (startBtn.dataset.on === '1') cd.start();
  };
  const finish = async () => {
    finished = true;
    beep(3); buzz();
    cd.stop(); keepAwake(false);
    name.textContent = 'Дайын! 💪'; tip.textContent = ''; big.textContent = mmss(0); next.textContent = '';
    startBtn.disabled = true; skipBtn.disabled = true;
    await logMinutes(Math.round(totalSeconds(tpl) / 60));
  };
  const logMinutes = async (m) => {
    if (m <= 0) return;
    const d = await getDay(ctx.db, ctx.today);
    d.habits.sport = (d.habits.sport || 0) + m;
    await saveDay(ctx.db, d);
    toast(`Спорт жазылды: +${m} мин`);
  };

  startBtn.addEventListener('click', () => {
    unlockAudio();
    if (cd.running) { cd.pause(); startBtn.dataset.on = '0'; startBtn.textContent = 'Жалғастыру'; keepAwake(false); } else { cd.start(); startBtn.dataset.on = '1'; startBtn.textContent = 'Кідірту'; keepAwake(true); }
  });
  skipBtn.addEventListener('click', () => advance(false));
  show();
  cd.set(tpl.items[0].sec);

  return modal(tpl.title, h('div', { class: 'stack timer' }, progress, name, big, tip, next, h('div', { class: 'row' }, skipBtn, startBtn)),
    [{ label: 'Жабу', value: null }]).then(async () => {
    cd.pause(); keepAwake(false);
    if (!finished) {
      // Ортасынан тоқтаса: жасалған минутты жазамыз
      const partial = elapsed + (tpl.items[idx].sec - cd.remaining());
      await logMinutes(Math.floor(partial / 60));
    }
    ctx.refresh();
  });
}
