const assert=require('node:assert/strict');
module.exports=async function(browser,url){
 const ctx=await browser.newContext({viewport:{width:1280,height:800},hasTouch:true});
 const page=await ctx.newPage(),errs=[];let n=0;
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 const base=url.split('#')[0];
 try{
  await page.goto(base,{waitUntil:'domcontentloaded'});await page.evaluate(()=>{try{localStorage.clear()}catch(e){}});
  await page.goto(base,{waitUntil:'domcontentloaded'});await page.evaluate(()=>showTab('vault')).catch(()=>{});
  await page.locator('[data-wfv="blank"]').first().evaluate(b=>b.click());
  await page.goto(base+'#studio',{waitUntil:'domcontentloaded'});await page.waitForSelector('.ds-shell');
  const r=await page.evaluate(()=>{
   const s=T.ms3476_61s,p=T.ms3476_61p,L=WF_MS3476.labels;
   const svg=hardware=>hardware;
   return{ns:s.pins.length,np:p.pins.length,first:s.pins[0].p,last:s.pins[60].p,i:s.pins.some(x=>x.p==='I'||x.p==='O'||x.p==='Q'||x.p==='l'),uniq:new Set(L).size,
    sx:WF_MS3476.female[0][0],mx:WF_MS3476.male[0][0],cat:WF_LIB.catOf(s),
    found:WF_LIB.search(Object.values(T),'MS3476A24-61',null).length};
  });
  assert.equal(r.ns,61);assert.equal(r.np,61);assert.equal(r.first,'A');assert.equal(r.last,'PP');assert.equal(r.i,false);assert.equal(r.uniq,61);n+=6;
  assert.equal(r.sx,-r.mx);assert.ok(r.found>=2);n+=2;
  await page.locator('.ds-cats [data-cat="conn"]').tap();await page.locator('#dsFirstQ').fill('MS3476');await page.waitForTimeout(300);
  assert.ok(await page.locator('.ds-first [data-type="ms3476_61s"]').count());n++;
  assert.ok(await page.locator('.ds-first [data-type="ms3476_61p"] circle[data-cav-i]').count()===61);n++;
  assert.deepEqual(errs,[]);console.log('PASS ms3476: '+n+' assertions');
 }finally{await ctx.close();}
};
if(require.main===module){(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();try{await module.exports(b,process.argv[2]||'http://127.0.0.1:8765/index.html');}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});}
