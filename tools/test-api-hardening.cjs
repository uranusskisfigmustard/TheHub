'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const read=p=>fs.readFileSync(p,'utf8');
const listeners=new Set(), timers=new Map(), forms=[], frames=[], submissions=[];
let nextTimer=1;
const top={};top.parent=top;
class Element{
  constructor(tag){this.tag=tag;this.children=[];this.removed=false;this.handlers={};if(tag==='iframe'){this.contentWindow={parent:top};frames.push(this);}if(tag==='form')forms.push(this);}
  appendChild(node){this.children.push(node);return node;}
  setAttribute(){}
  addEventListener(type,fn){this.handlers[type]=fn;}
  remove(){this.removed=true;}
  submit(){submissions.push(this);}
}
const window={addEventListener:(type,fn)=>listeners.add(fn),removeEventListener:(type,fn)=>listeners.delete(fn)};
const context={window,document:{createElement:tag=>new Element(tag),body:new Element('body')},crypto:webcrypto,Uint8Array,
  setTimeout:fn=>{const id=nextTimer++;timers.set(id,fn);return id;},clearTimeout:id=>timers.delete(id)};
vm.runInNewContext(read('warden-api.js'),context);
const api=window.HubApi;
assert.equal(api,window.HubWardenApi);
const google='https://n-fixture-script.googleusercontent.com';
const fields=form=>Object.fromEntries(form.children.map(x=>[x.name,x.value]));
const envelope=(rid,payload)=>({source:'mothership-contract-service-post',requestId:rid,payload});
const send=(source,origin,data)=>{for(const fn of [...listeners])fn({source,origin,data});};
const expire=()=>{for(const fn of [...timers.values()])fn();};
const last=()=>({form:forms.at(-1),frame:frames.at(-1),rid:fields(forms.at(-1)).requestId});
const reply=(r,payload)=>send({parent:{parent:r.frame.contentWindow}},google,envelope(r.rid,payload));
(async()=>{
  const p=api.requestOnce('jobsfeed',{participants:['A','B'],action:'wardenclose',callback:'x'});
  const a=last();
  assert.match(a.rid,/^hub-[a-f0-9]{32}$/);
  assert.equal(fields(a.form).action,'jobsfeed');
  assert.equal(fields(a.form).participants,'["A","B"]');
  assert.equal('callback' in fields(a.form),false);
  assert.equal(a.form.method,'POST');
  assert.equal(a.form.action,api.endpoint);
  const good=envelope(a.rid,{ok:true,jobs:[]});
  // Right envelope from wrong origin, sibling frame or opaque origin is ignored.
  send(a.frame.contentWindow,'https://evil.example',good);
  send(a.frame.contentWindow,'https://script.googleusercontent.com.evil.example',good);
  send(a.frame.contentWindow,'https://unrelated.googleusercontent.com',good);
  send(a.frame.contentWindow,'null',good);
  send(a.frame.contentWindow,'http://script.google.com',good);
  send({parent:top},google,good);
  send(null,google,good);
  send(a.frame.contentWindow,google,envelope('wrong-id',{ok:true}));
  send(a.frame.contentWindow,google,{...good,source:'wrong-tag'});
  assert.equal(a.form.removed,false);
  assert.equal(listeners.size,1);
  reply(a,{ok:true,jobs:[]});
  assert.equal((await p).ok,true);
  assert.equal(a.form.removed,true);
  assert.equal(a.frame.removed,true);
  assert.equal(listeners.size,0);
  assert.equal(timers.size,0);

  // Concurrent requests with the same business receipt still have separate
  // unique frame identities; a late response from one cannot resolve the other.
  const bp='BP-0123456789abcdef0123456789abcdef';
  const p1=api.requestOnce('purchasecommit',{character:'JSCTWJC',requestId:bp,catalogRow:12});
  const r1=last();
  const p2=api.requestOnce('purchasecommit',{character:'JSCTWJC',requestId:bp,catalogRow:12});
  const r2=last();
  assert.equal(r1.rid,bp);assert.equal(r2.rid,bp);
  assert.notEqual(r1.frame.name,r2.frame.name);
  reply(r1,{ok:true,queued:true,receipt:bp});
  assert.equal((await p1).receipt,bp);
  assert.equal(r2.form.removed,false);
  reply(r2,{ok:true,queued:true,receipt:bp});
  assert.equal((await p2).receipt,bp);
  assert.equal(listeners.size,0);
  const count=submissions.length;
  await assert.rejects(api.requestOnce('purchasecommit',{character:'JSCTWJC'}),/persistent request ID/);
  await assert.rejects(api.requestOnce('purchasecommit',{character:'JSCTWJC',requestId:'invalid'}),/Invalid business/);
  assert.equal(submissions.length,count);

  // A valid-origin malformed write result is an uncertain outcome; no retry.
  const w=api.requestOnce('wardenclose',{session:'fixture'});
  const wr=last(), before=submissions.length;
  reply(wr,{result:'not a valid envelope payload'});
  await assert.rejects(w,e=>e.code==='OUTCOME_UNKNOWN'&&e.outcomeUnknown&&/before retrying/.test(e.message));
  assert.equal(submissions.length,before);
  assert.equal(listeners.size,0);
  const t=api.requestOnce('contractsubmit',{session:'fixture',text:'test'});
  const sent=submissions.length;
  expire();
  await assert.rejects(t,e=>e.outcomeUnknown===true);
  assert.equal(submissions.length,sent);
  const r=api.requestOnce('statements');
  expire();
  await assert.rejects(r,e=>e.code==='TRANSPORT_ERROR'&&!e.outcomeUnknown);
  assert.equal(timers.size,0);

  // Explicit service errors must be returned normally, not auto-retried.
  const auth=api.requestOnce('contractsubmit',{session:'expired'});
  const ar=last();reply(ar,{ok:false,error:'Board authentication required.'});
  assert.equal((await auth).ok,false);
  const portrait=api.request('wardennpcportrait',{name:'fixture'});
  const pr=last();reply(pr,{ok:true,found:false});
  await new Promise(resolve=>setImmediate(resolve));
  const pr2=last();assert.equal(fields(pr2.form).refresh,'1');
  assert.notEqual(pr.rid,pr2.rid);reply(pr2,{ok:true,found:true});
  assert.equal((await portrait).found,true);
  assert.equal(listeners.size,0);

  const acceptBoard=read('board.js');
  assert.match(acceptBoard,/const GSC_DEFAULT_COMMISSION = 25;/);
  assert.ok(acceptBoard.includes('value="${GSC_DEFAULT_COMMISSION}"'));
  assert.ok(acceptBoard.includes("modal.querySelector('[data-gsc-commission]').value = String(GSC_DEFAULT_COMMISSION);"));
  assert.match(acceptBoard,/gscboardpreview', \{job: state\.acceptance\.jobId, participants, session, commission\}/);
  assert.match(acceptBoard,/commission:state\.acceptance\.gscCommission,confirmation:/);
  const routes=[['board.html','board.js'],['index.html','home.js'],['classifieds.html','board.js'],['purchases.html','purchases.js'],
    ['contracts.html','contract-log-submissions.js'],['statements.html','statements.js']];
  for(const [page,client] of routes){
    const html=read(page);
    const apiKey = 'warden-api.js?v=' + require('node:crypto').createHash('sha256').update(fs.readFileSync('warden-api.js')).digest('hex').slice(0, 16);
    assert.ok(html.indexOf(apiKey)>=0,page+' missing shared API');
    assert.ok(html.indexOf(apiKey)<html.indexOf(client),page+' load order');
  }
  for(const client of ['board.js','purchases.js','contract-logs.js','contract-log-submissions.js']){
    const source=read(client);
    assert.match(source,/HubApi\.requestOnce/);
    assert.doesNotMatch(source,/createElement\(['"]iframe|addEventListener\(['"]message/);
  }
  assert.match(read('contract-log-submissions.js'),/value\?\.ok === false.*Board authentication required\./);
  console.log('PASS: trusted origin and frame ancestry, envelope/correlation, BP receipt preservation, single-submit uncertainty, cleanup, read-only portrait refresh, and production wiring.');
})().catch(error=>{console.error(error);process.exitCode=1;});
