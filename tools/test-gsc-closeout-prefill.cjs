// Isolated synthetic data and read-only requests; no live service access.
const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const SOURCE=fs.readFileSync(path.resolve(__dirname,'../warden/corporate.js'),'utf8');
class E {
 constructor(id){this.id=id;this.value='';this.checked=false;this.hidden=false;this.disabled=false;this.children=[];this.events={};this.textContent=''}
 replaceChildren(...c){this.children=c;this.value=c[0]?.value||''}
 append(...children){this.children.push(...children)}
 addEventListener(k,f){(this.events[k]??=[]).push(f)}
 emit(k){this.events[k]?.forEach(f=>f({target:this}));this['on'+k]?.({target:this})}
 querySelectorAll(){return Object.values(elements)}
 scrollIntoView(){}
}
const elements={}; const doc={getElementById:id=>elements[id]??=new E(id),createElement:id=>new E(id)}; const window={confirm:()=>true};let install; const Warden={define:(name,fn)=>install=fn};
const calls=[];let active=[];
const app={session:()=> 'fixture-only',request:async(action,args)=>{calls.push({action,args});if(action==='gscsetup') return {ok:true,model:'POOLED',skills:[],settlementEnabled:true}; if(action==='wardenfeed')return {ok:true,active,history:[],campaignDate:'2237-355'};throw Error('Unexpected request '+action)},console:{feed:()=>{throw Error('unexpected close')}}};
vm.runInNewContext(SOURCE,{Warden,document:doc,window,Set,Error,Number,Array,String,Math,Boolean});install(app);
const e=id=>doc.getElementById('gsc-'+id),trigger=(id,value,k='change')=>{e(id).value=value;e(id).emit(k)};
const contract=(id,basePay,payoutComponents)=>({contractId:id,title:id,employer:'Fixture',status:'Active',participants:['GSC'],basePay,payoutComponents});
const c1=contract('fixed','125cr\n+1 Stress',[{id:'BASE',kind:'BASE',settlement:'LOCAL CLOSEOUT',amount:125,release_rule:'Release only at verified accepted closeout.'}]);
active=[c1,contract('ambiguous','100–200cr',[]),contract('multiple','500cr',[{id:'BASE',amount:500},{id:'BONUS',amount:200}]),contract('delayed','500cr',[{id:'BASE',amount:500,settlement:'DELAYED'}]),contract('mismatch','500cr',[{id:'BASE',amount:499}]),contract('zero','0cr',[]),contract('default','100cr',[{id:'BASE',amount:100,defaultWhenStatus:['Failed']}])];
(async()=>{
 await window.HubGscCloseout.open(c1);assert.equal(e('gross').value,'125');assert.match(e('summary').value,/Completed — fixed for Fixture.*GSC/);assert.equal(e('closed').value,'2237-355');assert.equal(e('released').value,'2237-355');assert.match(e('outcome').value,/Completed — fixed.*GSC/);assert.match(e('evidence').value,/Warden closeout attestation for fixed/);assert.equal(e('precheck').checked,false);assert.equal(e('commit').disabled,true);
 trigger('terminal','Failed');assert.equal(e('gross').value,'0');assert.match(e('summary').value,/Failed — fixed/);assert.match(e('outcome').value,/Failed — fixed/);
 trigger('terminal','Completed');assert.equal(e('gross').value,'125');trigger('gross','91','input');trigger('summary','manual','input');trigger('evidence','old evidence','input');trigger('outcome','old result','input');e('precheck').checked=true;trigger('terminal','Abandoned');assert.equal(e('gross').value,'91');assert.equal(e('summary').value,'manual');assert.equal(e('outcome').value,'old result');assert.equal(e('evidence').value,'old evidence');assert.equal(e('precheck').checked,false);
 for(const id of ['ambiguous','multiple','delayed','mismatch']){trigger('contract',id);assert.equal(e('gross').value,'',id);assert.match(e('outcome').value,new RegExp('Completed — '+id));assert.match(e('evidence').value,new RegExp('attestation for '+id));assert.equal(e('precheck').checked,false);assert.equal(e('terminal').value,'Completed');}
 trigger('contract','zero');assert.equal(e('gross').value,'0');trigger('contract','default');assert.equal(e('gross').value,'0');trigger('terminal','Failed');assert.equal(e('gross').value,'100');
 trigger('contract','fixed');assert.equal(e('gross').value,'125');e('outcome').value='old';await window.HubGscCloseout.open(c1);assert.match(e('outcome').value,/Completed — fixed/);assert.match(e('evidence').value,/attestation for fixed/);assert.equal(e('gross').value,'125');window.HubGscCloseout.clear();assert.equal(e('outcome').value,'');assert.equal(e('evidence').value,'');assert.equal(e('gross').value,'');assert.equal(e('precheck').checked,false);assert.deepEqual([...new Set(calls.map(c=>c.action))],['gscsetup','wardenfeed']);console.log('PASS GSC draft defaults, status changes, complex/ambiguous terms, manual edit preservation, cross-contract reset, lock and read-only requests.');
})().catch(e=>{console.error(e);process.exitCode=1});
