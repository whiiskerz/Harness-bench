const assert=require('node:assert/strict');
module.exports=async function testRotate(browser,url){
 const ctx=await browser.newContext({viewport:{width:1400,height:900}});
 const page=await ctx.newPage(),errs=[];let n=0;
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 try{
  await page.goto(url.split('#')[0]+'#studio',{waitUntil:'domcontentloaded'});await page.waitForSelector('#dsDemoSelect');
  await page.selectOption('#dsDemoSelect','hd30');await page.waitForSelector('[data-node]');await page.waitForTimeout(500);
  const bb=await page.locator('[data-node] > g').first().boundingBox();
  await page.mouse.click(bb.x+bb.width/2,bb.y+bb.height/2);
  await page.waitForSelector('[data-rot]');n++;
  assert.equal(await page.locator('[data-node] rect[stroke="#2f6bff"]').count()>=4,true);n++;
  const hb=await page.locator('[data-rot]').boundingBox();
  const sx=hb.x+hb.width/2,sy=hb.y+hb.height/2;
  const before=await page.evaluate(()=>S.wfFormboard.nodes.find(x=>x.partId!=null)?.rotation);
  await page.mouse.move(sx,sy);await page.mouse.down();await page.mouse.move(sx,sy-80,{steps:6});await page.mouse.move(sx-30,sy-160,{steps:6});await page.mouse.up();
  await page.waitForTimeout(300);
  const after=await page.evaluate(()=>S.wfFormboard.nodes.find(x=>x.partId!=null)?.rotation);
  assert.ok(Number.isFinite(after)&&after!==before,'rotation '+before+' -> '+after);n++;
  assert.deepEqual(errs,[]);
  console.log('PASS rotate handle: '+n+' assertions');
 }finally{await ctx.close();}
};
if(require.main===module){(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();try{await module.exports(b,process.argv[2]||'http://127.0.0.1:8765/index.html');}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});}
