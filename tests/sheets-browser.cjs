const assert=require('node:assert/strict');
module.exports=async function testSheets(browser,url){
 const ctx=await browser.newContext({viewport:{width:1400,height:900},hasTouch:true});
 const page=await ctx.newPage(),errs=[];let n=0;
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept(d.type()==='prompt'?'PMU':undefined));
 try{
  await page.goto(url.split('#')[0]+'#studio',{waitUntil:'domcontentloaded'});await page.waitForSelector('#dsDemoSelect');
  await page.selectOption('#dsDemoSelect','hd30');await page.waitForSelector('[data-node]');
  const labels=await page.$$eval('.ds-modes > button',b=>b.slice(0,5).map(x=>x.textContent.trim()));
  assert.deepEqual(labels,['Design','Wiring','3D','BOM','Cutlist']);n++;
  const parts0=await page.locator('[data-node]').count();assert.ok(parts0>2);
  await page.locator('.ds-sheet-add').tap();await page.waitForFunction(()=>document.querySelectorAll('.ds-sheets [role=tab]').length===2);n++;
  assert.equal(await page.locator('[data-node]').count(),0);n++;
  await page.locator('[data-fb="sheetRename"]').tap();await page.waitForFunction(()=>[...document.querySelectorAll('.ds-sheets [role=tab]')].some(b=>b.textContent==='PMU'));n++;
  await page.locator('[data-fb="sheetGo"]').tap();await page.waitForFunction(n0=>document.querySelectorAll('[data-node]').length===n0,parts0);n++;
  await page.locator('.ds-sheets [aria-selected=true]').waitFor();
  await page.reload();await page.waitForSelector('.ds-sheets [role=tab]');
  assert.equal(await page.locator('.ds-sheets [role=tab]').count(),2);n++;
  assert.deepEqual(errs,[]);
  console.log('PASS sheets: '+n+' assertions');
 }finally{await ctx.close();}
};
if(require.main===module){(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();try{await module.exports(b,process.argv[2]||'http://127.0.0.1:8765/index.html');}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});}
