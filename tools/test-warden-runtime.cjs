// Runtime and lifecycle only. No browser or network.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync('warden/runtime.js', 'utf8');
function runtime() {
  const storage = new Map(),
    events = {},
    controls = {},
    requests = [];
  let now = 1000,
    expire;
  const context = {
    window: {
      addEventListener: (event, fn) => (events[event] = fn),
      HubApi: {
        requestOnce: (action, fields) => {
          requests.push(action);
          if (action === 'wardenclose')
            throw Object.assign(new Error('Check receipt'), { outcomeUnknown: true });
          return Promise.resolve({ ok: true });
        },
      },
    },
    localStorage: {
      getItem: (k) => storage.get(k),
      setItem: (k, v) => storage.set(k, v),
      removeItem: (k) => storage.delete(k),
    },
    document: { getElementById: (id) => (controls[id] ??= { classList: { add() {} } }) },
    Date: { now: () => now },
    setTimeout: (fn) => (expire = fn),
    clearTimeout: () => {},
  };
  vm.runInNewContext(source, context);
  return {
    Warden: context.window.Warden,
    requests,
    controls,
    events,
    storage,
    advance() {
      now += 2000;
      expire();
    },
  };
}
(async () => {
  for (const expected of [['absent'], ['second', 'first']]) {
    const { Warden, controls } = runtime();
    Warden.define('first', () => {});
    Warden.define('second', () => {});
    assert.throws(() => Warden.start(expected), /Incomplete/);
    assert.equal(controls.authBtn.disabled, true);
  }
  const { Warden, requests, storage, advance } = runtime();
  let app,
    starts = 0,
    locks = 0,
    reads = [];
  Warden.define('console', (c) => {
    app = c;
    c.onLock(() => locks++);
    return {
      start() {
        starts++;
      },
      lock: c.clear,
    };
  });
  assert.throws(() => Warden.define('console', () => {}), /Duplicate/);
  Warden.start(['console']);
  Warden.start(['console']);
  assert.equal(starts, 1);
  const session = 'test',
    fields = { session };
  assert.equal(app.restore(), false);
  assert.throws(() => app.unlock(session, 900), /expired/);
  await assert.rejects(app.request('wardenclose', fields), /authentication/);
  assert.equal(requests.length, 0);
  app.unlock(session, 2000);
  for (let i = 0; i < 2; i++)
    app.onRefresh(() => {
      reads.push(app.request('wardennpcfeed', fields), app.request('wardenpreview', fields));
    });
  app.refreshed({});
  await Promise.all(reads);
  assert.deepEqual(requests, ['wardennpcfeed', 'wardenpreview', 'wardenpreview']);
  await app.request('wardennpcfeed', fields);
  assert.equal(requests.length, 4);
  await assert.rejects(app.request('wardenclose', fields), (e) => e.outcomeUnknown);
  assert.equal(requests.filter((x) => x === 'wardenclose').length, 1);
  const response = app.request('wardenfeed', fields);
  advance();
  await assert.rejects(response, /Session changed/);
  assert.equal(locks, 1);
  assert.equal(storage.size, 0);
  assert.equal(app.session(), '');
  console.log(
    'PASS: missing and reordered modules, duplicate start, expiry, late response, read sharing, uncertain write.',
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

require('./test-research-start.cjs');
require('./test-research-requests.cjs');
