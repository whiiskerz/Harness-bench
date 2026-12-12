const test=require('node:test'),assert=require('node:assert/strict');
const FB=require('../wireforge-formboard.js');
test('lay take-up: centre straight, outer rings sqrt(1+(pi/12)^2)',()=>{
  assert.equal(FB.layFactor({laid:true},0),1);
  assert.equal(FB.layFactor({laid:false},3),1);
  assert.ok(Math.abs(FB.layFactor({laid:true},1)-1.03372)<1e-4);
  assert.ok(Math.abs(FB.layFactor({laid:true,layRatio:16},2)-Math.sqrt(1+Math.pow(Math.PI/16,2)))<1e-9);
});
test('cut length: laid run adds take-up, then service loop and allowances',()=>{
  const g={nodes:[{id:'a',partId:1,x:0,y:0},{id:'b',partId:2,x:100,y:0}],segments:[{id:'s',a:'a',b:'b',length:10,loop:2,laid:true}],allowance:1,slack:0,packing:.65,od:{}};
  const wires=[0,1,2].map(i=>({id:i,a:{p:1,i},b:{p:2,i}}));
  const r=FB.analyze(g,wires,[{id:1},{id:2}]).rows;
  assert.equal(r[0].run,12);
  assert.ok(Math.abs(r[1].run-(10*1.03372+2))<1e-3);
  assert.ok(Math.abs(r[1].cut-(r[1].run+2))<1e-9);
  assert.ok(r[1].takeup>0.33&&r[0].takeup===0);
  g.segments[0].laid=false;
  assert.equal(FB.analyze(g,wires,[{id:1},{id:2}]).rows[1].run,12);
});
