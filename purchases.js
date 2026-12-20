(() => {
  'use strict';
  const BUILD = '20261123-special-request-exclusive1';
  const pharma = window.HubPharmaceuticals || { category:'PHARMACEUTICALS', serviceListings:[], rules:[] };
  const POST_SOURCE = 'mothership-contract-service-post';
  const DEFAULT_SESSION_KEY = 'mothership_hub_board_session_v1';
  const DEFAULT_EXPIRY_KEY = 'mothership_hub_board_session_expiry_v1';
  const BUNDLE_CACHE_KEY = 'mothership_hub_purchase_bundle_v5';
  const STATIC_CHARACTERS = Object.freeze(['Prudence Greymore', 'John Sobieski', 'Cassidy Wright']);
  const SPECIAL_REQUEST_ITEMS = Array.isArray(window.HubSpecialRequests) ? window.HubSpecialRequests : [];
  const normalizedItemName = value => String(value || '')
    .normalize('NFKD').toLowerCase()
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’‘'"`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim();
  const esc = value => String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
  const credit = value => Number(value || 0).toLocaleString('en-US', {
    maximumFractionDigits: 2
  }) + 'cr';
  function render(root, options = {}) {
    if (!root) throw new Error('Purchase Board root is unavailable.');
    if (root.dataset.rendered === 'true') return;
    const api = String(options.api || '').trim();
    const sessionKey = String(options.sessionKey || DEFAULT_SESSION_KEY);
    const expiryKey = String(options.sessionExpiryKey || DEFAULT_EXPIRY_KEY);
    if (!api) throw new Error('Purchase Board API endpoint is unavailable.');
    let characters = [...STATIC_CHARACTERS, 'GSC'];
    let selectedCharacter = '';
    let sessionToken = '';
    let sessionExpiry = 0;
    let finance = null;
    let items = [];
    let selectedCategory = 'ALL';
    let showSpecialRequests = false;
    let searchText = '';
    let busy = false;
    let currentItem = null;
    let liveBundle = null;
    let cachedBundle = null;
    let bundlePromise = null;
    let catalogLive = false;
    root.innerHTML = `
      <div class="purchases-heading">
        <h1>Purchase Board</h1>
        <p class="purchases-sub">Hub marketplace inventory, qualification-gated access, and recovery-debt financing.</p>
      </div>
      <section class="purchase-panel" aria-labelledby="purchaseCharacterTitle">
        <div class="purchase-section-head">
          <div>
            <div class="purchase-section-kicker">STEP 1</div>
            <h2 id="purchaseCharacterTitle">Select buyer</h2>
          </div>
        </div>
        <div class="purchase-character-controls" data-purchase-characters></div>
      </section>
      <section class="purchase-panel purchase-auth-panel" data-purchase-auth hidden aria-labelledby="purchaseAuthTitle">
        <div class="purchase-section-kicker">BOARD ACCESS</div>
        <h2 id="purchaseAuthTitle">Authenticate</h2>
        <p>Use the normal Mission Board access code.</p>
        <form class="purchase-auth-form" data-purchase-auth-form>
          <label>
            <span>BOARD PIN</span>
            <input type="password" inputmode="numeric" autocomplete="off" data-purchase-pin aria-label="Board PIN">
          </label>
          <button type="submit" class="purchase-action-btn" data-purchase-auth-button>UNLOCK CATALOG</button>
        </form>
        <div class="purchase-inline-status" data-purchase-auth-status></div>
      </section>
      <section class="purchase-market" data-purchase-market hidden>
        <div class="purchase-market-head">
          <div>
            <div class="purchase-section-kicker">CURRENT BUYER / RECIPIENT</div>
            <h2 data-purchase-who>—</h2>
          </div>
          <div class="purchase-market-actions">
            <button type="button" class="purchase-quiet-btn" data-purchase-switch>SWITCH PC</button>
            <button type="button" class="purchase-quiet-btn" data-purchase-refresh>REFRESH CATALOG</button>
          </div>
        </div>
        <div class="purchase-finance-grid" data-purchase-finance></div>
        <div class="purchase-toolbar">
          <label class="purchase-search">
            <span>SEARCH</span>
            <input type="search" data-purchase-search placeholder="Item, provider, or function">
          </label>
          <div class="purchase-count" data-purchase-count>—</div>
        </div>
        <div class="purchase-special-filter">
          <label class="purchase-special-toggle">
            <input type="checkbox" data-purchase-special-toggle aria-label="Show only unavailable items and special requests">
            <span class="purchase-special-label">SPECIAL REQUEST</span>
            <span class="purchase-special-state" data-purchase-special-state>OFF</span>
          </label>
          <p>OFF: only items this buyer can purchase now, subject to live balance and authorization checks. ON: only items requiring Special Request, including restricted access, financing blocks, appointment-only services and Warden-pending items. The two views do not overlap.</p>
        </div>
        <div class="purchase-categories" data-purchase-categories aria-label="Purchase categories"></div>
        <aside class="purchase-pharma-rules" data-purchase-pharma-rules hidden aria-label="Recovery pharmaceutical rules"></aside>
        <div class="purchase-items" data-purchase-items></div>
      </section>
      <div class="purchase-page-status" data-purchase-status>SELECT A PC</div>
      <div class="purchase-modal" data-purchase-modal hidden aria-hidden="true">
        <div class="purchase-modal-card" role="dialog" aria-modal="true" aria-labelledby="purchaseModalTitle">
          <h2 id="purchaseModalTitle" data-purchase-modal-title>Confirm Purchase</h2>
          <div data-purchase-modal-body></div>
          <div class="purchase-modal-actions">
            <button type="button" class="purchase-quiet-btn" data-purchase-cancel>CANCEL</button>
            <button type="button" class="purchase-action-btn" data-purchase-confirm>CONFIRM PURCHASE</button>
          </div>
        </div>
      </div>
    `;
    const el = selector => root.querySelector(selector);
    const characterControls = el('[data-purchase-characters]');
    const authPanel = el('[data-purchase-auth]');
    const authForm = el('[data-purchase-auth-form]');
    const pinInput = el('[data-purchase-pin]');
    const authButton = el('[data-purchase-auth-button]');
    const authStatus = el('[data-purchase-auth-status]');
    const market = el('[data-purchase-market]');
    const who = el('[data-purchase-who]');
    const financeRoot = el('[data-purchase-finance]');
    const search = el('[data-purchase-search]');
    const count = el('[data-purchase-count]');
    const categories = el('[data-purchase-categories]');
    const specialToggle = el('[data-purchase-special-toggle]');
    const specialState = el('[data-purchase-special-state]');
    const itemRoot = el('[data-purchase-items]');
    const pharmaRules = el('[data-purchase-pharma-rules]');
    pharmaRules.innerHTML = '<details><summary>Recovery aid rules &amp; dependence</summary><ul>' + pharma.rules.map(rule => '<li>' + esc(rule) + '</li>').join('') + '</ul></details>';
    const switchButton = el('[data-purchase-switch]');
    const refreshButton = el('[data-purchase-refresh]');
    const pageStatus = el('[data-purchase-status]');
    const modal = el('[data-purchase-modal]');
    const modalTitle = el('[data-purchase-modal-title]');
    const modalBody = el('[data-purchase-modal-body]');
    const cancelButton = el('[data-purchase-cancel]');
    const confirmButton = el('[data-purchase-confirm]');
    function setStatus(message, state = '') {
      pageStatus.textContent = String(message || '');
      pageStatus.dataset.state = state;
    }
    function setBusy(value) {
      busy = Boolean(value);
      authButton.disabled = busy;
      refreshButton.disabled = busy;
      switchButton.disabled = busy;
      specialToggle.disabled = busy;
      cancelButton.disabled = busy;
      confirmButton.disabled = busy || !currentItem || !catalogLive;
      root.querySelectorAll('[data-purchase-character], [data-purchase-buy], [data-purchase-category]').forEach(button => {
        button.disabled = busy || button.dataset.locked === 'true';
      });
    }
    function noteTransport(label) {
      root.dataset.transport = String(label || '').toLowerCase().replace(/\s+/g, '-');
    }
    function clearSession() {
      sessionToken = '';
      sessionExpiry = 0;
      liveBundle = null;
      bundlePromise = null;
      catalogLive = false;
      try {
        localStorage.removeItem(sessionKey);
        localStorage.removeItem(expiryKey);
      } catch (_) {}
    }
    function loadSession() {
      try {
        const token = String(localStorage.getItem(sessionKey) || '').trim();
        const expiry = Number(localStorage.getItem(expiryKey) || 0);
        if (token && expiry > Date.now() + 5000) {
          sessionToken = token;
          sessionExpiry = expiry;
          return true;
        }
      } catch (_) {}
      clearSession();
      return false;
    }
    function saveSession(payload) {
      const token = String(payload?.sessionToken || '').trim();
      const expiry = Number(payload?.expiresAtMs || 0);
      if (!token || !expiry) return false;
      sessionToken = token;
      sessionExpiry = expiry;
      try {
        localStorage.setItem(sessionKey, token);
        localStorage.setItem(expiryKey, String(expiry));
      } catch (_) {}
      return true;
    }
    function normalizeBundle(payload) {
      if (!payload || payload.ok !== true || !payload.catalogs || typeof payload.catalogs !== 'object') return null;
      const names = Array.isArray(payload.characters)
        ? payload.characters.map(value => String(value || '').trim()).filter(Boolean)
        : Object.keys(payload.catalogs).map(value => String(value || '').trim()).filter(Boolean);
      if (!names.length) return null;
      const catalogs = {};
      names.forEach(name => {
        const source = payload.catalogs[name];
        if (!source || typeof source !== 'object') return;
        catalogs[name === 'JSCTWJC' ? 'GSC' : name] = {
          finance: source.finance || null,
          items: Array.isArray(source.items) ? source.items : []
        };
      });
      if (!Object.keys(catalogs).length) return null;
      return {
        ok: true,
        characters: [...new Set(names.map(name => name === 'JSCTWJC' ? 'GSC' : name))],
        principalCap: Number(payload.principalCap || 0),
        catalogs
      };
    }
    function readBundleCache() {
      try {
        return normalizeBundle(JSON.parse(localStorage.getItem(BUNDLE_CACHE_KEY) || 'null'));
      } catch (_) {
        return null;
      }
    }
    function saveBundleCache(bundle) {
      const normalized = normalizeBundle(bundle);
      if (!normalized) return;
      try { localStorage.setItem(BUNDLE_CACHE_KEY, JSON.stringify(normalized)); } catch (_) {}
    }
    function postRequest(action, params = {}, timeoutMs = 18000) {
      return new Promise((resolve, reject) => {
        const requestId = `purchase-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        const frame = document.createElement('iframe');
        const form = document.createElement('form');
        const frameName = `purchasePost_${requestId.replace(/[^A-Za-z0-9_]/g, '_')}`;
        let settled = false;
        let timer = null;
        frame.name = frameName;
        frame.hidden = true;
        frame.setAttribute('aria-hidden', 'true');
        form.method = 'POST';
        form.action = api;
        form.target = frameName;
        form.hidden = true;
        Object.entries({ ...params, action, requestId }).forEach(([name, value]) => {
          if (value === undefined || value === null) return;
          const input = document.createElement('input');
          input.type = 'hidden';
          input.name = name;
          input.value = String(value);
          form.appendChild(input);
        });
        const cleanup = () => {
          window.removeEventListener('message', onMessage);
          if (timer) clearTimeout(timer);
          form.remove();
          setTimeout(() => frame.remove(), 0);
        };
        const finish = (fn, value) => {
          if (settled) return;
          settled = true;
          cleanup();
          fn(value);
        };
        function onMessage(event) {
          const data = event?.data;
          if (!data || data.source !== POST_SOURCE || data.requestId !== requestId) return;
          finish(resolve, data.payload || {});
        }
        window.addEventListener('message', onMessage);
        document.body.appendChild(frame);
        document.body.appendChild(form);
        timer = setTimeout(() => finish(reject, new Error('Purchase service timed out.')), timeoutMs);
        try { form.submit(); } catch (error) { finish(reject, error); }
      });
    }
    function jsonpRequest(action, params = {}, timeoutMs = 15000) {
      return new Promise((resolve, reject) => {
        const callback = `__hubPurchase_${Date.now()}_${Math.random().toString(36).slice(2)}`;
        const script = document.createElement('script');
        let settled = false;
        let timer = null;
        const cleanup = () => {
          if (timer) clearTimeout(timer);
          script.remove();
          try { delete window[callback]; } catch (_) { window[callback] = undefined; }
        };
        const finish = (fn, value) => {
          if (settled) return;
          settled = true;
          cleanup();
          fn(value);
        };
        window[callback] = payload => finish(resolve, payload || {});
        const queryParams = new URLSearchParams({
          ...Object.fromEntries(Object.entries(params).map(([key, value]) => [key, String(value)])),
          action,
          callback,
          ts: String(Date.now())
        });
        script.src = `${api}?${queryParams}`;
        script.referrerPolicy = 'no-referrer';
        script.onerror = () => finish(reject, new Error('Purchase service unavailable.'));
        document.body.appendChild(script);
        timer = setTimeout(() => finish(reject, new Error('Purchase service timed out.')), timeoutMs);
      });
    }
    async function request(action, params = {}) {
      const legacyAction = action === 'purchaseauthenticate' ? 'authenticate' : action;
      try {
        const payload = await postRequest(action, params);
        const unsupported = payload?.ok === false && /unknown submission-service action/i.test(String(payload?.error || ''));
        if (!unsupported) {
          noteTransport('POST COMPATIBILITY');
          return payload;
        }
      } catch (_) {}
      const payload = await jsonpRequest(legacyAction, params);
      noteTransport('LEGACY JSONP');
      return payload;
    }
    const isAuthFailure = payload => /board authentication required|invalid board access code|session|authentication/i.test(String(payload?.error || payload?.message || ''));
    function renderCharacters() {
      characterControls.innerHTML = [...new Set([...characters, 'GSC'])].map(name => `
        <button type="button"
          class="purchase-character-btn${selectedCharacter === name ? ' active' : ''}"
          data-purchase-character="${esc(name)}"
          aria-pressed="${selectedCharacter === name ? 'true' : 'false'}">
          ${esc(name).toUpperCase()}
        </button>
      `).join('') || '<div class="purchase-empty">No current PCs are available.</div>';
      characterControls.querySelectorAll('[data-purchase-character]').forEach(button => {
        button.addEventListener('click', () => selectCharacter(button.dataset.purchaseCharacter || ''));
      });
    }
    function renderFinance() {
      if (!finance) {
        financeRoot.innerHTML = '';
        return;
      }
      const cells = selectedCharacter === 'GSC' ? [
        ['BUSINESS CASH', finance.personalBalance], ['BUSINESS CREDIT USED', finance.principalBalance],
        ['BUSINESS CREDIT AVAILABLE', finance.financingAvailable], ['BUSINESS CREDIT LIMIT', finance.principalCap]
      ] : [
        ['PERSONAL BALANCE', finance.personalBalance], ['PRINCIPAL', finance.principalBalance],
        ['FINANCING AVAILABLE', finance.financingAvailable], ['PRINCIPAL CAP', finance.principalCap]
      ];
      financeRoot.innerHTML = cells.map(([label, value]) => `
        <div class="purchase-finance-cell">
          <span>${esc(label)}</span>
          <strong>${esc(credit(value))}</strong>
        </div>
      `).join('');
    }
    function isInstitutionalIssue(item) {
      // Institutional issue is not personal retail, even if access flags are stale.
      return /institutional issue only|institutional-only|no personal purchase|no standard retail/i.test(
        [item?.minimumAccess, item?.mechanics, item?.stockRoute].join(' ')
      );
    }
    function isSpecialRequest(item) {
      // The selected PC's live access and available financing both determine
      // whether an item is directly purchasable. No source preview is checkout-eligible.
      if (item?.sourceStatus === 'unapproved' || item?.requestOnly || item?.serviceOnly) return true;
      if (item?.canPurchase !== true) return true;
      if (!Number.isInteger(Number(item.catalogRow)) || Number(item.catalogRow) < 2) return true;
      return !affordability(item).ok;
    }
    function inSelectedMode(item) {
      if (showSpecialRequests) return isSpecialRequest(item);
      // Default and Special Request are an exclusive partition of live item eligibility.
      // Never show blocked or source-only entries in the default purchase list.
      return !isSpecialRequest(item);
    }
    function previewSourceItem(source) {
      const referenceOnly = Boolean(source.referenceOnly);
      const label = String(source.source || 'Source supplement');
      const group = String(source.group || 'Equipment');
      return {
        item: String(source.item || ''),
        category: group,
        sourceCategory: group,
        sourceLabel: label,
        candidateId: String(source.id || ''),
        price: 0,
        priceLabel: String(source.sourcePrice || 'Price not established'),
        provider: 'Warden review required',
        mechanics: group + ' // ' + label + '. ' +
          (referenceOnly ? 'This is a source reference, not an established retail offer. ' : '') +
          'Final mechanics, price, legal access and availability require Warden approval.',
        minimumAccess: referenceOnly
          ? 'Source reference only; no retail offer'
          : 'Not approved for the Hub market',
        progressStanding: '',
        canPurchase: false,
        sourceStatus: 'unapproved',
        requestOnly: true,
        referenceOnly,
        catalogRow: null
      };
    }
    function categoryList() {
      // Each mode has its own category choices; the toggle is the mode selector.
      const unique = new Set(items.filter(inSelectedMode)
        .map(item => String(item.category || '').trim()).filter(Boolean));
      return ['ALL', ...Array.from(unique).sort((a, b) => a.localeCompare(b))];
    }
    function renderCategories() {
      categories.innerHTML = categoryList().map(category => `
        <button type="button"
          class="purchase-category-btn${selectedCategory === category ? ' active' : ''}"
          data-purchase-category="${esc(category)}">${esc(category)}</button>
      `).join('');
      categories.querySelectorAll('[data-purchase-category]').forEach(button => {
        button.addEventListener('click', () => {
          if (busy) return;
          selectedCategory = button.dataset.purchaseCategory || 'ALL';
          renderCategories();
          renderItems();
        });
      });
    }
    function filteredItems() {
      const needle = String(searchText || '').trim().toLowerCase();
      return items.filter(item => {
        if (!inSelectedMode(item)) return false;
        if (selectedCategory !== 'ALL' && String(item.category || '') !== selectedCategory) return false;
        if (!needle) return true;
        return [item.item, item.category, item.provider, item.mechanics, item.minimumAccess,
          item.progressStanding, item.sourceLabel, item.sourceCategory, item.candidateId]
          .join(' ')
          .toLowerCase()
          .includes(needle);
      }).sort((a, b) => String(a.item || '').localeCompare(String(b.item || '')));
    }
    function affordability(item) {
      if (isInstitutionalIssue(item)) return { ok:false, locked:true, label:'INSTITUTIONAL ISSUE ONLY — NO PERSONAL CHECKOUT', shortfall:0 };
      if (!item?.canPurchase) return { ok:false, locked:true, label:'ACCESS NOT YET RECOGNIZED', shortfall:0 };
      if (!Number.isFinite(Number(item?.price)) || Number(item.price) <= 0) return { ok:false, locked:true, label:'FINAL PRICE / COMPATIBILITY REVIEW REQUIRED', shortfall:0 };
      const cash = Number(finance?.personalBalance || 0);
      const room = Number(finance?.financingAvailable || 0);
      const price = Number(item?.price || 0);
      const shortfall = Math.max(0, Math.round((price - cash) * 100) / 100);
      if (shortfall <= 0.005) return { ok:true, label:'BALANCE // SUFFICIENT', shortfall:0 };
      if (shortfall > room + 0.005) return { ok:false, label:`FINANCE BLOCK // ${credit(shortfall)} SHORTFALL EXCEEDS AVAILABLE ROOM`, shortfall };
      return { ok:true, finance:true, label:`FINANCING REQUIRES CONFIRMATION // ${credit(shortfall)} SHORTFALL`, shortfall };
    }
    function badge(item) {
      if (item.sourceStatus === 'unapproved') return '<span class="purchase-badge progress">WARDEN REVIEW REQUIRED</span>';
      if (isInstitutionalIssue(item)) return '<span class="purchase-badge progress">INSTITUTIONAL ISSUE ONLY</span>';
      if (!item.canPurchase) return '<span class="purchase-badge progress">ACCESS REQUIRED</span>';
      if (!affordability(item).ok) return '<span class="purchase-badge progress">FINANCING UNAVAILABLE</span>';
      if (item.restricted) return '<span class="purchase-badge restricted">RESTRICTED // CLEARED</span>';
      return '<span class="purchase-badge">AVAILABLE</span>';
    }
    function renderItems() {
      const visible = filteredItems();
      pharmaRules.hidden = !visible.some(item => item.category === pharma.category);
      const modeCount = items.filter(inSelectedMode).length;
      count.textContent = `${visible.length} OF ${modeCount} ${showSpecialRequests ? 'SPECIAL REQUEST' : 'PURCHASABLE'} ITEMS`;
      if (!visible.length) {
        itemRoot.innerHTML = '<div class="purchase-empty">No items match the current filter.</div>';
        return;
      }
      itemRoot.innerHTML = visible.map(item => {
        const sourceOnly = item.sourceStatus === 'unapproved';
        const progress = (!item.canPurchase || isInstitutionalIssue(item)) && !item.serviceOnly;
        const accessBlock = !sourceOnly && (item.minimumAccess || item.progressStanding) ? `
          <div class="purchase-access-block">
            ${item.progressStanding ? `<div><span>QUALIFICATION ROUTE</span><strong>${esc(item.progressStanding)}</strong></div>` : ''}
            ${item.minimumAccess ? `<div><span>${progress ? 'REQUIRED ACCESS' : 'ACCESS REQUIREMENT'}</span><strong>${esc(item.minimumAccess)}</strong></div>` : ''}
          </div>` : '';
        const funding = item.serviceOnly || sourceOnly ? { label:'' } : affordability(item);
        const providerLabel = sourceOnly ? 'SOURCE // ' + item.sourceLabel :
          'PROVIDER // ' + (item.provider || 'Hub merchant');
        const button = sourceOnly
          ? '<div class="purchase-request-note">SPECIAL REQUEST — discuss with the Warden. No direct checkout or guaranteed availability.</div>'
          : item.serviceOnly
          ? '<div class="purchase-clinic-note">CLINIC APPOINTMENT — arrange with Saint Orra. Medication and supervised care included.</div>'
          : !catalogLive
          ? '<button type="button" class="purchase-disabled-btn" data-locked="true" disabled>REFRESHING…</button>'
          : progress || funding.locked
            ? '<button type="button" class="purchase-disabled-btn" data-locked="true" disabled>LOCKED</button>'
            : funding.ok
              ? `<button type="button" class="purchase-buy-btn" data-purchase-buy="${Number(item.catalogRow)}">BUY</button>`
              : '<button type="button" class="purchase-disabled-btn" data-locked="true" disabled>FINANCE BLOCK</button>';
        return `
          <article class="purchase-item${showSpecialRequests ? ' special-request' : ''}${progress ? ' progress' : ''}${item.restricted ? ' restricted' : ''}">
            <div class="purchase-item-top">
              <div>
                <div class="purchase-item-category">${esc(item.category)}</div>
                <h3>${esc(item.item)}</h3>
              </div>
              <div class="purchase-price">${sourceOnly ? '<span class="purchase-price-kicker">REFERENCE PRICE / NOT A MARKET QUOTE</span>' : ''}${esc(item.priceLabel || credit(item.price))}</div>
            </div>
            <div class="purchase-item-badges">${item.serviceOnly ? '<span class="purchase-badge">CLINIC CARE</span>' : badge(item)}</div>
            <div class="purchase-section-kicker">STATS &amp; USE</div>
            <p class="purchase-mechanics">${esc(item.mechanics || 'No player-facing mechanics published.')}</p>
            <div class="purchase-provider">${esc(providerLabel)}</div>
            ${accessBlock}
            ${funding.label ? `<div class="purchase-finance-note${funding.ok ? '' : ' blocked'}">${esc(funding.label)}</div>` : ''}
            ${button}
          </article>`;
      }).join('');
      itemRoot.querySelectorAll('[data-purchase-buy]').forEach(button => {
        button.addEventListener('click', () => openPurchase(Number(button.dataset.purchaseBuy)));
      });
    }
    function showAuth(message = '') {
      authPanel.hidden = false;
      market.hidden = true;
      authStatus.textContent = message;
      if (!busy) setTimeout(() => pinInput.focus(), 0);
    }
    function showMarket() {
      authPanel.hidden = true;
      market.hidden = false;
      who.textContent = selectedCharacter || '—';
      renderFinance();
      renderCategories();
      renderItems();
    }
    function closeModal(force = false) {
      if (busy && !force) return;
      currentItem = null;
      modal.hidden = true;
      modal.setAttribute('aria-hidden', 'true');
      modalBody.innerHTML = '';
      setBusy(busy);
    }
    function summaryRow(label, value) {
      return `<div class="purchase-summary-row"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`;
    }
    function openPurchase(rowNumber) {
      if (busy || !catalogLive) return;
      const item = items.find(candidate => Number(candidate.catalogRow) === Number(rowNumber));
      if (!item || isSpecialRequest(item) || showSpecialRequests ||
          !Number.isInteger(Number(item.catalogRow)) ||
          Number(item.catalogRow) <= 1) return;
      const funding = affordability(item);
      currentItem = item;
      if (selectedCharacter === 'GSC') {
        modalTitle.textContent = 'Request business purchase';
        modalBody.innerHTML = '<div class="purchase-summary">' +
          summaryRow('Buyer / Recipient', 'GSC') + summaryRow('Item', item.item) +
          summaryRow('Price', item.priceLabel || credit(item.price)) +
          summaryRow('Business cash', credit(finance?.personalBalance)) +
          summaryRow('Credit required', credit(funding.shortfall || 0)) + '</div>' +
          '<div class="purchase-modal-warning">This submits a request for Warden approval. Payment and equipment are recorded only after approval and successful processing.</div>';
        confirmButton.disabled = !funding.ok;
        confirmButton.textContent = 'SUBMIT REQUEST';
        modal.hidden = false;
        modal.setAttribute('aria-hidden', 'false');
        return;
      }
      modalTitle.textContent = 'Confirm Purchase';
      const personal = Number(finance?.personalBalance || 0);
      const principal = Number(finance?.principalBalance || 0);
      const shortfall = funding.shortfall || 0;
      let body = '<div class="purchase-summary">';
      body += summaryRow('Buyer / Recipient', selectedCharacter);
      body += summaryRow('Item', item.item);
      body += summaryRow('Details', item.mechanics || '—');
      body += summaryRow('Price', item.priceLabel || credit(item.price));
      body += summaryRow('Personal Balance', credit(personal));
      if (shortfall > 0.005) {
        body += summaryRow('Personal Balance Applied', credit(personal));
        body += summaryRow('Financed', credit(shortfall));
        body += summaryRow('Principal After Purchase', credit(principal + shortfall));
        body += summaryRow('Principal Limit', credit(finance?.principalCap));
      } else {
        body += summaryRow('Payment', 'Personal Balance');
      }
      body += '</div>';
      if (shortfall > 0.005 && funding.ok) {
        body += `<div class="purchase-modal-warning">This purchase requires financing. Confirming adds <strong>${esc(credit(shortfall))}</strong> to ${esc(selectedCharacter)}'s principal.</div>`;
      }
      if (!funding.ok) {
        body += `<div class="purchase-modal-error">This purchase cannot be financed without exceeding the ${esc(credit(finance?.principalCap))} principal limit.</div>`;
      }
      modalBody.innerHTML = body;
      confirmButton.disabled = !funding.ok;
      confirmButton.textContent = shortfall > 0.005 ? 'CONFIRM & FINANCE' : 'CONFIRM PURCHASE';
      modal.hidden = false;
      modal.setAttribute('aria-hidden', 'false');
    }
    function applyCatalog(character, bundle, live) {
      const source = bundle?.catalogs?.[character];
      if (!source) return false;
      finance = source.finance || null;
      const retailItems = Array.isArray(source.items) ? source.items : [];
      const names = new Set(retailItems.map(item => normalizedItemName(item.item)));
      const clinicItems = pharma.serviceListings.filter(item => !names.has(normalizedItemName(item.item)));
      clinicItems.forEach(item => names.add(normalizedItemName(item.item)));
      const previews = SPECIAL_REQUEST_ITEMS.filter(source => {
        const key = normalizedItemName(source.item);
        if (!key || names.has(key)) return false;
        names.add(key);
        return true;
      }).map(previewSourceItem);
      items = [...retailItems, ...clinicItems, ...previews];
      catalogLive = Boolean(live);
      selectedCategory = 'ALL';
      searchText = '';
      search.value = '';
      showMarket();
      const buyable = items.filter(item => !isSpecialRequest(item)).length;
      const advertised = items.filter(item => item.sourceStatus !== 'unapproved' && Number.isInteger(Number(item.catalogRow)) && Number(item.catalogRow) >= 2).length;
      const progress = items.filter(item => item.accessState === 'restricted_in_progress').length;
      if (catalogLive) {
        setStatus(`${advertised} APPROVED CATALOG LISTINGS // ${buyable} CHECKOUT-ELIGIBLE${progress ? ` // ${progress} ACCESS PATH${progress === 1 ? '' : 'S'} IN PROGRESS` : ''} FOR ${character.toUpperCase()}`, 'ok');
      } else {
        setStatus(`${character.toUpperCase()} // CACHED CATALOG // REFRESHING LIVE BALANCES & ACCESS`, 'warn');
      }
      return true;
    }
    async function loadBundleLive(force = false) {
      if (!sessionToken || sessionExpiry <= Date.now() + 5000) throw new Error('Board authentication required.');
      if (liveBundle && !force) return liveBundle;
      if (bundlePromise && !force) return bundlePromise;
      bundlePromise = (async () => {
        let payload = null;
        try {
          payload = await postRequest('purchasebundle', { session: sessionToken }, 30000);
          const unsupported = payload?.ok === false && /unknown submission-service action/i.test(String(payload?.error || ''));
          if (unsupported) payload = null;
          else noteTransport('POST COMPATIBILITY');
        } catch (_) {
          payload = null;
        }
        if (!payload) {
          const fallbackCharacters = (characters.length ? characters : [...STATIC_CHARACTERS]).filter(name => name !== 'GSC');
          const entries = await Promise.all(fallbackCharacters.map(async character => {
            const single = await request('purchasecatalog', { session: sessionToken, character });
            if (!single || single.ok !== true) throw new Error(single?.error || `Purchase catalog unavailable for ${character}.`);
            return [character, { finance: single.finance || null, items: Array.isArray(single.items) ? single.items : [] }];
          }));
          payload = {
            ok: true,
            characters: fallbackCharacters,
            catalogs: Object.fromEntries(entries)
          };
        }
        if (!payload || payload.ok !== true) {
          if (isAuthFailure(payload)) throw new Error(payload?.error || payload?.message || 'Board authentication required.');
          throw new Error(payload?.error || 'Purchase catalog preload unavailable.');
        }
        const normalized = normalizeBundle(payload);
        if (!normalized) throw new Error('Purchase catalog preload returned incomplete data.');
        liveBundle = normalized;
        characters = normalized.characters.length ? normalized.characters : characters;
        renderCharacters();
        saveBundleCache(normalized);
        return normalized;
      })();
      try {
        return await bundlePromise;
      } finally {
        bundlePromise = null;
      }
    }
    async function commitPurchase() {
      if (!currentItem || busy || !catalogLive || isSpecialRequest(currentItem) ||
          showSpecialRequests) return;
      if (!sessionToken || sessionExpiry <= Date.now() + 5000) {
        clearSession();
        closeModal(true);
        showAuth('Session expired. Re-enter the Board PIN.');
        setStatus('BOARD ACCESS REQUIRED', 'error');
        return;
      }
      const item = currentItem;
      const funding = affordability(item);
      if (!funding.ok) return;
      setBusy(true);
      confirmButton.textContent = 'PROCESSING…';
      try {
        let requestId = '';
        const requestKey = 'mothership_business_request_' + String(item.catalogRow);
        if (selectedCharacter === 'GSC') {
          requestId = localStorage.getItem(requestKey) || '';
          if (!requestId) {
            const bytes = new Uint8Array(16);
            crypto.getRandomValues(bytes);
            requestId = 'BP-' + Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
            localStorage.setItem(requestKey, requestId);
          }
        }
        const payload = await request('purchasecommit', {
          requestId: requestId,
          session: sessionToken,
          character: selectedCharacter === 'GSC' ? 'JSCTWJC' : selectedCharacter,
          catalogRow: item.catalogRow,
          financeConfirmed: funding.shortfall > 0.005 ? 'true' : 'false'
        });
        if (!payload || payload.ok !== true) {
          if (isAuthFailure(payload)) {
            clearSession();
            closeModal(true);
            showAuth('Session expired. Re-enter the Board PIN.');
            setStatus('BOARD ACCESS REQUIRED', 'error');
            return;
          }
          if (payload?.requiresFinancing) {
            finance = payload.finance || finance;
            renderFinance();
            closeModal(true);
            openPurchase(item.catalogRow);
            return;
          }
          throw new Error(payload?.error || payload?.message || 'Purchase could not be completed.');
        }
        if (selectedCharacter === 'GSC' && payload.queued === true) {
          localStorage.removeItem('mothership_business_request_' + String(item.catalogRow));
          closeModal(true);
          setStatus(payload.message || 'REQUEST SUBMITTED FOR WARDEN APPROVAL', 'ok');
          return;
        }
        finance = payload.finance || finance;
        if (liveBundle?.catalogs?.[selectedCharacter]) {
          liveBundle.catalogs[selectedCharacter].finance = finance;
          saveBundleCache(liveBundle);
        }
        renderFinance();
        closeModal(true);
        renderCategories();
        renderItems();
        setStatus(`${String(item.item || '').toUpperCase()} PURCHASED FOR ${selectedCharacter.toUpperCase()} // ${payload.receipt || 'RECORDED'}`, 'ok');
      } catch (error) {
        modalBody.insertAdjacentHTML('beforeend', `<div class="purchase-modal-error">${esc(String(error?.message || error || 'Purchase could not be completed.'))}</div>`);
      } finally {
        setBusy(false);
        if (!modal.hidden && currentItem) {
          const updatedFunding = affordability(currentItem);
          confirmButton.disabled = !updatedFunding.ok || !catalogLive;
          confirmButton.textContent = selectedCharacter === 'GSC' ? 'SUBMIT REQUEST' : (updatedFunding.shortfall > 0.005 ? 'CONFIRM & FINANCE' : 'CONFIRM PURCHASE');
        }
      }
    }
    async function showSelectedCatalog(force = false) {
      if (!selectedCharacter) {
        setStatus('SELECT A PC BEFORE SHOPPING');
        return;
      }
      if (!sessionToken || sessionExpiry <= Date.now() + 5000) {
        clearSession();
        showAuth('Board authentication is required before inventory is shown.');
        setStatus('BOARD ACCESS REQUIRED');
        return;
      }
      if (!force && liveBundle && applyCatalog(selectedCharacter, liveBundle, true)) return;
      if (!force && cachedBundle) applyCatalog(selectedCharacter, cachedBundle, false);
      if (!cachedBundle?.catalogs?.[selectedCharacter]) {
        market.hidden = true;
        setStatus(`PRELOADING ${selectedCharacter.toUpperCase()} CATALOG…`);
      }
      try {
        const bundle = await loadBundleLive(force);
        if (selectedCharacter && bundle.catalogs?.[selectedCharacter]) applyCatalog(selectedCharacter, bundle, true);
        else if (selectedCharacter === 'GSC') setStatus('BUSINESS CATALOG UNAVAILABLE — BACKEND UPDATE REQUIRED', 'error');
      } catch (error) {
        if (isAuthFailure({ error: error?.message })) {
          clearSession();
          showAuth('Session expired. Re-enter the Board PIN.');
          setStatus('BOARD ACCESS REQUIRED', 'error');
          return;
        }
        if (!market.hidden && !catalogLive) {
          setStatus(`${selectedCharacter.toUpperCase()} // CACHED CATALOG // LIVE REFRESH UNAVAILABLE`, 'warn');
        } else {
          setStatus(String(error?.message || error || 'Purchase catalog unavailable.'), 'error');
        }
      }
    }
    async function selectCharacter(name) {
      if (busy) return;
      selectedCharacter = String(name || '').trim();
      finance = null;
      items = [];
      catalogLive = false;
      selectedCategory = 'ALL';
      searchText = '';
      renderCharacters();
      market.hidden = true;
      closeModal(true);
      if (!selectedCharacter) {
        authPanel.hidden = true;
        setStatus(sessionToken ? 'SELECT A PC // CATALOGS PRELOADING IN BACKGROUND' : 'SELECT A PC');
        return;
      }
      if (loadSession()) {
        await showSelectedCatalog(false);
      } else {
        showAuth('Board authentication is required before inventory is shown.');
        setStatus(`${selectedCharacter.toUpperCase()} SELECTED // BOARD ACCESS REQUIRED`);
      }
    }
    async function authenticate(event) {
      event.preventDefault();
      if (busy || !selectedCharacter) return;
      const pin = String(pinInput.value || '').trim();
      if (!pin) {
        authStatus.textContent = 'Enter the Board PIN.';
        return;
      }
      setBusy(true);
      authStatus.textContent = 'AUTHENTICATING…';
      try {
        const payload = await request('purchaseauthenticate', { pin });
        if (!payload || payload.ok !== true || !payload.authenticated || !saveSession(payload)) {
          throw new Error(payload?.error || payload?.message || 'Board authentication failed.');
        }
        pinInput.value = '';
        authStatus.textContent = 'BOARD ACCESS // AUTHENTICATED';
        cachedBundle = readBundleCache();
        await showSelectedCatalog(true);
      } catch (error) {
        authStatus.textContent = String(error?.message || error || 'Board authentication failed.');
        setStatus('BOARD AUTHENTICATION FAILED', 'error');
      } finally {
        setBusy(false);
      }
    }
    specialToggle.addEventListener('change', () => {
      showSpecialRequests = specialToggle.checked;
      specialState.textContent = showSpecialRequests ? 'ON' : 'OFF';
      // Categories are scoped to the active mode; avoid stale category filters.
      selectedCategory = 'ALL';
      renderCategories();
      renderItems();
    });
    search.addEventListener('input', () => {
      searchText = search.value || '';
      renderItems();
    });
    refreshButton.addEventListener('click', async () => {
      if (busy || !selectedCharacter) return;
      setBusy(true);
      try {
        setStatus(`REFRESHING ${selectedCharacter.toUpperCase()} CATALOG…`);
        await showSelectedCatalog(true);
      } finally {
        setBusy(false);
      }
    });
    switchButton.addEventListener('click', () => {
      if (!busy) selectCharacter('');
    });
    authForm.addEventListener('submit', authenticate);
    cancelButton.addEventListener('click', () => closeModal());
    confirmButton.addEventListener('click', commitPurchase);
    modal.addEventListener('click', event => {
      if (event.target === modal) closeModal();
    });
    root.dataset.rendered = 'true';
    renderCharacters();
    const hasSession = loadSession();
    if (hasSession) {
      cachedBundle = readBundleCache();
      setStatus('SELECT A PC // PRELOADING CATALOGS IN BACKGROUND');
      loadBundleLive(false).then(bundle => {
        if (selectedCharacter && bundle.catalogs?.[selectedCharacter]) applyCatalog(selectedCharacter, bundle, true);
        else if (!selectedCharacter) setStatus('SELECT A PC // CATALOGS READY', 'ok');
      }).catch(error => {
        if (!selectedCharacter) setStatus('SELECT A PC // LIVE PRELOAD UNAVAILABLE', 'warn');
        if (isAuthFailure({ error: error?.message })) clearSession();
      });
    } else {
      setStatus('SELECT A PC');
    }
  }
  window.HubPurchasesContent = Object.freeze({ build: BUILD, render });
})();
