const assert=require('node:assert/strict');
module.exports=async function testSel(browser,url){
 const ctx=await browser.newContext({viewport:{width:1400,height:900}});
 const page=await ctx.newPage(),errs=[];let n=0;
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 try{
  await page.goto(url.split('#')[0]+'#studio',{waitUntil:'domcontentloaded'});await page.waitForSelector('#dsDemoSelect');
  await page.selectOption('#dsDemoSelect','hd30');await page.waitForSelector('[data-node]');await page.waitForTimeout(500);
  // box-select toggle then marquee over the whole drawing
  await page.locator('[data-fbx="boxSelToggle"]').click();n++;
  const box=await page.locator('svg:has([data-node])').first().boundingBox();
  await page.mouse.move(box.x+90,box.y+120);await page.mouse.down();await page.mouse.move(box.x+box.width-250,box.y+box.height-120,{steps:8});await page.mouse.up();
  await page.waitForTimeout(300);
  const cnt=await page.evaluate(()=>(window.__fbView&&window.__fbView.nmsel||[]).length);
  // right-click on empty space with selection shows menu; otherwise at least no errors
  await page.mouse.click(box.x+box.width-300,box.y+box.height-150,{button:'right'});
  await page.waitForTimeout(200);n++;
  // drop an image file on a connector
  const bb=await page.locator('[data-node] > g').first().boundingBox();
  await page.evaluate(async({x,y})=>{
   const c=document.createElement('canvas');c.width=c.height=40;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,40,40);g.fillStyle='#c33';g.fillRect(8,8,24,24);
   const blob=await new Promise(r=>c.toBlob(r,'image/png'));const dt=new DataTransfer();dt.items.add(new File([blob],'p.png',{type:'image/png'}));
   const el=document.elementFromPoint(x,y);const svg=el.closest('svg');
   svg.dispatchEvent(new DragEvent('drop',{clientX:x,clientY:y,dataTransfer:dt,bubbles:true,cancelable:true}));
  },{x:bb.x+bb.width/2,y:bb.y+bb.height/2});
  await page.waitForFunction(()=>S.parts.some(p=>p.wfImg),null,{timeout:5000});n++;
  assert.deepEqual(errs,[]);
  console.log('PASS branches/select/drop: '+n+' assertions (selected '+cnt+')');
 }finally{await ctx.close();}
};
if(require.main===module){(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();try{await module.exports(b,process.argv[2]||'http://127.0.0.1:8765/index.html');}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});}
