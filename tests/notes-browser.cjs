const assert=require('node:assert/strict');
module.exports=async function testNotes(browser,url){
 const ctx=await browser.newContext({viewport:{width:1400,height:900},hasTouch:true});
 const page=await ctx.newPage(),errs=[];let n=0,answers=['Seal unused cavities','Check mate','Edited text'];
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept(answers.shift()||''));
 const base=url.split('#')[0];
 try{
  await page.goto(base+'#studio',{waitUntil:'domcontentloaded'});await page.waitForSelector('#dsDemoSelect');
  await page.selectOption('#dsDemoSelect','hd30');await page.waitForSelector('.ds-actions');
  await page.locator('.ds-actions [data-fbx="noteAdd"]').tap();await page.waitForSelector('[data-note]');
  assert.equal(await page.locator('[data-note]').count(),1);n++;
  assert.ok(await page.locator('[data-note] path').count()>=1);n++;
  await page.locator('.ds-actions [data-fbx="noteAddNum"]').tap();await page.waitForFunction(()=>document.querySelectorAll('[data-note]').length===2);
  assert.equal(await page.locator('[data-note] circle[r="8"]').count(),1);n++;
  await page.locator('[data-note]').first().evaluate(e=>e.dispatchEvent(new MouseEvent('click',{bubbles:true})));
  await page.waitForFunction(()=>document.body.textContent.includes('Edited'));n++;
  await page.locator('.ds-actions [data-fbx="notesToggle"]').tap();await page.waitForFunction(()=>!document.querySelector('[data-note]'));n++;
  assert.deepEqual(errs,[]);
  console.log('PASS notes: '+n+' assertions');
 }finally{await ctx.close();}
};
if(require.main===module){(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();try{await module.exports(b,process.argv[2]||'http://127.0.0.1:8765/index.html');}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});}
