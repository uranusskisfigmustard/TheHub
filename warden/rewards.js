Warden.define('continuity', (app) => {
  'use strict';

  const STATE = {
    feed: null,
    rewardOptions: null,
    current: null,
    mode: 'close',
    pendingContinuity: [],
  };

  const esc = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const opt = (value, label, selected) =>
    `<option value="${esc(value)}"${selected ? ' selected' : ''}>${esc(label)}</option>`;

  function installDom() {
    const grid = document.querySelector('#modal .grid');
    if (grid && !document.getElementById('contractorName')) {
      const label = document.createElement('label');
      label.innerHTML =
        '<span class="label">CONTRACTOR / SPECIALIST</span><input id="contractorName" class="field" maxlength="200" placeholder="Name or established identifier">';
      const compensation = document.getElementById('contractor')?.closest('label');
      grid.insertBefore(label, compensation || null);
      document.getElementById('contractorName')?.addEventListener('input', invalidatePreview);
    }

    const rewardBox = document.querySelector('.rewardbox');
    if (rewardBox && !document.getElementById('continuityBox')) {
      const box = document.createElement('div');
      box.id = 'continuityBox';
      box.className = 'rewardbox';
      box.innerHTML = `
        <div class="rewardhead">
          <div>
            <div class="label">CONTINUITY / CONSEQUENCES</div>
            <div class="small">Writes the existing Campaign Thread Ledger beat fields. A next possible beat is never scheduled automatically.</div>
          </div>
          <button id="addContinuity" class="btn mini" type="button" disabled>+ ADD CONTINUITY / CONSEQUENCE</button>
        </div>
        <div id="continuityAvailability" class="small" style="margin-top:8px">Requires Warden backend v1.3.</div>
        <div id="continuityList" class="rewardlist"></div>`;
      rewardBox.insertAdjacentElement('afterend', box);
      document.getElementById('addContinuity').addEventListener('click', () => addContinuity());
    }

    const sub = document.querySelector('header .sub');
    if (sub)
      sub.textContent =
        'Private campaign administration — closeout v1.3 // audited campaign effects & continuity';
  }

  function invalidatePreview() {
    const commit = document.getElementById('commit');
    if (commit) commit.disabled = true;
  }

  function captureRewardOptions(payload) {
    STATE.rewardOptions = payload || null;
    const ok =
      Array.isArray(payload?.threads) &&
      payload.threads.length &&
      Array.isArray(payload?.threadStates) &&
      payload.threadStates.length;
    const btn = document.getElementById('addContinuity');
    const note = document.getElementById('continuityAvailability');
    if (btn) btn.disabled = !ok;
    if (note)
      note.textContent = ok
        ? 'Campaign Thread Ledger options loaded. Closeout continuity entries are audited and reversible.'
        : 'Current backend does not expose the v1.3 Campaign Thread Ledger schema yet.';
    if (ok && STATE.pendingContinuity.length) {
      const pending = STATE.pendingContinuity.splice(0);
      pending.forEach((x) => addContinuity(x));
    }
  }

  function collectContinuity() {
    return [...document.querySelectorAll('#continuityList .continuity-effect')].map((el) => ({
      type: 'CONTINUITY',
      thread: el.querySelector('.cThread').value,
      state: el.querySelector('.cState').value,
      lastBeat: el.querySelector('.cLastBeat').value.trim(),
      whatChanged: el.querySelector('.cChanged').value.trim(),
      playerKnownBoundary: el.querySelector('.cKnown').value.trim(),
      nextPossibleBeat: el.querySelector('.cNext').value.trim(),
      intersectionCandidates: el.querySelector('.cIntersections').value.trim(),
      unresolved: el.querySelector('.cUnresolved').value.trim(),
    }));
  }

  function addContinuity(data = {}) {
    const o = STATE.rewardOptions;
    if (
      !Array.isArray(o?.threads) ||
      !o.threads.length ||
      !Array.isArray(o?.threadStates) ||
      !o.threadStates.length
    )
      return;
    const list = document.getElementById('continuityList');
    if (!list) return;
    const thread = data.thread || o.threads[0];
    const state = data.state || 'CONSEQUENCE';
    const el = document.createElement('div');
    el.className = 'reward continuity-effect';
    el.innerHTML = `
      <div class="rewardtop"><strong style="flex:1">CAMPAIGN THREAD LEDGER BEAT</strong><button type="button" class="btn mini danger cRemove">REMOVE</button></div>
      <div class="rewardfields">
        <label class="wide"><span class="label">EXISTING THREAD / ROUTING</span><select class="select cThread">${o.threads.map((x) => opt(x, x, x === thread)).join('')}</select></label>
        <label><span class="label">THREAD STATE</span><select class="select cState">${o.threadStates.map((x) => opt(x, x, x === state)).join('')}</select></label>
        <label class="wide"><span class="label">LAST BEAT</span><textarea class="textarea cLastBeat" maxlength="1200" style="min-height:65px">${esc(data.lastBeat || '')}</textarea></label>
        <label class="wide"><span class="label">WHAT CHANGED</span><textarea class="textarea cChanged" maxlength="1200" style="min-height:65px">${esc(data.whatChanged || '')}</textarea></label>
        <label class="wide"><span class="label">PLAYER-KNOWN BOUNDARY</span><textarea class="textarea cKnown" maxlength="1200" style="min-height:65px">${esc(data.playerKnownBoundary || '')}</textarea></label>
        <label class="wide"><span class="label">NEXT POSSIBLE BEAT (OPTIONAL — NOT SCHEDULED)</span><textarea class="textarea cNext" maxlength="1200" style="min-height:65px">${esc(data.nextPossibleBeat || '')}</textarea></label>
        <label class="wide"><span class="label">INTERSECTION CANDIDATES (OPTIONAL)</span><textarea class="textarea cIntersections" maxlength="1200" style="min-height:65px">${esc(data.intersectionCandidates || '')}</textarea></label>
        <label class="wide"><span class="label">UNRESOLVED PROMISES / CONSEQUENCES</span><textarea class="textarea cUnresolved" maxlength="1200" style="min-height:75px">${esc(data.unresolved || '')}</textarea></label>
      </div>
      <div class="rewardcontext"></div>`;
    list.appendChild(el);
    const updateContext = () => {
      const t = el.querySelector('.cThread').value;
      el.querySelector('.rewardcontext').textContent =
        t === 'UNASSIGNED / EMERGENT'
          ? 'Records a play-established consequence without automatically promoting it into a new campaign thread.'
          : 'Records a beat against an existing established thread. The newest committed beat-log entry is the current closeout-derived beat until deliberately consolidated.';
    };
    el.querySelector('.cRemove').addEventListener('click', () => {
      el.remove();
      invalidatePreview();
    });
    el.querySelector('.cThread').addEventListener('change', () => {
      updateContext();
      invalidatePreview();
    });
    el.querySelectorAll('input,select,textarea').forEach((x) =>
      x.addEventListener('input', invalidatePreview),
    );
    updateContext();
    invalidatePreview();
  }

  function clearPatchFields() {
    const name = document.getElementById('contractorName');
    if (name) name.value = '';
    const list = document.getElementById('continuityList');
    if (list) list.innerHTML = '';
    STATE.pendingContinuity = [];
  }

  function openPatchForContract(contract, mode) {
    STATE.current = contract || null;
    STATE.mode = mode || 'close';
    clearPatchFields();
    const name = document.getElementById('contractorName');
    if (name) name.value = contract?.audit?.contractorName || contract?.contractorName || '';
    const prior =
      mode === 'amend' && Array.isArray(contract?.audit?.structuredRewards)
        ? contract.audit.structuredRewards.filter((x) => String(x?.type || '').toUpperCase() === 'CONTINUITY')
        : [];
    if (prior.length) {
      if (STATE.rewardOptions?.threads?.length) prior.forEach((x) => addContinuity(x));
      else STATE.pendingContinuity = prior;
    }
  }

  installDom();
  app.onLock(() => {
    STATE.rewardOptions = null;
    clearPatchFields();
  });
  return {
    open: openPatchForContract,
    clear: clearPatchFields,
    options: captureRewardOptions,
    collect: collectContinuity,
  };
});

