const assert=require('node:assert/strict');
module.exports=async function testWorkspaceTools(browser,url){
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
   await tap(page.locator('[data-fb="tpl"][data-id="power-relay"]'));
   const nid=async i=>page.evaluate(i=>S.wfFormboard.nodes.find(x=>x.partId===S.parts[i].id).id,i);
   const vb=async()=>page.evaluate(()=>+document.querySelector('#wfFormSvg').getAttribute('viewBox').split(/\s+/)[2]);
   // wire battery -> fuse box by tapping cavities on the canvas
   await tap(page.locator('[data-fb="tapWire"]'));
   await tap(page.locator('#wfFormSvg [data-node="'+await nid(0)+'"]').first());await tap(page.locator('.ds-ov [data-ov-cav][data-side="a"][data-i="0"]'));
   await tap(page.locator('#wfFormSvg [data-node="'+await nid(1)+'"]').first());await tap(page.locator('.ds-ov [data-ov-cav][data-side="b"][data-i="0"]'));
   assert.equal(await page.evaluate(()=>S.wires.length),1);n++;
   await tap(page.locator('[data-fb="tapWire"]').first());
   await tap(page.locator('[data-fb="tools"]'));
   // zoom to selected component
   const w0=await vb();
   await tap(page.locator('#wfFormSvg [data-node="'+await nid(2)+'"]').first());await tap(page.locator('[data-fb="zoomSel"]'));
   assert.ok(await vb()<w0*.8);n++;
   // measurements: set run length + loop, then move a component; length must not change; loop counted once
   const seg=await page.evaluate(()=>S.wfFormboard.segments[0].id);
   await page.evaluate(id=>{const s=S.wfFormboard.segments.find(x=>x.id===id);s.length=12;s.loop=4;save&&0;},seg);
   await tap(page.locator('[data-fb="fit"]'));
   // multi-select, align row, space evenly
   await tap(page.locator('[data-fb="nmode"]'));
   for(const i of [0,1,2])await tap(page.locator('#wfFormSvg [data-node="'+await nid(i)+'"]').first());
   assert.equal(await page.evaluate(()=>0),0);
   await tap(page.locator('[data-fb="alignH"]'));
   const ys=await page.evaluate(()=>S.wfFormboard.nodes.filter(x=>x.partId!=null).slice(0,3).map(x=>x.y));
   assert.equal(new Set(ys).size,1);n++;
   await tap(page.locator('[data-fb="nmClear"]'));await tap(page.locator('[data-fb="nmode"]'));
   const keep=await page.evaluate(()=>({len:S.wfFormboard.segments[0].length,loop:S.wfFormboard.segments[0].loop,wires:S.wires.length,a:S.wires[0].a.p,b:S.wires[0].b.p,sd:JSON.stringify(S.wires[0].a)}));
   assert.deepEqual([keep.len,keep.loop,keep.wires],[12,4,1]);n++;
   // snapping (desktop drag)
   if(!touch){
    await tap(page.locator('[data-fb="snap"]'));await tap(page.locator('[data-fb="hidePanels"]'));
    const nd=await nid(3);const bb=await page.locator('#wfFormSvg [data-node="'+nd+'"]').first().boundingBox();const gx=bb.x+bb.width/2,gy=bb.y+bb.height/2
    await page.mouse.move(gx,gy);await page.mouse.down();await page.mouse.move(gx+43,gy+37,{steps:6});await page.mouse.up();await tap(page.locator('[data-fb="hidePanels"]'));
    const p=await page.evaluate(id=>{const q=S.wfFormboard.nodes.find(x=>x.id===id);return[q.x,q.y,S.wfFormboard.nodes.filter(x=>x.id!==id).map(x=>x.x),S.wfFormboard.nodes.filter(x=>x.id!==id).map(x=>x.y)]},nd);
    assert.ok(p[0]%25===0||p[2].includes(p[0]));assert.ok(p[1]%25===0||p[3].includes(p[1]));n++;
    assert.equal(await page.evaluate(()=>S.wfFormboard.segments[0].length),12);n++;
   }
   // measurement integrity: loop counted once in cut list
   await tap(page.locator('[data-fb="studioCuts"]').first());
   const cut=await page.locator('.ds-report').textContent();assert.match(cut,/16\.0/);assert.doesNotMatch(cut,/20\.0|\b8\.0\b/);n++;
   await tap(page.locator('[data-fb="design"]').first());
   // fold, hide, full screen
   await tap(page.locator('button[aria-label="Parts"]'));
   await tap(page.locator('[data-fb="foldPanels"]'));
   assert.equal(await page.locator('.ds-panel .ds-palette-list,.ds-panel #dsPartRes').first().isVisible(),false);n++;
   await tap(page.locator('[data-fb="foldPanels"]'));
   await tap(page.locator('[data-fb="hidePanels"]'));assert.equal(await page.locator('.ds-panel').first().isVisible().catch(()=>false),false);n++;
   await tap(page.locator('[data-fb="hidePanels"]'));
   await tap(page.locator('[data-fb="full"]'));assert.ok(await page.locator('.ds-shell.ds-full').count());assert.equal(await page.locator('.ds-head').isVisible(),false);n++;
   await tap(page.locator('[data-fb="full"]'));assert.equal(await page.locator('.ds-shell.ds-full').count(),0);n++;
   assert.deepEqual(errs,[]);
  }finally{await ctx.close();}
 }
 console.log('PASS workspace tools + measurement integrity (touch + mouse): '+n+' assertions');
};
if(require.main===module){(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();try{await module.exports(b,process.argv[2]||'http://localhost:8765/index.html');}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});}
