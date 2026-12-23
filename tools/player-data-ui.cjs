// GitHub Actions only. Deny external requests, replace the service and all records.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const names = {
  john: 'JOHN SOBIESKI',
  prue: 'PRUDENCE GREYMORE',
  cassidy: 'CASSIDY WRIGHT',
  business: 'GSC',
};
function statements(asOf) {
  return Object.entries(names).map(([key, character]) => ({
    key,
    character,
    asOf,
    statementText:
      '== HUB ' +
      (key === 'business' ? 'BUSINESS ACCOUNT / CREDIT' : 'CLAIMS REGISTRY / RECOVERY DEBT') +
      ' ==\nSUBJECT: ' +
      character +
      '\nAS OF:   ' +
      asOf +
      '\nExample\n> _',
  }));
}
const sample = statements('2237-100');
const post = {
  id: 'example',
  date: '2237-100',
  visibility: 'PUBLIC',
  category: 'local',
  title: 'Test report',
  typeLabel: 'Example',
  summary: 'Test',
  body: ['Example'],
  source: 'Sample',
};
const data = {
  'campaign-date': { schemaVersion: 1, asOf: '2237-101', mode: 'PAUSED', anchorRealDate: '2026-04-11', anchorCampaignDate: '2237-101' },
  'hub-news': {
    schemaVersion: 1,
    asOf: '2237-101',
    posts: [post, { ...post, id: 'future', date: '2237-102' }],
  },
  'player-contacts': {
    schemaVersion: 1,
    entries: [
      {
        id: 'test',
        type: 'person',
        encountered: true,
        name: 'Example Person',
        role: 'Fixture',
        affiliations: [],
        notes: [{ kind: 'known', by: ['john'], text: 'Test', source: 'Example', overview: true }],
      },
    ],
  },
  'shared-equipment': {
    updated: '2026-01-01',
    resaleRate: 0.5,
    items: [
      { item: 'Test gear', quantity: 1, marketPrice: 10, category: 'Example', notes: 'Test', unit: 'kit' },
    ],
  },
  'player-statements': { ok: true, count: 3, statements: sample.slice(0, 3) },
  'business-statement': { ok: true, statement: sample[3] },
};
async function exercise(browser, width) {
  const context = await browser.newContext({ viewport: { width, height: 850 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const errors = [],
    seen = new Set();
  page.on('pageerror', (e) => errors.push(e.message));
  const headers = {
    'Content-Security-Policy':
      "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-src 'none'; form-action 'none'",
  };
  await context.route('**/*', (route) => {
    const req = route.request(),
      u = new URL(req.url()),
      file = u.pathname.slice(1);
    if (u.origin !== 'https://fixture.invalid' || req.method() !== 'GET') return route.abort();
    const match = file.match(/^data\/([a-z-]+)\.json$/);
    if (match && Object.hasOwn(data, match[1]) && u.searchParams.has('ts')) {
      seen.add(match[1]);
      return route.fulfill({ headers, json: data[match[1]] });
    }
    if (file === 'warden-api.js')
      return route.fulfill({
        headers,
        contentType: 'application/javascript',
        body:
          "window.HubApi=window.HubWardenApi={endpoint:'test',requestOnce:async action=>{if(action!=='statements'||window.fail)throw Error('Offline'); return " +
          JSON.stringify({ ok: true, statements: statements('2237-101') }) +
          '}}',
      });
    if (!/^[a-z-]+\.(html|css|js)$/.test(file) || !fs.existsSync(file)) return route.abort();
    if (file.endsWith('.html'))
      return route.fulfill({
        headers,
        contentType: 'text/html',
        body: fs.readFileSync(file, 'utf8').replace(/<link[^>]+https:[^>]+>/g, ''),
      });
    return route.fulfill({ headers, path: file });
  });
  try {
    for (const [name, selector] of [
      ['equipment', '#equipmentRows strong'],
      ['news', '#post-example'],
      ['contacts', '#contactsResults strong'],
      ['statements', '[data-statement-view] pre'],
    ]) {
      await page.goto('https://fixture.invalid/' + name + '.html');
      await page.waitForSelector(selector, { state: 'attached' });
      assert.equal(await page.locator('#post-future').count(), 0);
    }
    for (const key of Object.keys(names)) {
      await page.click('[data-statement-character=' + key + ']');
      assert.match(await page.textContent('[data-statement-status]'), /^LIVE .*2237-101/);
      assert.equal(await page.textContent('[data-statement-who]'), names[key]);
    }
    await page.evaluate(() => (window.fail = true));
    await page.click('[data-statement-refresh]');
    await page.waitForSelector('[data-statement-refresh]:enabled');
    assert.match(await page.textContent('[data-statement-status]'), /STALE .*2237-101/);
    assert.equal(seen.size, 6);
    assert.deepEqual(errors, []);
    console.log(
      'PASS: six isolated player exports, date gate, four accounts and stale fallback at ' + width + 'px',
    );
  } finally {
    if (errors.length) console.log(errors);
    await context.close();
  }
}
module.exports = { data };
if (require.main === module) (async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    for (const w of [1280, 390]) await exercise(browser, w);
    for (const w of [1280, 768, 390, 320]) await require('./home-ui.cjs')(browser, w);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
