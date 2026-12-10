const assert=require('node:assert/strict');
module.exports=async function testLead(browser,url){
 const ctx=await browser.newContext({viewport:{width:1280,height:800},hasTouch:true});
 const page=await ctx.newPage(),errs=[];let n=0;
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 const base=url.split('#')[0];
 try{
  await page.goto(base,{waitUntil:'domcontentloaded'});await page.evaluate(()=>{try{localStorage.clear()}catch(e){}});
  await page.goto(base,{waitUntil:'domcontentloaded'});await page.evaluate(()=>showTab('vault')).catch(()=>{});
  await page.locator('[data-wfv="blank"]').first().evaluate(b=>b.click());
  await page.goto(base+'#studio',{waitUntil:'domcontentloaded'});await page.waitForSelector('.ds-shell');
  await page.locator('.ds-first [data-fb="loadFlyLead"]').tap();await page.waitForSelector('.ds-modes');
  const r=await page.evaluate(()=>{
   const A=WF_SHOAYER.A,B=WF_SHOAYER.B,pa=S.parts[0],pb=S.parts[1];
   const crossing=S.wires.filter(w=>S.parts.find(p=>p.id===w.b.p).t==='hd30_demo_socket');
   const slots=crossing.map(w=>w.b.i);
   return{a:A.length,b:B.length,ta:T.mxsho_a.pins.length,tb:T.mxsho_b.pins.length,
    k1:S.wires.find(w=>w.sig==='INJECTOR CYL 1'),cross:crossing.length,uniq:new Set(slots).size,
    egtUnused:B.filter(x=>/EGT/.test(x.fn)).every(x=>pb.wfUnused[T.mxsho_b.pins.findIndex(q=>q.p===x.pin)]),
    noPower:!S.wires.some(w=>/12V ECU|ENGINE GROUND|SHIELD GND/.test(w.sig)),
    dup:new Set(S.wires.map(w=>w.a.p+':'+w.a.i)).size===S.wires.length,
    ign:S.wires.filter(w=>/^IGNITION CYL/.test(w.sig)).length,inj:S.wires.filter(w=>/^INJECTOR CYL/.test(w.sig)).length,
    shield:S.wires.filter(w=>w.color==='SHIELDED').length,spec:WF_PIG.spec('mxsho_a','K1')};
  });
  assert.equal(r.a,48);assert.equal(r.b,32);assert.equal(r.ta,48);assert.equal(r.tb,32);n+=4;
  assert.equal(r.k1.color,'GRY');assert.equal(r.k1.awg,20);n+=2;
  assert.equal(r.cross,38);assert.equal(r.uniq,38);n+=2;
  assert.ok(r.egtUnused&&r.noPower&&r.dup);n+=3;
  assert.equal(r.ign,8);assert.equal(r.inj,8);assert.equal(r.shield,8);n+=3;
  assert.equal(r.spec.status,'supplier');n++;
  assert.deepEqual(errs,[]);
  console.log('PASS flying lead: '+n+' assertions');
 }finally{await ctx.close();}
};
if(require.main===module){(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();try{await module.exports(b,process.argv[2]||'http://127.0.0.1:8765/index.html');}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});}
