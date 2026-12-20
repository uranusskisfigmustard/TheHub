Warden.define('purchase', (app) => {
  'use strict';

  const BUILD = '20260920-warden-purchase-test-admin-3';
  const POST_SOURCE = 'mothership-contract-service-post';
  const $ = (id) => document.getElementById(id);

  let state = null;
  let supported = false;
  let previewToken = '';
  let rollbackPreview = null;
  let busy = false;
  let noticeMessage = '';
  let noticeKind = '';
  let transport = '';

  function esc(value) {
    return String(value ?? '').replace(
      /[&<>"']/g,
      (char) =>
        ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;',
        })[char],
    );
  }

  function when(ms) {
    const n = Number(ms || 0);
    if (!n) return '—';
    try {
      return new Date(n).toLocaleString();
    } catch (_) {
      return String(n);
    }
  }

  function money(value) {
    return Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 }) + 'cr';
  }

  function request(action, params = {}) {
    transport = 'POST';
    return app.request(action, { ...params, session: app.session() });
  }

  function installPanel() {
    if ($('wardenPurchaseTestPanel')) return $('wardenPurchaseTestPanel');
    const consoleEl = $('console');
    if (!consoleEl) return null;
    const panel = document.createElement('section');
    panel.id = 'wardenPurchaseTestPanel';
    panel.className = 'panel';
    panel.dataset.workspaces = 'admin';
    const anchor = $('wardenAdjustPanel') || $('audit')?.closest('.panel') || consoleEl.lastElementChild;
    if (anchor && anchor.parentElement === consoleEl) consoleEl.insertBefore(panel, anchor);
    else consoleEl.appendChild(panel);
    syncVisibility();
    return panel;
  }

  function syncVisibility() {
    const panel = $('wardenPurchaseTestPanel');
    if (!panel) return;
    const active = document.querySelector('.wc-workspace-btn.active')?.dataset.workspace || 'dashboard';
    panel.classList.toggle('wc-workspace-hidden', active !== 'admin');
  }

  function setNotice(message, kind = '') {
    noticeMessage = String(message || '');
    noticeKind = String(kind || '');
    const host = $('wardenPurchaseTestMessage');
    if (!host) return;
    host.textContent = noticeMessage;
    host.className = 'notice' + (noticeKind ? ' ' + noticeKind : '') + (noticeMessage ? '' : ' hidden');
  }

  function backupStatus(active, blocked, s, last) {
    if (active || blocked) {
      if (s?.backupLabel) return s.backupLabel;
      if (s?.backupSheets) return '2 HIDDEN SHEETS';
      return '—';
    }
    if (!last) return '—';
    return last.backupDeleted ? 'DELETED AFTER ROLLBACK' : 'RETAINED / CHECK LEDGER';
  }

  function render() {
    const panel = installPanel();
    if (!panel) return;
    const active = Boolean(state?.active);
    const blocked = Boolean(state?.blocked);
    const s = state?.session || null;
    const last = state?.lastResult || null;
    const status = !supported
      ? 'SERVICE CHECK REQUIRED'
      : blocked
        ? 'ROLLBACK BLOCKED'
        : active
          ? 'TEST SESSION ACTIVE'
          : 'INACTIVE';
    const statusClass = blocked ? 'pt-bad' : active ? 'pt-ok' : '';
    const previewHtml = rollbackPreview
      ? `<div class="pt-preview ${rollbackPreview.integrityOk ? 'pt-ok' : 'pt-bad'}"><strong>ROLLBACK PREVIEW</strong><br>Finance rows: ${esc(rollbackPreview.financeRows)}<br>Equipment rows: ${esc(rollbackPreview.equipmentRows)}<br>${rollbackPreview.integrityOk ? 'INTEGRITY CHECK // PASS' : 'INTEGRITY CHECK // FAILED<br>' + esc((rollbackPreview.issues || []).join(' '))}</div>`
      : '';

    panel.innerHTML = `
      <h2>Purchase Board Test Session</h2>
      <div class="small">Run real Purchase Board transactions against the live progression logic, then remove only the tracked test purchases. Hidden emergency copies of Credits &amp; Debt and Equipment are retained during the test.</div>
      <div class="pt-grid">
        <div class="pt-cell ${statusClass}"><span>Status</span><strong>${esc(status)}</strong></div>
        <div class="pt-cell"><span>Session</span><strong>${esc(s?.id || '—')}</strong></div>
        <div class="pt-cell"><span>Test Purchases</span><strong>${esc(s?.transactionCount ?? 0)}</strong></div>
        <div class="pt-cell"><span>Financed</span><strong>${esc(s ? `${s.financedCount || 0} / ${money(s.financedTotal)}` : '—')}</strong></div>
        <div class="pt-cell"><span>Last Activity</span><strong>${esc(when(s?.lastActivityAt))}</strong></div>
        <div class="pt-cell"><span>Auto-Rollback</span><strong>${esc(active ? when(s?.expiresAt) : '60 MIN INACTIVITY')}</strong></div>
        <div class="pt-cell"><span>Last Activity Source</span><strong>${esc(s?.lastActivitySource || '—')}</strong></div>
        <div class="pt-cell"><span>Emergency Backup</span><strong>${esc(backupStatus(active, blocked, s, last))}</strong></div>
      </div>
      ${blocked ? `<div class="notice bad">ROLLBACK BLOCKED // ${esc(s?.rollbackError || 'Tracked test rows no longer match the recorded receipts.')}<br><br>Further test purchases are blocked. The hidden emergency sheet backups have been retained.</div>` : ''}
      ${!active && !blocked && last ? `<div class="notice ok">LAST TEST ROLLBACK // ${esc(last.transactionCount || 0)} purchase(s) // ${esc(last.financeRowsRemoved || 0)} finance row(s) // ${esc(last.equipmentRowsRemoved || 0)} Equipment row(s) // ${esc(last.automatic ? 'AUTO' : 'MANUAL')} // ${esc(last.backupDeleted ? 'BACKUPS DELETED' : 'BACKUPS RETAINED')}</div>` : ''}
      <div class="pt-actions">
        <button id="wardenPurchaseTestStart" class="btn primary" type="button" ${!supported || active || blocked || busy ? 'disabled' : ''}>START TEST SESSION</button>
        <button id="wardenPurchaseTestTouch" class="btn" type="button" ${!active || busy ? 'disabled' : ''}>RESET 60-MIN TIMER</button>
        <button id="wardenPurchaseTestPreview" class="btn" type="button" ${!active || busy ? 'disabled' : ''}>PREVIEW ROLLBACK</button>
        <button id="wardenPurchaseTestRollback" class="btn danger" type="button" ${!previewToken || !rollbackPreview?.integrityOk || blocked || busy ? 'disabled' : ''}>ROLL BACK TEST SESSION</button>
        <button id="wardenPurchaseTestRefresh" class="btn" type="button" ${busy ? 'disabled' : ''}>CHECK / REFRESH STATE</button>
      </div>
      <div class="pt-note">Inactivity is server-side Purchase Board / Admin activity. Keeping a browser tab open does not keep the test alive. No polling or watcher is used.${transport ? ` // ${esc(transport)}` : ''}</div>
      <div id="wardenPurchaseTestPreviewBox">${previewHtml}</div>
      <div id="wardenPurchaseTestMessage" class="notice${noticeKind ? ' ' + esc(noticeKind) : ''}${noticeMessage ? '' : ' hidden'}">${esc(noticeMessage)}</div>
    `;

    $('wardenPurchaseTestStart')?.addEventListener('click', startTest);
    $('wardenPurchaseTestTouch')?.addEventListener('click', resetTimer);
    $('wardenPurchaseTestPreview')?.addEventListener('click', previewRollback);
    $('wardenPurchaseTestRollback')?.addEventListener('click', rollbackTest);
    $('wardenPurchaseTestRefresh')?.addEventListener('click', loadState);
    syncVisibility();
  }

  async function loadState() {
    if (!app.session() || busy) return;
    busy = true;
    try {
      const result = await request('wardenpurchaseteststate');
      if (!result?.ok) throw new Error(result?.error || 'Purchase Test state unavailable.');
      supported = true;
      state = result;
      previewToken = '';
      rollbackPreview = null;
    } catch (error) {
      supported = false;
      setNotice(String(error?.message || error), 'bad');
    } finally {
      busy = false;
      render();
    }
  }

  async function startTest() {
    if (busy || state?.active || state?.blocked || !app.session()) return;
    if (
      !confirm(
        'Start a Purchase Board test session?\n\nHidden emergency copies of Credits & Debt and Equipment will be created. Purchases made while the test is active will be tracked and automatically rolled back after 60 minutes of inactivity.',
      )
    )
      return;
    busy = true;
    previewToken = '';
    rollbackPreview = null;
    noticeMessage = '';
    noticeKind = '';
    render();
    try {
      const result = await request('wardenpurchaseteststart');
      if (!result?.ok) throw new Error(result?.error || 'Could not start Purchase Test session.');
      supported = true;
      state = result;
      setNotice('PURCHASE TEST SESSION ACTIVE // AUTO-ROLLBACK AFTER 60 MINUTES OF INACTIVITY', 'ok');
    } catch (error) {
      setNotice(String(error?.message || error), 'bad');
    } finally {
      busy = false;
      render();
    }
  }

  async function resetTimer() {
    if (busy || !state?.active || !app.session()) return;
    busy = true;
    previewToken = '';
    rollbackPreview = null;
    noticeMessage = '';
    noticeKind = '';
    render();
    try {
      const result = await request('wardenpurchasetesttouch');
      if (!result?.ok) throw new Error(result?.error || 'Could not reset Purchase Test timer.');
      state = result;
      setNotice('INACTIVITY TIMER RESET // 60 MINUTES', 'ok');
    } catch (error) {
      setNotice(String(error?.message || error), 'bad');
    } finally {
      busy = false;
      render();
    }
  }

  async function previewRollback() {
    if (busy || !state?.active || !app.session()) return;
    busy = true;
    previewToken = '';
    rollbackPreview = null;
    noticeMessage = '';
    noticeKind = '';
    render();
    try {
      const result = await request('wardenpurchasetestpreview');
      if (!result?.ok || !result.stateToken)
        throw new Error(result?.error || 'Rollback Preview unavailable.');
      previewToken = result.stateToken;
      rollbackPreview = result;
    } catch (error) {
      setNotice(String(error?.message || error), 'bad');
    } finally {
      busy = false;
      render();
    }
  }

  async function rollbackTest() {
    if (busy || !previewToken || !app.session()) return;
    if (
      !confirm(
        'Roll back the current Purchase Board test session?\n\nOnly the tracked test Purchase / Cash Advance / Equipment records will be removed.',
      )
    )
      return;
    busy = true;
    render();
    try {
      const result = await request('wardenpurchasetestrollback', { stateToken: previewToken });
      if (!result?.ok) throw new Error(result?.error || 'Purchase Test rollback failed.');
      previewToken = '';
      rollbackPreview = null;
      state = await request('wardenpurchaseteststate');
      setNotice('PURCHASE TEST SESSION ROLLED BACK', 'ok');
    } catch (error) {
      previewToken = '';
      rollbackPreview = null;
      try {
        state = await request('wardenpurchaseteststate');
      } catch (_) {}
      setNotice(String(error?.message || error), 'bad');
    } finally {
      busy = false;
      render();
    }
  }

  installPanel();
  document.addEventListener('warden:workspace', ({ detail }) => {
    syncVisibility();
    if (detail === 'admin' && app.session()) loadState();
  });
  app.onLock(() => {
    previewToken = '';
    rollbackPreview = null;
    state = null;
  });
  window.HubWardenPurchaseTestAdmin = Object.freeze({ build: BUILD, refresh: loadState });
});

Warden.define('diagnostic', (app) => {
  'use strict';

  const BUILD = '20260920-warden-purchase-test-diagnostic-1';
  const STALE = /unknown (?:submission|contract)-service action/i;
  const MESSAGE =
    'PURCHASE TEST BACKEND NOT DEPLOYED // The live Apps Script project does not contain the current Purchase Test router/module source. Sync 01_WebRouter.gs, 16_PlayerSubmissions.gs, 19_Player_Purchases.gs, and add 20_Warden_PurchaseTest.gs, then create a new Web App version.';

  function rewrite() {
    const host = document.getElementById('wardenPurchaseTestMessage');
    if (!host) return;
    const text = String(host.textContent || '');
    if (!STALE.test(text)) return;
    host.textContent = MESSAGE;
    host.className = 'notice bad';
  }

  const observer = new MutationObserver(rewrite);
  observer.observe(
    document.getElementById('wardenPurchaseTestMessage') || document.getElementById('wardenAdjustPanel'),
    { subtree: true, childList: true, characterData: true },
  );
  rewrite();

  window.HubWardenPurchaseTestDiagnostic = Object.freeze({ build: BUILD, refresh: rewrite });
});
