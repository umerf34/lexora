const $ = (x) => document.querySelector(x),
  main = $('main'),
  dlg = $('dialog'),
  esc = (v) =>
    String(v)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;'),
  cap = (w) => w.charAt(0).toUpperCase() + w.slice(1),
  num = (x) => x.toLocaleString('en-US'),
  uniq = (a) => [...new Set(a)],
  shuffle = (a) => {
    a = [...a];
    for (let i = a.length - 1; i > 0; i--) {
      let j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
const day = (n = 0) => {
    let d = new Date();
    d.setDate(d.getDate() + n);
    return d.toLocaleDateString('sv-SE');
  },
  fmt = (d) =>
    new Date(d + 'T12:00').toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
    }),
  I = (n, s = 20, fill = false) =>
    '<svg aria-hidden="true" width="' +
    s +
    '" height="' +
    s +
    '" viewBox="0 0 24 24" stroke="currentColor" fill="' +
    (fill ? 'currentColor' : 'none') +
    '" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">' +
    (icons[n] || icons.star) +
    '</svg>',
  B = (t, fn, cl = 'btn', ic = '', title = '') =>
    `<button class="${cl}" onclick="${esc(fn)}" ${title ? 'title="' + esc(title) + '" aria-label="' + esc(title) + '"' : ''}>${ic ? I(ic, 19) : ''}${t}</button>`,
  ib = (n, fn, title, on = false) =>
    B(I(n, 20, on), fn, 'ico ' + (on ? 'green' : ''), '', title),
  sel = (a, v, fn, t) =>
    `<select aria-label="${t}" onchange="${fn}">${a
      .map((o) => {
        let [x, y] = Array.isArray(o) ? o : [o, o];
        return (
          '<option value="' +
          esc(x) +
          '" ' +
          (x == v ? 'selected' : '') +
          '>' +
          esc(y) +
          '</option>'
        );
      })
      .join('')}</select>`,
  track = (n) =>
    '<div class="track"><div style="width:' +
    Math.min(100, n) +
    '%"></div></div>',
  heading = (h, p = '', extra = '') =>
    `<div class="between intro"><div><h1>${h}</h1>${p ? '<p>' + p + '</p>' : ''}</div>${extra}</div>`,
  sec = (h, a = '') =>
    '<div class="between sec"><h2>' + h + '</h2>' + a + '</div>',
  pill = (t) => '<span class="pill">' + esc(t) + '</span>';
const cats = {
    daily: ['Daily Vocabulary', 'sun'],
    syn: ['Synonyms', 'equal'],
    ant: ['Antonyms', 'split'],
    one: ['One Word Substitution', 'whole-word'],
    idiom: ['Idioms & Phrases', 'message-circle'],
    phrasal: ['Phrasal Verbs', 'layers'],
    root: ['Root Words', 'brain'],
    affix: ['Prefixes & Suffixes', 'text'],
    sound: ['Homonyms, Homophones & Homographs', 'ear'],
    confused: ['Commonly Confused Words', 'shuffle'],
    foreign: ['Foreign Expressions', 'languages'],
    editorial: ['Editorial Vocabulary', 'newspaper'],
    bank: ['Banking & Finance', 'landmark'],
    spell: ['Frequently Misspelled Words', 'spell-check'],
    coll: ['Collocations', 'link'],
    context: ['Contextual Vocabulary', 'book-open-text'],
    focus: ['Exam Essentials', 'graduation-cap'],
    exam: ['Past Exam Words', 'graduation-cap'],
    advanced: ['Advanced English', 'award'],
    core: ['Guided Cards', 'sparkles'],
  },
  exams = [
    'All exams',
    'IBPS PO',
    'IBPS Clerk',
    'SBI PO',
    'SBI Clerk',
    'RBI',
    'RRB',
    'SSC CGL',
    'SSC CHSL',
    'UPSC',
  ],
  levels = ['All levels', 'Easy', 'Intermediate', 'Advanced'],
  states = [
    'All statuses',
    'New',
    'Learning',
    'Needs Revision',
    'Difficult',
    'Mastered',
  ],
  nav = [
    ['Dashboard', 'layout-dashboard'],
    ['Word Library', 'library'],
    ['Flashcards', 'layers'],
    ['Practice', 'list-checks'],
    ['Revision', 'refresh-cw'],
    ['Editorials', 'newspaper'],
    ['Saved Words', 'bookmark'],
    ['My Progress', 'chart-no-axes-column'],
    ['Audio Learning', 'headphones'],
  ];
let P = {
    words: {},
    logs: {},
    lists: [],
    history: [],
    xp: 0,
    goal: 10,
    rate: 1,
    accent: 'GB',
    lang: 'English',
    exam: 0,
    name: 'Learner',
    ...JSON.parse(localStorage.lexora || '{}'),
  },
  D = [],
  pool = [],
  daily = [],
  page = 0,
  filter = {},
  deck = [],
  index = 0,
  face = true,
  auto = false,
  timer,
  timeout,
  toastid,
  utter,
  quiz,
  session = '',
  shown = 36,
  focusMode = false;
function save() {
  try {
    localStorage.lexora = JSON.stringify(P);
  } catch {
    toast('Storage is full. Progress may not persist.');
  }
}
function toast(t) {
  $('#toast').textContent = t;
  clearTimeout(toastid);
  toastid = setTimeout(() => ($('#toast').textContent = ''), 3000);
}
function modal(h, html) {
  dlg.innerHTML =
    '<div class="between"><h2>' +
    h +
    '</h2>' +
    ib('x', 'dlg.close()', 'Close') +
    '</div><hr>' +
    html;
  dlg.showModal();
}
const stat = (o) => P.words['#' + o.w] || {},
  has = (o, c) => o.c.includes(c),
  state = (o) => {
    let t = stat(o);
    return t.weak
      ? 'Difficult'
      : t.due <= day()
        ? 'Needs Revision'
        : t.n >= 4
          ? 'Mastered'
          : t.n
            ? 'Learning'
            : 'New';
  },
  due = (o) => stat(o).due <= day(),
  learned = (o) => !!stat(o).learn,
  master = (o) => state(o) == 'Mastered',
  count = (f) => D.filter(f).length,
  log = () => (P.logs[day()] ??= { learn: 0, right: 0, tries: 0, events: 0 }),
  accuracy = (t) =>
    t.tries ? Math.round((100 * t.right) / t.tries) + '%' : '—',
  streak = () => {
    let i = log().events ? 0 : 1,
      n = 0;
    while (P.logs[day(-i++)]?.events) n++;
    return n;
  },
  total = () =>
    Object.values(P.logs).reduce(
      (a, b) => ({ right: a.right + b.right, tries: a.tries + b.tries }),
      { right: 0, tries: 0 },
    ),
  lv = () => 1 + Math.floor(P.xp / 100);
