const { chromium } = require('playwright-core'),
  assert = require('assert').strict;
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME_PATH || undefined,
  });
  let p = await b.newPage(),
    url = process.env.WORDORA_URL || 'http://127.0.0.1:4174/lexora/',
    errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  p.setDefaultTimeout(4000);
  const click = async (x) =>
      p
        .locator('[data-do="' + x + '"]')
        .first()
        .click(),
    nav = async (n) => p.locator('nav a[href="#' + n + '"]').click(),
    wait = async (s) => p.waitForSelector(s),
    state = () => p.evaluate(() => JSON.parse(localStorage['wordora.v1'])),
    scan = async (n) => {
      await p.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
      const issues = await p.evaluate(async () =>
        (
          await axe.run({
            runOnly: {
              type: 'tag',
              values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
            },
          })
        ).violations.map((x) => [x.id, x.nodes[0].target]),
      );
      console.log(n, issues);
      assert.equal(issues.length, 0);
    };
  await p.goto(url);
  await wait('.feature');
  await scan('home');
  for (const width of [320, 390, 768, 1024, 1440]) {
    await p.setViewportSize({ width, height: 860 });
    for (const k of [
      'home',
      'explore',
      'learn',
      'practice',
      'my-words',
      'progress',
    ]) {
      if (k === 'progress') await click('go:progress');
      else await nav(k);
      await p.waitForFunction((k) => location.hash.slice(1) === k, k);
      await p.waitForTimeout(65);
      let actual = await p.evaluate(() => document.documentElement.scrollWidth);
      if (actual > width)
        errors.push(k + ' width ' + width + ' overflow ' + actual);
    }
  }
  await nav('explore');
  await wait('#search');
  await scan('explore');
  await p.fill('#search', 'luminous');
  await p.locator('.entryTitle').first().click();
  await wait('dialog[open]');
  await scan('word');
  await p.locator('dialog .sound').click();
  await p.locator('dialog [aria-label=Bookmark]').click();
  await click('collections');
  await p.fill('#newList input', 'Reading');
  await p.locator('#newList button').click();
  await click('close');
  await nav('my-words');
  await p.getByRole('heading', { name: 'My Words', exact: true }).waitFor();
  await wait('#search');
  await p.selectOption('select[name=list]', '0');
  assert.equal(await p.locator('.entryTitle').first().innerText(), 'Luminous');
  await nav('explore');
  await p.getByRole('heading', { name: 'Explore', exact: true }).waitFor();
  await p.selectOption('select[name=topic]', '8');
  assert.equal(await p.locator('#matches h2').innerText(), '1,390 results');
  await nav('home');
  await click('resume');
  await wait('[data-do=reveal]');
  await p.keyboard.press('Space');
  await wait('.ratings');
  await p.keyboard.press('1');
  await wait('[data-do=reveal]');
  assert((await state()).words['#luminous'].weak);
  await click('exit');
  await click('review');
  await click('reveal');
  await click('rate:4');
  await click('close');
  await nav('practice');
  for (let i = 0; i < 11; i++) {
    await click('mode:' + i);
    await click('answer:0');
    await wait('#feedback');
    await click('advance');
    await click('exit');
  }
  await click('theme');
  await p.reload();
  await wait('.dark .three');
  await scan('dark');
  await click('settings');
  let dl = p.waitForEvent('download');
  await click('export');
  let f = await (await dl).path();
  await click('reset');
  await click('confirm-reset');
  await wait('.feature');
  assert.equal((await state()).history.length, 0);
  await click('settings');
  await p.setInputFiles('#file', f);
  await click('confirm-import');
  await wait('.feature');
  assert.equal((await state()).lists.length, 1);
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.context().setOffline(true);
  await p.reload();
  await wait('.feature');
  await nav('explore');
  await p.fill('#search', 'candid');
  await wait('.entryTitle');
  console.log('offline ok', errors);
  await p.context().setOffline(false);
  let migrant = await b.newPage();
  migrant.setDefaultTimeout(7000);
  let old = JSON.stringify({
    name: 'Sam',
    lists: [{ name: 'My list', ids: ['luminous'] }],
    logs: {},
    words: {
      '#luminous': { bm: true, n: 3, learn: '2025-01-01', due: '2025-01-06' },
    },
    history: [],
  });
  await migrant.addInitScript(
    (old) => localStorage.setItem('lexora', old),
    old,
  );
  await migrant.goto(url);
  await migrant.locator('.feature .marked').waitFor();
  await migrant.waitForFunction(() => !!localStorage['wordora.v1']);
  assert.equal(await migrant.evaluate(() => localStorage.lexora), old);
  assert.equal(
    await migrant.evaluate(
      () => JSON.parse(localStorage['wordora.v1']).words['#luminous'].n,
    ),
    3,
  );
  console.log('Legacy migration OK');
  await b.close();
  if (errors.length) process.exitCode = 1;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
