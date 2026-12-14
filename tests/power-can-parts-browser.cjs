const assert=require('node:assert/strict');
module.exports=async function testPwr(browser,url){
 const ctx=await browser.newContext({viewport:{width:1400,height:900}});
 const page=await ctx.newPage(),errs=[];
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 try{
  await page.goto(url.split('#')[0]+'#studio',{waitUntil:'domcontentloaded'});await page.waitForSelector('.lw-proj');
  await page.locator('.lw-pcard.new').click();await page.waitForSelector('.lw-emptyhint');
  for(const [q,t,pins] of [['rtmr','rtmr3',20],['rtmr','rtmr5',26],['can hub','canhub4',16],['shifter','dtm4_shift',4]]){
   await page.locator('[data-fb="parts"],[data-fbx="parts"]').first().click();await page.waitForSelector('.lw-dlg');
   await page.locator('[data-fbx="libOpen"]').click();await page.fill('#lwQ',q);await page.waitForTimeout(200);
   await page.locator('.lw-tile[data-type="'+t+'"]').click();await page.locator('[data-fbx="dlgAdd"]').click();
   await page.mouse.click(500+Math.random()*200,300+Math.random()*200);await page.waitForTimeout(300);
   assert.equal(await page.evaluate(id=>{const p=S.parts.find(x=>x.t===id);return p&&T[id].pins.length},t),pins,t);
  }
  assert.deepEqual(errs,[]);
  console.log('PASS fuse/relay boards and CAN hub: placed with correct cavity counts');
 }finally{await ctx.close();}
};
if(require.main===module){(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();try{await module.exports(b,process.argv[2]||'http://127.0.0.1:8765/index.html');}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});}