function edit(o) {
  return (P.words['#' + o.w] ??= {});
}
function record(o, ok, test = false, easy = false) {
  let t = edit(o),
    l = log();
  l.events++;
  if (test) {
    l.tries++;
    t.tries = (t.tries || 0) + 1;
    if (ok) {
      t.right = (t.right || 0) + 1;
      l.right++;
      P.xp += 5;
    }
  }
  if (ok) {
    if (!t.learn) {
      t.learn = day();
      l.learn++;
      P.xp += 10;
    } else if (t.due <= day()) P.xp += 3;
    if (!t.n || t.due <= day()) t.n = Math.min(5, (t.n || 0) + (easy ? 2 : 1));
    t.weak = false;
    t.due = day([0, 1, 3, 7, 15, 30][t.n]);
  } else {
    t.n = 0;
    t.weak = true;
    t.due = day();
  }
  save();
  chromeUI();
}
function relevant(o, x) {
  return (
    !+x ||
    has(o, 'core') ||
    (x <= 6
      ? has(o, 'bank') ||
        has(o, 'editorial') ||
        {
          1: ['context', 'coll'],
          2: ['spell', 'confused', 'context'],
          3: ['advanced', 'context', 'idiom'],
          4: ['phrasal', 'coll', 'context'],
          5: ['advanced', 'foreign'],
          6: ['one', 'spell', 'context'],
        }[x].some((k) => has(o, k) && (![2, 4, 6].includes(+x) || o.d < 3))
      : x <= 8
        ? o.c.some((c) =>
            [
              'spell',
              'one',
              'idiom',
              'phrasal',
              'exam',
              'confused',
              'ant',
            ].includes(c),
          ) &&
          (x == 7 || o.d < 3)
        : o.c.some((c) =>
            ['advanced', 'editorial', 'foreign', 'root', 'context'].includes(c),
          ))
  );
}
function getDaily() {
  let key = day();
  if (P.date !== key || !P.daily?.length) {
    let fresh = !P.date,
      offset = fresh ? 0 : ((P.offset || 0) + 1) % 20;
    P.offset = offset;
    P.date = key;
    let a = pool.filter((o) => relevant(o, P.exam) && !learned(o));
    P.daily = uniq([
      ...D.slice(offset, 20)
        .concat(D.slice(0, offset))
        .filter((o) => !learned(o))
        .slice(0, P.exam ? 3 : 20),
      ...shuffle(
        a.filter((o) => has(o, 'focus') && o.h && o.u && o.e.length >= 2),
      ),
      ...shuffle(a.filter((o) => o.h && o.u && o.e.length >= 2)),
      ...shuffle(a),
      ...shuffle(pool),
    ])
      .slice(0, 50)
      .map((o) => o.w);
    save();
  }
  daily = P.daily
    .map((w) => D.find((o) => o.w === w))
    .filter(Boolean)
    .slice(0, P.goal);
}
function toggleMenu() {
  document.body.classList.toggle('open');
}
function chromeUI() {
  document.body.classList.toggle('dark', !!P.dark);
  document.body.classList.toggle('focus', focusMode);
  $('aside').innerHTML =
    `<button class="logo" onclick="go(0)"><svg width="37" height="40" viewBox="0 0 40 40"><path fill="#0aae89" d="M3 6Q11 6 18 12V33Q11 27 3 27Z"/><path fill="#007c68" d="M21 12Q29 6 37 6V27Q29 27 21 33Z"/><path fill="#50c6a7" d="M20 10Q18 2 30 1Q29 8 20 10"/><path d="M2 31Q11 31 19.5 36Q29 31 38 31" fill="none" stroke="#008775" stroke-width="2.7" stroke-linecap="round"/></svg>Lexora</button>` +
    nav
      .map(
        ([n, i], k) =>
          (k == 5
            ? '<div class="group">PERSONAL</div>'
            : k == 0
              ? '<div class="group" style="margin-top:0">LEARNING</div>'
              : '') +
          B(n, 'go(' + k + ')', 'nav ' + (page == k ? 'active' : ''), i),
      )
      .join('') +
    `<div class="grow"></div><button class="level" onclick="go(7)"><div class="row green small">${I('award')}Level ${lv()}</div>${track(P.xp % 100)}<small class="tiny">${100 - (P.xp % 100)} XP to next level</small></button>` +
    B('Settings', 'settings()', 'nav', 'settings');
  $('header').innerHTML =
    B('', 'toggleMenu()', 'mobile', 'menu', 'Open menu') +
    `<label class="row search">${I('search')}<input id="query" type="search" autocomplete="off" placeholder="Search words, meanings, roots..." aria-label="Search vocabulary" value="${esc(filter.q || '')}" oninput="doSearch(this.value)"><kbd>/</kbd></label><div class="grow hide"></div><button class="small hide" onclick="go(7)"><span style="color:#fa8138">${I('flame', 21, true)}</span>${streak()} day${streak() == 1 ? '' : 's'}</button><button class="small hide" onclick="go(7)"><span style="color:#f2ad1b">${I('zap', 20, true)}</span>${num(P.xp)} XP</button><div class="divider hide"></div>` +
    ib(P.dark ? 'sun' : 'moon', 'theme()', 'Switch theme') +
    B(
      esc(P.name.trim().split(/\s+/).slice(0,2).map(x=>x.charAt(0)).join('').toUpperCase()),
      'settings()',
      'avatar',
      '',
      'Profile & settings',
    );
}
function settings() {
  modal(
    'Settings',
    `<div class="stack"><label>Display name<input class="input" id="username" maxlength="30" value="${esc(P.name)}" onchange="P.name=this.value.trim()||'Learner';save();chromeUI();if(!page)home()"></label>${[
      ['Daily goal', 'goal', [10, 20, 50].map((x) => [x, x + ' words'])],
      ['Exam focus', 'exam', exams.map((x, i) => [i, x])],
      ['Translations', 'lang', ['English', 'Hindi', 'Urdu']],
      [
        'English voice',
        'accent',
        [
          ['GB', 'British'],
          ['US', 'American'],
        ],
      ],
      [
        'Audio speed',
        'rate',
        [
          [0.7, 'Slow'],
          [1, 'Normal'],
          [1.3, 'Fast'],
        ],
      ],
    ]
      .map(
        ([t, k, a]) =>
          '<label class="between">' +
          t +
          sel(a, P[k], "pref('" + k + "',this.value)", t) +
          '</label>',
      )
      .join(
        '',
      )}<small>Exam focus selects suggested topics. Progress is saved in this browser. Voices depend on your device. IPA guides include broad US sound transcriptions without stress.</small><a class="small" href="credits.txt" target="_blank">Dictionary sources and licences</a>${B('Done', 'dlg.close()', 'btn primary')}</div>`,
  );
}
function pref(k, v) {
  P[k] = ['rate', 'goal', 'exam'].includes(k) ? +v : v;
  if (k == 'exam') P.date = '';
  save();
  getDaily();
  if (!page) home();
  if (page == 2 || page == 8) card();
  if (page == 1) {
    filter.exam = P.exam;
    library();
  }
}
function theme() {
  P.dark = !P.dark;
  save();
  chromeUI();
}
function stop() {
  auto = false;
  clearTimeout(timeout);
  if (utter) utter.onend = null;
  window.speechSynthesis?.cancel();
}
function go(k, arg = '') {
  stop();
  if (k == 2 || k == 8) getDaily();
  clearInterval(timer);
  document.body.classList.remove('open');
  focusMode = false;
  page = k;
  filter = { c: arg, exam: k == 1 && !arg ? P.exam : 0 };
  shown = 36;
  chromeUI();
  scrollTo(0, 0);
  [
    home,
    library,
    () => study(daily, 'Flashcards', false),
    practice,
    revision,
    editorial,
    saved,
    progress,
    () => study(daily, 'Audio learning', true),
  ][k]();
}
const palette = [
    ['#087e6a', '#dff6ee'],
    ['#7555d6', '#eee9ff'],
    ['#c66b20', '#fff0dc'],
    ['#3174ce', '#e5f0ff'],
    ['#c04c76', '#ffe6ef'],
  ],
  tint = (k) => '--d:' + palette[k % 5][0] + ';--b:' + palette[k % 5][1],
  sw = (n, k) =>
    '<span class="swatch" style="' + tint(k) + '">' + I(n, 24) + '</span>',
  speakBtn = (o, k = 'w', j = 0) =>
    ib(
      'volume-2',
      `say(${o.id},'${k}',${j})`,
      'Listen to ' +
        (k == 'w'
          ? o.w
          : {
              e: 'example ' + (j + 1),
              g: 'definition',
              u: 'Urdu meaning',
              h: 'Hindi meaning',
            }[k]),
    ),
  mark = (o, k = 'bm') =>
    ib(
      k == 'bm' ? 'bookmark' : 'heart',
      `toggle(${o.id},'${k}',this)`,
      k == 'bm' ? 'Bookmark' : 'Favourite',
      stat(o)[k],
    );
