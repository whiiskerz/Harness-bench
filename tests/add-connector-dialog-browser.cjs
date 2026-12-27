const assert=require('node:assert/strict');
module.exports=async function testDlg(browser,url){
 const ctx=await browser.newContext({viewport:{width:1400,height:900}});
 const page=await ctx.newPage(),errs=[];let n=0;
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 try{
  await page.goto(url.split('#')[0]+'#studio',{waitUntil:'domcontentloaded'});await page.waitForSelector('#dsDemoSelect');
  await page.selectOption('#dsDemoSelect','hd30');await page.waitForSelector('[data-node]');await page.waitForTimeout(500);
  await page.locator('[data-fbx="parts"]').first().click();await page.waitForSelector('.lw-dlg');n++;
  assert.equal(await page.locator('[data-fbx="dlgAdd"]').isDisabled(),true);n++;
  await page.fill('#lwName','TEST_CONN');
  await page.waitForSelector('.lw-tile');assert.ok(await page.locator('.lw-pic svg').count()>10,'library pictures show on open');
  assert.ok(await page.locator('.lw-tile').count()>10);n++;
  await page.fill('#lwQ','12059595');await page.waitForTimeout(200);
  assert.ok(await page.locator('.lw-tile').count()>=1);n++;
  await page.locator('.lw-tile').first().click();
  await page.locator('[data-fbx="dlgAdd"]').click();
  const box=await page.locator('svg:has([data-node])').first().boundingBox();await page.mouse.click(box.x+300,box.y+500);await page.waitForTimeout(300);
  assert.ok(await page.evaluate(()=>S.wfFormboard.nodes.some(x=>x.label==='TEST_CONN')),'named connector placed');n++;
  assert.deepEqual(errs,[]);
  console.log('PASS add connector dialog: '+n+' assertions');
 }finally{await ctx.close();}
};
if(require.main===module){(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();try{await module.exports(b,process.argv[2]||'http://127.0.0.1:8765/index.html');}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});}
