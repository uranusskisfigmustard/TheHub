// Run in Actions only. Every resource is fulfilled from the checkout or denied.
// No server, external navigation, forms, service workers or campaign transport.
const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
const fs=require("node:fs");
async function exercise(browser,width){
 const context=await browser.newContext({viewport:{width,height:850},serviceWorkers:"block"});
 const page=await context.newPage(), errors=[],denied=[];
 page.setDefaultTimeout(6000);
 page.on('pageerror',e=>errors.push(e.stack));
 page.on('dialog',d=>d.accept());
 await context.route('**/*',route=>{
  const u=new URL(route.request().url()),file=u.pathname.slice(1);
  if(u.origin!=='https://fixture.invalid'||route.request().method()!=='GET'||!/^([a-z0-9-]+\/)*[a-z0-9-]+\.(css|js|html)$/.test(file)||!fs.existsSync(file)){
   denied.push(u.pathname);return route.abort();
  }
  const headers={'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; form-action 'none'; frame-src 'none'; connect-src 'self'"};
  if(file==='warden-api.js')return route.fulfill({headers,contentType:'application/javascript',body:'('+simulate.toString()+')()'});
  return route.fulfill({headers,path:file});
 });
 try{
  await page.goto("https://fixture.invalid/warden.html");
  await page.waitForSelector('#authBtn:enabled');
  await page.fill('#pin','fixture');
  await page.click('#authBtn');
  await page.waitForSelector('body[data-warden-connection=ready]');
  await page.waitForTimeout(2000);
  const stats=await page.evaluate(()=>({calls:window.calls.map(x=>x.action),width:document.documentElement.scrollWidth,nav:document.querySelectorAll('[data-wc-group]').length}));
  console.log(width,stats);
  assert.equal(stats.nav,5);
  assert.ok(stats.width<=width+1,'horizontal overflow');
  for(const key of ['world','campaign','admin','dashboard','operations'])await page.click('[data-wc-group='+key+']');
  await page.click('[data-r="0"]');
  await page.waitForSelector('#modal:not(.hidden)');
  assert.equal(await page.inputValue('#outcome'),'');
  assert.ok(await page.isDisabled('#commit'));
  await page.evaluate(()=>document.getElementById('cancel').click());
  await page.click('#lock');
  await page.waitForSelector('body[data-warden-connection=auth]');
  assert.deepEqual(denied,[]);
  assert.deepEqual(errors,[]);
 }finally{console.log(errors,denied);await context.close()}
}
function simulate(){
 window.calls=[];
 const request=async(action,params)=>{
  calls.push({action,params});
  const base={ok:true,serviceVersion:'9.9',wardenVersion:'9.9',history:[],audit:[],targets:[],skillCatalog:[],credentialCatalog:[],npcs:[],excluded:[],factions:[],restrictions:[],characters:[],requests:[],submissions:[],campaignDate:'2237-010'};
  if(action==='wardenauth')return {...base,session:'simulation',expiresAt:Date.now()+600000};
  if(action==='wardenfeed')return {...base,active:[{title:'Sample contract',status:'Accepted',jobId:'TEST-01',contractId:'CT-0100',participants:['Fixture'],basePay:'500cr'}]};
  return base;
 };
 window.HubApi=window.HubWardenApi={endpoint:'https://script.google.com/macros/s/AKfycbzeW8vTooOCNEBia3_EMQ10r7BcbakXIwCD4ZaEOUEBOdCXl09tRHj76oxcUcsOKQK0/exec',request,requestOnce:request};
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{for(const width of [1280,390])await exercise(browser,width)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
