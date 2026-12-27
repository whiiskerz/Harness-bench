const assert=require('node:assert/strict');
module.exports=async function testPowerChecks(browser,url){
 const ctx=await browser.newContext({viewport:{width:1400,height:900}});
 const page=await ctx.newPage(),errs=[];
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 try{
  await page.goto(url.split('#')[0]+'#studio',{waitUntil:'domcontentloaded'});await page.waitForSelector('#dsDemoSelect');
  await page.selectOption('#dsDemoSelect','inj8');await page.waitForSelector('[data-node]');await page.waitForTimeout(400);
  await page.evaluate(()=>{const w=S.wires.filter(x=>Number(x.awg)===18);w[0].awg=18;w[0].amps=10;w[0].fuse=10;w[1].awg=18;w[1].amps=5;w[1].fuse=30;w[2].awg=20;w[2].amps=2;w[2].fuse=5;WFFormboard.render();});
  await page.locator('.ds-modes [data-fb="studioShop"]').click();await page.waitForSelector('.ds-shop');
  const t=await page.locator('.ds-report',{hasText:'Power budget and wire checks'}).innerText();
  assert.match(t,/Fuse is under load/);assert.match(t,/Fuse is larger than the derated wire rating/);assert.match(t,/No sourced rating for 20 AWG/);
  const pt=await page.locator('.ds-report',{hasText:'Connector pinouts'}).innerText();
  assert.match(pt,/cavities used/);assert.match(pt,/Voltage drop/);assert.match(pt,/Design checks/);assert.match(pt,/Terminals, seals/);assert.match(pt,/Wire label sheet/);assert.match(pt,/goes to/i);
  assert.deepEqual(errs,[]);
  console.log('PASS power checks: undersized fuse, oversized fuse and unsourced gauge flagged');
 }finally{await ctx.close();}
};
if(require.main===module){(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();try{await module.exports(b,process.argv[2]||'http://127.0.0.1:8765/index.html');}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});}
