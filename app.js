import { highlights, seed, picks } from './seed.js';
let ready = false,
  pending = null;
import {
  $,
  main,
  dlg,
  esc,
  cap,
  num,
  shuffle,
  I,
  fmt,
  button as B,
  icon as ic,
  select,
  title,
  countBar,
  blank,
} from './ui.js';
import {
  day,
  status,
  load,
  key,
  parse,
  fresh,
  record,
  dueWords,
} from './learning.js';
import { topics, levels, catalog, search, indexAsync } from './catalog.js';
import { question, modes, candidates } from './questions.js';
import { speak, stop } from './speech.js';
import { articles } from './reading.js';

const nav = [
  ['Home', 'house'],
  ['Explore', 'compass'],
  ['Learn', 'book-open'],
  ['Practice', 'dumbbell'],
  ['My Words', 'bookmark'],
];
const route = (i) => nav[i][0].toLowerCase().replace(' ', '-');
let p,
  words,
  map,
  sets,
  groups,
  session,
  quiz,
  shown = 24,
  filter = {},
  results = [],
  active,
  toastTimer,
  blocked = false,
  playing = false,
  restore,
  sourcePage;
const stat = (o) => p.words[o.id] || {},
  edit = (o) => (p.words[o.id] ??= {}),
  by = (w) => map.get(w),
  idx = (o) => o.index;
const page = () => location.hash.slice(1) || 'home';
const today = () =>
  p.logs[day()] || { learn: 0, events: 0, tries: 0, right: 0 };
const learned = () => Object.values(p.words).filter((x) => x.learn).length;
const due = () => dueWords(words, p);
const week = () => Array.from({ length: 7 }, (_, i) => day(i - 6));
function streak() {
  let k = today().events ? 0 : 1,
    n = 0;
  while (p.logs[day(-k++)]?.events) n++;
  return n;
}
function notify(msg) {
  $('#notice').textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($('#notice').textContent = ''), 4000);
}
function save() {
  if (blocked) {
    notify('Storage unavailable. Export your data to keep this session.');
    return;
  }
  try {
    localStorage.setItem(key, JSON.stringify(p));
  } catch {
    notify('Could not save. Export your progress from Settings.');
  }
}
function go(path) {
  if (page() === path) {
    if (path === 'learn' && !session) learn();
    else render();
  } else location.hash = path;
}
function modal(label, body) {
  dlg.innerHTML = `<div class="between"><h2 id="dialog-title">${label}</h2>${ic('close', 'x', 'Close')}</div>${body}<div id="dialog-status" role="status"></div>`;
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  dlg.querySelector('button')?.focus();
}
function shell() {
  document.body.classList.toggle('dark', !!p.dark);
  $('meta[name="theme-color"]').content = p.dark ? '#0F172A' : '#6366F1';
  $('header').innerHTML =
    `<div class="bar"><a class="logo" href="#home"><img src="mark.svg" alt="" width="39" height="39">Wordora</a>
 <nav aria-label="Primary">${nav.map(([name, i], k) => `<a href="#${route(k)}" ${page() === route(k) ? 'aria-current="page"' : ''}>${I(i)}${name}</a>`).join('')}</nav>
 <div class="row tools">${ic('go:progress', 'chart-no-axes-column', 'Your progress')}${ic('theme', p.dark ? 'sun' : 'moon', p.dark ? 'Light mode' : 'Dark mode')}${ic('settings', 'settings', 'Settings')}${B(esc(p.name.trim()[0]?.toUpperCase() || 'W'), 'settings', '', 'avatar', 'Profile')}</div></div>`;
}

