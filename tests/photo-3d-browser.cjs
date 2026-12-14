const assert=require('node:assert/strict');
module.exports=async function testP3d(browser,url){
 const ctx=await browser.newContext({viewport:{width:1400,height:900}});
 const page=await ctx.newPage(),errs=[];
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 try{
  await page.goto(url.split('#')[0]+'#studio',{waitUntil:'domcontentloaded'});await page.waitForSelector('.lw-proj');
  await page.locator('.lw-pcard.ex').click();await page.waitForSelector('[data-node]');
  await page.evaluate(()=>{const c=document.createElement('canvas');c.width=120;c.height=80;const g=c.getContext('2d');g.fillStyle='#2a3338';g.fillRect(10,15,80,50);const u=c.toDataURL();S.parts.filter(p=>p.t==='inj2').slice(0,2).forEach(p=>p.wfImg={href:u,w:120,h:80,cleaned:true});save();WFFormboard.render();});
  const d=await page.evaluate(()=>document.querySelectorAll('svg image').length);
  await page.locator('.ds-modes button:has-text("3D")').first().click();await page.waitForTimeout(600);
  const o=await page.evaluate(()=>document.querySelectorAll('svg image').length);
  assert.equal(d,2);assert.equal(o,20,'10 layers per photo in 3D');
  assert.deepEqual(errs,[]);
  console.log('PASS photo 3D: flat in Design, '+o+' layered images in 3D');
 }finally{await ctx.close();}
};
if(require.main===module){(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();try{await module.exports(b,process.argv[2]||'http://127.0.0.1:8765/index.html');}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});}
