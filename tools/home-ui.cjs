// Actions-only homepage and buyer isolation test. No live route or submission.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const origin = 'https://fixture.invalid';
const pref = 'thehub.home.character.v1';
const session = 'mothership_hub_board_session_v1';
const expiry = 'mothership_hub_board_session_expiry_v1';
const roster = { john: 'John Sobieski', prue: 'Prudence Greymore', cassidy: 'Cassidy Wright' };
const people = Object.entries(roster);
const scenes = {
  label: 'Sample interval',
  characters: Object.fromEntries(
    people.map(([id, name]) => [
      id,
      { name, scenes: [{ title: 'Scene for ' + id, paragraphs: ['Private fixture for ' + id] }] },
    ]),
  ),
};
const statementRows = people.map(([key, name], i) => ({
  key,
  character: name.toUpperCase(),
  asOf: '2237-100',
  statementText:
    '== HUB CLAIMS REGISTRY / RECOVERY DEBT ==\nSUBJECT: ' +
    name.toUpperCase() +
    '\nAS OF: 2237-100\nPERSONAL: ' +
    (100 + i) +
    '.00 CR\nTOTAL: 0.00 CR\nMILESTONE: PAID / SATISFACTION\n> _',
}));
const post = {
  id: 'fixture',
  visibility: 'PUBLIC',
  category: 'discussion',
  typeLabel: 'test',
  date: '2237-100',
  summary: 'Test',
  title: 'Visible post',
  body: ['Test'],
  source: 'Fixture',
};
const data = {
  'campaign-date': { schemaVersion: 1, asOf: '2237-100', mode: 'PAUSED', anchorRealDate: '2026-04-10', anchorCampaignDate: '2237-100' },
  'hub-news': {
    schemaVersion: 1,
    asOf: '2237-100',
    posts: [
      post,
      { ...post, id: 'tomorrow', title: 'Future', date: '2237-101' },
      { ...post, id: 'internal', visibility: 'PRIVATE', title: 'Private' },
    ],
  },
  'player-statements': { ok: true, count: 3, statements: statementRows },
};
function fixtureTransport() {
  window.testCalls = [];
  const catalog = (personalBalance) => ({
    finance: { personalBalance },
    items: [
      { item: 'Test', category: 'Tools', price: 10, priceLabel: '10 CR', catalogRow: 7, canPurchase: true },
    ],
  });
  window.HubApi = {
    endpoint: 'simulation',
    requestOnce: async (action, params) => {
      window.testCalls.push([action, params]);
      if (action === 'contractfeed') return { ok: true, active: [{ title: 'Fixture work' }], history: [] };
      if (action === 'researchfeed') return {
        ok: true, version: 1, revision: 1, access: [['LAB01','LAB02']], free: [],
        projects: [{id:'B01',state:'Paused',days:2}],
      };
      if (action === 'shiprepairsfeed') return {ok:true,data:{
        asOf:'2237-101',items:['life-support','thruster-vector','long-range-sensors','cargo-handling','warp-core'].map((id,i)=>({
          id,system:'Fixture '+i,estimate:i?100:400,completion:i?0:50,status:'Fixture',effect:'Fixture',
        })),
      }};
      if (action === 'purchasebundle')
        return { ok: true, catalogs: { 'John Sobieski': catalog(47), JSCTWJC: catalog(89) } };
      throw Error('Forbidden call');
    },
  };
}
module.exports = async function exerciseHome(browser, width) {
  const errors = [],
    denied = [];
  let damaged = false;
  async function start(storageState) {
    const context = await browser.newContext({
      storageState,
      viewport: { width, height: 850 },
      serviceWorkers: 'block',
    });
    const headers = {
      'Content-Security-Policy':
        "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-src 'none'; form-action 'none'",
    };
    await context.route('**/*', (route) => {
      const req = route.request(),
        u = new URL(req.url()),
        file = u.pathname.slice(1) || 'index.html';
      const stop = () => {
        denied.push(file);
        return route.abort();
      };
      if (u.origin !== origin || req.method() !== 'GET') return stop();
      if (file === 'warden-api.js')
        return route.fulfill({
          headers,
          contentType: 'application/javascript',
          body: '(' + fixtureTransport.toString() + ')()',
        });
      if (/^between-sessions-data[-a-z0-9]*\.js$/.test(file))
        return route.fulfill({
          headers,
          contentType: 'application/javascript',
          body: 'window.BETWEEN_SESSION_PERIODS=' + JSON.stringify({ sample: scenes }),
        });
      const key = file.match(/^data\/([-a-z]+)\.json$/)?.[1];
      if (key && Object.hasOwn(data, key)) {
        const json =
          damaged && key === 'player-statements'
            ? { ...data[key], statements: [statementRows[1], statementRows[1], statementRows[2]] }
            : damaged && key === 'campaign-date'
              ? {}
              : data[key];
        return route.fulfill({ headers, json });
      }
      if (!/^[a-z-]+\.(html|css|js|svg)$/.test(file) || !fs.existsSync(file)) return stop();
      if (file.endsWith('.html'))
        return route.fulfill({
          headers,
          contentType: 'text/html',
          body: fs.readFileSync(file, 'utf8').replace(/<link[^>]+https:[^>]+>/g, ''),
        });
      if (['pharmaceuticals.js', 'special-requests.js'].includes(file))
        return route.fulfill({ headers, contentType: 'application/javascript', body: '// empty fixture' });
      return route.fulfill({ headers, path: file });
    });
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    page.on('pageerror', (err) => errors.push(err.message));
    return page;
  }
  const local = (p, k) => p.evaluate((k) => localStorage.getItem(k), k);
  const fit = async (p) => {
    const metrics = await p.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      nav: document.querySelectorAll('.hub-primary-link').length,
      hero: Math.round(document.querySelector('.lead').getBoundingClientRect().height),
      account: Math.round(document.querySelector('.account').getBoundingClientRect().y),
      drawing: document.querySelector('.drawing:not([hidden])').naturalWidth,
    }));
    assert.ok(metrics.width <= width + 1, JSON.stringify(metrics));
    assert.equal(metrics.nav, 6);
    assert.ok(metrics.drawing > 0);
    return metrics;
  };
  const first = await start();
  await first.goto(origin);
  assert.equal(await first.inputValue('#viewer'), '');
  assert.ok(await first.isHidden('#amounts'));
  assert.equal(await first.getAttribute('[data-group-id=board]', 'href'), 'board.html');
  assert.equal(await first.getAttribute('a[href="board.html"].row', 'href'), 'board.html');
  assert.deepEqual(await first.locator('.hub-primary-link').allTextContents(),
    ['HOME','BOARD','MARKET','CREW','PROJECTS','REFERENCE']);
  assert.equal(await first.locator('.hub-primary-link').evaluateAll(links =>
    new Set(links.map(el=>el.getBoundingClientRect().top)).size), width <= 760 ? 2 : 1);
  assert.match(await first.textContent('#summary'), /research requests/);
  assert.equal(await first.locator('.links a[href="research.html"]').count(),1);
  assert.equal(await first.locator('.links a[href="purchases.html"]').count(),1);
  await first.waitForSelector('#headlines a');
  assert.match(await first.textContent('#repairProgress'), /25%/);
  assert.match(await first.textContent('#researchProgress'), /Adaptive Dressing · Paused.*2 \/ 5 days/);
  assert.equal(await first.locator('#headlines a').count(), 1);
  assert.match(await first.textContent('#headlines'), /Visible post/);
  assert.equal(await first.textContent('#commitments'), 'Fixture work');
  await fit(first);
  const ordered = ['Prudence Greymore', 'John Sobieski', 'Cassidy Wright'];
  assert.deepEqual(await first.locator('#viewer option:not([value=""])').allTextContents(), ordered);
  assert.deepEqual(await first.locator('#otherScenes button').allTextContents(), ordered);
  await first.getByRole('button', { name: 'John Sobieski', exact: true }).click();
  assert.equal(await local(first, pref), 'john');
  assert.deepEqual(await first.evaluate(() => Object.keys(localStorage)), [pref]);
  const saved = await first.context().storageState();
  await first.context().close();
  const page = await start(saved);
  try {
    await page.goto(origin);
    assert.equal(await page.inputValue('#viewer'), 'john');
    await page.waitForSelector('#amounts:visible');
    assert.equal(await page.textContent('#cash'), '100.00 CR');
    await page.click('#statement');
    assert.match(await page.textContent('#reading'), /JOHN SOBIESKI/);
    await page.keyboard.press('Escape');
    const art = { prue: 'life-support.svg', john: 'sidearm.svg', cassidy: 'microscope.svg' };
    async function checkDrawing(id) {
      const image = page.locator('.drawing:visible');
      assert.equal(await image.count(), 1);
      assert.equal((await image.getAttribute('src')).split('?')[0], art[id]);
      await image.evaluate((el) => el.decode());
      if (id === 'john')
        assert.equal(await image.evaluate((el) => getComputedStyle(el).objectFit), 'contain');
    }
    await checkDrawing('john');
    for (const [id] of people) {
      await page.selectOption('#viewer', id);
      await checkDrawing(id);
      assert.equal(await page.textContent('#feature'), 'Scene for ' + id);
      await page.click('#openStory');
      assert.equal(await page.textContent('#reading'), 'Private fixture for ' + id);
      await page.click('#reader button');
      await fit(page);
    }
    await page.selectOption('#viewer', 'john');
    console.log('Home layout', width, await fit(page));
    assert.deepEqual(await page.evaluate(() => window.testCalls), [['contractfeed', {}], ['shiprepairsfeed', {}], ['researchfeed', {}]]);
    // Set a synthetic Board session before entering the actual Purchase Board script.
    await page.evaluate(
      ([s, e]) => {
        localStorage.setItem(s, 'synthetic');
        localStorage.setItem(e, String(Date.now() + 3600000));
      },
      [session, expiry],
    );
    await page.goto(origin + '/purchases.html');
    assert.equal(await page.locator('[data-purchase-character][aria-pressed=true]').count(), 0);
    for (const [name, type, balance, confirm] of [
      ['GSC', 'BUSINESS CASH', '89', 'SUBMIT REQUEST'],
      ['John Sobieski', 'PERSONAL BALANCE', '47', 'CONFIRM PURCHASE'],
    ]) {
      await page.click('[data-purchase-character="' + name + '"]');
      await page.waitForSelector('[data-purchase-buy="7"]');
      const finance = await page.textContent('[data-purchase-finance]');
      assert.ok(finance.includes(type) && finance.includes(balance), finance);
      await page.click('[data-purchase-buy="7"]');
      assert.equal(await page.textContent('[data-purchase-confirm]'), confirm);
      assert.ok((await page.textContent('[data-purchase-modal-body]')).includes(name));
      if (name === 'GSC') {
        const home = await page.context().newPage();
        home.on('pageerror', (e) => errors.push(e.message));
        await home.goto(origin);
        assert.equal(await home.inputValue('#viewer'), 'john');
        // The writer is synchronous, but another tab can see the previous value
        // until Chromium delivers the storage update to its renderer.
        async function switchHome(id) {
          await home.selectOption('#viewer', id);
          assert.equal(await local(home, pref), id);
          await page.waitForFunction(([key, value]) => localStorage.getItem(key) === value, [pref, id], {
            polling: 50,
          });
          assert.equal(await local(page, pref), id);
        }
        await switchHome('cassidy');
        assert.equal(await page.getAttribute('[data-purchase-character="GSC"]', 'aria-pressed'), 'true');
        assert.match(await page.textContent('[data-purchase-modal-body]'), /GSC/);
        assert.equal(await page.textContent('[data-purchase-confirm]'), 'SUBMIT REQUEST');
        assert.match(await page.textContent('[data-purchase-finance]'), /BUSINESS CASH/);
        await switchHome('john');
        await home.close();
      }
      await page.click('[data-purchase-cancel]');
      assert.equal(await local(page, pref), 'john');
      await page.click('[data-purchase-switch]');
    }
    assert.ok(
      await page.evaluate(
        () =>
          window.testCalls.length > 0 && window.testCalls.every(([action]) => action === 'purchasebundle'),
      ),
    );
    await page.click('[data-group-id=home]');
    await page.waitForSelector('#viewer');
    assert.equal(await page.inputValue('#viewer'), 'john');
    await page.selectOption('#viewer', 'prue');
    await page.reload();
    assert.equal(await page.inputValue('#viewer'), 'prue');
    assert.equal(await local(page, session), 'synthetic');
    await page.selectOption('#viewer', '');
    assert.equal(await local(page, pref), null);
    await page.evaluate((k) => localStorage.setItem(k, 'GSC'), pref);
    await page.reload();
    assert.equal(await page.inputValue('#viewer'), '');
    damaged = true;
    await page.reload();
    await page.selectOption('#viewer', 'john');
    await page.waitForFunction(() =>
      document.querySelector('#accountStatus').textContent.includes('unavailable'),
    );
    assert.ok(await page.isHidden('#amounts'));
    assert.equal(await page.locator('#headlines a').count(), 0);
    await page.addInitScript(() =>
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw Error('Disabled');
        },
      }),
    );
    await page.reload();
    await page.selectOption('#viewer', 'cassidy');
    assert.equal(await page.textContent('#feature'), 'Scene for cassidy');
    assert.ok(await page.isVisible('#storageNote'));
    assert.deepEqual(errors, []);
    assert.deepEqual(denied, []);
    console.log(
      'PASS: surname order, character artwork, restored Home in fresh context, PC scenes, clock and account gates, cross-tab GSC isolation, independent GSC and John purchase previews, cancellation and no submissions',
      width,
    );
  } finally {
    console.log(errors, denied);
    await page.context().close();
  }
};
module.exports.fixtures = { scenes, fixtureTransport };