function toggle(i, k, b) {
  let t = edit(D[i]);
  t[k] = !t[k];
  save();
  b.innerHTML = I(k == 'bm' ? 'bookmark' : 'heart', 20, t[k]);
  b.classList.toggle('green', t[k]);
  toast(t[k] ? 'Saved to your collection' : 'Removed from collection');
}
function art(k) {
  return `<svg class="art" viewBox="0 0 88 84"><defs><linearGradient id="g${k}" x2=".8" y2="1"><stop stop-color="${['#65d9b5', '#b79aff', '#ffbd68'][k]}"/><stop offset="1" stop-color="${['#00957a', '#7652de', '#ef752e'][k]}"/></linearGradient></defs><ellipse cx="44" cy="74" rx="29" ry="5" fill="var(--d)" opacity=".13"/><path fill="var(--d)" d="M10 14l2 6 6 2-6 2-2 6-2-6-6-2 6-2M75 4l2 6 6 2-6 2-2 6-2-6-6-2 6-2"/>${[`<rect x="16" y="16" width="43" height="55" rx="6" fill="#118975" transform="rotate(-17 37 43)"/><rect x="22" y="13" width="43" height="56" rx="6" fill="#98e8d1"/><g transform="rotate(12 47 44)"><rect x="28" y="15" width="43" height="56" rx="6" fill="url(#g0)" stroke="white" stroke-width="2"/><text x="49" y="52" font-family="Georgia" font-weight="bold" font-size="32" text-anchor="middle" fill="white">A</text></g>`, `<g transform="rotate(13 44 45)"><rect x="37" y="5" width="14" height="14" rx="3" fill="#7755cc"/><rect x="32" y="4" width="24" height="7" rx="3" fill="#9879ef"/><circle cx="44" cy="45" r="30" fill="#6e4fc7"/><circle cx="44" cy="43" r="29" fill="url(#g1)"/><circle cx="44" cy="43" r="22" fill="#faf8ff"/><path d="M44 23V43L61 54A20 20 0 0 0 44 23" fill="#d4c6ff"/><path d="M44 43L53 29" stroke="#744adb" stroke-width="4" stroke-linecap="round"/><circle cx="44" cy="43" r="4" fill="#6639cd"/></g>`, `<path d="M15 54V40a29 29 0 1 1 58 0V54" fill="none" stroke="#e8762d" stroke-width="9"/><path d="M15 49V39a29 29 0 1 1 58 0V49" fill="none" stroke="#ffb157" stroke-width="7"/><g fill="url(#g2)"><rect x="10" y="40" width="21" height="31" rx="9"/><rect x="57" y="40" width="21" height="31" rx="9"/></g><path d="M28 44V67M60 44V67" stroke="#c66228" stroke-width="7" stroke-linecap="round"/><path stroke="#f19543" stroke-width="3" stroke-linecap="round" d="M38 43v9m6-16v23m6-17v11"/>`][k]}</svg>`;
}
function home() {
  getDaily();
  let o = daily[0] || D[0],
    n = log().learn,
    pc = Math.min(100, Math.floor((100 * n) / P.goal));
  main.innerHTML = `<div class="wrap">${heading((P.name === 'Learner' ? 'Welcome to Lexora' : 'Welcome back, ' + esc(P.name)) + '! <span style="font-size:.88em">👋</span>', 'Ready to build your vocabulary today?', `<span class="row small muted date">${I('calendar-days', 18)}${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</span>`)}
<div class="duo"><section class="hero card"><div class="label row">${I('target', 19)}Daily challenge</div><h2>${pc == 100 ? 'Goal complete!' : 'Learn ' + P.goal + ' new words'}</h2><div class="progress" style="width:49%"><div class="between small"><button onclick="settings()">${n} of ${P.goal} words ${I('pencil', 14)}</button><b>${pc}%</b></div>${track(pc)}</div>${B(pc == 100 ? 'Review words' : n ? 'Continue learning' : 'Start learning', 'challenge()', 'btn primary', 'book-open')}</section>
<section class="card daily"><div class="between"><div class="row label">${I('sparkles', 19)}Word of the day</div>${mark(o)}</div><div class="row">${B(esc(cap(o.w)), 'say(' + o.id + ')', 'word')}<span class="pill" style="padding:0;border-radius:50%">${speakBtn(o)}</span></div><div class="row small muted">${o.i ? '/' + o.i + '/' : ''} ${pill(o.p)}</div><p>${esc(cap(o.g))}</p><div class="foot">${B('Explore word ' + I('chevron-right', 16), 'openWord(' + o.id + ')', 'link')}</div></section></div>
<div class="stats card">${[
    ['book-open', count(learned), 'Words learned'],
    ['trophy', count(master), 'Mastered'],
    ['refresh-cw', count(due), 'Due for review'],
    ['target', accuracy(total()), 'Quiz accuracy'],
  ]
    .map(([i, v, l], j) =>
      B(
        sw(i, [0, 1, 2, 3][j]) +
          '<div><strong>' +
          num(v) +
          '</strong><small>' +
          l +
          '</small></div>',
        j == 2 ? 'go(4)' : 'go(7)',
        'stat',
      ),
    )
    .join('')}</div>
${sec('Quick practice', B('View all ' + I('chevron-right', 16), 'go(3)', 'link'))}<div class="grid quickGrid">${[
    ['Flashcards', 'Study at your pace', 'go(2)'],
    ['Rapid fire', '60-second quiz', "start('Rapid fire')"],
    ['Audio learning', 'Listen and learn', 'go(8)'],
  ]
    .map(
      ([h, p, f], j) =>
        `<button class="quick card" style="${tint(j)}" onclick="${f}">${art(j)}<div class="grow"><h3>${h}</h3><small>${p}</small></div>${I('chevron-right', 17)}</button>`,
    )
    .join('')}</div>
${sec('Explore categories', B('View all ' + I('chevron-right', 16), 'go(1)', 'link'))}${categoryTiles(['syn', 'ant', 'one', 'idiom', 'phrasal', 'bank'])}</div>`;
}
function challenge() {
  let a = daily.filter((o) => !learned(o));
  study(a.length ? a : daily, 'Daily challenge');
}
function tile(h, p, fn, i, k) {
  return `<button class="tile card" style="${tint(k)}" onclick="${esc(fn)}">${sw(i, k)}<div class="grow"><h3>${esc(h)}</h3><small>${esc(p)}</small></div>${I('chevron-right', 16)}</button>`;
}
function categoryTiles(a = Object.keys(cats)) {
  return (
    '<div class="grid">' +
    a
      .map((k, i) =>
        tile(
          cats[k][0],
          num(k == 'daily' ? daily.length : count((o) => has(o, k))) +
            ' entries',
          k == 'editorial' ? 'go(5)' : "go(1,'" + k + "')",
          cats[k][1],
          [3, 4, 1, 2, 0][i % 5],
        ),
      )
      .join('') +
    '</div>'
  );
}
let results = [],
  returnTo = 0;
function doSearch(v) {
  if (page != 1) {
    go(1);
    filter.exam = 0;
    $('#query').value = v;
    $('#query').focus();
  }
  filter.q = v;
  shown = 36;
  library();
}
function filt(k, v) {
  filter[k] = v;
  shown = 36;
  library();
}
function library() {
  let {
    q = '',
    c = '',
    exam = 0,
    d = 0,
    s = 0,
    a = '',
    order = '',
    rich = '',
  } = filter;
  q = q.trim().toLowerCase();
  let opts = (k, ar, v, t) => sel(ar, v, "filt('" + k + "',this.value)", t),
    searching = q || c || +exam || +d || +s || a || order || rich;
  results = (c == 'daily' ? daily : D).filter(
    (o) =>
      (!c || c == 'daily' || has(o, c)) &&
      relevant(o, exam) &&
      (!+d || o.d == d) &&
      (!+s || state(o) == states[s]) &&
      (!a || o.w.startsWith(a)) &&
      (!rich || (rich == 'bi' ? o.h && o.u : o.e.length >= 2)) &&
      (!q || o.search.includes(q)),
  );
  if (q) results.sort((x, y) => rank(x) - rank(y));
  function rank(o) {
    return o.w == q ? -2 : o.w.startsWith(q) ? -1 : o.w.includes(q) ? 0 : 1;
  }
  if (order)
    results.sort((x, y) => x.w.localeCompare(y.w) * (order == 'A–Z' ? 1 : -1));
  main.innerHTML =
    '<div class="wrap">' +
    heading(
      c ? cats[c][0] : 'Word library',
      num(results.length) +
        ' entries · Select a word to listen, or open its card.',
    ) +
    '<div class="tools filters">' +
    opts(
      'c',
      [
        ['', 'All categories'],
        ...Object.entries(cats).map(([k, v]) => [k, v[0]]),
      ],
      c,
      'Category',
    ) +
    '</div></div>';
  let bar = $('.filters');
  bar.innerHTML +=
    [exams, levels, states]
      .map((ar, j) =>
        opts(
          ['exam', 'd', 's'][j],
          ar.map((x, i) => [i, x]),
          [exam, d, s][j],
          ar[0],
        ),
      )
      .join('') +
    opts(
      'a',
      [
        ['', 'Any letter'],
        ...'abcdefghijklmnopqrstuvwxyz'
          .split('')
          .map((x) => [x, x.toUpperCase()]),
      ],
      a,
      'Alphabet',
    ) +
    opts('order', [['', 'Recommended'], 'A–Z', 'Z–A'], order, 'Sort') +
    opts(
      'rich',
      [
        ['', 'Any coverage'],
        ['bi', 'Hindi & Urdu'],
        ['ex', '2+ examples'],
      ],
      rich,
      'Coverage',
    ) +
    B('Clear', 'go(1);filt("exam",0)', 'link');
  bar.insertAdjacentHTML(
    'afterend',
    (results.length
      ? '<div class="tools pad">' +
        B('Study cards', "study(results,'Library')", 'btn primary', 'layers') +
        B(
          'Random practice',
          "study(shuffle(results).slice(0,20),'Random practice',false)",
          'btn',
          'shuffle',
        ) +
        B('Listen', "study(results,'Audio learning')", 'btn', 'headphones') +
        B('Quiz me', "start('Sectional test',results)", 'btn', 'list-checks') +
        '</div>'
      : '<p>Try another spelling or clear a filter.</p>') +
      (searching
        ? ''
        : sec('Browse categories') + categoryTiles() + sec('All entries')) +
      '<div id="rows"></div>',
  );
  rows();
}
function rows() {
  let a = results.slice(0, shown);
  $('#rows').innerHTML =
    '<div class="grid results">' +
    a
      .map(
        (o) =>
          `<div class="card"><div class="between">${B(esc(cap(o.w)), 'say(' + o.id + ')', 'bold')} ${speakBtn(o)}</div><small>${o.p} · ${state(o)}</small><p class="small">${esc(cap(o.g))}</p><div class="between">${B('Open card', 'openWord(' + o.id + ')', 'link')}${mark(o)}</div></div>`,
      )
      .join('') +
    '</div>' +
    (a.length < results.length
      ? B('Show more', 'shown+=36;rows()', 'btn pad')
      : '');
}
function say(i, k = 'w', j = 0) {
  let o = D[i];
  speak(
    k == 'e' ? o.e[j] : o[k],
    k == 'u' ? 'ur-PK' : k == 'h' ? 'hi-IN' : 'en-' + P.accent,
  );
}
function speak(text, lang = 'en-' + P.accent, cb) {
  if (!cb) {
    stop();
    if (page == 8) card();
  }
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    toast(
      'Speech is unavailable in this browser. Try a device with speech voices installed.',
    );
    auto = false;
    return;
  }
  let synth = speechSynthesis;
  utter = new SpeechSynthesisUtterance(text);
  utter.lang = lang;
  utter.rate = P.rate;
  let voices = synth
    .getVoices()
    .filter((v) => v.lang.replace('_', '-') == lang);
  utter.voice =
    voices.find((v) => /natural|premium|google/i.test(v.name)) ||
    voices[0] ||
    null;
  utter.onend = cb || null;
  utter.onerror = (e) => {
    if (!['interrupted', 'canceled'].includes(e.error)) {
      toast('Speech unavailable. Check the installed voices for ' + lang);
      auto = false;
      if (page == 8) card();
    }
  };
  synth.speak(utter);
}
function play() {
  if (auto) {
    stop();
    card();
    return;
  }
  auto = true;
  card();
  let o = deck[index];
  speak([o.w, o.g, ...o.e].join('. '), 'en-' + P.accent, () => {
    if (auto)
      timeout = setTimeout(() => {
        if (index + 1 < deck.length) {
          index++;
          auto = false;
          play();
        } else {
          auto = false;
          card();
          toast('Playlist complete');
        }
      }, 650);
  });
}
function study(a, name, reveal = true) {
  if (!a.length) return toast('No words in this set yet.');
  if (![2, 8].includes(page)) returnTo = page;
  else returnTo = 0;
  stop();
  deck = a;
  index = 0;
  session = name;
  page = name == 'Audio learning' ? 8 : 2;
  face = reveal;
  chromeUI();
  card();
  scrollTo(0, 0);
}
function openWord(i) {
  study([D[i]], 'Word details');
}
function move(n) {
  stop();
  index = (index + n + deck.length) % deck.length;
  face = !['Flashcards', 'Random practice', 'Revision', 'Bookmarks'].includes(
    session,
  );
  card();
  scrollTo(0, 0);
}
function rate(ok, easy = false) {
  stop();
  record(deck[index], ok, false, easy);
  if (index + 1 < deck.length) move(1);
  else {
    card();
    modal(
      'Session complete',
      '<p>' +
        deck.length +
        ' cards in this set · ' +
        log().learn +
        ' learned today</p><div class="tools">' +
        B('Review again', 'dlg.close();index=0;move(0)', 'btn') +
        B('Dashboard', 'dlg.close();go(0)', 'btn primary') +
        '</div>',
    );
  }
}
function card() {
  let o = deck[index];
  if (!o) return;
  let t = stat(o),
    k = P.lang == 'Hindi' ? 'h' : 'u',
    audio = page == 8;
  main.innerHTML = `<div class="wrap study"><div class="between"><button onclick="go(${returnTo})">${I('x')} ${session}</button><div class="row">${index + 1} / ${deck.length} ${ib(focusMode ? 'shrink' : 'expand', 'focusMode=!focusMode;chromeUI();card()', 'Focus mode')}${ib('settings', 'settings()', 'Voice and language')}</div></div>${track((100 * (index + 1)) / deck.length)}
${
  audio
    ? '<div class="tools pad">' +
      B(
        auto ? 'Pause' : 'Play continuously',
        'play()',
        'btn primary',
        auto ? 'pause' : 'play',
      ) +
      sel(
        [
          ['GB', 'British'],
          ['US', 'American'],
        ],
        P.accent,
        "stop();pref('accent',this.value)",
        'Accent',
      ) +
      sel(
        [
          [0.7, 'Slow'],
          [1, 'Normal'],
          [1.3, 'Fast'],
        ],
        P.rate,
        "stop();pref('rate',this.value)",
        'Speed',
      ) +
      '</div>'
    : ''
}
<div class="card pad"><div class="between"><div class="row">${pill(levels[o.d])}${pill(state(o))}</div><div class="row">${mark(o)}${mark(o, 'fav')}${ib('folder-plus', 'listModal(' + o.id + ')', 'Add to list')}</div></div>
<div class="row pad">${B(esc(cap(o.w)), 'say(' + o.id + ')', 'word')}${speakBtn(o)}</div><div class="between"><div class="row muted">${o.i ? '/' + o.i + '/' : ''} ${pill(o.p)}</div>${sel(['English', 'Hindi', 'Urdu'], P.lang, "pref('lang',this.value)", 'Translation')}</div>
${
  face
    ? `<hr><div class="between"><div style="font-size:1.14rem">${esc(cap(o.g))}</div>${speakBtn(o, 'g')}</div>
${P.lang != 'English' ? '<div class="row pad"><span dir="auto">' + esc(o[k] || 'No ' + P.lang + ' gloss for this entry.') + '</span>' + (o[k] ? speakBtn(o, k) : '') + '</div>' : ''}
${o.s ? '<p><b class="green">Synonyms</b> · ' + esc(o.s) + '</p>' : ''}${o.a ? '<p><b>Contrasts</b> · ' + esc(o.a) + '</p>' : ''}
${o.e.length ? '<h3 class="pad">' + (has(o, 'root') || has(o, 'affix') ? 'Word family' : 'In context') + '</h3>' + o.e.map((e, j) => '<blockquote class="between"><span>' + esc(cap(e)) + '</span>' + speakBtn(o, 'e', j) + '</blockquote>').join('') : ''}
<details open><summary>Memory cue & word family</summary><p>${esc(o.m || (o.s ? 'Pair “' + o.w + '” with “' + o.s.split(',')[0] + '”. Cover the definition and recall the pair.' : o.a ? 'Picture the opposite of “' + o.a.split(',')[0] + '”.' : 'Say “' + o.w + '”, then write a sentence using it from memory.'))}</p>${o.r ? '<p><b>Origin</b> · ' + esc(o.r) + '</p>' : ''}${o.f ? '<p><b>Related</b> · ' + esc(o.f) + '</p>' : ''}</details><details><summary>Exam focus & review date</summary><p>${
        exams
          .slice(1)
          .filter((x, j) => relevant(o, j + 1))
          .join(' · ') || 'General English'
      } · Suggested practice</p><small>${t.due ? 'Next review ' + fmt(t.due) : 'No review scheduled yet'}</small></details>
<hr><div class="tools">${B('Difficult', 'rate(false)', 'btn', 'refresh-cw')}${B('Easy', 'rate(true,true)', 'btn', 'zap')}${B(t.learn ? 'Got it' : 'Mark as learned', 'rate(true)', 'btn primary', 'check')}</div>`
    : B('Reveal meaning', 'face=true;card()', 'btn primary pad', 'book-open')
}
</div>
<div class="between">${deck.length > 1 ? B('Previous', 'move(-1)', 'btn') + B('Next', 'move(1)', 'btn') : B('Practise this word', "start('Word check',deck)", 'btn', 'brain')}</div></div>`;
}
function listModal(i) {
  modal(
    'Add to a list',
    '<div class="stack">' +
      P.lists
        .map((l, j) =>
          B(
            esc(l.name),
            'addList(' + i + ',' + j + ')',
            'btn',
            l.ids.includes(D[i].w) ? 'check' : 'plus',
          ),
        )
        .join('') +
      '<input class="input" id="listname" maxlength="60" placeholder="New list name" aria-label="New list name">' +
      B('Create and add', 'addList(' + i + ',-1)', 'btn primary') +
      '</div>',
  );
}
function addList(i, j) {
  if (j < 0) {
    let name = $('#listname').value.trim();
    if (!name) return $('#listname').focus();
    j = P.lists.push({ name, ids: [] }) - 1;
  }
  let a = P.lists[j].ids,
    w = D[i].w;
  a.includes(w) ? a.splice(a.indexOf(w), 1) : a.push(w);
  save();
  dlg.close();
  toast('List updated');
}
function saved() {
  main.innerHTML =
    '<div class="wrap">' +
    heading(
      'Saved words',
      'Use the folder icon on any study card to build a personal list.',
    ) +
    '<div class="grid">' +
    [
      ['Bookmarks', 'bm', 'bookmark'],
      ['Favourites', 'fav', 'heart'],
      ['Learned', 'learn', 'check'],
    ]
      .map(([n, k, i], j) =>
        tile(
          n,
          count((o) => stat(o)[k]) + ' words',
          'study(D.filter(o=>stat(o).' + k + "),'Saved words')",
          i,
          j,
        ),
      )
      .join('') +
    P.lists
      .map((l, j) =>
        tile(
          l.name,
          l.ids.length + ' words',
          'study(D.filter(o=>P.lists[' + j + "].ids.includes(o.w)),'My list')",
          'book-marked',
          j,
        ),
      )
      .join('') +
    '</div>' +
    B('Browse library', 'go(1)', 'btn primary pad') +
    '</div>';
}
function revision() {
  let weak = D.filter((o) => stat(o).weak),
    r = D.filter(due);
  main.innerHTML =
    '<div class="wrap">' +
    heading(
      'Revision',
      'Correct recalls on due dates schedule reviews in 1, 3, 7, 15 and 30 days. A miss brings the word back today.',
    ) +
    '<div class="grid">' +
    tile(
      'Due today',
      r.length + ' words',
      "study(D.filter(due),'Revision',false)",
      'calendar-days',
      0,
    ) +
    tile(
      'Previously incorrect',
      weak.length + ' words',
      "start('Weak words',D.filter(o=>stat(o).weak))",
      'refresh-cw',
      2,
    ) +
    tile(
      'Bookmarks',
      count((o) => stat(o).bm) + ' words',
      "study(D.filter(o=>stat(o).bm),'Bookmarks',false)",
      'bookmark',
      1,
    ) +
    '</div>' +
    sec('Learning status') +
    '<div class="grid">' +
    states
      .slice(1)
      .map((x, j) =>
        tile(
          x,
          num(count((o) => state(o) == x)) + ' entries',
          'go(1);filter.exam=0;filt("s",' + (j + 1) + ')',
          'layers',
          j,
        ),
      )
      .join('') +
    '</div>' +
    sec('Next 7 days') +
    '<div class="card">' +
    Array.from(
      { length: 7 },
      (_, i) =>
        '<div class="between"><p>' +
        fmt(day(i + 1)) +
        '</p><b>' +
        count((o) => stat(o).due == day(i + 1)) +
        ' reviews</b></div>',
    ).join('') +
    '</div></div>';
}
const articles = [
  [
    'The Indian Express',
    '20 June 2025',
    'https://indianexpress.com/article/business/sharp-inflation-monetary-policy-needs-support-growth-rbi-governor-10078895/',
    'How prices shape policy',
    'A more benign outlook for inflation gave the committee room to support growth. By moving to a neutral stance, it kept its options open for the next meeting.',
    {
      benign:
        'Describes a forecast that poses less of a threat. It does not mean that prices have fallen.',
      inflation:
        'A lower rate means prices rise more slowly. Falling prices would be deflation.',
      stance:
        'Here it refers to a policy position, as distinct from a single rate decision.',
    },
  ],
  [
    'Business Standard',
    '6 December 2025',
    'https://www.business-standard.com/economy/analysis/rbi-emphatic-on-durable-liquidity-support-focus-clearly-on-transmission-125120500999_1.html',
    'Why the duration of support matters',
    'Banks need liquidity to meet short-term demands. A durable supply of funds can help a change in policy rates reach borrowers through lower lending rates.',
    {
      liquidity:
        'This is cash readily available to the banking system. A profitable bank can still lack it.',
      durable:
        'Applied to funding, the adjective contrasts lasting support with a temporary injection.',
    },
  ],
];
function editorial() {
  main.innerHTML =
    '<div class="wrap study">' +
    heading(
      'Editorial reading',
      'Original reading passages based on financial reporting. Select a highlighted word to hear it.',
    ) +
    articles
      .map(
        ([n, d, url, h, body, notes], i) =>
          '<article class="card pad"><a class="small" target="_blank" rel="noopener" href="' +
          url +
          '">' +
          n +
          ' · ' +
          d +
          '</a><h2 class="pad">' +
          h +
          '</h2><p class="reading">' +
          body.replace(new RegExp(Object.keys(notes).join('|'), 'g'), (w) =>
            B(w, 'say(' + by(w).id + ')', 'inline'),
          ) +
          '</p>' +
          Object.entries(notes)
            .map(
              ([w, m]) =>
                '<details><summary>' +
                cap(w) +
                '</summary><p>' +
                m +
                '</p>' +
                B('Study word', 'openWord(' + by(w).id + ')', 'link') +
                '</details>',
            )
            .join('') +
          '<div class="tools pad">' +
          B('Listen', 'speak(articles[' + i + '][4])', 'btn', 'volume-2') +
          B(
            'Practise passage',
            "start('Fill in the blanks',Object.keys(articles[" +
              i +
              '][5]).map(by))',
            'btn primary',
          ) +
          '</div></article>',
      )
      .join('') +
    '</div>';
}
const by = (w) => D.find((o) => o.w == w),
  paper =
    'https://cdn-images.prepp.in/public/image/SSC_CGL_2023_Tier_1_Shift_1_Question_Paper_with_Answer_Key_PDF_English_July_25_2023__81dc0adc4fc435d6ec8b7c2a2f6b8eff.pdf#page=40';
