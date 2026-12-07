const assert=require('node:assert/strict');
const hd=require('../wireforge-hd-import.js');
const doc={version:1.3,
 wireParts:[{id:'wp',color:'Red',gauge:{unit:'AWG',value:20}},{id:'wm',color:'Black',gauge:{unit:'Metric',value:2.5}}],
 connectors:[{id:'A',label:'ECU',cavities:[{id:'a1',signal:'+5V'},{id:'a2',signal:'GND'}],schematicPosition:{x:-300,y:60}}],
 splices:[{id:'S',schematicPosition:{x:0,y:0}}],
 groups:[{id:'G',name:'Group',document:{connectors:[{id:'B',label:'Sensor',cavities:[{id:'b1'},{id:'b2',notConnected:true}],schematicPosition:{x:30,y:30}}]}}],
 wires:[
  {id:'w1',color:'Red',partId:'wp',source:{id:'A',handle:'a1'},target:{id:'S',handle:'Splice'}},
  {id:'w2',color:'Red',source:{id:'S',handle:'Splice'},target:{id:'G-B',handle:'G-b1'}},
  {id:'w3',color:'Black',partId:'wm',source:{id:'A',handle:'a2'},target:{id:'G-B',handle:'G-b2'}},
  {id:'bad',color:'Red',source:{id:'A',handle:'nope'},target:{id:'S',handle:'Splice'}}]};
assert.ok(hd.isHarnessDesign(doc));
assert.ok(hd.isHarnessDesign({document:doc,documentId:'x'}));
assert.ok(!hd.isHarnessDesign({schema:'wireforge.saved-project.v1',version:1,project:{parts:[],wires:[]}}));
assert.ok(!hd.isHarnessDesign({parts:[],wires:[]}));
const {project:p}=hd.convert(doc,{name:'t'});
assert.equal(p.parts.length,3);assert.equal(p.wires.length,3);          // bad wire skipped
assert.equal(p.parts[0].t,'cust2');assert.deepEqual(p.parts[0].pl,{0:'+5V',1:'GND'});
assert.equal(p.parts[0].x,-60);assert.equal(p.parts[0].y,12);              // positions /5
assert.equal(p.parts[1].t,'cust2');assert.equal(p.parts[1].pl[1],'N/C');assert.equal(p.parts[2].t,'cust1');   // group member, notConnected
assert.deepEqual(p.wires[0].b,{p:3,i:0});                                  // splice
assert.deepEqual(p.wires[1].b,{p:2,i:0});                                  // qualified group ids
assert.equal(p.wires[0].awg,20);assert.equal(p.wires[2].awg,13);           // 2.5 mm2 -> 13 AWG
assert.equal(p.wires[0].sig,'+5V');
assert.ok(p.importMeta.conversionNotes.some(n=>/skipped/.test(n)));
console.log('hd-import ok');
