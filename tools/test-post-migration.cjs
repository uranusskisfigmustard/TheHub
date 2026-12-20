'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = p => fs.readFileSync(p, 'utf8');
const endpoint = 'https://example.invalid/exec';
class Node {
  appendChild(node) { this.children.push(node); return node; }
  constructor() { this.children = []; }
}
class HTMLScriptElement extends Node {
  constructor(src) { super(); this.src = src; }
}
const calls = [], received = [];
const window = { HubWardenApi: { endpoint, requestOnce: async (action, params) => {
  calls.push({action, params});
  if (action === 'failure') throw Error('transport error');
  if (action === 'uncertain') { const error=Error('Review receipt before retrying'); error.outcomeUnknown=true; throw error; }
  return {ok:true, action};
} } };
const context = {window, Node, HTMLScriptElement, URL, location:{href:'https://example.invalid/warden.html'}, Event:class Event{}};
vm.runInNewContext(read('warden-post-bridge.js'), context);
assert.equal(window.HubWardenPostBridge.installed, true);
// Mimic an existing outer Warden patch modifying request fields and callback.
const lower = Node.prototype.appendChild;
Node.prototype.appendChild = function(node) {
  if (node instanceof HTMLScriptElement && node.src.startsWith(endpoint + '?')) {
    const u = new URL(node.src);
    if (u.searchParams.get('action') === 'wardenclose') {
      u.searchParams.set('payoutBasis', 'fixture');
      node.src = u.toString();
      const cb = u.searchParams.get('callback'), old = window[cb];
      window[cb] = result => old({...result, wrapped:true});
    }
  }
  return lower.call(this,node);
};
const parent = new Node();
const flush = () => new Promise(resolve => setImmediate(resolve));
(async () => {
  window.cb = v => received.push(v);
  const auth = new HTMLScriptElement(endpoint+'?action=wardenauth&callback=cb&pin=fixture');
  assert.equal(parent.appendChild(auth), auth);
  await flush();
  assert.equal(parent.children.length, 0);
  assert.equal(calls[0].action, 'wardenauth');
  assert.equal(calls[0].params.pin, 'fixture');
  assert.equal('callback' in calls[0].params, false);
  window.closeCb = v => received.push(v);
  parent.appendChild(new HTMLScriptElement(endpoint+'?action=wardenclose&callback=closeCb&session=fixture'));
  await flush();
  assert.equal(calls[1].params.payoutBasis,'fixture');
  assert.equal(calls[1].params.session,'fixture');
  assert.equal(received[1].wrapped,true);
  let errors=0;
  window.failCb=()=>assert.fail('unexpected callback');
  const bad=new HTMLScriptElement(endpoint+'?action=failure&callback=failCb');
  bad.onerror=()=>errors++;
  parent.appendChild(bad);
  await flush();
  assert.equal(errors,1);
  assert.equal(calls.length,3);
  assert.equal(parent.children.length,0,'No GET retry on failure');
  parent.appendChild(new HTMLScriptElement(endpoint+'?action=wardenauth&callback=invalid-callback'));
  await flush();
  assert.equal(calls.length,3);
  window.uncertainCb=v=>received.push(v);
  parent.appendChild(new HTMLScriptElement(endpoint+'?action=uncertain&callback=uncertainCb'));
  await flush();
  assert.equal(received[2].ok,false);
  assert.equal(received[2].outcomeUnknown,true);
  assert.match(received[2].error,/Review receipt/);
  assert.equal(calls.length,4,'Uncertain operation must not be resubmitted');
  const local=new HTMLScriptElement('https://example.invalid/asset.js');
  parent.appendChild(local);
  assert.equal(parent.children[0],local);
  const loader=read('warden.html');
  const version = require('node:crypto').createHash('sha256').update(fs.readFileSync('warden-api.js')).digest('hex').slice(0,16);
  for (const page of [loader,read('warden-ship-repairs.html')]) {
    assert.ok(page.includes('src="warden-api.js?v='+version+'"'));
  }
  assert.ok(loader.indexOf('warden-api.js') < loader.indexOf('warden/runtime.js'));
  assert.doesNotMatch(loader,/post-bridge|document.write|warden-base/);
  for(const file of fs.readdirSync('warden').filter(x=>x.endsWith('.js'))){
    assert.doesNotMatch(read('warden/'+file),/createElement\(['"]script|appendChild\s*=|head.append\s*=|JSONP|HubWardenPostBridge|script.google.com|\.submit\(/i,file);
  }
  assert.doesNotMatch(read('purchases.js'), /function jsonpRequest|LEGACY JSONP/);
  assert.doesNotMatch(read('contract-logs.js'), /function jsonpFeed/);
  assert.match(read('statements.js'), /requestOnce\('statements'/);
  assert.match(read('warden-ship-repairs.html'), /requestOnce\('wardenfeed'/);
  console.log('POST migration adapter and cutover guards PASS (synthetic, no live requests).');
})().catch(error=>{console.error(error);process.exitCode=1;});
