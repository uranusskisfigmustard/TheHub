(() => {
  'use strict';
  // Transitional adapter: legacy Warden patches still augment detached script
  // requests and wrap callbacks. Install BEFORE those patches. At the terminal
  // append boundary, send the finalized fields in POST rather than connecting
  // the credential-bearing script to the document. Never retry with GET.
  const api = window.HubWardenApi;
  if (!api?.requestOnce) return;
  const endpoint = new URL(api.endpoint);
  const previous = Node.prototype.appendChild;
  function appendChild(node) {
    if (!(node instanceof HTMLScriptElement) || !node.src) return previous.call(this, node);
    let url;
    try { url = new URL(node.src, location.href); } catch (_) { return previous.call(this, node); }
    if (url.origin !== endpoint.origin || url.pathname !== endpoint.pathname) return previous.call(this, node);
    const action = String(url.searchParams.get('action') || '').trim().toLowerCase();
    const callback = url.searchParams.get('callback');
    const params = Object.fromEntries(url.searchParams.entries());
    delete params.action;
    delete params.callback;
    delete params.requestId;
    const fail = error => {
      if (typeof window[callback] !== 'function') return;
      // An uncertain mutation must be displayed as such; the legacy callbacks
      // treat ok:false as a failed/unconfirmed operation and do not run rewards.
      if (error?.outcomeUnknown === true) {
        window[callback]({ok:false,error:String(error.message),outcomeUnknown:true});
      } else if (typeof node.onerror === 'function') node.onerror(new Event('error'));
    };
    if (!action || !callback || !/^[A-Za-z_$][0-9A-Za-z_$]*$/.test(callback) || typeof window[callback] !== 'function') return node;
    Promise.resolve().then(() => api.requestOnce(action, params)).then(payload => {
      if (typeof window[callback] === 'function') window[callback](payload);
    }, fail);
    return node;
  }
  Node.prototype.appendChild = appendChild;
  window.HubWardenPostBridge = Object.freeze({ installed: true, build: '20261220-post1' });
})();
