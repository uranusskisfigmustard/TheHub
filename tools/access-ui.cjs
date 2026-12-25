// Run only in Actions. No live credentials, transport, remote subresources or forms.
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { data } = require('./player-data-ui.cjs');
const {
  fixtures: { scenes, fixtureTransport },
} = require('./home-ui.cjs');
const { simulate } = require('./test-warden-ui.cjs');
const origin = 'https://fixture.invalid';
const errors = [],
  results = [];
function mock() {
  window.world = true;
  const warden = window.HubApi;
  window.setupPurchase();
  const player = window.HubApi;
  const request = async (action, params) => {
    if (action.startsWith('warden') || action === 'gscsetup') return warden.requestOnce(action, params);
    if (['setup', 'classifiedrequestsetup'].includes(action))
      return { ok: true, title: 'Sample', characters: ['John Sobieski', 'Cassidy Wright'] };
    if (action === 'statements') return { ok: true, statements: window.fixtureStatements };
    if (action === 'jobsfeed')
      return {
        ok: true,
        jobs: [
          {
            Title: 'Routine Maintenance',
            'Job ID': 'DEMO-1',
            Employer: 'Fixture',
            Pay: '500cr',
            Details: 'Sample',
          },
        ],
      };
    if (action === 'classifiedsfeed')
      return {
        ok: true,
        classifieds: [{ Title: 'Sample listing', Price: '10cr', Status: 'POSTED', Category: 'Tools' }],
      };
    if (action === 'researchfeed')
      return {ok:true,version:1,revision:0,access:[],free:[],projects:[]};
    if (action === 'contractfeed')
      return {
        ok: true,
        active: [{ title: 'Sample contract', contractId: 'DEMO-01', participants: ['John Sobieski'] }],
        history: [],
      };
    if (action === 'shiprepairsfeed' && location.search === '?offline') throw new Error('Offline fixture');
    if (action === 'shiprepairsfeed')
      return {
        ok: true,
        data: {
          asOf: '2237-101',
          items: [
            {
              id: 'sample',
              system: 'Sample',
              effect: 'Test',
              estimate: 1000000,
              status: 'Offline',
              completion: 0,
            },
          ],
        },
      };
    return player.requestOnce(action, params);
  };
  window.HubApi = window.HubWardenApi = { endpoint: 'simulation', request, requestOnce: request };
}
const api =
  '(' +
  simulate.toString() +
  ')();window.setupPurchase=' +
  fixtureTransport.toString() +
  ';window.fixtureStatements=' +
  JSON.stringify([...data['player-statements'].statements, data['business-statement'].statement]) +
  ';(' +
  mock.toString() +
  ')()';
