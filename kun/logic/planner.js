// Күнделікті жоспар генераторы — ереже негізінде (AI жоқ).
// Кіріс: тұру/жату уақыты және әр іске бөлінетін минут. Шығыс: уақыт блоктары және ескертулер.

import { parseTime, formatTime } from '../../shared/logic/dates.js';

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, Math.round(Number(n) || 0)));

export const POMODORO = 25;

/**
 * @returns {{ blocks: {start:string,end:string,title:string,kind:string}[], warnings: string[], studyPlanned: number }}
 */
export function generatePlan(opts = {}) {
  const wake = parseTime(opts.wake ?? '06:30');
  let sleep = parseTime(opts.sleep ?? '22:30');
  if (wake === null || sleep === null) throw new Error('Тұру немесе жату уақыты дұрыс емес (мысалы 06:30)');
  if (sleep <= wake) sleep += 1440; // түн ортасынан кейін жату
  const studyMin = clamp(opts.studyMinutes ?? 90, 0, 720);
  const contentMin = clamp(opts.contentMinutes ?? 30, 0, 480);
  const sportMin = clamp(opts.sportMinutes ?? 10, 0, 120);

  const raw = [];
  const warnings = [];
  let t = wake;
  const add = (dur, title, kind) => { raw.push({ start: t, end: t + dur, title, kind }); t += dur; };

  // Кешкі шолу жатардан 45 минут бұрын басталады
  const reviewStart = sleep - 45;
  if (reviewStart - wake < 60) throw new Error('Тұру мен жату арасы тым қысқа');

  add(15, 'Тұру: су ішу, жуыну, төсек жинау', 'routine');
  if (sportMin > 0) add(sportMin, `Таңғы разминка (${sportMin} мин)`, 'sport');
  add(30, 'Таңғы ас', 'routine');

  // Оқу: 25 минуттық блоктар, арасында 5 мин үзіліс, әр 2 блоктан кейін 15 мин
  let left = studyMin, done = 0, studyPlanned = 0;
  while (left > 0) {
    const dur = Math.min(POMODORO, left);
    if (t + dur > reviewStart) { warnings.push(`Оқуға уақыт жетпеді: ${left} минут сыймады`); break; }
    add(dur, `Оқу блогы ${done + 1}`, 'study');
    left -= dur; done++; studyPlanned += dur;
    if (left > 0) add(done % 2 === 0 ? 15 : 5, 'Үзіліс', 'break');
  }
  // Соңғы артық үзілісті алып тастау
  if (raw.length && raw[raw.length - 1].kind === 'break') { t = raw[raw.length - 1].start; raw.pop(); }

  if (contentMin > 0) {
    const withBreak = studyPlanned > 0;
    if (withBreak) add(10, 'Үзіліс', 'break');
    if (t + contentMin > reviewStart) {
      if (withBreak) { raw.pop(); t -= 10; }
      warnings.push('Контент блогына уақыт жетпеді');
    } else add(contentMin, `Контент блогы (${contentMin} мин)`, 'content');
  }

  if (t < reviewStart) raw.push({ start: t, end: reviewStart, title: 'Бос уақыт / басқа істер', kind: 'free' });
  raw.push({ start: reviewStart, end: reviewStart + 15, title: 'Кешкі шолу және ертеңгі жоспар', kind: 'review' });
  raw.push({ start: reviewStart + 15, end: sleep, title: 'Ұйқыға дайындық (телефонсыз)', kind: 'routine' });

  return {
    blocks: raw.map((b) => ({ start: formatTime(b.start), end: formatTime(b.end), title: b.title, kind: b.kind })),
    warnings,
    studyPlanned,
  };
}
