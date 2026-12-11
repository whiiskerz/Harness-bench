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
  await page.locator('.ds-first [data-fb="loadFlyLead"]').tap();await page.waitForSelector('.ds-modes');
  // select first cable run
  const pt=await page.evaluate(()=>{const p=document.querySelectorAll('#wfFormSvg [data-seg]')[0].querySelectorAll('path')[1],L=p.getTotalLength(),q=p.getPointAtLength(L*.5),m=p.getScreenCTM();return{x:q.x*m.a+q.y*m.c+m.e,y:q.x*m.b+q.y*m.d+m.f}});
  await page.touchscreen.tap(pt.x,pt.y);
  await page.locator('[data-fb="editRun"]').tap();await page.waitForSelector('.ds-layers');n++;
  assert.ok(await page.locator('.ds-conductors circle[data-lay]').count()>=10);n++;
  await page.selectOption('#fbLayerPick','DR-25-3/8-0');await page.locator('[data-fb="layerAdd"]').tap();
  await page.selectOption('#fbLayerPick','Braided PET');await page.locator('[data-fb="layerAdd"]').tap();
  let ls=await page.locator('.ds-layers li b').allTextContents();
  assert.deepEqual(ls,['Braided PET','DR-25-3/8-0','DR-25']);n++;
  await page.locator('[data-fb="layerDown"][data-i="0"]').tap();
  ls=await page.locator('.ds-layers li b').allTextContents();assert.equal(ls[0],'DR-25-3/8-0');n++;
  await page.locator('[data-fb="layFlip"][data-r="1"]').tap();
  assert.match(await page.locator('.ds-lay').textContent(),/CW/);n++;
  await page.locator('[data-fb="layerDel"][data-i="2"]').tap();
  assert.equal(await page.locator('.ds-layers li b').count(),2);n++;
  // ms3476 as bulkhead pair
  const m=await page.evaluate(()=>[T.ms3476_61s.bulk,T.ms3476_61p.bulk,T.ms3476_61s.mateWith,T.ms3476_61p.mateWith]);
  assert.deepEqual(m,[true,true,'ms3476_61p','ms3476_61s']);n++;
  assert.deepEqual(errs,[]);console.log('PASS layers+bulkhead: '+n+' assertions');
 }finally{await ctx.close();}
};
if(require.main===module){(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();try{await module.exports(b,process.argv[2]||'http://127.0.0.1:8765/index.html');}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});}
