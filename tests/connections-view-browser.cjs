const assert=require('node:assert/strict');
module.exports=async function testConnections(browser,url){
 const ctx=await browser.newContext({viewport:{width:1024,height:768},hasTouch:true});
 const page=await ctx.newPage(),errs=[];let n=0;
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 const base=url.split('#')[0];
 try{
  await page.goto(base,{waitUntil:'domcontentloaded'});await page.evaluate(()=>{try{localStorage.clear()}catch(e){}});await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.goto(base+'#studio',{waitUntil:'domcontentloaded'});await page.waitForSelector('.ds-shell');
  await page.locator('.ds-first [data-fb="loadHD30Demo"]').tap();await page.waitForSelector('.ds-modes');
  const labels=await page.locator('.ds-modes button').allTextContents();
  for(const x of ['Schematic','Layout','Parts','Connections'])assert.ok(labels.includes(x),x);n++;
  await page.locator('[data-fb="studioConn"]').tap();
  assert.equal(await page.locator('#dsConnBody tr[data-id]').count(),48);n++;
  await page.locator('#dsConnQ').fill('W07');
  assert.ok((await page.locator('#dsConnBody tr[data-id]').count())<48);n++;
  await page.locator('#dsConnBody tr[data-id]').first().tap();
  assert.ok(await page.locator('#wfFormSvg').count());assert.equal(await page.evaluate(()=>S.wires.length),48);n++;
  for(const a of ['studioWiring','studioBom']){await page.locator('[data-fb="'+a+'"]').tap();}
  assert.deepEqual(errs,[]);
  console.log('PASS connections view: '+n+' assertions');
 }finally{await ctx.close();}
};
if(require.main===module){(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();try{await module.exports(b,process.argv[2]||'http://localhost:8765/index.html');}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});}
