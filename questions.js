import { cap, uniq, shuffle } from './ui.js';
const cloze =
  'The board took a [prudent] approach to lending. It hired a [meticulous] auditor to examine every receipt and [scrutinise] each claim. Her [candid] report highlighted several risks and proposed measures to [mitigate] them.';
export function question(o, j, groups, pool, by) {
  let prompt = 'Choose the meaning of',
    word = o.w,
    field = 'g',
    ans = o.g,
    ex = o.e.find((e) => new RegExp('\\b' + o.w + '\\b', 'i').test(e)) || '',
    blank = ex.replaceAll(new RegExp('\\b' + o.w + '\\b', 'gi'), '_____');
  if (j == 0 || j == 1) {
    field = j == 1 ? 'a' : 's';
    ans = o[field].split(',')[0];
    prompt = j == 1 ? 'Find the opposite' : 'Find the synonym';
  }
  if (j === 9) {
    prompt = 'What does “' + o.w + '” mean in this example?';
    word = '';
    prompt += ' “' + cap(ex) + '”';
  }
  if ([2, 4, 5, 6, 10, 14].includes(j)) {
    field = 'w';
    ans = o.w;
    word = '';
    prompt =
      j == 2
        ? 'Which entry means “' + o.g + '”?'
        : j == 14
          ? 'Unscramble the letters · ' +
            shuffle(o.w.toUpperCase()).join(' ') +
            '  (' +
            o.g +
            ')'
          : j == 10
            ? cloze.replaceAll(/\[(.*?)\]/g, (_, w) => (w == o.w ? '_____' : w))
            : j == 6
              ? 'Replace the bracketed description · ' +
                blank.replace('_____', '[' + o.g + ']')
              : j == 5
                ? 'Complete the sentence · ' +
                  cap(ex.slice(0, ex.toLowerCase().indexOf(o.w))) +
                  '_____ (' +
                  o.g +
                  ')'
                : (j == 9
                    ? 'Which word fits this context? '
                    : 'Fill the blank · ') + cap(blank);
  }
  if (j === 8) {
    let x = o.w,
      n = Math.floor(x.length / 2),
      mis = uniq([
        x.slice(0, n) + x.slice(n + 1),
        x.slice(0, n) + x[n] + x.slice(n),
        x.slice(0, n - 1) + x[n] + x[n - 1] + x.slice(n + 1),
        x + 'e',
        x[0] + x,
      ]).filter((w) => w != x && !by(w));
    prompt = 'Choose the correct spelling · ' + o.g;
    word = '';
    let a = shuffle([x, ...mis.slice(0, 3)]);
    return {
      o,
      j,
      prompt,
      word,
      answers: a,
      correct: a.indexOf(x),
      notes: a.map((w) =>
        w == x
          ? o.g
          : 'Compare ' +
            w +
            ' with ' +
            x +
            '. The first difference is at letter ' +
            ([...w].findIndex((c, i) => x[i] != c) < 0
              ? w.length + 1
              : 1 + [...w].findIndex((c, i) => x[i] != c)) +
            '.',
      ),
    };
  }
  let choices = [{ a: ans, n: o.w + ' — ' + o.g }],
    arr = groups[o.p] || pool;
  for (let z = 0; z < 150 && choices.length < 4; z++) {
    let v = arr[Math.floor(Math.random() * arr.length)];
    if (z > 90) v = pool[Math.floor(Math.random() * pool.length)];
    let a = ['s', 'a'].includes(field) ? v.w : v[field];
    if (
      !a ||
      v == o ||
      v.g == o.g ||
      choices.some((y) => y.a == a || y.n.endsWith(' — ' + v.g)) ||
      [o.s, o.a, o.w].join(', ').split(', ').includes(v.w) ||
      v.s.split(', ').includes(o.w)
    )
      continue;
    choices.push({ a, n: v.w + ' — ' + v.g });
  }
  choices = shuffle(choices);
  return {
    o,
    j,
    prompt,
    word,
    answers: choices.map((y) => y.a),
    correct: choices.findIndex((y) => y.a == ans),
    notes: choices.map((y) => y.n),
  };
}
export const modes = [
  ['Guess the meaning', 'lightbulb', -1],
  ['Guess the word', 'text', 2],
  ['Synonyms', 'equal', 0],
  ['Antonyms', 'split', 1],
  ['Fill the gap', 'pencil', 4],
  ['Spelling', 'spell-check', 8],
  ['Sentence completion', 'file-text', 5],
  ['Words in context', 'book-open', 9],
  ['Word scramble', 'shuffle', 14],
  ['Replace a phrase', 'repeat-2', 6],
  ['Complete a passage', 'newspaper', 10],
];
export function candidates(pool, j, by) {
  if (j === 10) return [...cloze.matchAll(/\[(.*?)\]/g)].map((m) => by(m[1]));
  return pool.filter((o) => {
    if (j === 0 || j === 1)
      return (
        Boolean(o[j ? 'a' : 's']) && o[j ? 'a' : 's'].split(',')[0] !== o.w
      );
    if (j === 8) return o.c.includes('spell');
    if (j === 14) return /^[a-z]{5,10}$/.test(o.w);
    if ([4, 5, 6, 9].includes(j)) {
      let ex = o.e.find((e) => new RegExp('\\b' + o.w + '\\b', 'i').test(e));
      return (
        ex &&
        ex.split(' ').length >= 5 &&
        (j !== 5 || ex.toLowerCase().indexOf(o.w) > 9)
      );
    }
    return o.g.length < 140;
  });
}
