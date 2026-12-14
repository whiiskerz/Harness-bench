const assert=require('node:assert/strict');
module.exports=async function testInj(browser,url){
 const ctx=await browser.newContext({viewport:{width:1400,height:900}});
 const page=await ctx.newPage(),errs=[];
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 try{
  await page.goto(url.split('#')[0]+'#studio',{waitUntil:'domcontentloaded'});await page.waitForSelector('#dsDemoSelect');
  await page.selectOption('#dsDemoSelect','inj8');await page.waitForSelector('[data-node]');await page.waitForTimeout(500);
  const r=await page.evaluate(()=>({inj:S.parts.filter(p=>p.t==='inj2').length,dt:S.parts.filter(p=>p.t==='ms3476_61s').length,coil:S.parts.filter(p=>p.t==='d510c').length,w:S.wires.length,fb:S.parts.filter(p=>p.t==='rtmr3').length,sh:S.wires.filter(w=>(w.sig||'').includes('shifter')).length,j:S.wfFormboard.nodes.filter(n=>n.partId==null).length}));
  assert.equal(r.inj,8);assert.equal(r.dt,1);assert.equal(r.coil,8);assert.equal(r.fb,2);assert.equal(r.sh,3);assert.ok(r.w>100);assert.ok(r.j>=3);
  assert.deepEqual(errs,[]);
  console.log('PASS injector example: 8 injectors, 1 connector, '+r.w+' wires, '+r.j+' branch points');
 }finally{await ctx.close();}
};
if(require.main===module){(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();try{await module.exports(b,process.argv[2]||'http://127.0.0.1:8765/index.html');}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});}
