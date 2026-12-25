// Synthetic DOM and service only. No browser, user sessions or live submissions.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const crypto=require('node:crypto').webcrypto;
const {initial,apply,labPackage,rqBusy,labs}=require('../research.js');
const catalog=require('../research-catalog.js');
const source=fs.readFileSync(__dirname+'/../research.js','utf8');
const wait=()=>new Promise(resolve=>setImmediate(resolve));
class Element {
  constructor(tag) {
    this.tag=tag;this.children=[];this.dataset={};this.value='';
    this.style={setProperty(){}};
    this.classList={remove(){},add(){},toggle(){}};
  }
  append(x){this.children.push(x)}
  replaceChildren(){this.children=[]}
  setAttribute(k,v){this[k]=v}
  addEventListener(k,fn){this[k]=fn}
  querySelector(k){return this[k]??=new Element(k)}
  querySelectorAll(){return []}
  scrollIntoView(){}
  focus(){}
  showModal(){this.open=true}
  close(){this.open=false;this.onclose?.()}
}
async function exercise(width){
  const all={},handlers={},calls=[],prefs=new Map();
  const get=id=>all[id]??=new Element(id), field=id=>get('rq'+id);
  const storage='thehub.home.character.v1';
  let feed={...initial}, fail=false;
  const api={async requestOnce(action,p){
    if(action==='researchfeed'){assert.deepEqual(Object.keys(p),['inbox']);return feed;}
    if(action==='authenticate'){assert.equal(p.pin,'fixture');return {ok:true,authenticated:true,sessionToken:'board',expiresAtMs:Date.now()+100000};}
    assert.equal(action,'researchrequest');
    assert.equal(p.session,'board');
    assert(!('pin' in p));
    calls.push(p);
    if(fail)throw Error('timeout');
    return {ok:true,ref:p.ref};
  }};
  vm.runInNewContext(source,{
    document:{getElementById:get,createElement:t=>new Element(t),createElementNS:(_,t)=>new Element(t),body:new Element('body')},
    window:{HubResearchCatalog:catalog,HubProjectStatus:require('../project-status.js'),HubApi:api,addEventListener:(k,f)=>handlers[k]=f},
    localStorage:{getItem:k=>prefs.get(k),setItem:(k,v)=>prefs.set(k,v)},crypto,innerWidth:width
  });
  await wait();
  assert(field('Bar').hidden); // Legacy service
  feed={...initial,inbox:1};
  await get('refresh').onclick();
  assert(field('Idea').disabled);
  prefs.set(storage,'cassidy');handlers.storage({key:storage});
  assert.match(field('Character').textContent,/Cassidy/);
  field('Idea').onclick();
  assert(!field('Fields').hidden);
  const send=()=>field('Form').onsubmit({preventDefault(){}});
  field('Name').value='Concept';field('Details').value='  ';
  await send();assert.equal(calls.length,0);
  field('Details').value='A proposed effect';field('Pin').value='fixture';
  fail=true;
  await Promise.all([send(),send()]);assert.equal(calls.length,1);
  fail=false;
  await send();assert.equal(calls[1].ref,calls[0].ref);
  assert.equal(calls[1].character,'cassidy');assert.equal(calls[1].details,'A proposed effect');
  assert.equal(calls[1].kind,'Idea');assert(!('cost' in calls[1]));
  field('Close').onclick();
  const lab=()=>get('labGrid').children[7].children[0];
  lab().onclick();
  assert.match(field('Quote').textContent,/130,000cr/);assert(field('Fields').disabled);
  await send();assert.equal(calls[2].modules,'LAB03, LAB04, LAB05, LAB06, LAB07, LAB08');
  field('Close').onclick();
  get('tree').children.find(n=>n.id==='node-B01').click();
  const action=get('details').querySelector('.detailbody').children[0];
  action.onclick();await send();
  assert.equal(calls[3].target,'B01');assert.equal(calls[3].cost,500);assert.equal(calls[3].days,5);
  field('Close').onclick();
  feed={...feed,projects:[{id:'B02',state:'Paused',days:1}]};
  await get('refresh').onclick();action.onclick();assert(!field('Dialog').open);
  lab().onclick();assert(field('Dialog').open);
  prefs.set(storage,'john');handlers.storage({key:storage});
  assert(!field('Dialog').open);assert.equal(calls.length,4);
  field('Idea').onclick();assert.match(field('By').textContent,/John/);
  field('Close').onclick();
  feed={ok:false};await get('refresh').onclick();assert(field('Bar').hidden);
}
(async()=>{
  for(const state of ['Active','Paused','Blocked','Awaiting validation','Completed']){
    apply({...initial,projects:[{id:'B01',state,days:5}]});
    assert.equal(rqBusy(),state!=='Completed');
  }
  apply({...initial,access:[],free:[]});
  assert.equal(labPackage('LAB08').cost,147000);
  apply(initial);
  assert.equal(labPackage('LAB08').cost,130000);
  assert.equal(labPackage('LAB05').cost,25000);
  assert.equal(labPackage('LAB02').cost,0);
  for(const id in labs)assert.equal(new Set(labPackage(id).modules).size,labPackage(id).modules.length);
  for(const w of [320,390,1280])await exercise(w);
  console.log('PASS: research request forms, character changes, quote, Board auth, retry, stale state and legacy service.');
})().catch(e=>{console.error(e);process.exitCode=1;});
