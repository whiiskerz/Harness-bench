const assert=require('node:assert/strict');
module.exports=async function testSplit(browser,url){
 const ctx=await browser.newContext({viewport:{width:1280,height:800},hasTouch:true});
 const page=await ctx.newPage(),errs=[];let n=0;
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 const base=url.split('#')[0];
 try{
  await page.goto(base,{waitUntil:'domcontentloaded'});await page.evaluate(()=>{try{localStorage.clear()}catch(e){}});
  await page.goto(base,{waitUntil:'domcontentloaded'});await page.evaluate(()=>showTab('vault')).catch(()=>{});
  await page.locator('[data-wfv="blank"]').first().evaluate(b=>b.click());
  await page.goto(base+'#studio',{waitUntil:'domcontentloaded'});await page.waitForSelector('.ds-shell');
  await page.locator('.ds-first [data-fb="loadHD30Demo"]').tap();await page.waitForSelector('.ds-modes');
  const labels=await page.locator('.ds-modes button').allTextContents();
  assert.ok(labels.includes('Split'));n++;
  await page.locator('[data-fb="splitView"]').tap();
  assert.ok(await page.locator('.ds-splitpane [data-wirepart]').count()>0);n++;
  assert.ok(await page.locator('#wfFormSvg').count());n++;
  const before=await page.evaluate(()=>S.wires.length);
  // tap a part in the schematic -> highlighted + selected in layout
  const part=page.locator('.ds-splitpane [data-wirepart]').first();
  const pid=await part.getAttribute('data-wirepart');
  await part.tap();
  assert.ok(await page.locator('.ds-splitpane [data-wirepart="'+pid+'"].hl').count()>0);n++;
  assert.ok(await page.evaluate(()=>!!document.querySelector('#wfFormSvg')));n++;
  // tap a wire in the schematic -> wire selected
  const wl=page.locator('.ds-splitpane [data-wiredetail]').first();
  const wid=await wl.getAttribute('data-wiredetail');
  const bb=await wl.boundingBox();await page.touchscreen.tap(bb.x+bb.width/2,bb.y+bb.height/2);
  assert.ok(await page.locator('.ds-splitpane [data-wiredetail="'+wid+'"].hl').count()>0);n++;
  assert.equal(await page.evaluate(()=>S.wires.length),before);n++;
  await page.locator('[data-fb="splitView"]').tap();
  assert.equal(await page.locator('.ds-splitpane').count(),0);n++;
  assert.deepEqual(errs,[]);
  console.log('PASS split view: '+n+' assertions');
 }finally{await ctx.close();}
};
if(require.main===module){(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();try{await module.exports(b,process.argv[2]||'http://127.0.0.1:8765/index.html');}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});}
