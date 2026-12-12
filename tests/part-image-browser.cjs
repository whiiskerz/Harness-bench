const assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path');
module.exports=async function testPartImage(browser,url){
 const ctx=await browser.newContext({viewport:{width:1400,height:900},hasTouch:true});
 const page=await ctx.newPage(),errs=[];let n=0;
 page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
 const base=url.split('#')[0];
 try{
  await page.goto(base+'#studio',{waitUntil:'domcontentloaded'});await page.waitForSelector('#dsDemoSelect');
  await page.selectOption('#dsDemoSelect','hd30');await page.waitForSelector('[data-node]');
  const b64=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=200;c.height=120;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,200,120);x.fillStyle='#222';x.fillRect(50,30,100,60);x.fillStyle='#2a8';x.fillRect(50,55,100,8);return c.toDataURL('image/png').split(',')[1];});
  const f=path.join(os.tmpdir(),'lw-part-test.png');fs.writeFileSync(f,Buffer.from(b64,'base64'));
  const bb=await page.locator('[data-node] > g').first().boundingBox();await page.touchscreen.tap(bb.x+bb.width/2,bb.y+bb.height/2);
  await page.locator('[data-fb="imgUpload"]').first().waitFor();
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.locator('[data-fb="imgUpload"]').first().tap()]);
  await chooser.setFiles(f);n++;
  await page.waitForFunction(()=>S.parts.some(p=>p.wfImg));
  const r=await page.evaluate(()=>{const p=S.parts.find(p=>p.wfImg);return{cleaned:p.wfImg.cleaned,w:p.wfImg.w,h:p.wfImg.h,svg:document.querySelectorAll('#wfFormSvg image').length};});
  assert.equal(r.cleaned,true);n++;
  assert.ok(r.w<=110&&r.w>=90&&r.h<=70&&r.h>=50,JSON.stringify(r));n++;
  assert.ok(r.svg>=1);n++;
  await page.locator('[data-fb="imgClear"]').first().tap();
  await page.waitForFunction(()=>!S.parts.some(p=>p.wfImg));n++;
  assert.deepEqual(errs,[]);
  console.log('PASS part image: '+n+' assertions');
 }finally{await ctx.close();}
};
if(require.main===module){(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();try{await module.exports(b,process.argv[2]||'http://127.0.0.1:8765/index.html');}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});}
