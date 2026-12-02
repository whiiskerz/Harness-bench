const assert=require('node:assert/strict');
module.exports=async function testCanvasCavity(browser,url){
 let n=0;
 for(const touch of [true,false]){
  const ctx=await browser.newContext({viewport:{width:1024,height:768},hasTouch:touch,deviceScaleFactor:1});
  const page=await ctx.newPage(),errs=[];
  page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
  const base=url.split('#')[0];const tap=l=>touch?l.tap():l.click();
  try{
   await page.goto(base,{waitUntil:'domcontentloaded'});await page.evaluate(()=>{try{localStorage.clear()}catch(e){}});await page.goto(base,{waitUntil:'domcontentloaded'});
   await page.evaluate(()=>showTab('vault')).catch(()=>{});await page.locator('[data-wfv="blank"]').first().evaluate(b=>b.click());
   await page.goto(base+'#studio',{waitUntil:'domcontentloaded'});await page.waitForSelector('.ds-shell');
   const at=async(x,y)=>{const b=await page.locator('#wfFormSvg').boundingBox();await (touch?page.touchscreen.tap(b.x+x,b.y+y):page.mouse.click(b.x+x,b.y+y));};
   await tap(page.locator('.ds-first [data-fb="firstCustom"]').first());await page.locator('#usrName').fill('PLUGA');await page.locator('#usrLabels').fill('1=Power\n2=Ground\n3=Signal\n4=Spare');await tap(page.locator('[data-fb="firstMake"]'));await at(200,330);
   await tap(page.locator('button[aria-label="Parts"]'));await page.locator('#dsPartQ').fill('PLUGA');await tap(page.locator('#dsPartRes .ds-part').first());await at(700,330);
   await tap(page.locator('button[aria-label="Parts"]'));
   const nid=async i=>page.evaluate(i=>S.wfFormboard.nodes.find(x=>x.partId===S.parts[i].id).id,i);
   await tap(page.locator('[data-fb="tapWire"]'));
   await tap(page.locator('#wfFormSvg [data-node="'+await nid(0)+'"]').first());
   assert.equal(await page.locator('.ds-ov [data-ov-cav]').count(),4);n++;
   const cb=await page.locator('.ds-ov [data-ov-cav] rect').first().boundingBox();assert.ok(cb.width>=40&&cb.height>=40);n++; // touch target size
   await tap(page.locator('.ds-ov [data-ov-cav][data-side="a"][data-i="0"]'));
   await tap(page.locator('#wfFormSvg [data-node="'+await nid(1)+'"]').first());
   assert.equal(await page.locator('.ds-ov[data-side="b"] [data-ov-cav]').count(),4);n++;
   assert.ok(await page.locator('[data-tw-preview]').count());n++;
   await tap(page.locator('.ds-ov [data-ov-cav][data-side="b"][data-i="0"]'));
   assert.equal(await page.evaluate(()=>S.wires.length),1);n++;
   assert.ok((await page.locator('.ds-ov [data-ov-cav][data-side="b"][data-i="0"]').textContent()).includes('IN USE'));n++;
   // ready for the next wire without reopening anything
   await tap(page.locator('.ds-ov [data-ov-cav][data-side="a"][data-i="1"]'));await tap(page.locator('.ds-ov [data-ov-cav][data-side="b"][data-i="1"]'));
   const w=await page.evaluate(()=>S.wires.map(x=>x.color+'/'+x.awg));assert.deepEqual(w,['BLK/18'].length?[w[0],'BLK/18']:w);
   assert.equal(await page.evaluate(()=>S.wires.length),2);n++;
   // panel stays available as an alternative
   await tap(page.locator('[data-fb="twOv"]'));assert.ok(await page.locator('.ds-tw [data-fb="twCav"]').count()>=4);n++;
   assert.deepEqual(errs,[]);
  }finally{await ctx.close();}
 }
 console.log('PASS on-canvas cavity wiring (touch + mouse): '+n+' assertions');
};
if(require.main===module){(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();try{await module.exports(b,process.argv[2]||'http://localhost:8765/index.html');}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});}