Warden.define('payout', (app) => {
  'use strict';

  const STATE = { feed: null, current: null, mode: 'close', backendReady: false, loading: false };
  const $ = (id) => document.getElementById(id);
  const esc = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const money = (n) =>
    (Number(n) || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + 'cr';

  function invalidate() {
    const commit = $('commit');
    if (commit) commit.disabled = true;
    const details = $('details');
    if (details) details.classList.add('hidden');
  }

  function installDom() {
    if ($('payoutResolutionBox')) return;
    const gross = $('gross');
    if (!gross || !gross.parentElement) return;
    const box = document.createElement('div');
    box.id = 'payoutResolutionBox';
    box.innerHTML =
      '<div class="label">CONTRACTUAL PAYOUT RESOLUTION</div><div id="payoutResolutionBody" class="small">Backend 6.7+ required for structured payout resolution.</div>';
    gross.parentElement.insertAdjacentElement('beforebegin', box);
    const sub = document.querySelector('header .sub');
    if (sub)
      sub.textContent =
        'Private campaign administration — closeout v1.6 // contractual payout resolution & audited campaign effects';
  }

  function grossLabel() {
    const gross = $('gross');
    return gross?.parentElement?.querySelector('.label') || null;
  }

  function componentDecisionsFromAudit(c) {
    const basis = c?.audit?.payoutBasis || {};
    const map = {};
    if (String(basis.mode || '').toUpperCase() === 'STRUCTURED' && Array.isArray(basis.components)) {
      basis.components.forEach((x) => {
        if (x?.id) map[String(x.id).toUpperCase()] = x.earned ? 'EARNED' : 'NOT_EARNED';
      });
    }
    return { map, basis };
  }

  function renderPayout(c, mode) {
    STATE.current = c || null;
    STATE.mode = mode || 'close';
    const body = $('payoutResolutionBody'),
      gross = $('gross');
    if (!body || !gross) return;
    if (!STATE.backendReady) {
      body.innerHTML =
        '<div class="small">Structured payout resolution is waiting for backend 6.7. Existing closeout behavior remains available.</div>';
      gross.readOnly = false;
      gross.disabled = false;
      const gl = grossLabel();
      if (gl) gl.textContent = 'GROSS AUTHORIZED PAYOUT (CR)';
      return;
    }

    const components = Array.isArray(c?.payoutComponents) ? c.payoutComponents : [];
    const prior = componentDecisionsFromAudit(c);
    const priorMode = String(prior.basis?.mode || '').toUpperCase();
    const priorReason = String(prior.basis?.reason || '');
    const priorGross = Number(c?.audit?.grossPayout);

    if (components.length) {
      gross.readOnly = true;
      gross.disabled = false;
      const gl = grossLabel();
      if (gl) gl.textContent = 'CALCULATED GROSS PAYOUT (CR)';
      const rows = components
        .map((x) => {
          const id = String(x.id || '').toUpperCase();
          const decision = mode === 'amend' ? prior.map[id] || 'UNREVIEWED' : 'UNREVIEWED';
          return `<div class="paycomp" data-payout-id="${esc(id)}" data-amount="${esc(x.amount)}">
          <div><strong>${esc(x.label || id)}</strong> <span class="amount">${esc(money(x.amount))}</span>
          <div class="small">${esc(x.kind || 'COMPONENT')}${x.criteria ? ` · ${esc(x.criteria)}` : ''}</div></div>
          <select class="select payoutDecision" aria-label="${esc(x.label || id)} payout decision">
            <option value="UNREVIEWED"${decision === 'UNREVIEWED' ? ' selected' : ''}>UNREVIEWED</option>
            <option value="EARNED"${decision === 'EARNED' ? ' selected' : ''}>EARNED</option>
            <option value="NOT_EARNED"${decision === 'NOT_EARNED' ? ' selected' : ''}>NOT EARNED</option>
          </select>
        </div>`;
        })
        .join('');
      body.innerHTML = `<div class="small">Resolve every contractual pay component explicitly. Gross payout is calculated from components marked EARNED.</div>
        <div id="payoutComponents">${rows}</div>
        <div class="payout-mode"><label><input id="manualPayoutOverride" type="checkbox"${priorMode === 'MANUAL_OVERRIDE' ? ' checked' : ''}> USE MANUAL PAYOUT OVERRIDE</label>
        <div class="small">Use only when the written contract cannot represent the actual authorized closeout. A reason is retained in the Warden audit.</div></div>
        <div id="payoutManualFields" class="payout-manual hidden"><label><span class="label">MANUAL PAYOUT BASIS / AUDIT REASON</span><textarea id="manualPayoutReason" class="textarea" maxlength="800" style="min-height:70px">${esc(priorMode === 'MANUAL_OVERRIDE' ? priorReason : '')}</textarea></label></div>
        <div id="payoutDecisionSummary" class="payout-summary"></div>`;
      if (priorMode === 'MANUAL_OVERRIDE' && Number.isFinite(priorGross)) gross.value = String(priorGross);
    } else {
      gross.readOnly = false;
      gross.disabled = false;
      const gl = grossLabel();
      if (gl) gl.textContent = 'GROSS AUTHORIZED PAYOUT (CR)';
      body.innerHTML = `<div class="small">This contract has no machine-readable payout components. Gross remains a deliberate Warden entry, but the basis is required and audited.</div>
        <div class="payout-manual"><label><span class="label">MANUAL PAYOUT BASIS / AUDIT REASON</span><textarea id="manualPayoutReason" class="textarea" maxlength="800" style="min-height:70px">${esc(mode === 'amend' ? priorReason : '')}</textarea></label></div>`;
    }

    bindPayoutControls();
    recalcStructured();
  }

  function bindPayoutControls() {
    document.querySelectorAll('.payoutDecision').forEach((x) =>
      x.addEventListener('change', () => {
        recalcStructured();
        invalidate();
      }),
    );
    const override = $('manualPayoutOverride');
    if (override)
      override.addEventListener('change', () => {
        recalcStructured();
        invalidate();
      });
    const reason = $('manualPayoutReason');
    if (reason) reason.addEventListener('input', invalidate);
  }

  function recalcStructured() {
    const gross = $('gross'),
      override = $('manualPayoutOverride'),
      manual = $('payoutManualFields'),
      summary = $('payoutDecisionSummary');
    if (!gross) return;
    const components = [...document.querySelectorAll('.paycomp')];
    if (!components.length) return;
    const manualMode = Boolean(override?.checked);
    if (manual) manual.classList.toggle('hidden', !manualMode);
    gross.readOnly = !manualMode;
    if (manualMode) {
      if (summary)
        summary.textContent =
          'MANUAL OVERRIDE ACTIVE — gross is entered directly and requires an audit reason.';
      return;
    }
    let total = 0,
      pending = 0;
    components.forEach((row) => {
      const decision = row.querySelector('.payoutDecision')?.value || 'UNREVIEWED';
      if (decision === 'EARNED') total += Number(row.dataset.amount) || 0;
      if (decision === 'UNREVIEWED') pending++;
    });
    gross.value = String(Math.round(total * 100) / 100);
    gross.dispatchEvent(new Event('input', { bubbles: true }));
    if (summary) {
      summary.className = 'payout-summary' + (pending ? ' payout-pending' : '');
      summary.textContent = pending
        ? `${pending} component(s) still UNREVIEWED. Current earned total: ${money(total)}.`
        : `All components reviewed. Calculated gross: ${money(total)}.`;
    }
  }

  function collectPayoutBasis() {
    const c = STATE.current,
      components = Array.isArray(c?.payoutComponents) ? c.payoutComponents : [];
    const reason = String($('manualPayoutReason')?.value || '').trim();
    if (components.length) {
      if ($('manualPayoutOverride')?.checked) return { mode: 'MANUAL_OVERRIDE', reason };
      const reviewedIds = [],
        earnedIds = [];
      document.querySelectorAll('.paycomp').forEach((row) => {
        const id = String(row.dataset.payoutId || '').toUpperCase();
        const decision = row.querySelector('.payoutDecision')?.value || 'UNREVIEWED';
        if (decision !== 'UNREVIEWED') reviewedIds.push(id);
        if (decision === 'EARNED') earnedIds.push(id);
      });
      return { mode: 'STRUCTURED', reviewedIds, earnedIds };
    }
    return { mode: 'MANUAL', reason };
  }

  function appendPreview(payload) {
    const details = $('details');
    if (!details || !payload?.ok) return;
    const summary = Array.isArray(payload.payoutBasisSummary) ? payload.payoutBasisSummary : [];
    if (!summary.length) return;
    const old = $('payoutBasisPreview');
    if (old) old.remove();
    const box = document.createElement('div');
    box.id = 'payoutBasisPreview';
    box.className = 'review';
    box.innerHTML =
      '<div class="label">CONTRACTUAL PAYOUT BASIS</div><ul>' +
      summary.map((x) => '<li>' + esc(x) + '</li>').join('') +
      '</ul>';
    details.insertAdjacentElement('afterbegin', box);
  }

  document.addEventListener('warden:contract-open', ({ detail }) => {
    STATE.backendReady = app.atLeast(detail.serviceVersion, '6.7');
    renderPayout(detail.contract, detail.mode);
  });

  installDom();
  return {
    preview: appendPreview,
    fields: () =>
      STATE.backendReady && STATE.current
        ? {
            payoutBasis: JSON.stringify(collectPayoutBasis()),
            manualPayoutReason: String($('manualPayoutReason')?.value || ''),
          }
        : {},
  };
});

Warden.define('defaults', (app) => {
  'use strict';

  const STATE = { current: null, mode: 'close', applying: false, campaignDate: '' };
  const $ = (id) => document.getElementById(id);
  const esc = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );

  function normalizeStatus(value) {
    return String(value || '')
      .trim()
      .toUpperCase();
  }

  function installReferenceBox() {
    if ($('closeoutReferenceBox')) return;
    const payout = $('payoutResolutionBox');
    const gross = $('gross');
    const anchor = payout || gross?.parentElement;
    if (!anchor) return;
    const box = document.createElement('div');
    box.id = 'closeoutReferenceBox';
    box.innerHTML =
      '<div class="label">CLOSEOUT REFERENCE</div><div id="closeoutReferenceBody" class="small">Known contract terms will appear here.</div>';
    anchor.insertAdjacentElement('beforebegin', box);
  }

  function successfulCloseoutText(snapshot) {
    const text = String(snapshot || '').replace(/\r/g, '');
    if (!text) return '';
    const match = text.match(/SUCCESSFUL CLOSEOUT\s*-\s*([\s\S]*?)(?:\n\s*[A-Z][A-Z /&-]{2,}\s*-|$)/i);
    if (!match) return '';
    return String(match[1] || '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function draftSummary(c, status) {
    const state = String(status || 'Completed').trim();
    const title = String(c?.title || 'Contract').trim();
    const employer = String(c?.employer || '').trim();
    const participants = Array.isArray(c?.participants) ? c.participants.filter(Boolean) : [];
    let out = `${state} — ${title}`;
    if (employer) out += ` for ${employer}`;
    out += '.';
    if (participants.length) out += ` Closeout recorded for ${participants.join(' and ')}.`;
    return out;
  }

  function renderReference(c) {
    const body = $('closeoutReferenceBody');
    if (!body) return;
    if (!c) {
      body.textContent = 'Known contract terms will appear here.';
      return;
    }
    const participants = Array.isArray(c.participants) ? c.participants.join('; ') : '';
    const closeout = successfulCloseoutText(c.acceptanceBriefSnapshot);
    const terms = String(c.basePay || '').trim();
    const contractor = c.qualifiedContractorConfirmed
      ? String(c.contractorName || '').trim() ||
        'Confirmed at acceptance — identity/compensation must be recorded'
      : 'None confirmed at acceptance';
    body.innerHTML = `<div class="closeout-ref-grid">
      <div class="closeout-ref-item"><div class="label">CONTRACT TERMS</div><div class="closeout-ref-value">${esc(terms || 'Not recorded')}</div></div>
      <div class="closeout-ref-item"><div class="label">PARTICIPANTS</div><div class="closeout-ref-value">${esc(participants || 'Not recorded')}</div></div>
      <div class="closeout-ref-item"><div class="label">CONTRACTOR / SPECIALIST</div><div class="closeout-ref-value">${esc(contractor)}</div></div>
      <div class="closeout-ref-item"><div class="label">ACCEPTED</div><div class="closeout-ref-value">${esc(c.acceptedDate || '')}</div></div>
      ${closeout ? `<div class="closeout-success"><div class="label">SUCCESSFUL CLOSEOUT</div><div class="closeout-ref-value">${esc(closeout)}</div></div>` : ''}
    </div>`;
  }

  function setAutofillSummary(c) {
    const summary = $('summary');
    const status = $('cstatus');
    if (!summary || !status || STATE.mode !== 'close') return;
    const next = draftSummary(c, status.value);
    const last = String(summary.dataset.wardenAutoSummary || '');
    const untouched = !summary.value.trim() || summary.value === last;
    if (untouched) {
      summary.value = next;
      summary.dataset.wardenAutoSummary = next;
      summary.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  function applyKnownDefaults(c) {
    if (!c || STATE.mode !== 'close') return;
    const defaults = c.closeoutDefaults || {};
    const closed = $('closed');
    if (closed) closed.value = String(STATE.campaignDate || defaults.closedDate || closed.value);

    const contractor = $('contractor');
    const contractorName = $('contractorName');
    if (contractor) {
      const amount = Number(defaults.contractorCompensation ?? c.contractorCompensation ?? 0);
      if (Number.isFinite(amount) && amount >= 0) contractor.value = String(amount);
    }
    if (contractorName) {
      const name = String(defaults.contractorName ?? c.contractorName ?? '').trim();
      contractorName.value = name;
    }

    // Only an unambiguous fixed amount can be inferred from prose terms.
    const gross = $('gross');
    const fixed = String(c.basePay ?? '')
      .trim()
      .match(/^([\d,]+(?:\.\d+)?)\s*cr(?:\s*[,;·+—-]?\s*\+?\s*1\s+Stress)?[.]?$/i);
    if (gross && !gross.readOnly && fixed) {
      gross.dataset.wardenAutoGross = '';
      gross.value =
        normalizeStatus($('cstatus')?.value) === 'COMPLETED'
          ? String(Number(fixed[1].replace(/,/g, '')))
          : '0';
      gross.dataset.wardenAutoGross = gross.value;
      const reason = $('manualPayoutReason');
      if (reason)
        reason.value =
          'Fixed pay from accepted contract: ' + c.basePay + '. Status: ' + $('cstatus').value + '.';
      gross.dispatchEvent(new Event('input', { bubbles: true }));
    }
    contractor?.dispatchEvent(new Event('input', { bubbles: true }));
    setAutofillSummary(c);
  }

  function desiredDecision(component, status) {
    const defaults = Array.isArray(component?.defaultWhenStatus)
      ? component.defaultWhenStatus.map(normalizeStatus).filter(Boolean)
      : [];
    if (!defaults.length) return '';
    return defaults.includes(normalizeStatus(status)) ? 'EARNED' : 'NOT_EARNED';
  }

  function applyPayoutDefaults(c) {
    if (!c || STATE.mode !== 'close') return;
    const status = $('cstatus')?.value || 'Completed';
    const components = Array.isArray(c.payoutComponents) ? c.payoutComponents : [];
    const byId = Object.fromEntries(components.map((x) => [String(x?.id || '').toUpperCase(), x]));
    STATE.applying = true;
    try {
      document.querySelectorAll('.paycomp').forEach((row) => {
        const id = String(row.dataset.payoutId || '').toUpperCase();
        const select = row.querySelector('.payoutDecision');
        if (!select || select.dataset.wardenManual === '1') return;
        const next = desiredDecision(byId[id], status);
        if (!next || select.value === next) return;
        select.value = next;
        select.dataset.wardenAuto = '1';
        select.dispatchEvent(new Event('change', { bubbles: true }));
      });
    } finally {
      STATE.applying = false;
    }
  }

  function bindModalControls() {
    const status = $('cstatus');
    if (status && !status.dataset.wardenPrefillBound) {
      status.dataset.wardenPrefillBound = '1';
      status.addEventListener('change', () => {
        if (!STATE.current || STATE.mode !== 'close') return;
        setAutofillSummary(STATE.current);
        const gross = $('gross');
        if (gross && !gross.readOnly && gross.value === gross.dataset.wardenAutoGross) {
          const fixed = String(STATE.current.basePay ?? '')
            .trim()
            .match(/^([\d,]+(?:\.\d+)?)\s*cr(?:\s*[,;·+—-]?\s*\+?\s*1\s+Stress)?[.]?$/i);
          if (fixed) {
            gross.value =
              normalizeStatus(status.value) === 'COMPLETED'
                ? String(Number(fixed[1].replace(/,/g, '')))
                : '0';
            gross.dataset.wardenAutoGross = gross.value;
            gross.dispatchEvent(new Event('input', { bubbles: true }));
          }
        }
        applyPayoutDefaults(STATE.current);
      });
    }
    const summary = $('summary');
    if (summary && !summary.dataset.wardenPrefillBound) {
      summary.dataset.wardenPrefillBound = '1';
      summary.addEventListener('input', (e) => {
        if (!e.isTrusted) return;
        summary.dataset.wardenAutoSummary = '';
      });
    }
    document.querySelectorAll('.payoutDecision').forEach((select) => {
      if (select.dataset.wardenPrefillBound) return;
      select.dataset.wardenPrefillBound = '1';
      select.addEventListener('change', (e) => {
        if (!STATE.applying && e.isTrusted) select.dataset.wardenManual = '1';
      });
    });
  }

  function applyModal(c, mode) {
    STATE.current = c || null;
    STATE.mode = mode || 'close';
    installReferenceBox();
    renderReference(c);
    bindModalControls();
    if (STATE.mode === 'close') {
      applyKnownDefaults(c);
      applyPayoutDefaults(c);
      bindModalControls();
    }
  }

  document.addEventListener('warden:contract-open', ({ detail }) => {
    STATE.campaignDate = detail.campaignDate;
    const summary = $('summary');
    if (summary) delete summary.dataset.wardenAutoSummary;
    const gross = $('gross');
    if (gross) delete gross.dataset.wardenAutoGross;
    document.querySelectorAll('.payoutDecision').forEach((select) => {
      delete select.dataset.wardenManual;
    });
    applyModal(detail.contract, detail.mode);
  });

  installReferenceBox();
});

Warden.define('contacts', (app) => {
  'use strict';

  const STATE = {
    feed: null,
    contacts: [],
    exclusions: [],
    current: null,
    mode: 'close',
    priorContacts: [],
    backendReady: false,
    loading: false,
  };
  const $ = (id) => document.getElementById(id);
  const esc = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );

  function invalidate() {
    const c = $('commit');
    if (c) c.disabled = true;
    const d = $('details');
    if (d) d.classList.add('hidden');
  }

  function installDom() {
    if ($('contactRewardsBox')) return;
    const anchor = $('payoutResolutionBox') || $('details');
    if (!anchor) return;
    const box = document.createElement('div');
    box.id = 'contactRewardsBox';
    box.innerHTML = `<div class="label">CONTACTS / FAVORS</div><div class="small">Update an existing canonical contact/favor record. No new contact, favor tier, or relationship system is created.</div><div id="contactRewardList"></div><div style="margin-top:8px"><button id="addContactReward" class="btn secondary" type="button">+ ADD CONTACT / FAVOR</button></div><div id="contactExclusions" class="contactExclusions"></div>`;
    anchor.insertAdjacentElement('afterend', box);
    $('addContactReward')?.addEventListener('click', () => {
      addContactRow(null);
      invalidate();
    });
  }

  function contactOptions(selected) {
    return (
      '<option value="">SELECT EXISTING CONTACT</option>' +
      STATE.contacts
        .map(
          (c) =>
            `<option value="${esc(c.name)}"${String(c.name) === String(selected) ? ' selected' : ''}>${esc(c.name)} — ${esc(c.faction || '')}</option>`,
        )
        .join('')
    );
  }

  function findContact(name) {
    return STATE.contacts.find((c) => String(c.name) === String(name)) || null;
  }

  function setContactDefaults(row, c, keepExisting) {
    if (!c) return;
    row.querySelector('.contactContext').textContent = [
      c.faction,
      c.role,
      c.lastContact ? `Last contact: ${c.lastContact}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    if (!keepExisting) {
      row.querySelector('.contactRelationship').value = c.relationship || '';
      row.querySelector('.contactReliability').value = c.reliability || '';
      row.querySelector('.contactFavor').value = c.favor || '';
      row.querySelector('.contactFavorStatus').value = c.favorStatus || '';
    }
  }

  function addContactRow(prior) {
    const list = $('contactRewardList');
    if (!list) return;
    const row = document.createElement('div');
    row.className = 'contactReward';
    row.innerHTML = `<div class="contactHead"><strong>CONTACT / FAVOR UPDATE</strong><button type="button" class="btn secondary contactRemove">REMOVE</button></div>
      <label><span class="label">EXISTING CONTACT</span><select class="select contactName">${contactOptions(prior?.name || prior?.target || '')}</select></label>
      <div class="contactContext"></div>
      <div class="contactGrid">
        <label><span class="label">RELATIONSHIP</span><textarea class="textarea contactRelationship" maxlength="800"></textarea></label>
        <label><span class="label">RELIABILITY</span><textarea class="textarea contactReliability" maxlength="500"></textarea></label>
        <label><span class="label">FAVOR</span><textarea class="textarea contactFavor" maxlength="800"></textarea></label>
        <label><span class="label">FAVOR STATUS</span><input class="input contactFavorStatus" maxlength="160"></label>
        <label class="wide"><span class="label">FACTUAL CHANGE NOTE</span><textarea class="textarea contactNote" maxlength="1200" placeholder="What happened in play that changed this contact/favor record?"></textarea></label>
      </div>`;
    list.appendChild(row);
    const sel = row.querySelector('.contactName');
    sel.addEventListener('change', () => {
      setContactDefaults(row, findContact(sel.value), false);
      invalidate();
    });
    row.querySelector('.contactRemove').addEventListener('click', () => {
      row.remove();
      invalidate();
    });
    row.querySelectorAll('input,textarea').forEach((x) => x.addEventListener('input', invalidate));
    if (prior) {
      const c = findContact(prior.name || prior.target);
      setContactDefaults(row, c, true);
      row.querySelector('.contactRelationship').value = prior.relationship || '';
      row.querySelector('.contactReliability').value = prior.reliability || '';
      row.querySelector('.contactFavor').value = prior.favor || '';
      row.querySelector('.contactFavorStatus').value = prior.favorStatus || '';
      row.querySelector('.contactNote').value = prior.note || '';
    }
  }

  function renderContacts(prior = []) {
    const list = $('contactRewardList');
    if (!list) return;
    list.innerHTML = '';
    const btn = $('addContactReward');
    if (btn) btn.disabled = !STATE.backendReady || !STATE.contacts.length;
    const ex = $('contactExclusions');
    if (ex) {
      const n = STATE.contacts.length;
      ex.innerHTML = STATE.backendReady
        ? `${n} current contact record(s) available for structured update.` +
          (STATE.exclusions.length
            ? ` Excluded: ${STATE.exclusions.map((x) => `${esc(x.name)} (${esc(x.reason)})`).join('; ')}`
            : '')
        : 'Backend 6.8+ required for structured Contacts/Favors.';
    }
    (prior || []).forEach(addContactRow);
  }

  function collectContactActions() {
    return [...document.querySelectorAll('.contactReward')].map((row) => ({
      type: 'CONTACT',
      name: row.querySelector('.contactName')?.value || '',
      relationship: row.querySelector('.contactRelationship')?.value || '',
      reliability: row.querySelector('.contactReliability')?.value || '',
      favor: row.querySelector('.contactFavor')?.value || '',
      favorStatus: row.querySelector('.contactFavorStatus')?.value || '',
      note: row.querySelector('.contactNote')?.value || '',
    }));
  }

  installDom();
  function open(c, mode, feed) {
    STATE.backendReady = app.atLeast(feed.serviceVersion, '6.8');
    const opts = feed.rewardOptions || {};
    STATE.contacts = Array.isArray(opts.contacts) ? opts.contacts : [];
    STATE.exclusions = Array.isArray(opts.contactExclusions) ? opts.contactExclusions : [];
    const prior = mode === 'amend' ? c.audit?.structuredRewards || [] : [];
    renderContacts(prior.filter((x) => String(x?.type).toUpperCase() === 'CONTACT'));
  }
  return {
    open,
    clear: () => renderContacts([]),
    collect: () => (STATE.backendReady ? collectContactActions() : []),
  };
});
