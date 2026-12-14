const assert=require('node:assert/strict');
module.exports=async function testHome(browser,url){
 const ctx=await browser.newContext({viewport:{width:1400,height:900}});
 const page=await ctx.newPage(),errs=[];
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 try{
  await page.goto(url.split('#')[0],{waitUntil:'domcontentloaded'});await page.waitForSelector('.lw-proj');
  assert.ok(await page.locator('.lw-pcard.ex').count()===1,'example card');
  await page.locator('.lw-pcard.ex').click();await page.waitForSelector('[data-node]');
  assert.equal(await page.evaluate(()=>S.parts.filter(p=>p.t==='inj2').length),8);
  await page.locator('.ds-head [data-fb="home"]').first().click();await page.waitForSelector('.lw-proj');
  assert.ok(await page.locator('.lw-pcard.sv').count()>=1,'saved project card');
  const before=await page.locator('.lw-pcard.sv').count();
  await page.locator('.lw-pcard.sv').first().click({button:'right'});await page.waitForSelector('.lw-ctx');
  await page.locator('.lw-ctx [data-a="del"]').click();await page.waitForTimeout(400);
  assert.equal(await page.locator('.lw-pcard.sv').count(),before-1,'right-click delete');
  await page.locator('.lw-pcard.new').click();await page.waitForSelector('.lw-emptyhint');
  assert.equal(await page.evaluate(()=>S.parts.length),0);
  assert.deepEqual(errs,[]);
  console.log('PASS projects home: example opens, saved card listed, new project is blank design');
 }finally{await ctx.close();}
};
if(require.main===module){(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();try{await module.exports(b,process.argv[2]||'http://127.0.0.1:8765/index.html');}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});}
