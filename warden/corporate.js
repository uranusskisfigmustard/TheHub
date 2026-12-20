(() => {
  'use strict';
  const $ = (id) => document.getElementById('gsc-' + id),
    key = 'mothership_hub_warden_session_v1',
    expiryKey = 'mothership_hub_warden_session_expiry_v1';
  let setup = null,
    feed = null,
    settlement = null,
    busy = false,
    generation = 0;
  const money = (n) =>
    Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' cr';
  const session = () => {
    const t = localStorage.getItem(key) || '',
      exp = Number(localStorage.getItem(expiryKey) || 0);
    if (!t || (exp && exp <= Date.now()))
      throw Error('Warden authentication required. Unlock the Warden Console.');
    return t;
  };
  const api = async (action, args = {}) => {
    const r = await window.HubWardenApi.request(
      action,
      { ...args, session: session() },
      { timeoutMs: 60000 },
    );
    if (!r?.ok) {
      const e = Error(String(r?.error || r?.message || 'Request failed.'));
      e.payload = r;
      throw e;
    }
    return r;
  };
  const msg = (s) => {
    $('notice').textContent = s;
  };
  const show = (id, s) => {
    const el = $(id);
    el.hidden = false;
    el.textContent = s;
  };
  const opt = (value, label) => {
    const o = document.createElement('option');
    o.value = value;
    o.textContent = label;
    return o;
  };
  const corporate = (c) => Array.isArray(c.participants) && c.participants.includes('GSC');
  const actives = () => (feed?.active || []).filter(corporate);
  const activeContract = () => actives().find((c) => c.contractId === $('contract').value);
  function invalidateSettlement() {
    settlement = null;
    $('commit').disabled = true;
    $('settlementResult').hidden = true;
  }
  function lock(on) {
    busy = on;
    document
      .getElementById('gsc-panel')
      .querySelectorAll('button,input,select,textarea')
      .forEach((e) => (e.disabled = on));
    if (!on) {
      $('commit').disabled = !settlement || !setup?.settlementEnabled;
    }
  }
  async function run(fn, onError) {
    if (busy) return;
    lock(true);
    try {
      await fn();
    } catch (e) {
      msg(e.message || String(e));
      if (onError) onError(e);
    } finally {
      lock(false);
    }
  }
  function renderPortfolio() {
    const box = $('portfolio');
    box.replaceChildren();
    const all = actives().concat((feed?.history || []).filter(corporate));
    if (!all.length) {
      box.textContent = 'No corporate contracts in the current feed.';
      return;
    }
    all.forEach((c) => {
      const line = document.createElement('div');
      line.className = 'choice';
      const name = document.createElement('strong');
      name.textContent = c.title + ' — ' + c.status;
      const detail = document.createElement('small');
      detail.textContent = [
        c.contractId,
        (c.participants || []).filter((n) => n !== 'GSC').join(', '),
        c.basePay,
        c.closedDate,
      ]
        .filter(Boolean)
        .join(' | ');
      line.append(name, detail);
      box.append(line);
    });
  }
  function renderContract() {
    invalidateSettlement();
    const c = activeContract();
    $('contractInfo').textContent = c ? [c.title, c.basePay, c.contractId].filter(Boolean).join(' | ') : '';
  }
  async function refresh() {
    invalidateSettlement();
    $('workspace').hidden = true;
    setup = null;
    feed = null;
    msg('Checking authenticated corporate service…');
    const epoch = generation;
    const [s, f] = await Promise.all([api('gscsetup'), api('wardenfeed')]);
    if (epoch !== generation) throw Error('Session changed; reopen corporate settlement.');
    session();
    if (s.model !== 'POOLED' || !Array.isArray(s.skills) || !Array.isArray(f.active))
      throw Error('Pooled corporate backend not installed. No settlement can be submitted.');
    setup = s;
    feed = f;
    $('skills').textContent = 'Pooled Skills: ' + (s.skills.join(', ') || 'None recorded');
    const contract = $('contract');
    contract.replaceChildren(opt('', 'Select active corporate contract'));
    actives().forEach((c) => contract.append(opt(c.contractId, c.title + ' — ' + c.contractId)));
    $('closed').value = f.campaignDate || '';
    $('released').value = f.campaignDate || '';
    renderPortfolio();
    renderContract();
    $('workspace').hidden = false;
    msg(
      'Pooled corporate service connected. ' +
        (s.settlementEnabled
          ? 'Settlement service available.'
          : 'Settlement service unavailable; preview only.'),
    );
  }
  $('load').onclick = () => run(refresh);
  $('contract').onchange = renderContract;
  $('settleForm').addEventListener('input', invalidateSettlement);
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
    run(async () => {
      invalidateSettlement();
      const args = paymentArgs();
      const r = await api('gscsettlementprepare', args);
      settlement = { args, expected: r.expected };
      const x = r.data;
      show(
        'settlementResult',
        'Gross: ' +
          money(x.gross) +
          '\nGSC (' +
          x.commission +
          '%): ' +
          money(x.company) +
          '\nEmployee pool: ' +
          money(x.employeePool) +
          '\n' +
          '\nBusiness cash: ' +
          money(x.cashBefore) +
          ' → ' +
          money(x.cashAfter) +
          '\nExisting business debt: ' +
          money(x.debt) +
          '\n' +
          (r.settlementEnabled ? 'READY FOR EXPLICIT COMMIT' : 'ADVANCED SHEETS SERVICE UNAVAILABLE'),
      );
      msg('Settlement preview only. No payment posted.');
    });
  };
  $('commit').onclick = () =>
    run(
      async () => {
        if (!settlement) throw Error('Prepare again before committing.');
        if (
          !window.confirm(
            'Confirm actual release and post corporate settlement? This writes the company commission and collective employee earnings records.',
          )
        )
          return;
        const p = settlement;
        settlement = null;
        const r = await api('gscsettlementcommit', {
          ...p.args,
          expected: p.expected,
          confirmation: 'WARDEN CONFIRMED ACTUAL RELEASE',
        });
        await refresh();
        document.getElementById('refresh')?.click();
        show(
          'settlementResult',
          'VERIFIED: ' +
            r.verified.receipt +
            '\nCompany: ' +
            money(r.verified.company) +
            '\nCollective employee compensation: ' +
            money(r.verified.employeeTotal) +
            '\nRefresh business statement and record actual Timeline event.',
        );
        msg('Settlement posted and verified.');
      },
      (e) => {
        settlement = null;
        const p = e.payload;
        show(
          'settlementResult',
          String(e.message || e) +
            (p?.receipt ? '\nReceipt: ' + p.receipt : '') +
            '\nDo not retry payment blindly. Refresh records and reconcile the exact contract ID.',
        );
      },
    );
  $('reconcile').onclick = () =>
    run(async () => {
      const id = $('reconcileId').value.trim();
      if (!id) throw Error('Exact contract ID required.');
      const r = await api('gscreconcileboard', { contract: id });
      show('reconcileResult', 'VERIFIED: ' + r.verified.receipt + '\nNo payment written.');
      await refresh();
    });
  document.getElementById('gsc-open').onclick = () => window.HubGscCloseout.open();
  window.HubGscCloseout = {
    open: async (c) => {
      const panel = document.getElementById('gsc-panel');
      panel.hidden = false;
      panel.scrollIntoView({ block: 'start' });
      await run(async () => {
        await refresh();
        if (c) {
          $('contract').value = c.contractId;
          renderContract();
        }
      });
    },
    clear: () => {
      generation++;
      setup = null;
      feed = null;
      invalidateSettlement();
      $('workspace').hidden = true;
      document.getElementById('gsc-panel').hidden = true;
    },
  };
})();