const past = [
  [
    85,
    'sandwich',
    'Find the incorrect spelling.',
    ['Tour', 'Triumph', 'Sandwitch', 'Process'],
    2,
    [
      'A journey.',
      'A victory.',
      'The correct ending is -wich.',
      'A series of actions.',
    ],
  ],
  [
    87,
    'philanthropist',
    'One who loves mankind',
    ['Atheist', 'Pessimist', 'Optimist', 'Philanthropist'],
    3,
    [
      'Does not believe in gods.',
      'Expects bad outcomes.',
      'Expects good outcomes.',
      'Greek phil- means loving and anthropos means human.',
    ],
  ],
  [
    88,
    'alimony',
    'Find the incorrect spelling.',
    ['Allimony', 'Structural', 'Hallucinate', 'Halloween'],
    0,
    [
      'Alimony takes a single l.',
      'Relating to structure.',
      'To perceive something that is absent.',
      'The October holiday.',
    ],
  ],
];
const modes = [
    'Synonyms',
    'Antonyms',
    'One word substitution',
    'Idioms & phrases',
    'Fill in the blanks',
    'Sentence completion',
    'Word replacement',
    'Match the following',
    'Correct spelling',
    'Contextual usage',
    'Cloze test',
    'Word association',
    'Error detection',
    'Previous year questions',
    'Word scramble',
  ],
  micons = [
    'equal',
    'split',
    'whole-word',
    'message-circle',
    'text',
    'book-open',
    'repeat-2',
    'link',
    'spell-check',
    'layers',
    'file-text',
    'brain',
    'search',
    'graduation-cap',
    'puzzle',
  ];
