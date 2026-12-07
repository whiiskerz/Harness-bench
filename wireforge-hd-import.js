/* Loomwright: harness.design (JSON v1.x) -> Loomwright project converter.
 * Usage: WF_HD.isHarnessDesign(raw) / WF_HD.convert(raw, {name}) -> {project, notes}
 * Pure data transform, no DOM. Nothing is invented: lengths stay 0 (TBD), gauge falls back to 18 AWG
 * (flagged in notes) when the source wire has no wire part.
 */
(function(root){
'use strict';
const MAX_PINS=60;
const POS_SCALE=5;           // harness.design canvas units -> Loomwright canvas units
const DEFAULT_AWG=18;
// Metric (mm^2) -> nearest common AWG. Source gauges in harness.design are cross-section in mm^2.
const MM2_TO_AWG=[[0.2,24],[0.35,22],[0.5,20],[0.75,18],[1,17],[1.5,16],[2,14],[2.5,13],[4,11],[6,9],[10,7],[16,5],[25,3]];
function metricToAwg(mm2){let best=MM2_TO_AWG[0],d=1e9;for(const r of MM2_TO_AWG){const x=Math.abs(r[0]-mm2);if(x<d){d=x;best=r}}return best[1]}
function gaugeToAwg(g){
  if(!g||typeof g.value!=='number')return null;
  if(g.unit==='AWG')return Math.round(g.value);
  if(g.unit==='Metric')return metricToAwg(g.value);
  if(g.unit==='cmil'){const mm2=g.value*5.067e-4;return metricToAwg(mm2)}
  if(g.unit==='kcmil'){const mm2=g.value*0.5067;return metricToAwg(mm2)}
  return null;
}
const isObj=v=>v&&typeof v==='object'&&!Array.isArray(v);

function unwrap(raw){
  if(isObj(raw)&&isObj(raw.document)&&raw.document.version!==undefined)return raw.document; // MCP-style wrapper
  return raw;
}
function isHarnessDesign(raw){
  const d=unwrap(raw);
  if(!isObj(d)||Array.isArray(d.parts)&&Array.isArray(d.wires)&&!Array.isArray(d.connectors))return false;
  if(typeof d.version!=='number')return false;
  return Array.isArray(d.connectors)||Array.isArray(d.splices)||Array.isArray(d.wires)&&d.wires.some(w=>w&&w.source&&w.target);
}

// Collect every component, flattening groups. Members of a group are referenced by wires as `<groupId>-<localId>`.
function collect(doc){
  const kinds=['connectors','splices','terminals','diodes','resistors'];
  const out={connectors:[],splices:[],terminals:[],diodes:[],resistors:[]};
  const seen=new Set();
  const take=(src,prefix)=>{
    for(const k of kinds)for(const c of src[k]||[]){
      if(!c||c.id===undefined)continue;
      const qid=prefix+c.id;
      if(seen.has(qid))continue;seen.add(qid);
      const cavs=(c.cavities||[]).map(v=>Object.assign({},v,{qid:prefix+v.id}));
      out[k].push(Object.assign({},c,{qid,cavities:cavs}));
    }
  };
  take(doc,'');
  const walk=(groups,prefix)=>{for(const g of groups||[]){
    if(!g||!isObj(g.document))continue;
    const p=prefix+g.id+'-';take(g.document,p);walk(g.document.groups,p);
  }};
  walk(doc.groups,'');
  return out;
}

function convert(raw,opts){
  opts=opts||{};
  const doc=unwrap(raw);
  if(!isHarnessDesign(doc))throw new Error('Not a harness.design JSON document');
  const notes=[],warn=[];
  const comps=collect(doc);
  const wireParts=new Map((doc.wireParts||[]).map(p=>[p.id,p]));
  const parts=[],wires=[];
  const byQid=new Map();            // qualified component id -> {part, cavIndex: Map(cavity qid -> index)}
  let nextId=1,autoY=0;

  const pos=c=>{
    const p=c.schematicPosition||c.layoutPosition;
    if(p&&typeof p.x==='number'&&typeof p.y==='number')return{x:Math.round(p.x/POS_SCALE),y:Math.round(p.y/POS_SCALE)};
    autoY+=60;return{x:-960,y:autoY};
  };
  const nameOf=(c,fallback)=>String(c.label||fallback+' '+c.id).trim();
  const add=(c,name,labels,handleMap)=>{
    const n=Math.max(1,labels.length);
    if(n>MAX_PINS){warn.push('"'+name+'" has '+n+' cavities; Loomwright supports up to '+MAX_PINS+'. Extra cavities were dropped.')}
    const used=labels.slice(0,MAX_PINS);
    const pl={};used.forEach((l,i)=>{if(l)pl[String(i)]=l});
    const part={id:nextId++,t:'cust'+Math.max(1,used.length),x:0,y:0,name,pl};
    Object.assign(part,pos(c));
    parts.push(part);
    const idx=new Map();handleMap.forEach((h,i)=>{if(i<MAX_PINS)idx.set(h,i)});
    byQid.set(c.qid,{part,idx,labels:used});
    return part;
  };

  for(const c of comps.connectors){
    const labels=c.cavities.map(v=>String(v.signal||'').trim()||(v.notConnected?'N/C':''));
    const real=c.cavities.map(v=>v.qid);
    add(c,nameOf(c,'Connector'),labels,real);
    if(c.shell&&c.shell.id!==undefined){/* shell handle is reachable only via wires; map to cavity 0 is wrong, so warn if used */}
  }
  for(const c of comps.splices)add(c,String(c.label||'Splice '+c.id),['Splice'],['Splice']);
  for(const c of comps.terminals)add(c,nameOf(c,'Terminal'),['Terminal'],['Terminal']);
  for(const c of comps.diodes)add(c,nameOf(c,'Diode'),['Left','Right'],['Left','Right']);
  for(const c of comps.resistors)add(c,nameOf(c,'Resistor'),['Left','Right'],['Left','Right']);
  // Splice parts: per harness.design the handle is the literal "Splice"; rebuild the index with that key.
  for(const c of comps.splices){const e=byQid.get(c.qid);e.idx=new Map([['Splice',0]])}

  let missingGauge=0,skipped=0;
  const sigAt=(ep)=>{const e=byQid.get(ep.id);if(!e)return'';const i=e.idx.get(ep.handle);return i===undefined?'':(e.labels[i]||'')};
  for(const w of doc.wires||[]){
    if(!w||!w.source||!w.target){skipped++;continue}
    const A=byQid.get(w.source.id),B=byQid.get(w.target.id);
    const ia=A&&A.idx.get(w.source.handle),ib=B&&B.idx.get(w.target.handle);
    if(!A||!B||ia===undefined||ib===undefined){
      skipped++;warn.push('Wire '+w.id+' skipped: '+(!A?'unknown source component '+w.source.id:!B?'unknown target component '+w.target.id:'unknown cavity handle on '+(ia===undefined?w.source.id:w.target.id)));continue;
    }
    const wp=w.partId?wireParts.get(w.partId):null;
    let awg=wp?gaugeToAwg(wp.gauge):null;
    if(awg===null){awg=DEFAULT_AWG;missingGauge++}
    const sig=sigAt(w.source)&&!/^Splice$/.test(sigAt(w.source))?sigAt(w.source):(sigAt(w.target)&&!/^Splice$/.test(sigAt(w.target))?sigAt(w.target):'');
    const wire={id:wires.length+1,a:{p:A.part.id,i:ia},b:{p:B.part.id,i:ib},sig,awg,color:w.color||'Black',len:0,loom:0};
    if(w.stripeColor)wire.stripe=w.stripeColor;
    wires.push(wire);
  }
  notes.push('Converted '+comps.connectors.length+' connectors, '+comps.splices.length+' splices'+
    (comps.terminals.length+comps.diodes.length+comps.resistors.length?', '+(comps.terminals.length+comps.diodes.length+comps.resistors.length)+' other components':'')+
    ' and '+wires.length+' wires.');
  notes.push('Splices, terminals, diodes and resistors become small custom nodes so branching is preserved.');
  notes.push('Wire lengths are not stored by harness.design; all lengths are 0 (TBD).');
  if(missingGauge)notes.push(missingGauge+' wire(s) have no wire part; 18 AWG is a provisional default. Verify before build.');
  if(skipped)notes.push(skipped+' wire(s) could not be mapped and were skipped.');
  notes.push('Schematic positions were scaled to Loomwright coordinates; use Tidy layout after import.');

  const project={
    wfProjectName:String(opts.name||doc.name||doc.title||'Imported harness.design harness'),
    parts,wires,nid:Math.max(parts.length,wires.length)+1,
    examples:false,view:null,looms:[],zones:[],circuitBook:[],wfSections:[],wfBranches:[],
    route:'auto',scale:4,strip:.5,def:{awg:DEFAULT_AWG,color:'BLK'},tab:'project',
    importMeta:{source:'harness.design',sourceVersion:doc.version,conversionNotes:notes.concat(warn)}
  };
  return{project,notes:notes.concat(warn)};
}

const api={isHarnessDesign,convert,gaugeToAwg,metricToAwg};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.WF_HD=api;
})(typeof window!=='undefined'?window:globalThis);
