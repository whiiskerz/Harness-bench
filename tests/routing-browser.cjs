const assert=require('node:assert/strict');
module.exports=async function testRouting(browser,url){
 let n=0;
 const ctx=await browser.newContext({viewport:{width:1024,height:768},hasTouch:false,deviceScaleFactor:1});
 const page=await ctx.newPage(),errs=[];
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 const base=url.split('#')[0];
 try{
  await page.goto(base,{waitUntil:'domcontentloaded'});await page.evaluate(()=>{try{localStorage.clear()}catch(e){}});await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.evaluate(()=>showTab('vault')).catch(()=>{});await page.locator('[data-wfv="blank"]').first().evaluate(b=>b.click());
  await page.goto(base+'#studio',{waitUntil:'domcontentloaded'});await page.waitForSelector('.ds-shell');
  await page.locator('[data-fb="tpl"][data-id="ecu-bulkhead"]').click();
  const nid=async i=>page.evaluate(i=>S.wfFormboard.nodes.find(x=>x.partId===S.parts[i].id).id,i);
  // two wires on the first run via on-canvas cavities
  await page.locator('[data-fb="tapWire"]').click();
  await page.locator('#wfFormSvg [data-node="'+await nid(0)+'"]').first().click();await page.locator('.ds-ov [data-ov-cav][data-side="a"][data-i="0"]').click();
  await page.locator('#wfFormSvg [data-node="'+await nid(1)+'"]').first().click();await page.locator('.ds-ov [data-ov-cav][data-side="b"][data-i="0"]').click();
  await page.locator('.ds-ov [data-ov-cav][data-side="a"][data-i="1"]').click();await page.locator('.ds-ov [data-ov-cav][data-side="b"][data-i="1"]').click();
  assert.equal(await page.evaluate(()=>S.wires.length),2);
  await page.locator('[data-fb="tapWire"]').first().click();
  const snap=()=>page.evaluate(()=>JSON.stringify({w:S.wires.map(w=>[w.id,w.a,w.b]),l:S.wfFormboard.segments.map(s=>[s.id,s.a,s.b,s.length,s.loop])}));
  await page.evaluate(()=>{const s=S.wfFormboard.segments[0];s.length=14;s.loop=3;s.sleeve='DR-25';});
  await page.locator('[data-fb="fit"]').click();
  const before=await snap();
  await page.locator('[data-fb="tools"]').click();
  // routing modes change geometry only
  const segPath=()=>page.evaluate(()=>document.querySelector('#wfFormSvg [data-seg] path:nth-of-type(2)').getAttribute('d'));
  assert.match(await segPath(),/ C/);n++;
  await page.locator('[data-fb="route"]').click();
  assert.equal(await page.evaluate(()=>S.wfFormboard.routeMode),'auto');
  const ap=await segPath();assert.ok(!/ C/.test(ap)&&/ L/.test(ap));n++;
  await page.locator('[data-fb="route"]').click();assert.equal(await page.evaluate(()=>S.wfFormboard.routeMode),'angled');
  await page.locator('[data-fb="route"]').click();assert.equal(await page.evaluate(()=>S.wfFormboard.routeMode),'manual');
  assert.equal(await snap(),before);n++;
  // DR-25 distinct look: transition caps + exposed conductors
  const svgHtml=await page.locator('#wfFormSvg').innerHTML();
  assert.ok((svgHtml.match(/stroke="#0b0f11"/g)||[]).length>=2);n++;
  assert.ok((svgHtml.match(/stroke-width="3\.6"/g)||[]).length>=2);n++;
  // tidy: scramble positions, then tidy
  await page.evaluate(()=>{S.wfFormboard.nodes.forEach((q,i)=>{q.x=300+(i*97)%400;q.y=200+(i*211)%500;});});
  await page.locator('[data-fb="tidy"]').click();
  const pos=await page.evaluate(()=>S.wfFormboard.nodes.map(q=>[q.x,q.y]));
  const uniq=new Set(pos.map(p=>p.join(',')));assert.equal(uniq.size,pos.length);n++;
  assert.equal(await snap(),before);n++;
  assert.equal(await page.evaluate(()=>S.wfFormboard.routeMode),'auto');
  // waypoints in manual mode
  await page.locator('[data-fb="route"]').click();await page.locator('[data-fb="route"]').click();await page.locator('[data-fb="route"]').click();
  const seg=await page.evaluate(()=>S.wfFormboard.segments[0].id);
  const r=await page.evaluate(id=>{const e=document.querySelector('#wfFormSvg [data-seg="'+id+'"] path');const b=e.getBoundingClientRect();return{x:b.x+b.width/2,y:b.y+b.height/2}},seg);
  await page.mouse.click(r.x,r.y);await page.waitForTimeout(200);
  if(await page.locator('[data-fb="editRun"]').count())await page.locator('[data-fb="editRun"]').click();
  await page.locator('[data-fb="wpAdd"]').click();
  assert.equal(await page.evaluate(()=>S.wfFormboard.segments[0].pts.length),1);n++;
  const wb=await page.locator('[data-wp]').first().boundingBox();
  await page.mouse.move(wb.x+wb.width/2,wb.y+wb.height/2);await page.mouse.down();await page.mouse.move(wb.x+wb.width/2+30,wb.y+wb.height/2+70,{steps:6});await page.mouse.up();
  const moved=await page.evaluate(()=>S.wfFormboard.segments[0].pts[0]);assert.ok(moved);n++;
  assert.equal(await snap(),before);n++;
  // twisted pair + shield drawn in individual view
  await page.evaluate(()=>{S.wires.forEach(w=>{w.tw='g1';});S.wires[0].wfShield={id:'s1'};});
  await page.locator('[data-fb="lookWires"]').click();
  const wh=await page.locator('#wfFormSvg').innerHTML();assert.ok(wh.includes('stroke-dasharray="1.6 6"'));assert.ok(wh.includes('#c5cfd3'));n++;
  // demos: tidy + auto routing never change connectivity or measurements
  for(const demo of ['hd30','ls']){
   await page.locator('#dsDemoSelect').selectOption(demo);await page.waitForTimeout(900);
   const b=await snap();const cnt=await page.evaluate(()=>[S.parts.length,S.wires.length]);
   await page.locator('[data-fb="tidy"]').click();await page.waitForTimeout(300);
   assert.equal(await snap(),b);assert.deepEqual(await page.evaluate(()=>[S.parts.length,S.wires.length]),cnt);n++;
  }
  assert.deepEqual(errs,[]);
  console.log('PASS routing + appearance: '+n+' assertions');
 }finally{await ctx.close();}
};
if(require.main===module){(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();try{await module.exports(b,process.argv[2]||'http://localhost:8765/index.html');}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});}
