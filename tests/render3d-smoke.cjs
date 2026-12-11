const {chromium}=require('playwright');
const assert=require('node:assert/strict');
let activeBrowser=null;
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
 activeBrowser=browser;
 const page=await browser.newPage({acceptDownloads:true,viewport:{width:1420,height:900}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')console.error('BROWSER:',e.text())});
 await page.goto('http://127.0.0.1:8765/index.html',{waitUntil:'domcontentloaded'});
 await page.locator('#wfEditorFinish').evaluate(el=>{el.value='copper';el.dispatchEvent(new Event('change',{bubbles:true}))});
 assert.equal(await page.locator('html').getAttribute('data-wf-finish'),'copper');
 await page.reload({waitUntil:'domcontentloaded'});
 assert.equal(await page.locator('#wfEditorFinish').inputValue(),'copper','Editor finish persists across reloads');
 await page.evaluate(()=>{
   S.parts.push(
    {id:nid(),t:'mxrace48',name:'Smoke MaxxECU C1 · 48-way',x:3000,y:3000,pl:{}},
    {id:nid(),t:'mxrace32',name:'Smoke MaxxECU C2 · 32-way',x:3600,y:3000,pl:{}},
    {id:nid(),t:'starter',name:'Smoke starter motor',x:4200,y:3000,pl:{}}
   );save();
 });
 const original=await page.evaluate(()=>({parts:S.parts.length,wires:S.wires.length,version:APP_VERSION}));
 assert.ok(original.parts>1,'starter project should contain parts');
 assert.ok(original.wires>1,'starter project should contain wires');
 await page.evaluate(()=>showTab('formboard'));
 await page.locator('[data-fb="advanced"]').click();
 await page.locator('.fb-workspace').waitFor();
 await page.locator('.fb-more-tools summary').click();
 await page.locator('[data-fb="hardware3d"]').click();
 await page.waitForURL('**/render3d.html',{timeout:20000});
 await page.waitForFunction(()=>document.querySelector('#loading')?.hidden===true || document.querySelector('#loadingTitle')?.textContent?.includes('Could not render'),null,{timeout:60000});
 assert.equal(await page.locator('#loading').isHidden(),true,'3D engine failed before scene became ready; '+errors.join(' | '));
 const state=await page.evaluate(()=>({
   parts:+document.querySelector('#countParts').textContent,
   wires:+document.querySelector('#countWires').textContent,
   canvas:document.querySelector('canvas').width,
   source:JSON.parse(localStorage.getItem('wireforge-3d-scene-v1'))
 }));
 const stats=await page.evaluate(()=>window.__WF3D_STATS);
 assert.ok(stats&&stats.models.deutsch>1,'Deutsch housings should render in 3D');
 assert.ok(Number.isInteger(stats.spliceNodes),'3D scene reports its inline and sensor-ground splice assemblies');
 assert.ok(stats.models.starter>=1,'Starter should render as a dedicated two-stud assembly');
 assert.ok(stats.models.connector>=2,'MaxxECU 48- and 32-way connector housings should render as detailed connector assemblies');
 const cavities=await page.evaluate(()=>window.__WF3D_REAR_PORTS);
 const starterPart=state.source.parts.find(p=>p.type==='starter'||/starter motor/i.test(p.name||''));
 const starterAudit=cavities.find(q=>String(q.id)===String(starterPart?.id));
 assert.ok(starterAudit&&starterAudit.exits.length===2,'Starter exposes two independent ring-terminal stud connection points');
 assert.notDeepEqual(starterAudit.exits[0].p,starterAudit.exits[1].p,'Starter B+ and IGN studs must be physically distinct');
 assert.ok(cavities.length>=2,'Deutsch models must expose rear cavity port positions');
 for(const connector of cavities){
   const exits=connector.exits;
   assert.ok(exits.length>=2,'Connector exposes indexed terminal positions');
   const positions=exits.map(x=>x.p.map(n=>n.toFixed(5)).join(','));
   assert.equal(new Set(positions).size,exits.length,'Every rear cavity must have its own physical exit');
   assert.ok(exits.every(q=>q.direction.every(Number.isFinite)),'Every cavity has a finite outward tangent');
 }
 const exitAudit=await page.evaluate(()=>window.__WF3D_EXIT_AUDIT);
 assert.ok(exitAudit.length>=10,'Sample at least ten actual connector-to-wire exits');
 for(const check of exitAudit){
   if(check.fromError!==null)assert.ok(check.fromError<.00001,'Wire '+check.wireId+' start must match its rear seal port: '+check.fromError);
   if(check.toError!==null)assert.ok(check.toError<.00001,'Wire '+check.wireId+' end must match its rear seal port: '+check.toError);
   assert.ok(check.originStep===null||check.originStep>0,'Connector pigtail must not collapse into a point');
 }
 assert.ok(stats.models.leash>=1,'Leash board assembly should render');
 assert.ok(stats.models.relay>=1,'Socketed relay should render');
 assert.ok(stats.paintedWires>=60,'3D insulated wires should render');
 assert.ok(stats.paintedSleeves>=1,'3D loom sleeves should render');
 assert.equal(state.parts,original.parts);
 assert.equal(state.wires,original.wires);
 assert.ok(state.canvas>100,'canvas needs a real viewport');
 assert.ok(state.source.wires.some(w=>w.points.length>=2),'routed wire points exported');
 await page.locator('[data-hardware-focus="deutsch"]').click();
 await page.locator('[data-view="rear"]').click();
 assert.match(await page.locator('#viewMode').textContent(),/WIRE SIDE/);
 await page.locator('#search').fill('Smoke MaxxECU C1');
 await page.locator('#itemList button').first().click();
 await page.locator('[data-view="rear"]').click();
 assert.match(await page.locator('#viewMode').textContent(),/WIRE SIDE/,'MaxxECU multiway connector also exposes a wire-side view');
 await page.locator('[data-hardware-focus="deutsch"]').click();
 await page.locator('#isolateRuns').click();
 const isolated=await page.evaluate(()=>window.__WF3D_FOCUS);
 assert.ok(isolated.active&&isolated.visible>0&&isolated.hidden>0,'isolation should keep connected wires and hide unrelated runs');
 await page.locator('#isolateRuns').click();
 assert.equal(await page.locator('#isolateRuns').getAttribute('aria-pressed'),'false');
 await page.locator('#studioFinish').selectOption('copper');
 assert.equal(await page.locator('body').getAttribute('data-finish'),'copper');
 await page.locator('#showcaseBtn').click();
 assert.equal(await page.locator('#showcaseBtn').getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('#layerGrid').isChecked(),false);
 const showcase=await page.evaluate(()=>window.__WF3D_FOCUS);
 assert.ok(showcase.active&&showcase.visible>0&&showcase.hidden>0,'showcase isolates wiring');
 await page.screenshot({path:'wireforge-3d-showcase-titanium.png',fullPage:true});
 await page.locator('#showcaseBtn').click();
 assert.equal(await page.locator('#showcaseBtn').getAttribute('aria-pressed'),'false');
 assert.equal(await page.locator('#layerGrid').isChecked(),true);
 await page.locator('#studioFinish').selectOption('stealth');
 assert.equal(await page.locator('body').getAttribute('data-finish'),'stealth');
 await page.locator('#studioFinish').selectOption('ice');
 await page.locator('#pigtailLength').evaluate(el=>{el.value='70';el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))});
 assert.equal(await page.locator('#pigtailValue').textContent(),'70 px');
 await page.locator('#wireTracers').uncheck();
 await page.locator('#canTwists').uncheck();
 await page.locator('#wireTracers').check();
 await page.locator('#canTwists').check();
 await page.screenshot({path:'wireforge-3d-desktop-realism.png',fullPage:true});
 await page.locator('[data-view="top"]').click();
 assert.match(await page.locator('#viewMode').textContent(),/TOP/);
 await page.locator('#layerParts').uncheck();
 assert.equal(await page.locator('#layerParts').isChecked(),false);
 await page.locator('#layerParts').check();
 await page.locator('#search').fill('CAN');
 assert.ok(await page.locator('#itemList button').count()>0,'search should return CAN circuits');
 const [png]=await Promise.all([page.waitForEvent('download',{timeout:30000}),page.locator('#savePng').click()]);
 assert.match(png.suggestedFilename(),/\.png$/);
 const [json]=await Promise.all([page.waitForEvent('download',{timeout:15000}),page.locator('#saveJson').click()]);
 assert.match(json.suggestedFilename(),/\.json$/);
 const [glb]=await Promise.all([page.waitForEvent('download',{timeout:60000}),page.locator('#saveGlb').click()]);
 assert.match(glb.suggestedFilename(),/\.glb$/);
 const fs=require('node:fs');
 const bytes=fs.readFileSync(await glb.path());
 assert.equal(bytes.subarray(0,4).toString('utf8'),'glTF','3D GLB file should have glTF binary magic');
 await page.setViewportSize({width:390,height:844});
 await page.waitForTimeout(300);
 const mobile=await page.evaluate(()=>{const c=document.getElementById('viewport'),r=c.getBoundingClientRect();return{width:r.width,height:r.height}});
 assert.ok(mobile.width>150&&mobile.height>180,'Mobile canvas should be visibly sized');
 await page.screenshot({path:'wireforge-3d-test-preview.png',fullPage:true});
 assert.ok(!errors.length,'No uncaught page errors: '+errors.join(' / '));
 console.log(JSON.stringify({passed:true,parts:state.parts,wires:state.wires,samplePoints:state.source.wires[0].points.length,download:png.suggestedFilename()},null,2));
 await browser.close();
})().catch(async err=>{console.error(err);try{await activeBrowser?.close()}catch{}process.exitCode=1});
