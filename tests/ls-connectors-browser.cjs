const assert=require('node:assert/strict');
module.exports=async function testLsConn(browser,url){
 const ctx=await browser.newContext({viewport:{width:1300,height:850}});
 const page=await ctx.newPage(),errs=[];let n=0;page.on('pageerror',e=>errs.push(e.message));
 try{
  await page.goto(url.split('#')[0],{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof T!=='undefined'&&T.lsu42);
  const r=await page.evaluate(()=>{const g=id=>T[id];return{
   lsu:g('lsu42').pins.map(p=>p.p+':'+p.l),flex:g('flex3').pins.length,press:g('press3').pins.length,key:g('cankey4').pins.map(p=>p.l),
   pn:['oilp3','crank3g3','cam3g3','clt2','iat2','etb6','crank3g4'].map(i=>!!g(i).pn),grp:GROUPS.some(x=>x.name.startsWith('LS engine: additional')),
   crank:g('crank3g3').pn,clt:g('clt2').pn};});
  assert.equal(r.lsu.length,6);assert.ok(r.lsu[0].includes('IP/APE')&&r.lsu[5].includes('IA/RT'));n++;
  assert.equal(r.flex,3);assert.equal(r.press,3);n++;
  assert.deepEqual(r.key,['CAN H','CAN L','Switched +12V','Ground']);n++;
  assert.ok(r.pn.every(Boolean)&&r.grp);n++;
  assert.ok(r.crank.includes('12059595')&&r.clt.includes('12162193'));n++;
  assert.deepEqual(errs,[]);
  console.log('PASS LS connector library: '+n+' assertions');
 }finally{await ctx.close();}
};
if(require.main===module){(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();try{await module.exports(b,process.argv[2]||'http://127.0.0.1:8765/index.html');}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});}