function clock(s) {
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
function practice() {
  main.innerHTML =
    '<div class="wrap">' +
    heading(
      'Practice',
      'Choose a focused set or put your knowledge to the test.',
    ) +
    '<div class="tools pad">' +
    sel(
      exams.map((x, i) => [i, x]),
      P.exam,
      "pref('exam',this.value)",
      'Exam focus',
    ) +
    '<small>Applies to rapid fire and full mocks. Topic choices are recommendations.</small></div><div class="grid">' +
    [
      ['Rapid fire', '60 seconds', 'zap'],
      ['Sectional test', '10 questions · 5 minutes', 'timer'],
      ['Full mock', '50 questions · 25 minutes', 'graduation-cap'],
    ]
      .map(([n, p, i], j) =>
        tile(n, p, j == 1 ? 'sectionPick()' : "start('" + n + "')", i, j),
      )
      .join('') +
    '</div>' +
    sec('Question types') +
    '<div class="grid">' +
    modes
      .map((n, j) =>
        tile(
          n,
          j == 13
            ? 'SSC CGL · 3 sourced items'
            : j == 10
              ? 'Read and fill 5 gaps'
              : j == 7
                ? 'Match groups of 3'
                : 'Instant feedback',
          'start(modes[' + j + '])',
          micons[j],
          j,
        ),
      )
      .join('') +
    '</div>' +
    sec('Quiz history') +
    (P.history
      .slice(0, 15)
      .map(
        (h) =>
          '<div class="between card"><span>' +
          esc(h.name) +
          ' · ' +
          fmt(h.date) +
          '</span><b>' +
          h.score +
          ' / ' +
          h.n +
          '</b></div>',
      )
      .join('') || '<p>Completed quizzes will appear here.</p>') +
    '</div>';
}
function sectionPick() {
  modal(
    'Choose a section',
    '<div class="stack">' +
      sel(
        Object.entries(cats).map(([k, v]) => [k, v[0]]),
        'syn',
        'this.dataset.pick=this.value',
        'Section',
      ) +
      B(
        'Begin test',
        "let c=dlg.querySelector('select').value;dlg.close();start('Sectional test',c=='daily'?daily:D.filter(o=>has(o,c)))",
        'btn primary',
      ) +
      '</div>',
  );
}
const cloze =
  'The board took a [prudent] approach to lending. It hired a [meticulous] auditor to examine every receipt and [scrutinise] each claim. Her [candid] report highlighted several risks and proposed measures to [mitigate] them.';
function question(o, j) {
  let prompt = 'Choose the meaning of',
    word = o.w,
    field = 'g',
    ans = o.g,
    other = [],
    notes = [],
    ex = o.e.find((e) => new RegExp('\\b' + o.w + '\\b', 'i').test(e)) || '',
    blank = ex.replaceAll(new RegExp('\\b' + o.w + '\\b', 'gi'), '_____');
  if (j == 13) {
    let [no, w, t, a, r, b] = past.find((x) => x[1] == o.w);
    return { o, j, prompt: t, word: '', answers: a, notes: b, correct: r, no };
  }
  if (j == 0 || j == 1 || j == 11) {
    field = j == 1 ? 'a' : 's';
    ans = o[field].split(',')[0];
    prompt =
      j == 1
        ? 'Choose the opposite of'
        : j == 0
          ? 'Choose the closest synonym of'
          : 'Which expression is associated with';
  }
  if ([2, 4, 5, 6, 9, 10, 14].includes(j)) {
    field = 'w';
    ans = o.w;
    word = '';
    prompt =
      j == 2
        ? 'Give one word for “' + o.g + '”.'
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
  if (j == 8 || j == 12) {
    let x = o.w,
      n = Math.floor(x.length / 2),
      mis = uniq([
        x.slice(0, n) + x.slice(n + 1),
        x.slice(0, n) + x[n] + x.slice(n),
        x.slice(0, n - 1) + x[n] + x[n - 1] + x.slice(n + 1),
        x + 'e',
        x[0] + x,
      ]).filter((w) => w != x && !by(w));
    if (j == 8) {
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
    let items = shuffle([
      o,
      ...shuffle(D.filter((z) => has(z, 'spell') && z != o)).slice(0, 3),
    ]);
    return {
      o,
      j,
      prompt: 'Find the misspelled word.',
      word: '',
      answers: items.map((z) => (z == o ? mis[0] : z.w)),
      correct: items.indexOf(o),
      notes: items.map((z) => (z == o ? 'Correct spelling · ' + x : z.g)),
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
  if (j == 7) {
    let trio = choices.slice(0, 3),
      keys = trio.map((y) => y.n.split(' — ')[0]);
    prompt = 'Match in order · ' + keys.join(' / ');
    let perms = [
        [0, 1, 2],
        [1, 2, 0],
        [2, 0, 1],
        [0, 2, 1],
      ],
      items = shuffle(perms);
    return {
      o,
      j,
      prompt,
      word: '',
      answers: items.map((a) => a.map((i) => trio[i].a).join(' / ')),
      correct: items.indexOf(perms[0]),
      notes: items.map(
        (a) =>
          a
            .map((v, k) => (v == k ? '' : keys[k] + ' means ' + trio[k].a))
            .filter(Boolean)
            .join('. ') || 'All three meanings match.',
      ),
    };
  }
  shuffleInPlace(choices);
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
function shuffleInPlace(a) {
  a.splice(0, a.length, ...shuffle(a));
}
let groups = {};
function start(name, set) {
  stop();
  clearInterval(timer);
  let j = modes.indexOf(name),
    sec =
      name == 'Full mock'
        ? 1500
        : name == 'Sectional test'
          ? 300
          : name == 'Rapid fire'
            ? 60
            : 0;
  let a =
    set ||
    ([4, 5, 6, 9].includes(j)
      ? D.filter(
          (o) =>
            has(o, 'context') &&
            o.e.some((e) => new RegExp('\\b' + o.w + '\\b', 'i').test(e)),
        )
      : j == 10
        ? [...cloze.matchAll(/\[(.*?)\]/g)].map((m) => by(m[1]))
        : j == 13
          ? past.map((x) => by(x[1]))
          : j == 14
            ? pool.filter((o) => o.w.length <= 10)
            : j == 11
              ? pool.filter((o) => o.s)
              : [0, 1, 2, 3, 8, 12].includes(j)
                ? D.filter((o) =>
                    has(
                      o,
                      {
                        0: 'syn',
                        1: 'ant',
                        2: 'one',
                        3: 'idiom',
                        8: 'spell',
                        12: 'spell',
                      }[j],
                    ),
                  )
                : pool.filter((o) => relevant(o, P.exam)));
  if (!a.length) return toast('No words to practise yet.');
  let list = ([10, 13].includes(j) ? a : shuffle(a)).slice(
    0,
    name == 'Rapid fire' ? 100 : name == 'Full mock' ? 50 : 10,
  );
  quiz = {
    name,
    qs: list.map((o, i) =>
      question(
        o,
        j == -1
          ? has(o, 'spell')
            ? 8
            : has(o, 'one')
              ? 2
              : has(o, 'idiom')
                ? 3
                : name == 'Sectional test' && set?.every((v) => v.a)
                  ? 1
                  : name == 'Sectional test' && set?.every((v) => v.s)
                    ? 0
                    : o.a && i % 3 == 1
                      ? 1
                      : o.s && i % 3 == 2
                        ? 0
                        : -1
          : j,
      ),
    ),
    i: 0,
    score: 0,
    done: 0,
    until: Date.now() + sec * 1000,
    sec,
    wrong: [],
  };
  page = 3;
  chromeUI();
  drawQuiz();
  if (sec)
    timer = setInterval(() => {
      let s = Math.ceil((quiz.until - Date.now()) / 1000);
      if (s <= 0) finish();
      else if ($('#time')) $('#time').textContent = clock(s);
    }, 250);
}
function drawQuiz() {
  let q = quiz,
    z = q.qs[q.i],
    done = z.choice != null;
  main.innerHTML = `<div class="wrap study"><div class="between">${B('End quiz', 'finish()', 'link', 'x')}<b>${q.name}</b><b id="time">${q.sec ? clock(Math.ceil((q.until - Date.now()) / 1000)) : q.score + ' correct'}</b></div>${track((100 * (q.i + 1)) / q.qs.length)}<div class="card pad"><div class="between small muted"><span>Question ${q.i + 1} of ${q.qs.length}</span>${pill(modes[z.j] || 'Meaning')}</div>${z.no ? '<p><a target="_blank" href="' + paper + '">SSC CGL Tier I · 25 July 2023 · Shift 1 · Q' + z.no + '</a></p>' : ''}<p class="reading">${esc(z.prompt)}</p>${z.word ? B(esc(cap(z.word)) + ' ' + I('volume-2'), 'say(' + z.o.id + ')', 'word pad') : ''}<div class="stack">${z.answers.map((a, i) => '<button class="option ' + (done ? (i == z.correct ? 'good' : i == z.choice ? 'bad' : '') : '') + '" onclick="' + (done ? 'speak(quiz.qs[quiz.i].answers[' + i + '])' : 'answer(' + i + ')') + '"><b>' + String.fromCharCode(65 + i) + '</b>　' + esc(a) + '</button>').join('')}</div>${done ? '<div id="feedback"><h3 class="pad">' + (z.choice == z.correct ? 'Correct!' : 'Answer · ' + esc(z.answers[z.correct])) + '</h3><p>' + esc(cap(z.o.w) + ' — ' + z.o.g) + '</p>' + B(q.i + 1 == q.qs.length ? 'See results' : 'Next question', 'nextQ()', 'btn primary pad') + '<details><summary>Explain every option</summary>' + z.notes.map((n, i) => '<p>' + String.fromCharCode(65 + i) + ' · ' + esc(n) + '</p>').join('') + '</details></div>' : ''}</div></div>`;
  if (!done) scrollTo(0, 0);
  else $('#feedback').scrollIntoView({ block: 'nearest' });
}
function answer(i) {
  let q = quiz,
    z = q.qs[q.i];
  if (z.choice != null) return;
  z.choice = i;
  let ok = i == z.correct;
  if (ok) q.score++;
  else q.wrong.push(z.o);
  q.done++;
  record(z.o, ok, true);
  drawQuiz();
}
function nextQ() {
  if (++quiz.i >= quiz.qs.length) finish();
  else drawQuiz();
}
function finish() {
  clearInterval(timer);
  let q = quiz,
    n = q.sec && q.name != 'Rapid fire' ? q.qs.length : q.done;
  if (q.done) {
    P.history.unshift({ name: q.name, date: day(), score: q.score, n });
    save();
  }
  main.innerHTML =
    '<div class="wrap study card">' +
    heading(
      q.name,
      'You answered ' + q.done + (q.done == 1 ? ' question.' : ' questions.'),
    ) +
    '<h1>' +
    q.score +
    ' / ' +
    n +
    ' correct</h1><p>' +
    q.wrong.length +
    ' missed words added to revision.</p><div class="tools">' +
    (q.wrong.length
      ? B('Try missed words', "start('Weak words',quiz.wrong)", 'btn primary')
      : '') +
    B('More practice', 'go(3)') +
    B('My progress', 'go(7)') +
    '</div></div>';
}
function progress() {
  let a = count(learned),
    b = count(master),
    t = total(),
    percent = ((b / D.length) * 100).toFixed(2),
    badges = [
      ['First word', a > 0],
      ['Daily goal', log().learn >= P.goal],
      ['Three-day streak', streak() >= 3],
      ['Ten correct', t.right >= 10],
      ['First mastery', b > 0],
    ],
    scores = Object.entries(cats)
      .map(([k, [n]]) => {
        let ar = k == 'daily' ? daily : D.filter((o) => has(o, k)),
          v = ar.reduce(
            (x, o) => {
              x.tries += stat(o).tries || 0;
              x.right += stat(o).right || 0;
              return x;
            },
            { tries: 0, right: 0 },
          );
        return { n, v, l: ar.filter(learned).length, size: ar.length };
      })
      .sort(
        (a, b) => (b.v.right / b.v.tries || 0) - (a.v.right / a.v.tries || 0),
      ),
    tested = scores.filter((x) => x.v.tries),
    best = Math.max(0, ...P.history.map((h) => h.score));
  main.innerHTML =
    '<div class="wrap">' +
    heading(
      'My progress',
      'Level ' + lv() + ' · ' + P.xp + ' XP · ' + streak() + ' day streak',
    ) +
    '<div class="grid">' +
    tile(
      num(a) + ' learned',
      num(D.length - a) + ' entries remaining',
      'go(1)',
      'book-open',
      0,
    ) +
    tile(
      num(b) + ' mastered',
      percent + '% mastery · ' + count(due) + ' due',
      'go(4)',
      'trophy',
      1,
    ) +
    tile(
      accuracy(t) + ' accuracy',
      t.tries + ' attempts · Best score ' + best,
      'go(3)',
      'target',
      2,
    ) +
    '</div>' +
    sec('Learning activity') +
    '<div class="duo">' +
    [7, 30]
      .map((n) => {
        let days = Array.from({ length: n }, (_, i) => day(i - n + 1)),
          ar = days.map((d) => P.logs[d]?.learn || 0);
        return (
          '<div class="card"><h3>' +
          ar.reduce((x, y) => x + y, 0) +
          ' learned in ' +
          n +
          ' days</h3><div class="bars">' +
          ar
            .map(
              (v, i) =>
                '<div class="bar tiny" title="' +
                fmt(days[i]) +
                ' · ' +
                v +
                '">' +
                (n == 7 ? v : '') +
                '<div style="height:' +
                (100 * v) / Math.max(...ar, 1) +
                'px"></div>' +
                (n == 7 ? days[i].slice(-2) : '') +
                '</div>',
            )
            .join('') +
          '</div><small>' +
          fmt(days[0]) +
          ' – Today</small></div>'
        );
      })
      .join('') +
    '</div>' +
    sec('Achievements') +
    '<div class="tools">' +
    badges
      .map(
        ([n, on]) =>
          '<span class="pill" style="opacity:' +
          (on ? 1 : 0.65) +
          '">' +
          I(on ? 'award' : 'minus', 16) +
          n +
          (on ? '' : ' · Locked') +
          '</span>',
      )
      .join('') +
    '</div>' +
    sec('Category performance') +
    (tested.length > 1
      ? '<p>Strongest · ' +
        tested[0].n +
        '　 Focus next · ' +
        tested.at(-1).n +
        '</p>'
      : '<p>Answer questions across two topics to compare strengths.</p>') +
    '<div class="card stack">' +
    scores
      .map(
        ({ n, v, l, size }) =>
          '<div><div class="between small"><b>' +
          n +
          '</b><span>' +
          l +
          ' / ' +
          size +
          ' learned · ' +
          accuracy(v) +
          '</span></div>' +
          track((l / size) * 100) +
          '</div>',
      )
      .join('') +
    '</div></div>';
}
document.addEventListener('keydown', (e) => {
  if (dlg.open || ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName))
    return;
  if (e.key == '/') {
    e.preventDefault();
    $('#query').focus();
  }
  if ([2, 8].includes(page)) {
    if (e.key == 'ArrowRight') move(1);
    if (e.key == 'ArrowLeft') move(-1);
    if (e.key == 'Escape') {
      focusMode = false;
      chromeUI();
    }
  }
});
fetch('data.json')
  .then((r) => r.json())
  .then((data) => {
    D = data;
    D.forEach((o, i) => {
      o.id = i;
      o.search = [o.w, o.g, o.h, o.u, o.r, o.s, o.a, o.f]
        .join(' ')
        .toLowerCase();
      (groups[o.p] ??= []).push(o);
    });
    pool = D.filter(
      (o) =>
        /^[a-z]+$/.test(o.w) &&
        o.w.length > 3 &&
        !has(o, 'root') &&
        o.g.length < 135,
    );
    getDaily();
    go(0);
    if ('serviceWorker' in navigator)
      navigator.serviceWorker.register('sw.js').catch(() => {});
  })
  .catch((e) => {
    main.textContent = 'Unable to open library. ' + e.message;
    console.error(e);
  });
