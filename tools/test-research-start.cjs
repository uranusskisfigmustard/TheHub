// Synthetic desk. No network, session storage, campaign data or browser.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto').webcrypto;
const catalog = require('../research-catalog.js');
class Element {
  constructor(tag) {
    this.tag = tag;
    this.dataset = {};
    this.children = [];
    this.value = '';
    this.classList = {add(){}};
  }
  setAttribute(key,value) { this[key]=value; }
  remove() {}
  append(child) { this.children.push(child); }
  replaceChildren() { this.children=[]; }
  all() { return [this,...this.children.flatMap(c=>c.all())]; }
  querySelectorAll(tag) { return this.all().filter(el=>el.tag===tag); }
  querySelector(tag) { return this.querySelectorAll(tag)[0]; }
}
const tech = catalog.map(n=>n.id+' · '+n.name);
const desk = {
  heading:'Fixture', access:['A · Site one · LAB01, LAB02 · Owned —'], jobs:[], notes:[],
  forms:[['Start research',[
    {key:'tech',choices:tech}, {key:'payer',choices:['A','B','GSC']},
    {key:'owner',choices:['A','B','Crew','GSC']}
  ]]]
};
const queue = new Element('section'), root = new Element('main'), requests = [];
let enter, lock, wrongPrice = false;
const app = {
  session:()=> 'fixture',
  onLock:fn=>{lock=fn;},
  async request(action,params) {
    if (action==='wardenresearch') return {ok:true,desk};
    const input=JSON.parse(params.input);
    requests.push({action,input});
    if (action==='wardenresearchcommit') return {ok:true,summary:'Fixture'};
    if (input.op==='Review request') return {ok:true,summary:input.ref,ticket:'review'};
    const tracking='RD-'+input.code, n=catalog[tech.indexOf(input.tech)];
    return {ok:true,ticket:'fixture',summary:[
      input.op,tracking,n.id,n.name,'Spend '+(n.cost+Number(wrongPrice))+'cr',
      input.payer,'PAY-'+tracking,'To '+input.owner
    ].join(' · ')};
  }
};
vm.runInNewContext(fs.readFileSync('warden/research.js','utf8'), {
  window:{HubResearchCatalog:catalog},crypto,
  Warden:{define:(_,factory)=>factory(app)},
  document:{getElementById:id=>id==='rdQueue'?queue:root,createElement:t=>new Element(t),addEventListener:(_,fn)=>{enter=fn;}}
});
const wait = () => new Promise(resolve=>setImmediate(resolve));
function openForm() {
  const action=root.querySelector('select');
  action.value=desk.forms[0][0];
  action.onchange();
  return root.querySelector('form');
}
function choose(form,select,value) {
  select.value=value;
  select.onchange?.();
  form.onchange();
}
(async()=>{
  enter({detail:'research'}); await wait();
  const form=openForm();
  const [lead,item,location,payer,owner]=form.querySelectorAll('select');
  const [amount,reference]=form.querySelectorAll('strong');
  const [,commit]=form.querySelectorAll('button');
  const preview=async()=>{form.onsubmit({preventDefault(){}});await wait();};
  assert.equal(form.querySelectorAll('input').length,0);
  assert.equal(lead.value,'A');
  assert.equal(form.querySelector('details').open,false);
  assert.deepEqual(item.children.map(n=>n.value),['',...tech.slice(0,3)]);
  assert.match(reference.textContent,/^RD-[A-F0-9]{20}$/);
  choose(form,item,tech[0]);
  assert.equal(amount.textContent,'500 cr');
  assert.equal(location.value,'Site one');
  assert.equal(payer.value,'A');
  assert.equal(owner.value,'A');
  assert.equal(requests.length,0);
  wrongPrice=true; await preview(); assert(commit.disabled);
  wrongPrice=false; await preview(); assert(!commit.disabled);
  choose(form,item,tech[2]);
  assert.equal(amount.textContent,'2,400 cr');
  await commit.onclick();
  assert(commit.disabled);
  assert.equal(requests.length,2);
  choose(form,payer,'B');
  await preview();
  assert.equal(commit.textContent,'Confirm and spend 2,400 cr');
  await Promise.all([commit.onclick(),commit.onclick()]);
  assert.equal(requests.length,4);
  assert.equal(requests[3].action,'wardenresearchcommit');
  assert.deepEqual(requests[2].input,requests[3].input);
  assert.equal(requests[3].input.payer,'B');
  assert(requests.every(r=>'RD-'+r.input.code===reference.textContent));
  desk.jobs=['RD-FIXTURE · Research · B01 · Paused'];
  desk.access.push('B · Site two · LAB01, LAB02 · Owned —');
  const next=openForm();
  assert.notEqual(next.querySelectorAll('strong')[1].textContent,reference.textContent);
  const [newLead,newItem]=next.querySelectorAll('select');
  assert.equal(newLead.value,'');
  choose(next,newLead,'B');
  assert.deepEqual(newItem.children.map(n=>n.value),['',...tech.slice(1,3)]);
  lock();
  assert.equal(root.children.length,0);
  desk.inbox=[['RQ-1','now','Pending','A','Idea','','Title','<b>plain text</b>','','',''],
    ['RQ-2','now','Pending','B','Laboratory','LAB08','Lab','','LAB08',60000,'']];
  enter({detail:'research'}); await wait();
  const find=title=>queue.querySelectorAll('button').find(x=>x.textContent===title);
  assert(queue.querySelectorAll('p').some(p=>p.textContent==='<b>plain text</b>'));
  assert.equal(queue.querySelector('article').dataset.kind,'Idea');
  await find('Mark reviewed').onclick();
  assert.equal(requests.at(-1).input.decision,'Reviewed');
  const confirm=find('Confirm decision');
  await Promise.all([confirm.onclick(),confirm.onclick()]);
  assert.equal(requests.filter(x=>x.input.ref==='RQ-1').length,2);
  assert.equal(requests.at(-1).action,'wardenresearchcommit');
  await find('Approve request').onclick();
  assert.equal(requests.at(-1).input.ref,'RQ-2');
  assert.equal(requests.at(-1).input.decision,'Approved');
  await find('Back').onclick();
  await find('Decline').onclick();
  assert.equal(requests.at(-1).input.decision,'Declined');
  lock();
  assert.equal(root.children.length,0);
  assert.equal(queue.children.length,0);
  console.log('PASS: research selection, automatic price and reference, review, one commit and lock.');
})().catch(error=>{console.error(error);process.exitCode=1;});
