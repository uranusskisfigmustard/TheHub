(() => {
  'use strict';
  // Shared contract service transport. The historical HubWardenApi name remains
  // an alias for the Warden patch stack and existing read-only pages.
  const BUILD = '20261220-api-hardening-1';
  const API = 'https://script.google.com/macros/s/AKfycbzeW8vTooOCNEBia3_EMQ10r7BcbakXIwCD4ZaEOUEBOdCXl09tRHj76oxcUcsOKQK0/exec';
  const POST_MESSAGE_SOURCE = 'mothership-contract-service-post';
  const READ_ACTIONS = new Set([
    'authenticate','purchaseauthenticate','wardenauth','jobsfeed','classifiedsfeed',
    'contractfeed','portfolio','statements','setup','preflight','validate',
    'classifiedrequestsetup','purchasesetup','purchasecatalog','purchasebundle',
    'wardenfeed','wardenaudit','wardenclassifiedrequests','wardenversion',
    'wardenrewardoptions','wardenprogressionfeed','wardennpcfeed','wardennpcportrait',
    'wardennpcportraitmanifest','wardenfactionfeed','wardenadjustfeed','wardenreferenceget',
    'wardensubmissions','wardenpurchaseteststate','wardenpurchasetestpreview',
    'wardenpreview','wardensessionpreview','wardenprogressionpreview','wardennpcpreview',
    'wardenfactionpreview','wardenadjustpreview','gscsetup','gscpreview','gscboardpreview',
    'gscsettlementpreview','shiprepairsfeed','wardenshiprepairsget',
    'researchfeed','wardenresearch','wardenresearchpreview'
  ]);
  function nonce() {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  }
  function allowedOrigin(origin) {
    // HtmlService may post from its nested, Google-hosted script sandbox.
    // Do not trust opaque origins, arbitrary googleusercontent hosts, or suffix tricks.
    return typeof origin === 'string' &&
      /^https:\/\/(?:script\.google\.com|script\.googleusercontent\.com|[a-z0-9-]+-script\.googleusercontent\.com)$/i.test(origin);
  }
  function belongsToFrame(source, expected) {
    if (!source || !expected) return false;
    // WindowProxy.parent is available across origins; never inspect frame DOM.
    // Google's HtmlService wrapper may add nested frames, so direct equality
    // alone is not enough. Fail closed if the ancestry cannot be established.
    try {
      let current = source;
      for (let depth=0;depth<8;depth++) {
        if (current === expected) return true;
        const parent = current.parent;
        if (!parent || parent === current) return false;
        current = parent;
      }
    } catch (_) {}
    return false;
  }
  function transportError(action, reason, sent) {
    const uncertain = sent && !READ_ACTIONS.has(action);
    const e = new Error(uncertain
      ? 'Request outcome not confirmed. Review the relevant campaign record or receipt before retrying. ' + reason
      : reason);
    e.name = 'HubTransportError';
    e.code = uncertain ? 'OUTCOME_UNKNOWN' : 'TRANSPORT_ERROR';
    e.outcomeUnknown = uncertain;
    return e;
  }
  function requestOnce(action, params = {}, options = {}) {
    return new Promise((resolve, reject) => {
      if (typeof action !== 'string' || !/^[a-z][a-z0-9]*$/.test(action)) {
        reject(new Error('Invalid service action.')); return;
      }
      if (!params || typeof params !== 'object' || Array.isArray(params)) {
        reject(new Error('Invalid service parameters.')); return;
      }
      let unique, requestId;
      try {
        unique = nonce();
        requestId = 'hub-' + unique;
        // Module 21 uses this same field for the business request receipt.
        // Preserve the supplied BP ID, including when a retry reconciles it.
        if (action === 'purchasecommit' && params.requestId) {
          if (!/^BP-[A-Za-z0-9_-]{16,50}$/.test(String(params.requestId))) throw new Error('Invalid business purchase request ID.');
          requestId = String(params.requestId);
        }
        if (action === 'purchasecommit' && /^(?:GSC|JSCTWJC)$/i.test(String(params.character || '')) && !params.requestId) {
          throw new Error('Business purchase requires its persistent request ID.');
        }
      } catch (e) { reject(e); return; }
      const iframe = document.createElement('iframe');
      const form = document.createElement('form');
      const frameName = 'hubPost_' + unique;
      const timeoutMs = Number(options.timeoutMs) > 0 && Number.isFinite(Number(options.timeoutMs)) ? Number(options.timeoutMs) : 30000;
      let settled = false, sent = false, timer = null, expected = null;
      iframe.name = frameName;
      iframe.hidden = true;
      iframe.setAttribute('aria-hidden','true');
      form.method = 'POST';
      form.action = API;
      form.target = frameName;
      form.hidden = true;
      form.acceptCharset = 'UTF-8';
      function cleanup() {
        if (timer !== null) clearTimeout(timer);
        window.removeEventListener('message', onMessage);
        form.remove();
        iframe.remove();
      }
      function finish(error,payload) {
        if (settled) return;
        settled = true;
        cleanup();
        error ? reject(error) : resolve(payload);
      }
      function fail(reason) { finish(transportError(action,reason,sent)); }
      function onMessage(event) {
        if (!allowedOrigin(event.origin) || !belongsToFrame(event.source,expected)) return;
        const data = event.data;
        if (!data || typeof data !== 'object' || Array.isArray(data) ||
            data.source !== POST_MESSAGE_SOURCE || data.requestId !== requestId) return;
        const payload = data.payload;
        if (!payload || typeof payload !== 'object' || Array.isArray(payload) || typeof payload.ok !== 'boolean') {
          fail('Invalid service response.'); return;
        }
        finish(null,payload);
      }
      try {
        // Reserved routing fields always win. The only caller-controlled
        // requestId is the validated business receipt above.
        const fields = { ...params, action, requestId };
        delete fields.callback;
        Object.entries(fields).forEach(([name,value])=>{
          if (value === undefined || value === null) return;
          const input = document.createElement('input');
          input.type = 'hidden';
          input.name = name;
          input.value = typeof value === 'object' ? JSON.stringify(value) : String(value);
          form.appendChild(input);
        });
        window.addEventListener('message',onMessage);
        iframe.addEventListener('error',()=>fail('Service unavailable.'),{once:true});
        document.body.appendChild(iframe);
        expected = iframe.contentWindow;
        if (!expected) throw new Error('Service frame unavailable.');
        document.body.appendChild(form);
        timer = setTimeout(()=>fail('Service response timed out.'),timeoutMs);
        sent = true;
        // The transport performs exactly one submit. No automatic write retry.
        form.submit();
      } catch (_) { fail('Service request could not be completed.'); }
    });
  }
  async function request(action, params = {}, options = {}) {
    let result = await requestOnce(action,params,options);
    // The existing portrait-cache miss refresh is read-only, and is not a
    // retry after an uncertain response or a failed transaction.
    if (action === 'wardennpcportrait' && result?.ok && !result?.found &&
        String(params?.refresh || '') !== '1' && String(params?.refresh || '').toUpperCase() !== 'TRUE') {
      result = await requestOnce(action,{...params,refresh:'1'},options);
    }
    return result;
  }
  const shared=Object.freeze({build:BUILD,endpoint:API,transport:'POST COMPATIBILITY',request,requestOnce});
  window.HubApi = shared;
  window.HubWardenApi = shared;
})();
