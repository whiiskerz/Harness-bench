const assert=require('node:assert/strict');
module.exports=async function testLoomGraphics(browser,url){
 const ctx=await browser.newContext({viewport:{width:1024,height:768},hasTouch:true,deviceScaleFactor:1});
 const page=await ctx.newPage(),errs=[];let n=0;
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 const base=url.split('#')[0];
 try{
  await page.goto(base,{waitUntil:'domcontentloaded'});await page.evaluate(()=>{try{localStorage.clear()}catch(e){}});await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.evaluate(()=>showTab('vault')).catch(()=>{});await page.locator('[data-wfv="blank"]').first().evaluate(b=>b.click());
  await page.goto(base+'#studio',{waitUntil:'domcontentloaded'});await page.waitForSelector('.ds-shell');
  const mk=async(name,text,x,y)=>{await page.locator('.ds-first [data-fb="firstCustom"]').first().tap();await page.locator('#usrName').fill(name);await page.locator('#usrLabels').fill(text);await page.locator('#usrSave').uncheck();await page.locator('[data-fb="firstMake"]').tap();const b=await page.locator('#wfFormSvg').boundingBox();await page.touchscreen.tap(b.x+x,b.y+y);};
  const twelve=Array.from({length:12},(_,i)=>(i+1)+'=Pin '+(i+1)).join('\n');
  await mk('BIG12',twelve,200,130);
  await page.locator('button[aria-label="Parts"]').tap();await page.locator('#dsPartQ').fill('BIG12');await page.locator('#dsPartRes .ds-part').first().tap();
  const b=await page.locator('#wfFormSvg').boundingBox();await page.touchscreen.tap(b.x+560,b.y+130);
  // generic graphic: 12 cavity circles per connector, front view by default
  assert.equal(await page.locator('#wfFormSvg [data-cav-i]').count(),24);n++;
  assert.ok((await page.locator('#wfFormSvg').innerHTML()).includes('data-face="front"'));n++;
  const tapSeg=async id=>{const r=await page.locator('#wfFormSvg [data-seg="'+id+'"] path').nth(1).evaluate(e=>{const b=e.getBoundingClientRect();return{x:b.x+b.width/2,y:b.y+b.height/2}});await page.touchscreen.tap(r.x,r.y);};
  const nid=async i=>page.evaluate(i=>S.wfFormboard.nodes.find(x=>x.partId===S.parts[i].id).id,i);
  // rear view toggle mirrors the face
  await page.locator('[data-node="'+await nid(0)+'"]').first().tap();
  await page.locator('[data-fb="partRear"]').tap();
  assert.ok((await page.locator('#wfFormSvg').innerHTML()).includes('data-face="rear"'));n++;
  // wire it by tapping cavities
  await page.locator('[data-fb="tapWire"]').tap();await page.locator('[data-fb="twOv"]').tap();
  await page.locator('[data-node="'+await nid(0)+'"]').first().tap();await page.locator('.ds-tw [data-fb="twCav"][data-side="a"][data-i="0"]').tap();
  await page.locator('[data-node="'+await nid(1)+'"]').first().tap();await page.locator('.ds-tw [data-fb="twCav"][data-side="b"][data-i="0"]').tap();
  assert.equal(await page.evaluate(()=>S.wires.length),1);n++;
  await page.locator('[data-fb="tapWire"]').first().tap();
  // service loop + conductors
  const seg=await page.evaluate(()=>S.wfFormboard.segments[0].id);
  await tapSeg(seg);await page.waitForTimeout(300);if(await page.locator('[data-fb="editRun"]').count())await page.locator('[data-fb="editRun"]').tap();
  await page.locator('#fbLength').fill('10');await page.locator('#fbLoop').fill('6');await page.locator('[data-fb="segSave"]').tap();
  assert.equal(await page.evaluate(()=>S.wfFormboard.segments[0].loop),6);n++;
  assert.ok((await page.locator('#wfFormSvg').innerHTML()).includes('SL 6.0 in'));n++;
  const run=await page.evaluate(()=>{const g=S.wfFormboard;return g.segments[0].length+g.segments[0].loop});assert.equal(run,16);
  await page.locator('[data-fb="studioCuts"]').first().tap();
  assert.match(await page.locator('.ds-report').textContent(),/16\.0/);n++;
  await page.locator('[data-fb="design"]').first().tap();
  await tapSeg(seg);await page.waitForTimeout(300);if(await page.locator('[data-fb="editRun"]').count())await page.locator('[data-fb="editRun"]').tap();
  await page.locator('[data-fb="segExpand"]').tap();
  assert.equal(await page.evaluate(id=>S.wfFormboard.segments.find(s=>s.id===id).expanded,seg),true);n++;
  assert.deepEqual(errs,[]);
  console.log('PASS loom + graphics: '+n+' assertions');
 }finally{await ctx.close();}
};
if(require.main===module){(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();try{await module.exports(b,process.argv[2]||'http://localhost:8765/index.html');}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});}
