const assert=require('node:assert/strict');
module.exports=async function testShield(browser,url){
 const ctx=await browser.newContext({viewport:{width:1400,height:900}});
 const page=await ctx.newPage(),errs=[];
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 try{
  await page.goto(url.split('#')[0]+'#studio',{waitUntil:'domcontentloaded'});await page.waitForSelector('#dsDemoSelect');
  await page.selectOption('#dsDemoSelect','inj8');await page.waitForSelector('[data-node]');await page.waitForTimeout(400);
  await page.evaluate(()=>{const w=S.wires.find(x=>x.wfShield);const b=document.createElement('button');b.dataset.fb='selWire';b.dataset.wire=w.id;b.id='tmpSel';document.querySelector('.ds-shell').appendChild(b);b.click();});
  await page.waitForSelector('.ds-shieldx',{state:'attached'});
  assert.ok(await page.locator('.ds-shieldx svg circle').count()>=4);
  assert.deepEqual(errs,[]);
  console.log('PASS shield cross-section shown for a shielded wire');
 }finally{await ctx.close();}
};
if(require.main===module){(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();try{await module.exports(b,process.argv[2]||'http://127.0.0.1:8765/index.html');}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});}
