export function day(n = 0, from = new Date()) {
  const d = new Date(from);
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString('sv-SE');
}
export function status(t = {}, today = day()) {
  if (t.due && t.due <= today) return 'Due';
  return t.n >= 4
    ? 'Mastered'
    : t.n >= 2
      ? 'Familiar'
      : t.learn || t.weak
        ? 'Learning'
        : 'New';
}
// SM-2 adapted for date-only scheduling. Early correct recalls leave the due date intact.
export function review(t, q, today = day(), kind = 'card') {
  const from = new Date(today + 'T12:00:00');
  let n = t.n || 0,
    e = t.ease || 2.5,
    interval = t.interval || [0, 1, 3, 7, 15, 30][n] || 1;
  if (q < 3 || !n || !t.due || t.due <= today) {
    if (q < 3) {
      n = 0;
      interval = 0;
    } else {
      n++;
      interval =
        n === 1 ? 1 : n === 2 ? 6 : Math.min(3650, Math.ceil(interval * e));
    }
    t.ease = Math.max(1.3, e + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
    t.interval = interval;
    t.n = n;
    t.due = day(interval, from);
  }
  if (q >= 3) t.learn ||= today;
  t.weak = q < 4;
  t.confidence = q;
  (t.reviews ??= []).push([today, q, t.due, kind]);
}
export function fresh() {
  return {
    version: 1,
    name: '',
    goal: 10,
    words: {},
    lists: [],
    history: [],
    logs: {},
    xp: 0,
    lang: 'English',
    accent: 'GB',
    rate: 1,
    dark: false,
  };
}
const num = (x) => Number.isFinite(x) && x >= 0,
  obj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x),
  date = (x) => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x);
export function parse(raw, legacy = false) {
  let v = JSON.parse(raw);
  if (
    !obj(v) ||
    (!legacy && v.version !== 1) ||
    !obj(v.words) ||
    !obj(v.logs) ||
    !Array.isArray(v.lists)
  )
    throw Error('File format');
  let p = { ...fresh(), ...v };
  if (legacy && p.name === 'Learner') p.name = '';
  if (
    typeof p.name != 'string' ||
    ![5, 10, 15, 20, 50].includes(p.goal) ||
    !['GB', 'US'].includes(p.accent) ||
    ![0.7, 1, 1.3].includes(p.rate) ||
    !['English', 'Hindi', 'Urdu'].includes(p.lang) ||
    !Array.isArray(p.history) ||
    !num(p.xp)
  )
    throw Error('Settings');
  for (const [id, t] of Object.entries(p.words)) {
    if (
      !id.startsWith('#') ||
      !obj(t) ||
      (t.due && !date(t.due)) ||
      (t.learn && !date(t.learn)) ||
      ['interval', 'ease', 'n', 'tries', 'right'].some(
        (k) => t[k] != null && !num(t[k]),
      ) ||
      (t.reviews != null &&
        (!Array.isArray(t.reviews) ||
          !t.reviews.every(
            (r) => Array.isArray(r) && date(r[0]) && num(r[1]) && date(r[2]),
          )))
    )
      throw Error('Invalid word record');
  }
  for (const [k, l] of Object.entries(p.logs))
    if (
      !date(k) ||
      !obj(l) ||
      !['events', 'learn', 'tries', 'right'].every((f) => num(l[f]))
    )
      throw Error('Activity');
  for (const l of p.lists)
    if (
      !obj(l) ||
      typeof l.name !== 'string' ||
      !Array.isArray(l.ids) ||
      !l.ids.every((x) => typeof x === 'string')
    )
      throw Error('Collection');
  if (
    (p.start != null && !date(p.start)) ||
    (p.challengeNames != null &&
      (!Array.isArray(p.challengeNames) ||
        !p.challengeNames.every((x) => typeof x === 'string'))) ||
    !p.history.every(
      (v) =>
        obj(v) &&
        typeof v.name === 'string' &&
        date(v.date) &&
        num(v.n) &&
        num(v.score),
    )
  )
    throw Error('Invalid history');
  if (
    p.session &&
    (!Array.isArray(p.session) ||
      !p.session.every((x) => typeof x === 'string'))
  )
    throw Error('Session');
  return p;
}
export const key = 'wordora.v1';
export function load(storage) {
  let current = storage.getItem(key),
    old = storage.getItem('lexora');
  return current != null
    ? parse(current)
    : old != null
      ? parse(old, true)
      : fresh();
}
export function record(p, o, q, kind, today = day()) {
  const t = (p.words[o.id] ??= {}),
    l = (p.logs[today] ??= { learn: 0, right: 0, tries: 0, events: 0 });
  l.events++;
  if (kind === 'practice') {
    l.tries++;
    t.tries = (t.tries || 0) + 1;
    if (q >= 3) {
      l.right++;
      t.right = (t.right || 0) + 1;
    }
  }
  if (!t.learn && q >= 3) {
    l.learn++;
    p.xp += 10;
  }
  review(t, q, today, kind);
}
export function dueWords(data, p, today = day()) {
  let t = (o) => p.words[o.id];
  return data
    .filter((o) => t(o)?.due <= today)
    .sort(
      (a, b) =>
        Number(!!t(b).weak) - Number(!!t(a).weak) ||
        t(a).due.localeCompare(t(b).due),
    );
}
