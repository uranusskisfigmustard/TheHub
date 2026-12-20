// Offline fixture only. No transport or global fetch is available in the VM.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const names = {
  john: 'JOHN SOBIESKI',
  prue: 'PRUDENCE GREYMORE',
  cassidy: 'CASSIDY WRIGHT',
  business: 'GSC',
};
function fixture(date, label) {
  return {
    ok: true,
    statements: Object.entries(names).map(([key, character]) => ({
      key,
      character,
      asOf: date,
      statementText:
        '== HUB ' +
        (key === 'business' ? 'BUSINESS ACCOUNT / CREDIT' : 'CLAIMS REGISTRY / RECOVERY DEBT') +
        ' ==\nSUBJECT: ' +
        character +
        '\nAS OF:   ' +
        date +
        '\n' +
        label +
        ' <fixture>\n> _',
    })),
  };
}
const extract = (file, start, end, expr) => {
  const source = fs.readFileSync(file, 'utf8');
  const fn = source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start)));
  return vm.runInNewContext(fn + '\n' + expr, { CLASSIFIEDS_CACHE: 'classifieds' });
};
const board = extract('board.js', 'function validBoardRows', 'async function loadJobsFeed', 'validBoardRows');
const portfolio = extract(
  'contract-logs.js',
  'function validPortfolio',
  'function saveCache',
  'validPortfolio',
);
const job = { Title: 'Fixture', 'Job ID': 'EX-1' };
assert.ok(board('jobs', []));
assert.ok(board('jobs', [job]));
assert.ok(!board('jobs', [job, job]));
assert.ok(!board('classifieds', [{ Title: 'Fixture', Price: '1cr', Status: 'HELD' }]));
assert.ok(board('classifieds', [{ Title: 'Fixture', Price: '1cr', Status: 'POSTED' }]));
assert.ok(!portfolio({ ok: true, active: [] }));
assert.ok(!portfolio({ ok: true, active: [{ participants: ['GSC'] }], history: [] }));
assert.ok(portfolio({ ok: true, active: [], history: [] }));
const controls = {};
const root = {
  dataset: {},
  querySelector: (key) =>
    (controls[key] ??= {
      classList: { toggle() {} },
      setAttribute() {},
      addEventListener(type, fn) {
        this[type] = fn;
      },
    }),
};
const status = () => controls['[data-statement-status]'].textContent;
const view = () => controls['[data-statement-view]'].innerHTML;
const choose = (key) => controls['[data-statement-character="' + key + '"]'].click();
const refresh = () => controls['[data-statement-refresh]'].click();
const first = fixture('2237-100', 'initial');
let live = fixture('2237-101', 'newer');
let reads = 0,
  calls = 0,
  offline = false,
  stored;
const transport = {
  endpoint: 'test',
  requestOnce: async (action) => {
    assert.equal(action, 'statements');
    calls++;
    if (offline) throw Error('unreachable');
    return live;
  },
};
const window = { HubWardenApi: transport };
const context = vm.createContext({
  window,
  AbortController,
  setTimeout,
  clearTimeout,
  localStorage: { getItem: () => stored, setItem: (k, v) => (stored = v), removeItem() {} },
  fetch: async (url, options) => {
    reads++;
    assert.equal(options.cache, 'no-store');
    assert.equal(options.credentials, 'omit');
    assert.match(url, /^\.\/data\/(player-statements|business-statement)\.json\?ts=\d+$/);
    if (offline) throw Error('unreachable');
    return {
      ok: true,
      json: async () =>
        url.includes('business')
          ? { ok: true, statement: first.statements[3] }
          : { ok: true, count: 3, statements: first.statements.slice(0, 3) },
    };
  },
});
for (const file of ['hub-data.js', 'statements.js']) vm.runInContext(fs.readFileSync(file, 'utf8'), context);
(async () => {
  await assert.rejects(window.HubData.read('../other'));
  assert.equal(reads, 0);
  window.HubStatementsContent.render(root, { api: 'test', cacheKey: 'test' });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(reads, 2);
  assert.equal(calls, 1);
  for (const key of Object.keys(names)) {
    choose(key);
    assert.match(status(), /^LIVE .*2237-101/);
    assert.match(view(), /newer &lt;fixture&gt;/);
  }
  choose('john');
  for (const damage of [
    (p) => p.statements.splice(2, 1),
    (p) => p.statements.push(p.statements[0]),
    (p) => (p.statements[0].asOf = '2237-000'),
    (p) => (p.statements[0].statementText = 'incomplete'),
    (p) => (p.statements[1].character = 'Other'),
  ]) {
    live = fixture('2237-102', 'invalid');
    damage(live);
    await refresh();
    assert.doesNotMatch(status(), /^LIVE/);
    assert.match(view(), /newer/);
  }
  live = fixture('2237-100', 'older');
  await refresh();
  assert.match(view(), /newer/);
  live = fixture('2237-101', 'corrected');
  live.statements[2].key = 'cassidy-wright';
  await refresh();
  choose('cassidy');
  assert.match(view(), /corrected/);
  choose('business');
  assert.match(status(), /2237-102/);
  offline = true;
  await refresh();
  assert.match(status(), /STALE/);
  choose('prue');
  assert.match(view(), /corrected/);
  assert.match(status(), /STALE/);
  assert.equal(JSON.parse(stored).prue.asOf, '2237-101');
  console.log(
    'PASS: public JSON isolation, complete roster, invalid and older releases, same-day correction, independent GSC, offline status.',
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
