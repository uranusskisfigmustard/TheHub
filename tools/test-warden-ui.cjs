// Run in Actions only. Every resource is fulfilled from the checkout or denied.
// No server, external navigation, forms, service workers or campaign transport.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
async function exercise(browser, width) {
  const context = await browser.newContext({ viewport: { width, height: 850 }, serviceWorkers: 'block' });
  const page = await context.newPage(),
    errors = [],
    denied = [];
  page.setDefaultTimeout(6000);
  page.on('pageerror', (e) => errors.push(e.stack));
  page.on('dialog', (d) => d.accept());
  await context.route('**/*', (route) => {
    const u = new URL(route.request().url()),
      file = u.pathname.slice(1);
    if (
      u.origin !== 'https://fixture.invalid' ||
      route.request().method() !== 'GET' ||
      !/^([a-z0-9-]+\/)*[a-z0-9-]+\.(css|js|html)$/.test(file) ||
      !fs.existsSync(file)
    ) {
      denied.push(u.pathname);
      return route.abort();
    }
    const headers = {
      'Content-Security-Policy':
        "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; form-action 'none'; frame-src 'none'; connect-src 'self'",
    };
    if (file === 'warden-api.js')
      return route.fulfill({
        headers,
        contentType: 'application/javascript',
        body: '(' + simulate.toString() + ')()',
      });
    return route.fulfill({ headers, path: file });
  });
  try {
    await page.goto('https://fixture.invalid/warden.html');
    await page.waitForSelector('#authBtn:enabled');
    await page.fill('#pin', 'fixture');
    await page.click('#authBtn');
    await page.waitForSelector('body[data-warden-connection=ready]');
    await page.waitForTimeout(2000);
    const stats = await page.evaluate(() => ({
      calls: window.calls.map((x) => x.action),
      width: document.documentElement.scrollWidth,
      nav: document.querySelectorAll('[data-wc-group]').length,
    }));
    console.log(width, stats);
    assert.equal(stats.nav, 6);
    assert.ok(stats.width <= width + 1, 'horizontal overflow');
    await briefing(page, width);
    for (const key of ['world', 'crew', 'projects', 'admin', 'dashboard', 'operations'])
      await page.click('[data-wc-group=' + key + ']');
    await page.click('[data-wc-workspace=session]');
    await page.waitForSelector('#openSessionClose');
    await page.click('[data-wc-workspace=contracts]');
    await page.fill('#wcGlobalSearch', 'Sample');
    await page.waitForSelector('button.wc-search-result');
    await page.fill('#wcGlobalSearch', '');
    await page.click('[data-r="0"]');
    await page.waitForSelector('#modal:not(.hidden)');
    assert.equal(await page.inputValue('#outcome'), '');
    assert.ok(await page.isDisabled('#commit'));
    await page.evaluate(() => document.getElementById('cancel').click());
    await page.click('[data-r="2"]');
    await page.waitForSelector('#gsc-preview:enabled');
    assert.ok(await page.isVisible('#gsc-panel .shell'));
    assert.equal(await page.locator('#gsc-portfolio').count(), 0);
    assert.ok(await page.evaluate(() => {
      const s = document.querySelector('#gsc-panel .shell'), r = s.getBoundingClientRect();
      return r.x >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1 &&
        s.scrollWidth <= s.clientWidth + 1;
    }), 'corporate modal overflows viewport');
    assert.ok(await page.isDisabled('#gsc-commit'));
    await page.keyboard.press('Escape');
    assert.ok(await page.isHidden('#gsc-panel'));
    assert.equal(await page.evaluate(() => document.body.style.overflow), '');
    assert.equal(stats.calls.length, 13);
    if (width === 1280) await transactions(page);
    else await page.click('#lock');
    await page.waitForSelector('body[data-warden-connection=auth]');
    for (const id of [
      'wcReviewList', 'wcProjectList', 'rdQueue', 'wcActivity', 'wcShipList', 'wcTrainingList', 'wcCredentialList',
      'wcContractList',
      'wcCrewList',
      'wcChecks',
      'wcSessionPrep',
      'wcrCards',
      'wcSessionReceipt',
      'sessionClosePreview',
    ])
      assert.equal(await page.textContent('#' + id), '', id + ' after lock');
    assert.deepEqual(denied, []);
    assert.deepEqual(errors, []);
  } finally {
    console.log(errors, denied);
    await context.close();
  }
}
function simulate() {
  window.calls = [];
  const sample = {
    title: 'Sample contract',
    status: 'Accepted',
    jobId: 'TEST-01',
    contractId: 'CT-0100',
    participants: ['Fixture'],
    basePay: '500cr',
  };
  const request = async (action, params) => {
    calls.push({ action, params });
    const base = {
      ok: true,
      serviceVersion: '9.9',
      wardenVersion: '9.9',
      history: [],
      audit: [],
      targets: [],
      skillCatalog: [],
      credentialCatalog: [],
      npcs: [],
      excluded: [],
      factions: [],
      restrictions: [],
      characters: [],
      requests: [],
      submissions: [],
      campaignDate: '2237-010',
    };
    if (
      window.partial &&
      ['wardenclassifiedrequests', 'wardensubmissions', 'wardenfactionfeed', 'wardensessionpreview'].includes(
        action,
      )
    )
      return { ok: false, error: 'Simulated unavailable' };
    if (window.offline && action === 'wardenfeed') return { ok: false, error: 'Feed unavailable' };
    if (
      window.empty &&
      ['wardenfeed', 'wardenclassifiedrequests', 'wardensubmissions', 'wardensessionpreview'].includes(action)
    )
      return { ...base, active: [], pending: [], finance: [], activeTraining: [] };
    if (action === 'wardenresearchpreview') return {ok:true,ticket:'review-idea',summary:'Check idea'};
    if (action === 'wardenresearchcommit' && params.ticket==='review-idea') {
      window.ideaReviewed=true;
      return {ok:true,summary:'Reviewed idea'};
    }
    if (action === 'wardenresearch') return {ok:true,desk:{
      heading:'Research', forms:[], notes:[], access:[],
      jobs:window.empty?[]:['TEST · Manufacture · B01 · Awaiting validation · One · Lab · 2/2 days · ×1'],
      inbox:window.empty?[]:[
        ['T1','now',window.ideaReviewed?'Reviewed':'Pending','Two','Idea','','Sample','<b>example</b>','','',''],
        ['T2','now','Approved','Two','Laboratory','LAB08','Lab','','',100,''],
        ['T3','now','Reviewed','One','Idea','','Old','','','',''],
        ['T4','now','Declined','Two','Technology','B01','Sample','','',500,5]
      ]}};
    if (action==='wardenshiprepairsget' && document.getElementById('wcShipList')) return {
      ok:true,data:{asOf:'2237-010',items:['life-support','thruster-vector','long-range-sensors','cargo-handling','warp-core']
        .map(id=>({id,system:id,estimate:100,completion:window.empty?100:20,status:'Fixture',effect:'Test'}))}};
    if (action === 'wardensessionclose') return { ok: true, sessionNumber: 11, receipt: 'sample-receipt' };
    if (action === 'wardenshiprepairsget' || action === 'wardenshiprepairscommit') {
      return {
        ok: true,
        data: {
          asOf: '2237-010',
          items: [
            {
              id: 'test',
              system: 'test',
              estimate: 100,
              completion: params.changes?.[0]?.completion || 0,
              status: 'Offline',
              effect: 'Unavailable',
            },
          ],
        },
      };
    }
    if (action === 'wardennpcfeed' && window.world)
      return {
        ...base,
        npcs: [{ name: 'Sample NPC', role: 'Worker', faction: 'Test', culturalOrigin: 'Fixture' }],
      };
    if (action === 'wardennpcportrait')
      return {
        ...base,
        found: true,
        dataUri: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',
      };
    if (action === 'wardenfactionfeed' && window.world)
      return {
        ...base,
        factions: [
          {
            name: 'Test',
            canonicalName: 'Test',
            organizationForm: 'FORMAL',
            classification: 'MAJOR FACTION',
          },
        ],
      };
    if (action === 'wardenprogressionfeed' && window.world)
      return { ...base, characters: [{ name: 'Fixture' }], skillCatalog: [{ skill: 'Test' }] };
    if (['wardennpcpreview', 'wardenfactionpreview', 'wardenprogressionpreview'].includes(action))
      return { ok: true, stateToken: 'review-' + action, summary: ['<sample>'] };
    if (action === 'wardenpurchaseteststate') return { ...base, active: true };
    if (action === 'wardenpurchasetestpreview')
      return { ...base, integrityOk: true, stateToken: 'rollback-review' };
    if (action === 'wardenauth') return { ...base, session: 'simulation', expiresAt: Date.now() + 600000 };
    if (action === 'wardenfeed') {
      if (window.feedError) return { ok: false, error: 'Unavailable' };
      if (window.delay)
        return new Promise((resolve) => (window.delayed = () => resolve({ ...base, active: [] })));
      return {
        ...base,
        audit: [
          { state: 'FAILED', transactionId: 'test-receipt', title: 'Recheck fixture' },
          { state: 'COMMITTED', transactionId: 'done' },
        ],
        rewardOptions: { contacts: [{ name: 'Test Contact' }] },
        active: [
          sample,
          {
            ...sample,
            title: 'Simple',
            contractId: 'CT-0200',
            basePay: '500cr +1 Stress',
            participants: ['One', 'Two', 'Three'],
          },
          { ...sample, title: 'Company', contractId: 'CT-0300', participants: ['GSC'] },
          {
            ...sample,
            title: 'Components',
            contractId: 'CT-0400',
            payoutComponents: [
              { id: 'BASE_PAY', label: 'Base', defaultWhenStatus: ['Completed'], amount: 500 },
              { id: 'BONUS', label: 'Optional', amount: 200 },
            ],
          },
        ],
        history: [
          {
            ...sample,
            contractId: 'CT-OLD',
            status: 'Completed',
            audit: {
              transactionId: 'prior',
              canAmend: true,
              canUndo: true,
              grossPayout: 500,
              contractorName: 'Worker',
              structuredRewards: [
                { type: 'CONTACT', name: 'Test Contact', favor: 'Test favor' },
                { type: 'CONTINUITY', thread: 'Test thread', state: 'Open' },
              ],
            },
          },
          {
            ...sample,
            contractId: 'CT-SIMPLE',
            basePay: '500cr +1 Stress',
            audit: { transactionId: 'old-close', canUndo: true },
          },
          { ...sample, title: 'Company closed', contractId: 'CT-GSC-OLD', status: 'Completed', participants: ['GSC'] },
        ],
      };
    }
    if (action === 'wardensubmissions')
      return { ...base, submissions: [{ contractId: 'CT-0100', submissionId: 'test', text: '<fixture>' }] };
    if (action === 'wardenclassifiedrequests')
      return {
        ...base,
        recent:[{requestId:'R1',character:'One',state:'DENIED',title:'Old classified'}],
        pending: [
          { requestId: 'classified-test', character:'One', title: 'Test request', personalBalance: 5, numericPrice: 10 },
        ],
      };
    if (action === 'wardenundo' && params.transaction === 'old-close')
      return { ok: false, error: 'Undo refused' };
    if (action === 'wardenparticipants')
      return {
        ok: true,
        contractId: params.contract,
        roster: ['Fixture', 'Other'],
        participants: ['Fixture'],
      };
    if (action === 'wardenrewardoptions')
      return {
        ...base,
        threads: ['Test thread'],
        threadStates: ['Open'],
        reputation: [],
        equipment: [],
        ship: [],
      };
    if (action === 'wardenclose' || action === 'wardenamend')
      return window.refuse ? { ok: false, error: 'Refused' } : { ok: true, transactionId: 'close-receipt' };
    if (action === 'wardenadjustfeed')
      return {
        ...base,
        history: [
          {
            canUndo: true,
            transactionId: 'linked',
            reason: 'Between-session closeout CT-SIMPLE: fixture',
            after: { targetId: 'One', value: 4, character: 'One' },
          },
        ],
        targets: ['One', 'Two', 'Three'].map((id) => ({
          id,
          label: id,
          domain: 'CHARACTER STATUS',
          field: 'CURRENT STRESS',
          currentValue: 3,
        })),
      };
    if (action === 'wardenadjustpreview')
      return { ok: true, summary: ['Reviewed'], stateToken: 'preview-' + params.target };
    if (action === 'wardenadjustcommit')
      return params.target === 'Three'
        ? { ok: false, error: 'Refused' }
        : { ok: true, transactionId: 'adjust-' + params.target };
    if (action === 'wardensessionpreview')
      return {
        ...base,
        characters: [{ name: 'One', currentStress: 3, minimumStress: 2 }],
        finance: [
          { name: 'One', interestDue: true, weeklyCurrent: true, nextInterestCheckpoint: '2237-012' },
        ],
        activeTraining: [
          { row: 7, character: 'One', skill: 'Test', requirement: 'Review sample', canAdvance: true, completedSessions:2, totalSessions:3 },
        ],
        suggestedSessionNumber: 11,
        canCommit: !window.blockPreview,
        stateMutations: JSON.parse(params.stateChanges || '[]').map((x) => ({
          ...x,
          from: 3,
          to: x.value,
          skill: 'Test',
          fromCompleted: 1,
          toCompleted: 2,
          totalSessions: 3,
        })),
        context: {
          finance: [
            {
              name: 'One',
              interestDue: true,
              interestReady: true,
              nextInterestCheckpoint: '2237-012',
              interestAmount: 12,
            },
          ],
        },
        record: { sessionNumber: 1 },
        stateToken: 'session-review',
      };
    if (action === 'wardenreferenceget') return { ok: true, referenceSchemaVersion: 2 };
    if (action === 'gscsetup') return { ...base, skills: ['Test'], model: 'POOLED', settlementEnabled: true };
    if (action === 'gscsettlementprepare')
      return {
        ok: true,
        expected: 'review-1',
        settlementEnabled: true,
        data: {
          gross: 100,
          commission: 30,
          company: 30,
          employeePool: 70,
          cashBefore: 10,
          cashAfter: 40,
          debt: 0,
        },
      };
    if (action === 'gscreconcileboard' || action === 'gscsettlementcommit')
      return { ok: true, verified: { receipt: 'verified', company: 30, employeeTotal: 70 } };
    return base;
  };
  window.HubApi = window.HubWardenApi = { request, requestOnce: request };
}
async function briefing(page, width) {
  const dash = () => page.click('[data-wc-group=dashboard]');
  const fit = async () =>
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      'dashboard overflow',
    );
  await fit();
  assert.equal(await page.textContent('#wcRequestCount'), '2');
  assert.equal(await page.textContent('#wcProjectCount'),'2');
  for (const [group,n] of [['operations','2'],['projects','1'],['admin','1'],['crew','1']])
    assert.equal(await page.textContent('[data-wc-group='+group+'] .wc-badge'),n);
  await page.click('.metrics [data-wc-go=projects]');
  await page.click('#wcProjects [data-wc-go=repairs]');
  assert.ok(await page.isVisible('#shipRepairEditor'));
  await dash();
  assert.equal(await page.textContent('#wcReviewCount'), '6');
  assert.ok(await page.isHidden('#wardenClassifiedRequestsPanel'));
  assert.ok(await page.isHidden('#wcSourceIssues'));
  assert.match(await page.textContent('#wcReviewList'), /Interest due/);
  assert.match(await page.textContent('#wcContractList'), /1 submission/);
  assert.match(await page.textContent('#wcBriefDate'), /Suggested session 11/);
  const geometry = await page.evaluate(() =>
    ['header', '.metrics', '#wcReviewList', '#wcCrewList'].map((s) => {
      const r = document.querySelector(s).getBoundingClientRect();
      return [s, Math.round(r.y), Math.round(r.width), Math.round(r.height)];
    }),
  );
  console.log('Briefing geometry', width, geometry, await page.textContent('#wcSystemHealth'));
  assert.ok(geometry[2][1] < 800);
  assert.equal(await page.textContent('#wcSystemHealth'), 'SYSTEM READY');
  await page.click('[data-wc-group=admin]');
  await page.click('[data-wc-workspace=diagnostics]');
  await page.click('#wcSystemHealth');
  assert.match(await page.textContent('#wcChecks'), /9.9/);
  assert.ok(await page.isVisible('#wcChecks'));
  await page.click('#wcDiagnostics summary');
  await dash();
  await page.click('#wcReviewList [data-wc-go=requests]');
  assert.ok(await page.isVisible('.wcr-grid .wcr-card'));
  const matching=()=>page.locator('#wcInbox article:visible').count();
  assert.equal(await matching(),2);
  await page.selectOption('#wcWho','Two');
  assert.equal(await matching(),1);
  assert.equal(await page.textContent('.rd-idea'),'<b>example</b>');
  await page.selectOption('#wcKind','Laboratory');
  await page.selectOption('#wcStage','Approved');
  assert.equal(await matching(),1);
  assert.equal(await page.locator('#wcInbox article:visible button').count(),0);
  await page.selectOption('#wcWho','');
  await page.selectOption('#wcKind','');
  await page.selectOption('#wcStage','Declined');
  assert.equal(await matching(),2);
  await page.selectOption('#wcStage','Pending');
  assert.ok(await page.isHidden('#wcLiveDashboard'));
  await dash();
  await page.click('#wcContractList [data-row="0"]');
  assert.ok(await page.isVisible('.warden-submission-text'));
  assert.equal(await page.locator('#modal:not(.hidden)').count(), 0);
  await dash();
  await page.click('#wcReviewList [data-wc-go=audit]');
  assert.ok(await page.isVisible('#audit'));
  assert.ok(await page.isHidden('#wardenClassifiedRequestsPanel'));
  await page.fill('input[aria-label^="Filter audit"]', 'test-receipt');
  assert.equal(await page.locator('#audit .auditrow:visible').count(), 1);
  await dash();
  await page.click('#wcRecentBox summary');
  await page.click('#wcActivity [data-wc-go=history]');
  await page.fill('input[aria-label^="Filter closeouts"]', 'CT-OLD');
  assert.equal(await page.locator('#history .history:visible').count(), 1);
  await dash();
  await page.click('.wc-brief-actions [data-wc-go=session]');
  assert.match(await page.textContent('#wcSessionPrep'), /Review sample/);
  assert.ok(await page.isVisible('#openSessionClose'));
  await dash();
  await page.click('.wc-brief-actions [data-wc-go=close]');
  await page.waitForSelector('#sessionClosePreviewBtn:enabled');
  assert.ok(await page.isDisabled('#sessionCloseCommit'));
  await page.click('[data-sc-field=scSummary]');
  assert.ok(await page.isVisible('#scSummary'));
  await page.click('[data-sc-field=scStructuredState]');
  assert.ok(await page.isVisible('.scStress'));
  await page.evaluate(() => (window.blockPreview = true));
  await page.click('#sessionClosePreviewBtn');
  assert.ok(await page.isDisabled('#sessionCloseCommit'));
  await page.click('#sessionCloseCancel');
  assert.ok(
    await page.evaluate(() =>
      calls.every(
        (c) =>
          !/(?:commit|resolve|rollback|sessionclose|adjustundo|wardenclose|wardenreject)$/.test(c.action),
      ),
    ),
  );
  await page.evaluate(() => (window.offline = true));
  await page.click('#refresh');
  await page.waitForSelector('body[data-warden-connection=error]');
  assert.equal(await page.locator('#console').evaluate((el) => el.inert), true);
  assert.match(await page.textContent('#consoleResult'), /Feed unavailable/);
  await page.evaluate(() => {
    window.offline = false;
    window.empty = true;
  });
  await page.click('#refresh');
  await page.waitForFunction(() => document.querySelector('#wcReviewCount').textContent === '0');
  assert.ok(await page.isHidden('#consoleResult'));
  assert.ok(await page.isHidden('#wcSourceIssues'));
  assert.equal(await page.textContent('#wcRequestCount'), '0');
  assert.equal(await page.locator('.wc-badge').count(),0);
  assert.match(await page.textContent('#wcContractList'), /No active contracts/);
  await page.evaluate(() => {
    window.empty = false;
    window.partial = true;
    window.blockPreview = false;
  });
  await page.click('#refresh');
  await page.waitForSelector('#wcSourceIssues:not([hidden])');
  await page.waitForFunction(() =>
    document.querySelector('#wcSourceIssues').textContent.includes('session context'),
  );
  assert.match(await page.textContent('#wcSourceIssues'), /player submissions/);
  assert.equal(await page.textContent('#wcRequestCount'), '—');
  assert.equal(await page.locator('.wcr-card').count(), 0);
  assert.equal(await page.textContent('[data-wc-group=operations] .wc-badge'),'?');
  assert.equal(await page.textContent('#wcSystemHealth'), 'SYSTEM ATTENTION');
  await page.evaluate(() => (window.partial = false));
  await page.click('[data-wc-go=retry]');
  await page.waitForFunction(
    () =>
      document.querySelector('#wcSourceIssues').hidden &&
      document.querySelector('#wcRequestCount').textContent === '2',
  );
  await fit();
  console.log(
    'PASS: direct review links, audit and history filters, prep, refused preview, feed failure, zero and partial reads, recovery, no writes',
  );
}
async function transactions(page) {
  const click = (selector) =>
    page.evaluate((sel) => {
      const e = document.querySelector(sel);
      if (!e || e.disabled) throw Error('Missing or disabled ' + sel);
      e.click();
    }, selector);
  const change = (selector, value) =>
    page.evaluate(
      ([sel, v]) => {
        const e = document.querySelector(sel);
        if (typeof v === 'boolean') e.checked = v;
        else e.value = v;
        for (const k of ['input', 'change']) e.dispatchEvent(new Event(k, { bubbles: true }));
      },
      [selector, value],
    );
  const last = (action) => page.evaluate((a) => calls.filter((c) => c.action === a).at(-1)?.params, action);
  const open = (i) => click('[data-r="' + i + '"]');
  await click('[data-wc-group=admin]');
  await click('[data-wc-workspace=tests]');
  assert.ok(await page.isDisabled('#wardenPurchaseTestRollback'));
  await click('#wardenPurchaseTestPreview');
  await click('#wardenPurchaseTestRollback');
  assert.equal((await last('wardenpurchasetestrollback')).stateToken, 'rollback-review');
  await click('[data-wc-group=operations]');
  assert.equal(await page.textContent('.warden-submission-text'), '<fixture>');
  await click('[data-wc-workspace=requests]');
  await page.click('#rdQueue [data-request=T1] button:has-text("Mark reviewed")');
  assert.equal(await page.textContent('[data-wc-group=operations] .wc-badge'),'2');
  await page.click('#rdQueue [data-request=T1] button:has-text("Confirm decision")');
  assert.equal((await last('wardenresearchcommit')).ticket,'review-idea');
  assert.deepEqual(JSON.parse((await last('wardenresearchcommit')).input),
    {op:'Review request',ref:'T1',decision:'Reviewed'});
  assert.equal(await page.textContent('[data-wc-group=operations] .wc-badge'),'1');
  assert.equal(await page.textContent('[data-wc-workspace=requests] .wc-badge'),'1');
  assert.equal(await page.textContent('#wcRequestCount'),'1');
  console.log('PASS combined inbox preview, confirmed review and badge refresh');
  await click('[data-decision=deny]');
  await click('[data-wc-workspace=contracts]');
  assert.equal((await last('wardenclassifiedresolve')).request, 'classified-test');
  await click('.warden-edit-crew');
  assert.equal((await last('wardenparticipants')).contract, 'CT-0100');
  assert.ok(await page.isDisabled('.warden-crew-editor button.primary'));
  await click('.warden-crew-editor button:last-child');
  await open(0);
  await change('#contractorName', 'Worker');
  await change('#contractor', '50');
  await change('#manualPayoutReason', 'Fixture reason');
  await click('#addContinuity');
  await click('#addContactReward');
  await change('.contactName', 'Test Contact');
  await click('#preview');
  const draft = await last('wardenpreview');
  assert.equal(draft.contractorName, 'Worker');
  assert.equal(draft.contractorCost, '50');
  assert.equal(JSON.parse(draft.payoutBasis).reason, 'Fixture reason');
  assert.deepEqual(
    JSON.parse(draft.rewards).map((x) => x.type),
    ['CONTACT', 'CONTINUITY'],
  );
  await change('#summary', 'Edited');
  assert.ok(await page.isDisabled('#commit'));
  await click('#cancel');
  await open(3);
  await change('[data-payout-id="BONUS"] select', 'NOT_EARNED');
  await click('#preview');
  const basis = JSON.parse((await last('wardenpreview')).payoutBasis);
  assert.deepEqual(basis, {
    mode: 'STRUCTURED',
    reviewedIds: ['BASE_PAY', 'BONUS'],
    earnedIds: ['BASE_PAY'],
  });
  await click('#cancel');
  await click('[data-amend="0"]');
  assert.equal(await page.inputValue('.contactFavor'), 'Test favor');
  await click('#preview');
  const amended = await last('wardenpreview');
  assert.equal(amended.transaction, 'prior');
  assert.equal(JSON.parse(amended.rewards).length, 2);
  await page.evaluate(() => (window.refuse = true));
  await click('#commit');
  assert.deepEqual(await last('wardenamend'), amended);
  assert.ok(await page.isDisabled('#commit'));
  await click('#cancel');
  await open(1);
  await page.waitForSelector('#commit:enabled', { state: 'attached' });
  await click('#commit');
  assert.equal(await last('wardenadjustcommit'), undefined);
  await page.evaluate(() => (window.refuse = false));
  await click('#cancel');
  await open(1);
  await page.waitForSelector('#commit:enabled', { state: 'attached' });
  await click('#commit');
  const writes = await page.evaluate(() =>
    calls
      .filter((c) => ['wardenadjustcommit', 'wardenadjustundo', 'wardenundo'].includes(c.action))
      .map((c) => c.params.stateToken || c.params.transaction),
  );
  assert.deepEqual(writes, [
    'preview-One',
    'preview-Two',
    'preview-Three',
    'adjust-Two',
    'adjust-One',
    'close-receipt',
  ]);
  await click('#cancel');
  await click('[data-undo="1"]');
  assert.equal((await last('wardenadjustundo')).transaction, 'linked');
  assert.equal((await last('wardenundo')).transaction, 'old-close');
  assert.match((await last('wardenadjustcommit')).reason, /Reapplied/);
  await click('[data-warden-reject]');
  assert.equal((await last('wardenreject')).contract, 'CT-0100');
  await click('#openSessionClose');
  assert.equal((await last('wardensessionpreview')).stateChanges, undefined);
  await change('.scStress', '5');
  await change('.scTraining', true);
  await click('#sessionClosePreviewBtn');
  const changes = JSON.parse((await last('wardensessionpreview')).stateChanges);
  assert.deepEqual(changes, [
    { type: 'STRESS', character: 'One', value: 5 },
    { type: 'TRAINING', row: 7, qualifies: true },
  ]);
  await change('#scSummary', 'Updated');
  assert.ok(await page.isDisabled('#sessionCloseCommit'));
  await click('#sessionClosePreviewBtn');
  assert.match(await page.textContent('#sessionClosePreview'), /Stress 3 → 5/);
  assert.match(await page.textContent('#sessionClosePreview'), /Eligible interest/);
  await click('#sessionCloseCommit');
  assert.match(await page.textContent('#wcSessionReceipt'), /sample-receipt/);
  assert.equal((await last('wardensessionclose')).stateToken, 'session-review');
  await click('#sessionCloseCancel');
  await click('#wcRefModeEdit');
  await click('#wcRefModePreview');
  await click('#wcRefSaveDrive');
  const start = await last('wardenreferencestart');
  assert.ok(start.total > 0);
  assert.equal((await last('wardenreferencechunk')).index, start.total - 1);
  assert.equal((await last('wardenreferencecommit')).saveId, start.saveId);
  await open(2);
  await page.waitForSelector('#gsc-preview:enabled');
  assert.ok(await page.isVisible('#gsc-panel .shell'));
  assert.ok(await page.isHidden('#modal'));
  assert.equal(await page.locator('#gsc-portfolio').count(), 0);
  assert.equal(await page.locator('#history [data-gsc-reconcile]').count(), 1);
  assert.equal(await page.inputValue('#gsc-contract'), 'CT-0300');
  assert.equal(await page.inputValue('#gsc-gross'), '500');
  assert.equal(await page.inputValue('#gsc-closed'), '2237-010');
  assert.equal(await page.inputValue('#gsc-released'), '2237-010');
  assert.match(await page.inputValue('#gsc-summary'), /Completed — Company.*GSC/);
  assert.match(await page.inputValue('#gsc-outcome'), /Completed — Company.*GSC/);
  assert.match(await page.inputValue('#gsc-evidence'), /Warden closeout attestation for CT-0300/);
  assert.equal(await page.isChecked('#gsc-precheck'), false);
  assert.ok(await page.isDisabled('#gsc-commit'));
  await change('#gsc-terminal', 'Failed');
  assert.equal(await page.inputValue('#gsc-gross'), '0');
  assert.match(await page.inputValue('#gsc-summary'), /Failed — Company/);
  assert.match(await page.inputValue('#gsc-outcome'), /Failed — Company/);
  await change('#gsc-terminal', 'Completed');
  assert.equal(await page.inputValue('#gsc-gross'), '500');
  await change('#gsc-gross', '375');
  await change('#gsc-summary', 'Reviewed draft');
  await change('#gsc-evidence', 'Prior draft evidence');
  await change('#gsc-outcome', 'Reviewed actual outcome');
  await change('#gsc-precheck', true);
  await change('#gsc-terminal', 'Abandoned');
  assert.equal(await page.inputValue('#gsc-gross'), '375');
  assert.equal(await page.inputValue('#gsc-summary'), 'Reviewed draft');
  assert.equal(await page.inputValue('#gsc-evidence'), 'Prior draft evidence');
  assert.equal(await page.inputValue('#gsc-outcome'), 'Reviewed actual outcome');
  assert.equal(await page.isChecked('#gsc-precheck'), false);
  await click('#gsc-cancel');
  assert.ok(await page.isHidden('#gsc-panel'));
  await open(2);
  await page.waitForSelector('#gsc-preview:enabled');
  assert.equal(await page.inputValue('#gsc-terminal'), 'Completed');
  assert.equal(await page.inputValue('#gsc-gross'), '500');
  assert.match(await page.inputValue('#gsc-evidence'), /Warden closeout attestation for CT-0300/);
  assert.equal(await page.isChecked('#gsc-precheck'), false);
  for (const id of ['summary', 'outcome', 'evidence']) await change('#gsc-' + id, 'fixture');
  await change('#gsc-gross', '100');
  await change('#gsc-precheck', true);
  await change('#gsc-evidence', 'Revised fixture evidence');
  assert.equal(await page.isChecked('#gsc-precheck'), false);
  await change('#gsc-precheck', true);
  await click('#gsc-preview');
  await page.waitForSelector('#gsc-commit:enabled');
  assert.equal((await last('gscsettlementprepare')).financialPrecheck, 'VERIFIED');
  assert.match(await page.textContent('#gsc-cc'), /30\.00 cr \(30%\)/);
  assert.match(await page.textContent('#gsc-cn'), /70\.00 cr/);
  await click('#gsc-commit');
  await page.waitForSelector('#gsc-panel', {state:'hidden'});
  assert.equal((await last('gscsettlementcommit')).expected, 'review-1');
  assert.match(await page.textContent('#consoleResult'), /GSC CLOSEOUT COMMITTED/);
  await click('#history [data-gsc-reconcile]');
  assert.equal(await page.inputValue('#gsc-reconcileId'), 'CT-GSC-OLD');
  assert.ok(await page.isHidden('#gsc-workspace'));
  assert.ok(await page.isVisible('#gsc-reconcileWorkspace'));
  await click('#gsc-reconcile');
  await page.waitForSelector('#gsc-reconcileResult:visible');
  assert.equal((await last('gscreconcileboard')).contract, 'CT-GSC-OLD');
  await click('#gsc-cancel');
  await click('#gsc-open');
  assert.equal(await page.inputValue('#gsc-reconcileId'), '');
  await click('#gsc-cancel');
  await page.evaluate(() => (window.world = true));
  await click('#refresh');
  await page.waitForFunction(() => document.querySelector('img.npcportrait')?.naturalWidth === 1);
  assert.match(await page.innerText('#facDetail .meta'), /FORMAL/);
  for (const [openId, prefix, action] of [
    ['npcEdit', 'npc', 'npc'],
    ['facEdit', 'fac', 'faction'],
    ['progTraining', 'prog', 'progression'],
    ['openAdjustment', 'adj', 'adjust'],
  ]) {
    await click('#' + openId);
    if (prefix === 'adj') await change('#adjTarget', 'One');
    await click('#' + prefix + 'Preview');
    assert.equal(await page.isDisabled('#' + prefix + 'Commit'), false);
    if (prefix === 'npc') {
      await change('#npcReason', 'edited');
      assert.ok(await page.isDisabled('#npcCommit'));
      await click('#npcPreview');
    }
    await click('#' + prefix + 'Commit');
    assert.equal(
      (await last('warden' + action + 'commit')).stateToken,
      prefix === 'adj' ? 'preview-One' : 'review-warden' + action + 'preview',
    );
    await click('#' + prefix + 'Cancel');
  }
  const ship = await page.context().newPage();
  ship.on('dialog', (d) => d.accept());
  await ship.goto('https://fixture.invalid/warden-ship-repairs.html');
  await ship.waitForSelector('#items input');
  assert.ok(await ship.isDisabled('#publish'));
  await ship.fill('#items input', '15');
  await ship.locator('#items input').blur();
  await ship.click('#publish');
  const publication = await ship.evaluate(
    () => calls.find((x) => x.action === 'wardenshiprepairscommit')?.params,
  );
  assert.equal(publication.expected[0].completion, 0);
  assert.equal(publication.changes[0].completion, 15);
  await ship.close();
  console.log('PASS simulated NPC portrait, four reviewed manager commits and separate ship editor');
  await page.evaluate(() => (window.feedError = true));
  await click('#refresh');
  await page.waitForSelector('body[data-warden-connection=error]');
  assert.ok(await page.evaluate(() => document.querySelector('#console').inert));
  await page.evaluate(() => {
    window.feedError = false;
    window.delay = true;
  });
  await click('#refresh');
  assert.ok(await page.evaluate(() => document.querySelector('#console').inert));
  await click('#lock');
  await page.evaluate(() => delayed());
  assert.equal(await page.locator('#cards article').count(), 0);
  console.log(
    'PASS isolated simulated transactions, rejected closeout, reverse compensation, post-lock late response',
  );
}
module.exports = { simulate };
if (require.main === module) (async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    for (const width of [1280, 390]) await exercise(browser, width);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
