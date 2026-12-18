// Фокус таймері: 25 мин жұмыс / 5 мин үзіліс. "10 минут ережесі": тек 10 минут баста.
// Ескерту: телефон экраны құлыпталса, браузер таймерді тоқтатуы мүмкін — сигнал қосымшаға қайтқанда шығады.

import { h, modal, toast } from '../../shared/ui.js';
import { Countdown, keepAwake, unlockAudio, beep, buzz, mmss } from './signals.js';
import { getDay, saveDay } from '../data.js';

const MODES = {
  pomodoro: { work: 25 * 60, rest: 5 * 60, title: 'Фокус 25/5' },
  ten: { work: 10 * 60, rest: 0, title: '10 минут ережесі' },
};

export function openTimer(ctx, modeId = 'pomodoro') {
  const mode = MODES[modeId];
  let phase = 'work';
  let sessions = 0;

  const big = h('div', { class: 'timer-big', 'aria-live': 'off' }, mmss(mode.work));
  const label = h('div', { class: 'timer-phase' }, 'Фокус');
  const hint = h('p', { class: 'muted small center' }, modeId === 'ten'
    ? 'Тек 10 минут баста. Біткенде тоқтасаң да болады — бірақ көбіне жалғастырасың.'
    : 'Телефонды төңкеріп қой. Бір ғана іске назар аудар.');
  const info = h('p', { class: 'center small' });
  const startBtn = h('button', { class: 'btn primary block' }, 'Бастау');
  const resetBtn = h('button', { class: 'btn' }, 'Қайта');

  const cd = new Countdown((s) => { big.textContent = mmss(s); }, onEnd);
  cd.set(mode.work);

  async function onEnd() {
    beep(3); buzz();
    if (phase === 'work') {
      sessions++;
      const day = await getDay(ctx.db, ctx.today);
      day.focus = (day.focus || 0) + 1;
      await saveDay(ctx.db, day);
      info.textContent = `Бүгін аяқталған фокус: ${day.focus}`;
      if (mode.rest) {
        phase = 'rest'; label.textContent = 'Үзіліс';
        cd.set(mode.rest); cd.start();
      } else {
        label.textContent = 'Жарайсың! 10 минут болды';
        startBtn.textContent = 'Тағы 10 минут'; keepAwake(false);
      }
    } else {
      phase = 'work'; label.textContent = 'Фокус';
      cd.set(mode.work);
      startBtn.textContent = 'Келесі фокус'; keepAwake(false);
      toast('Үзіліс бітті');
    }
  }

  startBtn.addEventListener('click', () => {
    unlockAudio();
    if (cd.running) { cd.pause(); startBtn.textContent = 'Жалғастыру'; keepAwake(false); return; }
    if (cd.remaining() <= 0) { phase = 'work'; label.textContent = 'Фокус'; cd.set(mode.work); }
    cd.start(); keepAwake(true); startBtn.textContent = 'Кідірту';
  });
  resetBtn.addEventListener('click', () => {
    cd.set(mode.work); phase = 'work'; label.textContent = 'Фокус'; startBtn.textContent = 'Бастау'; keepAwake(false);
  });

  return modal(mode.title, h('div', { class: 'stack timer' }, label, big, hint, info, h('div', { class: 'row' }, resetBtn, startBtn)),
    [{ label: 'Жабу', value: null }]).then(() => {
    cd.stop(); keepAwake(false);
    if (sessions) ctx.refresh();
  });
}
