// Күн мен аптаны есептейтін таза функциялар (DOM жоқ, Node-та да жұмыс істейді).
// Күн кілті — "YYYY-MM-DD" мәтіні, жергілікті уақыт бойынша.

export const MONTHS = ['Қаңтар', 'Ақпан', 'Наурыз', 'Сәуір', 'Мамыр', 'Маусым',
  'Шілде', 'Тамыз', 'Қыркүйек', 'Қазан', 'Қараша', 'Желтоқсан'];
// Дүйсенбіден басталады
export const WEEKDAYS_SHORT = ['Дс', 'Сс', 'Ср', 'Бс', 'Жм', 'Сн', 'Жс'];
export const WEEKDAYS = ['Дүйсенбі', 'Сейсенбі', 'Сәрсенбі', 'Бейсенбі', 'Жұма', 'Сенбі', 'Жексенбі'];

const pad = (n) => String(n).padStart(2, '0');

// Date → "YYYY-MM-DD"
export function toKey(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// "YYYY-MM-DD" → Date (жергілікті түс уақыты, жаз/қыс уақытына сезімтал емес)
export function fromKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

export function todayKey(now = new Date()) {
  return toKey(now);
}

export function addDays(key, n) {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

// Апта күнінің нөмірі: 0 = дүйсенбі ... 6 = жексенбі
export function weekdayIndex(key) {
  return (fromKey(key).getDay() + 6) % 7;
}

export function isSunday(key) {
  return weekdayIndex(key) === 6;
}

// Аптаның дүйсенбісі
export function weekStart(key) {
  return addDays(key, -weekdayIndex(key));
}

// Аптаның 7 күні (дүйсенбі..жексенбі)
export function weekDays(key) {
  const start = weekStart(key);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function monthKey(key) {
  return key.slice(0, 7); // "YYYY-MM"
}

export function daysInMonth(year, month1) {
  return new Date(year, month1, 0).getDate(); // month1: 1..12
}

// Айдың қалған күндері, бүгінді қоса (31 желтоқсанда = 1)
export function daysLeftInMonth(key) {
  const [y, m, d] = key.split('-').map(Number);
  return daysInMonth(y, m) - d + 1;
}

// Ай торы: аптаға бөлінген күндер, бос орындар null (дүйсенбіден басталады)
export function monthGrid(year, month1) {
  const first = toKey(new Date(year, month1 - 1, 1, 12));
  const lead = weekdayIndex(first);
  const total = daysInMonth(year, month1);
  const cells = Array(lead).fill(null);
  for (let i = 0; i < total; i++) cells.push(addDays(first, i));
  while (cells.length % 7) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

// Екі кілт арасындағы күн саны (b - a)
export function diffDays(a, b) {
  return Math.round((fromKey(b) - fromKey(a)) / 86400000);
}

// "18 желтоқсан, бейсенбі" түріндегі жазу
export function formatLong(key) {
  const d = fromKey(key);
  return `${d.getDate()} ${MONTHS[d.getMonth()].toLowerCase()}, ${WEEKDAYS[weekdayIndex(key)].toLowerCase()}`;
}

export function formatShort(key) {
  const d = fromKey(key);
  return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3).toLowerCase()}`;
}

// "HH:MM" → тәулік басынан бергі минут
export function parseTime(t) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || ''));
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

// минут → "HH:MM" (24 сағаттан асса, айналып кетеді)
export function formatTime(min) {
  const v = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(v / 60))}:${pad(v % 60)}`;
}

export function nowMinutes(now = new Date()) {
  return now.getHours() * 60 + now.getMinutes();
}
