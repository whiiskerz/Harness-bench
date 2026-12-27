const assert=require('node:assert/strict');
module.exports=async function testPacket(browser,url){
 const ctx=await browser.newContext({viewport:{width:1400,height:900},acceptDownloads:true});
 const page=await ctx.newPage(),errs=[];
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 try{
  await page.goto(url.split('#')[0]+'#studio',{waitUntil:'domcontentloaded'});await page.waitForSelector('#dsDemoSelect');
  await page.selectOption('#dsDemoSelect','inj8');await page.waitForSelector('[data-node]');await page.waitForTimeout(400);
  await page.locator('.ds-modes [data-fb="studioShop"]').click();await page.waitForSelector('.ds-shop');
  const [dl]=await Promise.all([page.waitForEvent('download'),page.locator('[data-fb="shopPdf"]').click()]);
  const path=await dl.path();const txt=require('fs').readFileSync(path,'latin1');
  assert.ok(txt.startsWith('%PDF'));
  assert.match(txt,/Connector pinouts/);assert.match(txt,/Bill of materials/);assert.match(txt,/Wire schedule/);assert.match(txt,/Sub-harnesses/);assert.match(txt,/Design checks/);assert.match(txt,/Terminals, seals/);assert.match(txt,/Wire label sheet/);assert.match(txt,/Continuity test sheet/);
  assert.deepEqual(errs,[]);
  console.log('PASS packet PDF has drawing, pinouts, BOM and wire schedule');
 }finally{await ctx.close();}
};
if(require.main===module){(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();try{await module.exports(b,process.argv[2]||'http://127.0.0.1:8765/index.html');}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});}