const headers = {
  'Content-Security-Policy':
    "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-src 'none'; form-action 'none'; connect-src 'self'",
};
async function routeLocal(route) {
  const req = route.request(),
    u = new URL(req.url()),
    file = u.pathname.slice(1) || 'index.html';
  if (u.origin !== origin || req.method() !== 'GET') {
    errors.push('external request');
    return route.abort();
  }
  const key = file.match(/^data\/([a-z-]+)\.json$/)?.[1];
  if (key && Object.hasOwn(data, key)) return route.fulfill({ headers, json: data[key] });
  if (!/^([a-z0-9-]+\/)*[a-z0-9-]+\.(html|css|js|svg)$/.test(file) || !fs.existsSync(file)) {
    errors.push(file);
    return route.abort();
  }
  const js = (body) => route.fulfill({ headers, body, contentType: 'application/javascript' });
  if (file === 'warden-api.js') return js(api);
  if (file.startsWith('between-sessions-data'))
    return js('window.BETWEEN_SESSION_PERIODS=' + JSON.stringify({ sample: scenes }));
  if (['pharmaceuticals.js', 'special-requests.js'].includes(file)) return js('// fixture');
  if (file.endsWith('.html')) {
    let body = fs.readFileSync(file, 'utf8').replace(/<link[^>]+https:[^>]+>/g, '');
    if (file === 'ship-repairs.html') {
      const snapshot = {
        asOf: '2237-010',
        items: [
          {
            id: 'test',
            system: 'Cached sample',
            estimate: 100,
            completion: 25,
            status: 'Impaired',
            effect: 'Fixture',
          },
        ],
      };
      body = body.replace(
        /(<script type="application\/json" id="repairData">)[\s\S]*?(<\/script>)/,
        '$1' + JSON.stringify(snapshot) + '$2',
      );
    }
    return route.fulfill({
      headers,
      contentType: 'text/html',
      body,
    });
  }
  return route.fulfill({ headers, path: file });
}
async function inspect(page, name) {
  name = page.viewportSize().width + '-' + name;
  const stats = await page.evaluate(async () => {
    const rect = (e) => e.getBoundingClientRect();
    const tag = (e) => (e.id ? '#' + e.id : e.tagName + '.' + String(e.className).split(' ')[0]);
    const visible = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
    const els = [...document.querySelectorAll('body *')].filter(visible);
    const controls = els.filter((e) =>
      e.matches('button,a[href],summary,select,textarea,input:not([type=radio],[type=checkbox])'),
    );
    const unique = (arr) => [...new Set(arr.map(tag))].slice(0, 9);
    const overflow = document.documentElement.scrollWidth - innerWidth;
    const res = {
      overflow,
      clipped: unique(
        els.filter(
          (e) =>
            e.matches('[role=dialog],.shell,.adjshell,.npcshell,.facshell,.progshell') &&
            e.scrollWidth > e.clientWidth + 1,
        ),
      ),
      wide: overflow > 1 ? unique(els.filter((e) => rect(e).right > innerWidth + 1)) : [],
      top: Math.round(document.querySelector('header')?.offsetHeight || 0),
      tiny: unique(controls.filter((e) => Math.min(rect(e).width, rect(e).height) < 24)),
      small: unique(controls.filter((e) => rect(e).height < 40)),
      fields: unique(
        controls.filter(
          (e) => e.matches('input,textarea,select') && parseFloat(getComputedStyle(e).fontSize) < 16,
        ),
      ),
    };
    if (res.clipped.length)
      res.edges = unique(
        els.filter((e) => {
          const box = e.parentElement?.closest('.shell,.adjshell,.progshell,.npcshell,.facshell');
          return box && rect(e).right > rect(box).right;
        }),
      );
    const out = await axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      resultTypes: ['violations'],
    });
    res.issues = Object.fromEntries(out.violations.map((v) => [v.id, v.nodes.length]));
    res.targets = out.violations.map((v) => [
      v.id,
      ...v.nodes.slice(0, 5).map((n) => n.target.join(' ') + ' ' + n.failureSummary.slice(0, 180)),
    ]);
    return res;
  });
  const { targets, ...info } = stats;
  console.log('SCREEN', name, JSON.stringify(info));
  if (targets.length) console.log('AXE', name, JSON.stringify(targets));
  results.push({ name, ...info });
}
async function dialog(page, name, trigger) {
  console.log('OPEN', page.viewportSize().width, name);
  const button = page.locator(trigger).first();
  await button.waitFor();
  assert.ok(await button.isEnabled(), name);
  await button.focus();
  await page.keyboard.press('Enter');
  const box = page.locator('[role=dialog][aria-modal=true]:visible');
  await box.waitFor().catch(async (err) => {
    console.log(
      'DIALOG ERROR',
      name,
      errors,
      await page.evaluate(() => [
        document.activeElement.id,
        ...Array.from(document.querySelectorAll('[role=dialog],#progModal'), (e) => [
          e.id,
          e.className,
          e.getAttribute('aria-modal'),
          e.getBoundingClientRect().width,
        ]),
      ]),
    );
    throw err;
  });
  if (name === 'board') await page.waitForSelector('[data-accept-character]:enabled');
  if (name === 'classifieds') await page.waitForSelector('[data-request-character]:enabled');
  await inspect(page, name + '-dialog');
  const check = async () =>
    assert.equal(await box.evaluate((e) => e.contains(document.activeElement)), true, name + ' focus');
  await check();
  await page.keyboard.press('Shift+Tab');
  await check();
  await page.keyboard.press('Tab');
  await check();
  await page.keyboard.press('Escape');
  await box.waitFor({ state: 'hidden' });
  assert.equal(
    await page.evaluate((selector) => document.activeElement.matches(selector), trigger),
    true,
    name + ' return focus',
  );
  // Exercise the actual visible hit area on reopen. No submit/confirm actions.
  await button.scrollIntoViewIfNeeded();
  await button.click();
  await box.waitFor().catch((err) => {
    console.log('Pointer reopen failed', page.viewportSize().width, name, errors);
    throw err;
  });
  if (name === 'board') await page.waitForSelector('[data-accept-character]:enabled');
  if (name === 'classifieds') await page.waitForSelector('[data-request-character]:enabled');
  await check();
  await page.keyboard.press('Escape');
  await box.waitFor({ state: 'hidden' });
}
async function run(browser, width, height) {
  const ctx = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block' });
  await ctx.route('**/*', routeLocal);
  const page = await ctx.newPage();
  page.setDefaultTimeout(9000);
  page.on('pageerror', (e) => errors.push(e.message));
  async function visit(name, search = '') {
    await page.goto(origin + '/' + name + '.html' + search);
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    await page.waitForFunction(() => document.readyState === 'complete');
    if (name !== 'warden-ship-repairs') {
      await page.keyboard.press('Tab');
      assert.equal(
        await page.evaluate(() => document.activeElement.matches('.hub-skip')),
        true,
        name + ' skip',
      );
      await page.keyboard.press('Enter');
      assert.equal(
        await page.evaluate(() => document.activeElement.matches('main')),
        true,
        name + ' skip destination',
      );
    }
  }
  for (const name of [
    'index',
    'board',
    'classifieds',
    'news',
    'contracts',
    'equipment',
    'between-sessions',
    'player-reference',
    'contacts',
    'statements',
    'ship-repairs',
    'purchases',
  ]) {
    await visit(name);
    if (name === 'player-reference')
      await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
    if (name === 'index') await page.selectOption('#viewer', 'john');
    await inspect(page, name);
    if (name === 'ship-repairs') {
      assert.equal(await page.textContent('.ship-item h2'), 'Sample');
      await visit(name, '?offline');
      assert.match(await page.innerText('#repairRoot'), /CACHED SNAPSHOT/);
      assert.equal(await page.textContent('.ship-item h2'), 'Cached sample');
      assert.equal(await page.textContent('.ship-item .ship-progress strong'), '25%');
      await inspect(page, 'repairs-offline');
    }
    if (name === 'board' || name === 'classifieds') {
      const trigger = name === 'board' ? '[data-accept-job]' : '[data-request-classified]';
      await dialog(page, name, trigger);
    }
  }
  await page.evaluate(() => {
    localStorage.setItem('mothership_hub_board_session_v1', 'fixture');
    localStorage.setItem('mothership_hub_board_session_expiry_v1', String(Date.now() + 600000));
  });
  await visit('purchases');
  await page.click('[data-purchase-character=GSC]');
  await inspect(page, 'catalog');
  await dialog(page, 'purchase', '[data-purchase-buy="7"]');
  await visit('warden');
  await inspect(page, 'locked');
  await page.fill('#pin', 'fixture');
  await page.click('#authBtn');
  await page.waitForSelector('body[data-warden-connection=ready]');
  await inspect(page, 'dashboard');
  for (const [key, group] of [
    ['contracts', 'operations'],
    ['session', 'operations'],
    ['npcs', 'world'],
    ['factions', 'world'],
    ['requests', 'operations'],
    ['progression', 'crew'],
    ['training', 'crew'],
    ['credentials', 'crew'],
    ['reputation', 'crew'],
    ['research', 'projects'],
    ['repairs', 'projects'],
    ['reference', 'world'],
    ['corrections', 'admin'],
    ['tests', 'admin'],
    ['diagnostics', 'admin'],
    ['admin', 'admin'],
  ]) {
    await page.click('[data-wc-group=' + group + ']');
    await page.click('button[data-wc-workspace=' + key + ']');
    await inspect(page, 'wc-' + key);
    const buttons = {
      contracts: ['[data-r="0"]'],
      session: ['#openSessionClose'],
      npcs: ['.wc-npc-action'],
      factions: ['.wc-fac-action'],
      training: ['#progTraining'],
      credentials: ['#progCredential'],
      corrections: ['#openAdjustment'],
    };
    for (const trigger of buttons[key] || []) await dialog(page, 'wc-' + trigger, trigger);
  }
  await visit('warden-ship-repairs');
  await page.waitForSelector('#items input');
  await inspect(page, 'ship-editor');
  console.log('AUDIT', results.length, errors);
  assert.deepEqual(errors, []);
  await ctx.close();
}
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const outcomes = await Promise.allSettled(
      [
        [320, 640],
        [1280, 850],
        [640, 360],
      ].map(([w, h]) => run(browser, w, h)),
    );
    for (const outcome of outcomes) if (outcome.status === 'rejected') throw outcome.reason;
    // 43 screens per viewport, including all 16 secondary workspaces.
    for (const width of [320,640,1280])
      assert.equal(results.filter(r => r.name.startsWith(width + '-')).length, 43);
    const failures = results.filter(
      (s) =>
        s.overflow > 1 ||
        s.clipped.length ||
        Object.keys(s.issues).length ||
        (!s.name.startsWith('1280-') && (s.fields.length || s.tiny.length)),
    );
    assert.deepEqual(
      failures.map((s) => s.name),
      [],
      'Review SCREEN and AXE findings',
    );
    console.log(
      'PASS',
      results.length,
      'isolated viewport checks including dialog focus, cancellation and return',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