function render() {
  if (!ready && page() !== 'home') {
    shell();
    main.innerHTML = '<p role="status">Opening your library…</p>';
    return;
  }
  if (dlg.open) dlg.close();
  stop();
  playing = false;
  document.body.classList.remove('focus');
  shell();
  let path = page();
  document.title =
    'Wordora · ' +
    (path === 'home' ? 'A world of words.' : cap(path.replace('-', ' ')));
  if (path !== sourcePage) {
    filter = {};
    shown = 24;
  }
  sourcePage = path;
  const screens = {
    home,
    explore: library,
    'my-words': library,
    learn,
    practice,
    progress,
    reading,
  };
  if (!Object.hasOwn(screens, path)) {
    go('home');
    return;
  }
  if (path === 'learn' && session) flash();
  else if (path === 'practice' && quiz) draw();
  else screens[path]();
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
function section(h, link = '', action = '') {
  return `<div class="between section"><h2>${h}</h2>${link ? B(link + I('arrow-right', 16), action, '', 'link') : ''}</div>`;
}
const nextIcon = I('chevron-right', 18);
function tile(h, p, action, icon, n, art = '') {
  return B(
    `${art ? '<img class="art" src="' + art + '.svg" alt="">' : '<span class="paint c' + (n % 6) + '">' + I(icon, 24) + '</span>'}<span class="stretch"><strong>${h}</strong><small>${p}</small></span>${nextIcon}`,
    action,
    '',
    'box tile',
  );
}
function topicCards(indices) {
  return (
    '<div class="topics">' +
    indices
      .map((i) =>
        tile(
          topics[i][0],
          num(sets[i].length) + ' entries',
          'topic:' + i,
          topics[i][1],
          i,
        ),
      )
      .join('') +
    '</div>'
  );
}
const bookmark = (o) =>
  ic(
    'save:' + idx(o),
    'bookmark',
    stat(o).bm ? 'Remove bookmark' : 'Bookmark',
    stat(o).bm ? 'marked' : '',
  );
const sound = (o) => ic('sound:' + idx(o), 'volume-2', 'Hear ' + o.w, 'sound');
function summary() {
  const n = learned(),
    master = Object.values(p.words).filter(
      (t) => status(t) === 'Mastered',
    ).length;
  return `<div class="box summary">${[
    ['book-open', num(n), 'Words learned'],
    ['trophy', num(master), 'Mastered'],
    [
      'bookmark',
      num(Object.values(p.words).filter((t) => t.bm).length),
      'Bookmarks',
    ],
    [
      'calendar-days',
      num(Object.values(p.logs).filter((l) => l.events).length),
      'Active days',
    ],
  ]
    .map(
      ([i, x, y], j) =>
        `<div class="row"><span class="paint c${j}">${I(i, 22)}</span><span><strong>${x}</strong><small>${y}</small></span></div>`,
    )
    .join('')}</div>`;
}
function dailyWord() {
  if (!p.start) {
    p.start = day();
    save();
  }
  const d =
    Math.max(
      0,
      Math.round((Date.parse(day()) - Date.parse(p.start)) / 86400000),
    ) || 0;
  const dailyPool = sets[19].filter(
    (o) => o.i && o.w.length < 14 && o.g.length <= 68 && o.e.length >= 2,
  );
  return by(highlights[d]) || dailyPool[d % dailyPool.length] || by('luminous');
}
function home() {
  let o = dailyWord(),
    n = today().learn,
    total = p.goal,
    goal = n >= total,
    dt = day(),
    waiting = Object.values(p.words).filter((t) => t.due <= dt).length,
    h = new Date().getHours(),
    g = h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening';
  const recommended = sets
    .slice(0, 7)
    .map((s, i) => ({
      i,
      score: s.filter((o) => stat(o).bm || stat(o).learn).length / s.length,
    }))
    .sort((a, b) =>
      (a.score === 1 ? -1 : a.score) < (b.score === 1 ? -1 : b.score)
        ? 1
        : b.score === a.score
          ? 0
          : -1,
    )
    .slice(0, 4)
    .map((t) => t.i);
  main.innerHTML = `<div class="between greeting"><h1>Good ${g}${p.name ? ', ' + esc(p.name) : ''}! <span class="sun">${I(g === 'evening' ? 'moon' : 'sun', 30)}</span></h1><span class="date row">${I('calendar-days', 18)}${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</span></div>
 <div class="duo"><article class="box feature">
 <div class="between"><div class="eyebrow row">${I('sparkles', 18)} Word of the day</div>${bookmark(o)}</div>
 <div class="row term">${B(esc(cap(o.w)), 'word:' + idx(o), '', 'serif')}${sound(o)}</div>
 <div class="row pronunciation">${o.i ? '/' + esc(o.i) + '/　· ' : ''}<i>${o.p}</i></div>
 <p>${esc(cap(o.g))}${/[.!?]$/.test(o.g) ? '' : '.'}</p>
 ${B('Explore word ' + I('arrow-right', 17), 'word:' + idx(o), '', 'featureBtn')}</article>
 <section class="box today"><div class="between"><h2>Today’s progress</h2>${ic('goal', 'pencil', 'Edit daily goal')}</div>
 <div class="row measures"><div class="ring" style="--value:${Math.min(100, (n / total) * 100)}%"><div><b>${n}<span> / ${total}</span></b><small>Daily goal</small></div></div>
 <div class="metrics">${B(I('book-open', 18) + ' Learned today <b>' + n + '</b>', 'go:progress')}${B(I('refresh-cw', 18) + ' Due for review <b>' + waiting + '</b>', 'review')}${B(I('flame', 19) + ' Day streak <b>' + streak() + '</b>', 'go:progress')}</div></div>
 ${B((p.session?.length ? 'Continue learning' : goal ? 'Keep learning' : 'Start learning') + I('arrow-right', 18), 'resume', '', 'primary wide')}</section></div>
 ${section('Quick practice', 'All activities', 'go:practice')}<div class="three">
 ${tile('Flashcards', 'Recall at your pace', 'resume', '', 0, 'cards')}${tile('Quick quiz', 'Five quick questions', 'quick', '', 1, 'puzzle')}${tile('Smart review', waiting ? waiting + ' due today' : 'Revisit tricky words', 'review', '', 2, 'clock')}</div>
 ${section('Recommended topics', 'Explore all', 'go:explore')}${topicCards(recommended)}
 ${section('Your journey', 'View progress', 'go:progress')}${summary()}<footer>A world of words. <span>Discover. Learn. Remember. Express.</span></footer>`;
}
const choices = (list, start = 0) => list.map((x, i) => [i + start, x]);
function library() {
  const mine = page() === 'my-words';
  main.innerHTML =
    title(
      mine ? 'My Words' : 'Explore',
      mine
        ? 'Keep favourite words together and revisit them anytime.'
        : num(words.length) + ' words and expressions to discover.',
      mine
        ? B('New collection', 'new', 'plus', 'primary')
        : B('Reading room', 'go:reading', 'newspaper', 'outline'),
    ) +
    `<div class="filters"><label class="search row">${I('search')}<input id="search" type="search" aria-label="Search words" placeholder="Search words, meanings or synonyms" value="${esc(filter.q || '')}"></label>
 ${mine ? select('list', 'Collection', [['', 'All my words'], ['saved', 'Bookmarks'], ['fav', 'Favourites'], ['weak', 'Difficult'], ['known', 'Known'], ...choices(p.lists.map((l) => l.name))], filter.list ?? '') : ''}
 ${select('topic', 'Topic', [['', 'All topics'], ...choices(topics.map((t) => t[0]))], filter.topic ?? '')}
 ${select('difficulty', 'Difficulty', choices(levels), filter.difficulty || 0)}
 ${select('status', 'Learning status', ['All statuses', 'New', 'Learning', 'Due', 'Familiar', 'Mastered'], filter.status)}
 ${select('sort', 'Sort order', ['Suggested', 'A–Z', 'Z–A'], filter.sort)}${B('Clear', 'clear', '', 'link')}</div>
 <small>Difficulty levels are estimates from the original library.</small>
 ${!mine && !filter.q && filter.topic == null ? '<details class="browse"><summary>Browse all topics</summary>' + topicCards(topics.map((_, i) => i)) + '</details>' : ''}
 <div id="matches"></div>`;
  matches();
}
function matches() {
  const f = filter,
    mine = page() === 'my-words',
    list = f.list,
    dt = day();
  const saved = new Set(p.lists.flatMap((l) => l.ids)),
    custom = new Set(p.lists[list]?.ids);
  results = search(sets[f.topic] || words, f.q || '').filter((o) => {
    let t = stat(o);
    if (
      mine &&
      !(list === 'saved'
        ? t.bm
        : list === 'fav'
          ? t.fav
          : list === 'weak'
            ? t.weak
            : list === 'known'
              ? t.learn
              : list
                ? custom.has(o.w)
                : t.bm || t.fav || t.learn || t.weak || saved.has(o.w))
    )
      return false;
    return (
      (!+f.difficulty || o.d == f.difficulty) &&
      (!f.status || f.status === 'All statuses' || f.status === status(t, dt))
    );
  });
  if (f.sort === 'A–Z' || f.sort === 'Z–A')
    results.sort(
      (a, b) => a.w.localeCompare(b.w) * (f.sort === 'A–Z' ? 1 : -1),
    );
  const n = results.length;
  $('#matches').innerHTML =
    `<div class="between section"><h2 role="status">${num(n)} result${n === 1 ? '' : 's'}</h2>${n ? '<div class="row wrap">' + B('Study', 'study-results', 'layers', 'outline') + B('Listen', 'audio-results', 'headphones', 'outline') + B('Practise', 'quiz-results', 'dumbbell', 'outline') + '</div>' : ''}</div>` +
    (n
      ? `<div class="three" id="grid">${results.slice(0, shown).map(wordCard).join('')}</div>${n > shown ? B('Show more', 'more', '', 'outline more') : ''}`
      : blank(
          mine ? 'No words here yet' : 'No matching entries',
          mine
            ? 'Bookmark a word or change your filters.'
            : 'Try a shorter search or clear your filters.',
        ));
}
function wordCard(o) {
  return `<article class="box entry"><div class="between"><div class="row">${B(esc(cap(o.w)), 'word:' + idx(o), '', 'entryTitle')}${sound(o)}</div>${bookmark(o)}</div><small>${o.p} · ${levels[o.d]} · ${status(stat(o))}</small><p>${esc(cap(o.g))}</p>${B('View word ' + I('arrow-right', 16), 'word:' + idx(o), '', 'link')}</article>`;
}
function meaning(o) {
  const k = p.lang === 'Urdu' ? 'u' : 'h';
  return `<div class="between"><p class="definition">${esc(cap(o.g))}</p>${ic('say:' + idx(o) + ':g', 'volume-2', 'Read definition')}</div>
 ${p.lang === 'English' ? '' : '<div class="row"><span dir="auto">' + esc(o[k] || 'No translation available for this entry.') + '</span>' + (o[k] ? ic('say:' + idx(o) + ':' + k, 'volume-2', 'Read translation') : '') + '</div>'}
 ${o.e.length ? '<h3>' + (o.c.includes('root') || o.c.includes('affix') ? 'Word family' : 'In context') + '</h3>' + o.e.map((e, j) => '<blockquote class="between"><span>' + esc(cap(e)) + '</span>' + ic('say:' + idx(o) + ':e:' + j, 'volume-2', 'Read example ' + (j + 1)) + '</blockquote>').join('') : ''}
 ${[
   ['Synonyms', o.s],
   ['Antonyms', o.a],
 ]
   .map(([h, v]) => (v ? '<p><b>' + h + '</b> · ' + esc(v) + '</p>' : ''))
   .join('')}`;
}
function details(o) {
  active = o;
  let t = stat(o);
  let notes = articles.find((a) => Object.hasOwn(a[5], o.w))?.[5][o.w];
  const phrases = sets[18]
    .filter((z) => z.w.split(' ').includes(o.w) && z !== o)
    .slice(0, 6);
  let more = [
    ['Usage', notes],
    ['Memory cue', o.m],
    ['Origin', o.r],
    ['Related forms', o.f],
    ['Collocations', phrases.map((z) => z.w).join(', ')],
  ].filter((a) => a[1]);
  modal(
    'Word details',
    `<div class="between"><div class="term row"><h3 class="serif">${esc(cap(o.w))}</h3>${sound(o)}</div><div class="row">${bookmark(o)}${ic('fav', 'heart', t.fav ? 'Remove favourite' : 'Favourite', t.fav ? 'marked' : '')}</div></div>
 <small>${o.i ? '/' + esc(o.i) + '/ · ' : ''}${o.p} · ${levels[o.d]} (estimate)</small>
 <div class="between spaced"><b>${status(t)}${t.due ? ' · Review ' + fmt(t.due) : ''}</b>${select('language', 'Translation', ['English', 'Hindi', 'Urdu'], p.lang)}</div>
 ${meaning(o)}
 ${more.length ? '<details><summary>Word notes</summary>' + more.map(([name, v]) => '<p><b>' + name + '</b> · ' + esc(v) + '</p>').join('') + '</details>' : ''}
 ${
   t.reviews?.length
     ? '<details><summary>Review history</summary>' +
       t.reviews
         .slice()
         .reverse()
         .map(
           ([d, q, next]) =>
             '<p>' +
             esc(d) +
             ' · ' +
             (['', '', 'Again', 'Hard', 'Good', 'Easy'][q] || 'Reviewed') +
             ' · Next ' +
             esc(next) +
             '</p>',
         )
         .join('') +
       '</details>'
     : ''
 }
 <div class="row wrap spaced">${B('Collections', 'collections', 'folder-plus', 'outline')}${B(t.learn ? 'Review now' : 'Mark as known', t.learn ? 'single' : 'known', 'check', 'primary')}</div>`,
  );
}
function listForm(o) {
  modal(
    o ? 'Collections' : 'New collection',
    `<div class="stack">${o ? p.lists.map((l, j) => B(esc(l.name), 'membership:' + j, l.ids.includes(o.w) ? 'check' : 'plus', 'outline')).join('') : ''}
 <form id="newList" class="row"><input required maxlength="48" aria-label="Collection name" placeholder="Collection name" class="input">${'<button class="primary">' + (o ? 'Create & add' : 'Create') + '</button>'}</form></div>`,
  );
}
function learn() {
  main.innerHTML =
    title('Learn', 'Choose a few words for today. Stop whenever you like.') +
    '<div class="three">' +
    [
      tile(
        'Flashcards',
        p.session?.length ? 'Continue your set' : 'Start a daily set',
        'resume',
        '',
        0,
        'cards',
      ),
      tile(
        'Smart review',
        due().length + ' due for review',
        'review',
        '',
        2,
        'clock',
      ),
      tile('Audio learning', 'Listen continuously', 'audio', 'headphones', 1),
      tile('Difficult words', 'Focus on tricky recalls', 'weak', 'brain', 3),
      tile('Shuffle', 'Discover ten new words', 'random', 'shuffle', 4),
      tile(
        'Reading room',
        'Words in short passages',
        'go:reading',
        'newspaper',
        5,
      ),
    ].join('') +
    '</div>' +
    section('Learn by topic') +
    topicCards(topics.map((_, i) => i));
}
function queue() {
  let resume = p.session?.map(by).filter(Boolean);
  if (resume?.length) return resume;
  let a = [
    dailyWord(),
    ...sets.slice(0, 7).flat(),
    ...sets[21],
    ...sets[19],
    ...words,
  ];
  return [...new Set(a.filter((o) => !stat(o).learn && !stat(o).weak))].slice(
    0,
    p.goal - today().learn > 0 ? p.goal - today().learn : 5,
  );
}
function start(a, audio = false, remember = false) {
  if (!a.length) {
    modal(
      'All caught up',
      '<p>There are no words waiting in this set. Discover a new word or choose a different set.</p>' +
        B('Explore words', 'go:explore', 'compass', 'primary'),
    );
    return;
  }
  if (dlg.open) dlg.close();
  session = { a, i: 0, seen: audio, audio, remember };
  if (remember) {
    p.session = a.map((o) => o.w);
    save();
  }
  quiz = null;
  go('learn');
}
function flash() {
  let { a, i, seen, audio } = session,
    o = a[i];
  main.innerHTML = `<section class="study"><div class="between">${B('Leave', 'exit', 'x', 'link')}<strong>${audio ? 'Audio learning' : 'Flashcards'} · ${i + 1} / ${a.length}</strong>${ic('focus', document.body.classList.contains('focus') ? 'shrink' : 'expand', 'Toggle focus mode')}</div>${countBar(i + 1, a.length)}
 <article class="box studyCard"><div class="between"><small>${status(stat(o))}</small><div class="row">${bookmark(o)}${ic('settings', 'settings', 'Session settings')}</div></div>
 <div class="center"><div class="term row"><h1 class="serif">${esc(cap(o.w))}</h1>${sound(o)}</div><small>${o.i ? '/' + esc(o.i) + '/ · ' : ''}${o.p}</small></div>
 ${!seen ? '<p class="center">Can you recall the meaning?</p>' + B('Reveal meaning', 'reveal', 'book-open', 'primary wide') : `<div aria-live="polite">${meaning(o)}</div>${audio ? B(playing ? 'Pause' : 'Play continuously', 'play', playing ? 'pause' : 'play', 'primary wide') : '<h3>How did that feel?</h3><div class="ratings">' + ['Again', 'Hard', 'Good', 'Easy'].map((x, j) => B(x, 'rate:' + (j + 2), '', j === 2 ? 'primary' : 'outline')).join('') + '</div>'}`}
 </article>
 <div class="between">${B('Previous', 'prev', 'chevron-left', 'outline', '', i ? '' : 'disabled')}${B(i === a.length - 1 ? 'Finish' : 'Next', 'next', 'chevron-right', 'outline')}</div><small class="hint">← → Navigate · Space to reveal · 1–4 to rate</small></section>`;
}
function move(delta, auto = false) {
  stop();
  playing = false;
  let s = session;
  if (!s || s.i + delta < 0) return;
  s.i += delta;
  if (s.remember) {
    p.session = s.a.slice(s.i).map((o) => o.w);
    save();
  }
  if (s.i >= s.a.length) {
    session = null;
    document.body.classList.remove('focus');
    learn();
    modal(
      'Set finished',
      '<p>You’ve learned ' +
        today().learn +
        ' new words today. Your next reviews will appear automatically.</p>' +
        B('Back home', 'go:home', '', 'primary'),
    );
    return;
  }
  s.seen = s.audio;
  flash();
  if (auto) play();
  else focusMain();
}
function play() {
  if (playing) {
    stop();
    playing = false;
    flash();
    return;
  }
  let s = session,
    o = s.a[s.i];
  playing = true;
  flash();
  speak([o.w, o.g, ...o.e].join('. '), p, audioFail, () => {
    if (session === s && playing) move(1, true);
  });
}
function audioFail(m) {
  if (playing) {
    playing = false;
    flash();
  }
  if (dlg.open) $('#dialog-status').textContent = m;
  else notify(m);
}
function practice() {
  main.innerHTML =
    title(
      'Practice',
      'Short activities with helpful hints. Take all the time you need.',
      B('Quick quiz', 'quick', 'zap', 'primary'),
    ) +
    '<div class="three">' +
    modes
      .map(([name, i, j], k) => tile(name, '5 questions', 'mode:' + k, i, k))
      .join('') +
    tile('Daily challenge', '10 words · optional', 'challenge', 'target', 2) +
    '</div>';
}
const pool = () =>
  words.filter(
    (o) =>
      !['prefix', 'suffix', 'root'].includes(o.p) &&
      o.g.length < 135 &&
      o.w.length >= 4,
  );
function begin(j = -1, set = null, size = 5) {
  let a = set || candidates(pool(), j, by);
  if (!a.length) return notify('Try another set.');
  const items = (j === 10 ? a : shuffle(a)).slice(0, size);
  quiz = {
    round: items.map((o) => question(o, j, groups, words, by)),
    i: 0,
    wrong: [],
    name: modes.find((m) => m[2] === j)?.[0] || 'Practice',
  };
  session = null;
  go('practice');
}
function draw() {
  let { round, i, wrong, name } = quiz,
    z = round[i];
  if (!z) {
    main.innerHTML =
      '<div class="box study center">' +
      title(
        'Nice work!',
        round.length -
          wrong.length +
          ' of ' +
          round.length +
          ' recalled. ' +
          (wrong.length
            ? 'Your missed words are ready to review.'
            : 'You got every one.'),
      ) +
      '<div class="row wrap">' +
      (wrong.length
        ? B('Review these words', 'missed', 'refresh-cw', 'primary')
        : '') +
      B('More practice', 'exit', 'dumbbell', 'outline') +
      '</div></div>';
    return;
  }
  const done = z.pick != null;
  main.innerHTML = `<section class="study"><div class="between">${B('Leave', 'exit', 'x', 'link')}<b>${name}</b><span>${i + 1} / ${round.length}</span></div>${countBar(i + 1, round.length)}
 <article class="box studyCard"><h1 class="prompt">${esc(z.prompt)}</h1>
 ${z.word ? '<div class="term row"><span class="serif">' + esc(cap(z.word)) + '</span>' + sound(z.o) + '</div>' : ''}
 <div class="stack">${z.answers.map((a, n) => B('<span class="key">' + (n + 1) + '</span><span class="stretch">' + esc(a) + '</span>' + (done ? (n === z.correct ? I('circle-check') : n === z.pick ? I('circle-x') : '') : ''), 'answer:' + n, '', 'choice ' + (done ? (n === z.correct ? 'yes' : n === z.pick ? 'no' : '') : ''), '', done ? 'disabled' : '')).join('')}</div>
 ${
   done
     ? `<div id="feedback" tabindex="-1" role="status"><h3>${z.pick === z.correct ? 'That’s right!' : 'Answer · ' + esc(z.answers[z.correct])}</h3><p>${esc(cap(z.o.w) + ' — ' + z.o.g)}</p>${z.pick !== z.correct ? '<p>Your choice · ' + esc(z.notes[z.pick]) + '</p>' : ''}
 <details><summary>Compare the options</summary>${z.notes.map((n, k) => '<p>' + (k + 1) + ' · ' + esc(n) + '</p>').join('')}</details></div>${B(i === round.length - 1 ? 'Finish' : 'Next question', 'advance', 'arrow-right', 'primary wide')}`
     : ''
 }</article></section>`;
  if (done) {
    $('#feedback').focus({ preventScroll: true });
    $('#feedback').scrollIntoView({ block: 'nearest' });
  }
}
function answer(k) {
  let z = quiz?.round[quiz.i];
  if (!z || z.pick != null || !z.answers[k]) return;
  z.pick = k;
  let ok = k === z.correct;
  if (!ok) quiz.wrong.push(z.o);
  record(p, z.o, ok ? 4 : 2, 'practice');
  if (quiz.i === quiz.round.length - 1)
    p.history.unshift({
      name: quiz.name,
      date: day(),
      n: quiz.round.length,
      score: quiz.round.length - quiz.wrong.length,
    });
  save();
  draw();
}
function progress() {
  let n = learned(),
    dt = day(),
    a = week(),
    l = a.map((d) => p.logs[d]?.events || 0),
    peak = Math.max(1, ...l),
    growth = a.map(
      (d) =>
        Object.values(p.words).filter((t) => t.learn && t.learn <= d).length,
    );
  let tries = 0,
    right = 0;
  for (let x of Object.values(p.logs)) {
    tries += x.tries;
    right += x.right;
  }
  function chart(y, m) {
    return (
      '<div class="chart">' +
      a
        .map(
          (d, i) =>
            '<div><b>' +
            num(y[i]) +
            '</b><div style="height:' +
            (100 * y[i]) / m +
            'px"></div><small>' +
            new Date(d + 'T12:00').toLocaleDateString('en', {
              weekday: 'short',
            }) +
            '</small></div>',
        )
        .join('') +
      '</div>'
    );
  }
  let ds = due();
  main.innerHTML =
    title(
      'Your progress',
      streak() +
        ' day streak · ' +
        num(tries) +
        ' practice answers' +
        (tries ? ' · ' + Math.round((right * 100) / tries) + '% recalled' : ''),
      B('Review (' + ds.length + ')', 'review', 'refresh-cw', 'primary'),
    ) +
    summary() +
    section('Last seven days') +
    '<div class="two"><section class="box"><h2>Learning actions</h2>' +
    chart(l, peak) +
    '</section><section class="box"><h2>Words learned to date</h2>' +
    chart(growth, Math.max(1, n)) +
    '</section></div>' +
    section('Milestones') +
    '<div class="row wrap">' +
    [
      ['First word', n],
      ['Daily goal', Object.values(p.logs).some((v) => v.learn >= p.goal)],
      ['50 words', n >= 50],
      ['100 correct answers', right >= 100],
      ['First mastery', words.some((o) => status(stat(o), dt) === 'Mastered')],
    ]
      .map(
        ([t, on]) =>
          '<span class="badge row ' +
          (on ? 'earned' : '') +
          '">' +
          I(on ? 'award' : 'clock') +
          t +
          '<span class="sr">' +
          (on ? ' earned' : ' pending') +
          '</span></span>',
      )
      .join('') +
    '</div>' +
    section('Review calendar') +
    '<div class="box">' +
    Array.from({ length: 7 }, (_, j) => {
      const reviewDay = day(j);
      return (
        '<div class="between line"><span>' +
        (j ? fmt(day(j)) : 'Today and overdue') +
        '</span><b>' +
        (j
          ? Object.values(p.words).filter((t) => t.due === reviewDay).length
          : ds.length) +
        '</b></div>'
      );
    }).join('') +
    '</div>' +
    section('Activity history') +
    '<div class="box">' +
    (p.history
      .slice(0, 12)
      .map(
        (v) =>
          '<div class="between line"><span>' +
          esc(
            typeof v?.name === 'string' && !/mock|test|exam|year/i.test(v.name)
              ? v.name
              : 'Earlier activity',
          ) +
          ' · ' +
          esc(v.date) +
          '</span><b>' +
          esc(v.score) +
          ' / ' +
          esc(v.n) +
          '</b></div>',
      )
      .join('') || 'Finish a practice activity to see it here.') +
    '</div>';
}
function reading() {
  main.innerHTML =
    '<div class="study">' +
    title(
      'Reading room',
      'Short passages inspired by financial reporting. Open a highlighted word for details.',
    ) +
    articles
      .map(
        ([n, d, url, h, body, notes], i) =>
          '<article class="box spaced"><a target="_blank" rel="noopener" href="' +
          url +
          '">' +
          n +
          ' · ' +
          d +
          '</a><h2>' +
          h +
          '</h2><p class="reading">' +
          body.replace(new RegExp(Object.keys(notes).join('|'), 'g'), (w) =>
            B(w, 'word:' + idx(by(w)), '', 'inline'),
          ) +
          '</p><div class="row">' +
          B('Listen', 'read:' + i, 'volume-2', 'outline') +
          B('Practise', 'passage:' + i, 'dumbbell', 'primary') +
          '</div></article>',
      )
      .join('') +
    '</div>';
}
function settings() {
  stop();
  playing = false;
  modal(
    'Settings',
    `<div class="stack settings"><label>Display name<input name="name" maxlength="32" value="${esc(p.name)}" class="input" placeholder="Your name"></label>
 ${[
   ['goal', 'Daily goal', [5, 10, 15, 20, 50].map((v) => [v, v + ' words'])],
   ['lang', 'Translation', ['English', 'Hindi', 'Urdu']],
   [
     'accent',
     'Voice',
     [
       ['GB', 'British'],
       ['US', 'American'],
     ],
   ],
   [
     'rate',
     'Speech speed',
     [
       [0.7, 'Slow'],
       [1, 'Normal'],
       [1.3, 'Fast'],
     ],
   ],
 ]
   .map(
     ([k, l, opts]) =>
       '<div class="between">' + l + select(k, l, opts, p[k]) + '</div>',
   )
   .join('')}
 <small>Voices depend on your device. Some phonetic guides omit stress. Translations can include other senses of the same word.</small>
 <h3>Your data</h3><small>Progress stays in this browser. Keep a backup before changing devices.</small>
 <div class="row wrap">${B('Export', 'export', 'download', 'outline')}${B('Import', 'import', 'upload', 'outline')}${B('Reset progress', 'reset', '', 'danger')}</div>
 <input type="file" id="file" hidden accept="application/json,.json">
 <a href="credits.txt" target="_blank" rel="noopener">Sources and licences</a>${B('Done', 'close', '', 'primary')}</div>`,
  );
}
function backup() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(p)], { type: 'application/json' }),
  );
  a.download = 'Wordora-' + day() + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function confirmData(reset) {
  modal(
    reset ? 'Reset progress?' : 'Replace your Wordora data?',
    `<p>${reset ? 'This clears learning records, activity and scheduled reviews. Your bookmarks, favourites, collections and settings will stay.' : 'Importing replaces your current progress, collections and preferences.'} Your original Lexora record is untouched.</p><div class="row wrap">${B('Export first', 'export', '', 'outline')}${B('Cancel', 'close', '', 'outline')}${B(reset ? 'Yes, reset progress' : 'Replace and import', reset ? 'confirm-reset' : 'confirm-import', '', 'danger')}</div>`,
  );
}
function focusMain() {
  main.focus({ preventScroll: true });
  scrollTo(0, 0);
}
function toggleSave(o, btn) {
  let t = edit(o);
  t.bm = !t.bm;
  save();
  for (let b of document.querySelectorAll('[data-do="save:' + idx(o) + '"]')) {
    b.classList.toggle('marked', t.bm);
    b.title = t.bm ? 'Remove bookmark' : 'Bookmark';
    b.setAttribute('aria-label', b.title);
  }
  if (!dlg.open && page() === 'my-words') matches();
  if (!dlg.open && page() === 'home') {
    let el = $('.summary');
    el.outerHTML = summary();
  }
}
function act(target) {
  if (
    !ready &&
    ![
      'theme',
      'goal',
      'settings',
      'close',
      'sound',
      'word',
      'say',
      'save',
      'fav',
      'known',
      'collections',
      'membership',
      'export',
      'import',
      'reset',
      'confirm-reset',
      'confirm-import',
    ].includes(target.dataset.do.split(':')[0])
  ) {
    pending = target.dataset.do;
    notify('Opening the complete library…');
    return;
  }
  const [key, a, k, j] = target.dataset.do.split(':'),
    o = words[a];
  switch (key) {
    case 'theme':
      p.dark = !p.dark;
      save();
      shell();
      $('[data-do="theme"]').focus();
      break;
    case 'settings':
    case 'goal':
      settings();
      if (key === 'goal') $('select[name=goal]').focus();
      break;
    case 'close':
      dlg.close();
      break;
    case 'go':
      if (dlg.open) dlg.close();
      go(a);
      break;
    case 'save':
      toggleSave(o, target);
      break;
    case 'fav':
      edit(active).fav = !stat(active).fav;
      save();
      details(active);
      break;
    case 'word':
      details(o);
      break;
    case 'sound':
    case 'say':
    case 'read':
      if (playing) {
        playing = false;
        flash();
      }
      speak(
        key === 'read' ? articles[a][4] : k === 'e' ? o.e[j] : o[k || 'w'],
        p,
        audioFail,
        null,
        k === 'h' ? 'hi-IN' : k === 'u' ? 'ur-PK' : undefined,
      );
      break;
    case 'collections':
      listForm(active);
      break;
    case 'membership': {
      let l = p.lists[a],
        w = active.w;
      l.ids = l.ids.includes(w) ? l.ids.filter((x) => x !== w) : [...l.ids, w];
      save();
      listForm(active);
      break;
    }
    case 'new':
      active = null;
      listForm(null);
      break;
    case 'known':
      record(p, active, 5, 'known');
      save();
      details(active);
      break;
    case 'single':
      start([active]);
      break;
    case 'topic':
      sourcePage = 'explore';
      filter = { topic: a };
      shown = 24;
      go('explore');
      break;
    case 'clear':
      filter = {};
      shown = 24;
      library();
      $('#search').focus();
      break;
    case 'more': {
      let n = shown;
      shown += 24;
      matches();
      $('#grid').children[n].querySelector('button').focus();
      break;
    }
    case 'resume':
      start(queue(), false, true);
      break;
    case 'audio':
      start(queue(), true);
      break;
    case 'weak':
      start(words.filter((o) => stat(o).weak));
      break;
    case 'review':
      start(due());
      break;
    case 'random':
      start(shuffle(pool().filter((o) => !stat(o).learn)).slice(0, 10));
      break;
    case 'study-results':
    case 'audio-results':
      start(results.slice(0, 50), key === 'audio-results');
      break;
    case 'quiz-results':
      begin(-1, results);
      break;
    case 'focus':
      document.body.classList.toggle('focus');
      flash();
      $('[data-do="focus"]').focus();
      break;
    case 'exit':
      session = quiz = null;
      render();
      break;
    case 'prev':
      move(-1);
      break;
    case 'next':
      move(1);
      break;
    case 'reveal':
      session.seen = true;
      flash();
      $('.definition').setAttribute('tabindex', '-1');
      $('.definition').focus();
      break;
    case 'play':
      play();
      break;
    case 'rate':
      record(p, session.a[session.i], +a, 'card');
      save();
      move(1);
      break;
    case 'quick':
      begin(-1);
      break;
    case 'mode':
      begin(modes[a][2]);
      break;
    case 'challenge':
      if (p.challengeDate !== day() || !Array.isArray(p.challengeNames)) {
        p.challengeNames = shuffle(pool())
          .slice(0, 10)
          .map((o) => o.w);
        p.challengeDate = day();
        save();
      }
      begin(-1, p.challengeNames.map(by).filter(Boolean), 10);
      break;
    case 'passage':
      begin(4, Object.keys(articles[a][5]).map(by));
      break;
    case 'answer':
      answer(+a);
      break;
    case 'advance':
      quiz.i++;
      draw();
      focusMain();
      break;
    case 'missed':
      start(quiz.wrong);
      break;
    case 'export':
      backup();
      break;
    case 'import':
      $('#file').click();
      break;
    case 'reset':
      confirmData(true);
      break;
    case 'confirm-reset': {
      const next = fresh();
      for (const [id, t] of Object.entries(p.words))
        if (t.bm || t.fav) next.words[id] = { bm: !!t.bm, fav: !!t.fav };
      Object.assign(p, {
        words: next.words,
        logs: {},
        history: [],
        xp: 0,
        session: [],
        start: day(),
      });
      save();
      session = quiz = null;
      dlg.close();
      go('home');
      break;
    }
    case 'confirm-import':
      p = restore;
      save();
      session = quiz = null;
      dlg.close();
      go('home');
      break;
  }
}
document.addEventListener('click', (e) => {
  const current = e.target.closest('nav a[aria-current]');
  if (current && (session || quiz)) {
    session = quiz = null;
    render();
    return;
  }
  if (e.target.closest('.skip')) {
    e.preventDefault();
    main.focus();
    return;
  }
  const b = e.target.closest('button[data-do]');
  if (b) act(b);
});
document.addEventListener('submit', (e) => {
  e.preventDefault();
  if (e.target.id !== 'newList') return;
  const name = e.target.querySelector('input').value.trim();
  if (
    !name ||
    p.lists.some((l) => l.name.toLowerCase() === name.toLowerCase())
  ) {
    $('#dialog-status').textContent = 'Enter a unique collection name.';
    return;
  }
  p.lists.push({ name, ids: active ? [active.w] : [] });
  save();
  if (active) listForm(active);
  else {
    filter = {};
    dlg.close();
    library();
    notify('Collection created. Open a word to add it.');
  }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'search') {
    filter.q = e.target.value;
    shown = 24;
    matches();
  }
});
document.addEventListener('change', async (e) => {
  const el = e.target,
    v = el.value,
    n = el.name;
  if (el.id === 'file') {
    const f = el.files[0];
    if (!f) return;
    try {
      restore = parse(await f.text());
      confirmData(false);
    } catch {
      if ($('#dialog-status'))
        $('#dialog-status').textContent =
          'Choose a valid Wordora backup. Your data is unchanged.';
    }
    return;
  }
  if (n === 'language') {
    p.lang = v;
    save();
    details(active);
    return;
  }
  if (el.closest('dialog')) {
    if (n) p[n] = ['goal', 'rate'].includes(n) ? +v : v.trim();
    save();
    return;
  }
  if (n) {
    filter[n] = v;
    shown = 24;
    matches();
  }
});
dlg.addEventListener('close', () => {
  stop();
  playing = false;
  if (!map) return;
  if (page() === 'home') home();
  if (['explore', 'my-words'].includes(page())) {
    if (page() === 'my-words') library();
    else matches();
  }
  if (page() === 'learn' && session) flash();
  const el = document.querySelector('[data-do="word:' + active?.index + '"]');
  if (el && document.activeElement === document.body)
    el.focus({ preventScroll: true });
});
window.addEventListener('hashchange', () => {
  pending = null;
  if (page() !== 'learn') session = null;
  if (page() !== 'practice') quiz = null;
  render();
});
document.addEventListener('keydown', (e) => {
  if (
    dlg.open ||
    ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName) ||
    e.metaKey ||
    e.altKey ||
    e.ctrlKey
  )
    return;
  if (e.key === '/' && $('#search')) {
    e.preventDefault();
    $('#search').focus();
  }
  if (page() === 'learn' && session) {
    if (e.key === 'ArrowLeft') move(-1);
    if (e.key === 'ArrowRight') move(1);
    if (e.key === ' ' && e.target.tagName !== 'BUTTON' && !session.seen) {
      e.preventDefault();
      $('[data-do=reveal]').click();
    }
    if (!e.repeat && session.seen && !session.audio && /^[1-4]$/.test(e.key))
      $('[data-do="rate:' + (+e.key + 1) + '"]').click();
  }
  if (page() === 'practice' && quiz && /^[1-4]$/.test(e.key))
    answer(+e.key - 1);
});
async function dictionary() {
  if (typeof Worker !== 'undefined') {
    try {
      return await new Promise((resolve, reject) => {
        const worker = new Worker('./dictionary.worker.js', { type: 'module' }),
          rows = [];
        worker.onerror = (e) => {
          e.preventDefault();
          worker.terminate();
          reject(Error('Worker unavailable'));
        };
        worker.onmessage = ({ data }) => {
          if (Array.isArray(data)) {
            rows.push(...data);
            return;
          }
          worker.terminate();
          if (data?.error) reject(Error(data.error));
          else resolve(rows);
        };
      });
    } catch {
      /* Older browsers can still use the main-thread loader. */
    }
  }
  const r = await fetch('./data.json');
  if (!r.ok) throw Error('Library unavailable');
  return r.json();
}
async function init() {
  try {
    p = load(localStorage);
  } catch {
    p = fresh();
    blocked = true;
    notify('Saved data could not be read. The original record is protected.');
  }
  if (!localTheme()) p.dark = matchMedia('(prefers-color-scheme:dark)').matches;
  let early =
    page() === 'home' &&
    (!p.start ||
      Math.round((Date.parse(day()) - Date.parse(p.start)) / 86400000) <
        highlights.length);
  if (early) {
    words = seed;
    ({ map, sets } = catalog(seed));
    picks.forEach(
      (items, j) => (sets[j] = items.map((w) => ({ w, id: '#' + w }))),
    );
    words.forEach((o, i) => (o.index = i));
    render();
  }
  if (early && !document.hidden)
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
  const full = await dictionary();
  ({ map, sets } = await indexAsync(full));
  words = full;
  groups = Object.create(null);
  words.forEach((o, i) => {
    o.index = i;
    (groups[o.p] ??= []).push(o);
  });
  ready = true;
  save();
  if (active) active = by(active.w);
  if (!early || page() !== 'home' || !$('.feature')) render();
  else {
    for (const b of document.querySelectorAll('[data-do]')) {
      let [k, i, ...rest] = b.dataset.do.split(':');
      if (['word', 'sound', 'say', 'save'].includes(k) && seed[i])
        b.dataset.do = [k, idx(by(seed[i].w)), ...rest].join(':');
    }
    if (pending) {
      $('#notice').textContent = '';
      act({ dataset: { do: pending } });
    }
  }
  if ('serviceWorker' in navigator)
    navigator.serviceWorker
      .register('./sw.js')
      .catch(() => notify('Offline storage unavailable in this browser.'));
}
function localTheme() {
  try {
    return localStorage.getItem(key) || localStorage.getItem('lexora');
  } catch {
    return false;
  }
}
init().catch((e) => {
  console.error(e);
  main.innerHTML =
    '<h1>Couldn’t open the library</h1><p>Reconnect and reload the page. Your saved progress is untouched.</p><a href="./">Try again</a>';
});
