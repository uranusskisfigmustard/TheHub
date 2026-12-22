Warden.define('corporate', (app) => {
  'use strict';
  const $ = (id) => document.getElementById('gsc-' + id);
  let setup = null, feed = null, settlement = null, busy = false, generation = 0;
  let current = null, manualDraftFields = new Set(), priorOverflow = '';
  const money = (n) =>
    Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' cr';
  const session = () => {
    if (!app.session()) throw Error('Warden authentication required. Unlock the Warden Console.');
    return app.session();
  };
  const api = async (action, args = {}) => {
    const r = await app.request(action, { ...args, session: session() }, { timeoutMs: 60000 });
    if (!r?.ok) {
      const e = Error(String(r?.error || r?.message || 'Request failed.'));
      e.payload = r;
      throw e;
    }
    return r;
  };
  const visible = (id, on) => {
    $(id).hidden = !on;
    $(id).classList.toggle('hidden', !on);
  };
  const show = (id, s, kind = 'warn') => {
    const el = $(id);
    el.className = 'notice ' + kind;
    el.textContent = s;
    el.hidden = false;
  };
  const hide = (id) => {
    $(id).className = 'notice hidden';
    $(id).textContent = '';
    $(id).hidden = true;
  };
  const corporate = (c) => Array.isArray(c?.participants) && c.participants.includes('GSC');
  const activeContract = () => current;
  function resetCalculation() {
    const value = $('gross').value;
    $('cg').textContent = value !== '' && Number.isFinite(Number(value)) ? money(value) : '—';
    $('cc').textContent = '—';
    $('cn').textContent = '—';
  }
  function invalidateSettlement() {
    settlement = null;
    $('commit').disabled = true;
    hide('settlementResult');
    resetCalculation();
  }
  function lock(on) {
    busy = on;
    $('panel').querySelectorAll('button,input,select,textarea').forEach(e => (e.disabled = on));
    if (!on) $('commit').disabled = !settlement || !setup?.settlementEnabled;
  }
  async function run(fn, onError) {
    if (busy) return;
    const epoch = generation;
    lock(true);
    try {
      await fn(epoch);
    } catch (e) {
      if (epoch !== generation) return;
      show('notice', e.message || String(e), 'bad');
      if (onError) onError(e);
    } finally {
      if (epoch === generation) lock(false);
    }
  }
  // Draft closeout text for Warden confirmation, not independent evidence.
  // Ambiguous and complex pay is manual.
  function fixedGross(c, status) {
    const fixed = String(c.basePay || '')
      .trim()
      .match(/^([\d,]+(?:\.\d{1,2})?)\s*cr(?:\s*[,;·+—-]?\s*\+?\s*1\s+Stress)?[.]?$/i);
    if (!fixed) return '';
    const amount = Number(fixed[1].replace(/,/g, ''));
    if (!Number.isFinite(amount) || amount < 0 || !Number.isSafeInteger(Math.round(amount * 100)))
      return '';
    const components = Array.isArray(c.payoutComponents) ? c.payoutComponents : [];
    if (components.length > 1) return '';
    if (components.length === 1) {
      const x = components[0];
      if (!x || /DELAY|HOLD|HELD|CONTINGEN|BONUS/i.test(String(x.settlement || '') + ' ' + String(x.kind || '')) ||
          /DELAY|HOLD|HELD|LATER|AUTOMATIC RELEASE/i.test(String(x.release_rule || ''))) return '';
      if (x.amount !== undefined && x.amount !== null && x.amount !== '' && Number(x.amount) !== amount)
        return '';
      const defaults = Array.isArray(x.defaultWhenStatus) ? x.defaultWhenStatus.map(s => String(s).toUpperCase()) : [];
      if (defaults.length) return defaults.includes(status.toUpperCase()) ? String(amount) : '0';
    }
    return status.toUpperCase() === 'COMPLETED' ? String(amount) : '0';
  }
  function resetDraft() {
    manualDraftFields = new Set();
    $('terminal').value = 'Completed';
    for (const id of ['gross', 'summary', 'outcome', 'evidence']) $(id).value = '';
    $('closed').value = feed?.campaignDate || '';
    $('released').value = feed?.campaignDate || '';
    $('precheck').checked = false;
  }
  function applyDraftDefaults() {
    const c = activeContract();
    if (!c) return;
    const status = $('terminal').value;
    if (!manualDraftFields.has('gross')) $('gross').value = fixedGross(c, status);
    if (!manualDraftFields.has('summary')) {
      const employer = String(c.employer || '').trim();
      $('summary').value = status + ' — ' + (c.title || 'Contract') +
        (employer ? ' for ' + employer : '') + '. Closeout recorded for GSC.';
    }
    if (!manualDraftFields.has('outcome')) {
      $('outcome').value = status + ' — ' + (c.title || 'Contract') + '. GSC contract closed with this status.';
    }
    if (!manualDraftFields.has('evidence')) {
      $('evidence').value = 'Warden closeout attestation for ' + c.contractId +
        ': actual outcome, accepted terms, earned compensation, chronology, release authorization and prior receipts verified at confirmation.';
    }
  }

  function clear() {
    generation++;
    setup = null;
    feed = null;
    current = null;
    $('contract').value = '';
    $('reconcileId').value = '';
    resetDraft();
    invalidateSettlement();
    hide('notice');
    hide('reconcileResult');
    for (const id of ['workspace', 'reconcileWorkspace', 'preview', 'commit', 'reconcile']) visible(id, false);
    if (!$('panel').classList.contains('hidden')) {
      $('panel').classList.add('hidden');
      window.HubDialog?.close($('panel'));
      document.body.style.overflow = priorOverflow;
    }
    lock(false);
  }
  function close() {
    if (!busy) clear();
  }
  function openDialog(title, kicker, metadata) {
    clear();
    $('title').textContent = title;
    $('kicker').textContent = kicker;
    $('contractInfo').textContent = metadata || '';
    priorOverflow = document.body.style.overflow;
    $('panel').classList.remove('hidden');
    window.HubDialog?.open($('panel'), $('x'));
    document.body.style.overflow = 'hidden';
  }
  const metadata = (c) => [c.contractId, 'GSC', c.basePay, c.employer].filter(Boolean).join(' · ');
  async function open(c) {
    if (busy || !corporate(c) || !c.contractId) return;
    openDialog(c.title || 'Contract', 'CONTRACT RESOLUTION', metadata(c));
    await run(async (epoch) => {
      show('notice', 'Loading current corporate contract…');
      const [s, f] = await Promise.all([api('gscsetup'), api('wardenfeed')]);
      if (epoch !== generation) return;
      session();
      if (s.model !== 'POOLED' || !Array.isArray(s.skills) || !Array.isArray(f.active))
        throw Error('Pooled corporate backend not installed. No settlement can be submitted.');
      const selected = f.active.find(x => corporate(x) && x.contractId === c.contractId);
      if (!selected) throw Error('This contract is no longer active. Refresh the Warden records before proceeding.');
      setup = s;
      feed = f;
      current = selected;
      $('title').textContent = selected.title || 'Contract';
      $('contractInfo').textContent = metadata(selected);
      $('contract').value = selected.contractId;
      resetDraft();
      applyDraftDefaults();
      invalidateSettlement();
      visible('workspace', true);
      visible('preview', true);
      visible('commit', true);
      if (s.settlementEnabled) hide('notice');
      else show('notice', 'Settlement service unavailable; preview only.');
    });
  }
  $('terminal').onchange = () => {
    $('precheck').checked = false;
    applyDraftDefaults();
    invalidateSettlement();
  };
  for (const id of ['gross', 'summary', 'outcome', 'evidence']) {
    $(id).addEventListener('input', () => manualDraftFields.add(id));
  }
  $('settleForm').addEventListener('input', (e) => {
    invalidateSettlement();
    if (e.target !== $('precheck')) $('precheck').checked = false;
  });
  $('settleForm').addEventListener('change', (e) => {
    invalidateSettlement();
    if (e.target !== $('precheck')) $('precheck').checked = false;
  });
  function paymentArgs() {
    return {
      contract: $('contract').value,
      gross: $('gross').value,
      status: $('terminal').value,
      closed: $('closed').value,
      released: $('released').value,
      summary: $('summary').value,
      outcome: $('outcome').value,
      evidence: $('evidence').value,
      financialPrecheck: $('precheck').checked ? 'VERIFIED' : '',
    };
  }
  $('settleForm').onsubmit = (e) => {
    e.preventDefault();
    if (!current || $('workspace').hidden) return;
    run(async (epoch) => {
      invalidateSettlement();
      hide('notice');
      const args = paymentArgs();
      if (!args.financialPrecheck) throw Error('Confirm the financial precheck before previewing.');
      const r = await api('gscsettlementprepare', args);
      if (epoch !== generation) return;
      if (!r.expected || !r.data) throw Error('Settlement review incomplete. Prepare again.');
      if (r.settlementEnabled) settlement = { args, expected: r.expected };
      const x = r.data;
      $('cg').textContent = money(x.gross);
      $('cc').textContent = money(x.company) + ' (' + x.commission + '%)';
      $('cn').textContent = money(x.employeePool);
      show('settlementResult',
        'Business cash: ' + money(x.cashBefore) + ' → ' + money(x.cashAfter) +
        '\nExisting business debt: ' + money(x.debt) +
        '\n' + (r.settlementEnabled ? 'PREVIEW READY — no records changed.' : 'ADVANCED SHEETS SERVICE UNAVAILABLE'),
        r.settlementEnabled ? 'ok' : 'warn');
    });
  };
  $('commit').onclick = () =>
    run(async (epoch) => {
      if (!settlement || !setup?.settlementEnabled) throw Error('Preview again before committing.');
      if (JSON.stringify(paymentArgs()) !== JSON.stringify(settlement.args)) {
        invalidateSettlement();
        throw Error('Fields changed. Preview again.');
      }
      if (!window.confirm('Confirm the actual outcome and verified release evidence, and post corporate settlement? This writes the company commission and collective employee earnings records.')) return;
      const p = settlement;
      settlement = null;
      show('notice', 'COMMITTING CLOSEOUT…');
      const r = await api('gscsettlementcommit', {
        ...p.args, expected: p.expected, confirmation: 'WARDEN CONFIRMED ACTUAL RELEASE',
      });
      if (epoch !== generation) return;
      const receipt = document.getElementById('consoleResult');
      receipt.className = 'notice ok';
      receipt.textContent = 'GSC CLOSEOUT COMMITTED — ' + r.verified.receipt +
        '\nCompany: ' + money(r.verified.company) +
        '\nCollective employee compensation: ' + money(r.verified.employeeTotal) +
        '\nRefresh business statement and record actual Timeline event.';
      clear();
      await app.console.feed(true);
    }, (e) => {
      settlement = null;
      const p = e.payload;
      show('settlementResult', String(e.message || e) + (p?.receipt ? '\nReceipt: ' + p.receipt : '') +
        '\nDo not retry payment blindly. Refresh records and reconcile the exact contract ID.', 'bad');
    });
  function reconcile(c) {
    if (busy) return;
    openDialog(c?.title || 'GSC contract', 'BOARD RECONCILIATION', c ? metadata(c) : '');
    $('reconcileId').value = c?.contractId || '';
    visible('reconcileWorkspace', true);
    visible('reconcile', true);
  }
  $('reconcile').onclick = () => run(async (epoch) => {
    const id = $('reconcileId').value.trim();
    if (!id) throw Error('Exact contract ID required.');
    hide('notice');
    hide('reconcileResult');
    const r = await api('gscreconcileboard', { contract: id });
    if (epoch !== generation) return;
    show('reconcileResult', 'VERIFIED: ' + r.verified.receipt + '\nNo payment written.', 'ok');
    await app.console.feed(true);
  });
  $('reconcileId').addEventListener('input', () => hide('reconcileResult'));
  $('x').onclick = close;
  $('cancel').onclick = close;
  $('panel').onclick = (e) => { if (e.target === $('panel')) close(); };
  $('open').onclick = () => reconcile();
  window.HubGscCloseout = { open, clear, reconcile };
});
