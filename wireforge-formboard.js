/* WireForge physical formboard. Independent implementation; drawing positions are not measurements. */
(function(root){
'use strict';
const key=v=>String(v);
const numberEntered=v=>(typeof v==='number'||typeof v==='string'&&v.trim()!=='')&&Number.isFinite(Number(v));
const positive=v=>numberEntered(v)&&Number(v)>0;
const nonnegative=v=>numberEntered(v)&&Number(v)>=0;
const fresh=()=>({version:1,nodes:[],segments:[],allowance:1,slack:0,waste:10,packing:0.65,od:{},next:1});
function path(g,start,end){
 if(!start||!end)return null;
 const valid=new Set(g.nodes.map(n=>n.id)),adj=new Map(); 
 if(!valid.has(start)||!valid.has(end))return null;
 if(start===end)return [];
 for(const s of g.segments){if(!valid.has(s.a)||!valid.has(s.b)||s.a===s.b)continue;
 for(const [a,b] of [[s.a,s.b],[s.b,s.a]]){if(!adj.has(a))adj.set(a,[]);adj.get(a).push([b,s]);}}
 const seen=new Set([start]),queue=[[start,[]]];
 for(let i=0;i<queue.length;i++){const [n,p]=queue[i];for(const [b,s] of adj.get(n)||[]){if(seen.has(b))continue;const route=[...p,s];if(b===end)return route;seen.add(b);queue.push([b,route]);}}
 return null;
}
function addSegment(g,a,b){
 if(a===b||!g.nodes.some(n=>n.id===a)||!g.nodes.some(n=>n.id===b)||path(g,a,b)!==null)return false;
 g.segments.push({id:'s'+g.next++,a,b,length:null,sleeve:'',size:null});return true;
}
function addNode(g,x,y,label,partId=null){const n={id:'n'+g.next++,x,y,label,partId};g.nodes.push(n);return n;}
function legacySeed(parts,wires){
 const g=fresh(),used=new Set(wires.flatMap(w=>[key(w.a?.p),key(w.b?.p)]));
 const ordered=parts.filter(p=>used.has(key(p.id))).slice().sort((a,b)=>(Number(a.x)||0)-(Number(b.x)||0)||(Number(a.y)||0)-(Number(b.y)||0));
 // Draft trunk in schematic x-order; no inferred physical dimensions.
 for(let i=0;i<ordered.length;i+=4){
 const x=100+Math.floor(i/4)*470,j=addNode(g,x,300,'Breakout '+(Math.floor(i/4)+1));
 const prev=g.nodes.filter(n=>n.partId==null).at(-2);if(prev)addSegment(g,prev.id,j.id);
 ordered.slice(i,i+4).forEach((p,k)=>{const px=x+(k%2===0?-130:130),py=k<2?85:520;const n=addNode(g,px,py,p.name||'Connector '+p.id,p.id);addSegment(g,j.id,n.id);});
 }return g;
}
function seed(parts,wires){
 const g=fresh(),used=new Set(wires.flatMap(w=>[key(w.a?.p),key(w.b?.p)]));
 const connected=parts.filter(p=>used.has(key(p.id))).sort((a,b)=>(a.x||0)-(b.x||0)||(a.y||0)-(b.y||0));
 // Start with a staging area. Electrical continuity alone cannot locate a loom split.
 const columns=Math.max(1,Math.ceil(Math.sqrt(connected.length*1.6)));
 connected.forEach((p,i)=>addNode(g,130+(i%columns)*230,85+Math.floor(i/columns)*125,p.name||'Connector '+p.id,p.id));
 return g;
}
const inspectedLayouts=new WeakSet();
function upgradeStarter(g,parts,wires){
 if(inspectedLayouts.has(g))return false;
 inspectedLayouts.add(g);
 if(!g.nodes.some(n=>n.partId==null&&n.label==='Breakout 1'))return false;
 const old=legacySeed(parts,wires);
 if(JSON.stringify(old.nodes)!==JSON.stringify(g.nodes)||JSON.stringify(old.segments)!==JSON.stringify(g.segments))return false;
 const next=seed(parts,wires);
 Object.assign(g,{nodes:next.nodes,segments:next.segments,next:next.next});
 return true;
}
const typical={8:5.0,10:4.0,12:3.3,14:2.7,16:2.3,18:1.9,20:1.6,22:1.4,24:1.2,26:1.0};
function analyze(g,wires,parts){
 const partIds=new Set(parts.map(p=>key(p.id))),map=new Map();
 for(const n of g.nodes)if(n.partId!=null&&partIds.has(key(n.partId))){const k=key(n.partId);map.set(k,map.has(k)?null:n.id);}
 const bySeg=new Map(g.segments.map(s=>[s.id,[]])),rows=[];
 for(const w of wires){
 const a=map.get(key(w.a?.p)),b=map.get(key(w.b?.p)),route=path(g,a,b);
 if(route)for(const s of route)bySeg.get(s.id)?.push(w);
 const measured=route!==null&&route.length>0&&route.every(s=>positive(s.length));
 const run=measured?route.reduce((v,s)=>v+Number(s.length)+(Number(s.loop)>0?Number(s.loop):0),0):null;
 const allowance=nonnegative(g.allowance)&&nonnegative(g.slack)?2*Number(g.allowance)+Number(g.slack):null;
 const cut=run!==null&&allowance!==null?run+allowance:null;
 rows.push({w,route,run,cut,status:route===null?'Unrouted':!route.length?'Local lead – measure separately':cut===null?'Measure branch / allowance':'Measured route'});
 }
 const bundles=g.segments.map(s=>{
 const members=bySeg.get(s.id)||[],ds=members.map(w=>positive(g.od?.[key(w.id)])?Number(g.od[key(w.id)]):typical[w.awg]||null);
 const estimated=members.some(w=>!positive(g.od?.[key(w.id)]));
 const d=ds.length&&ds.every(positive)&&positive(g.packing)&&g.packing<=1?Math.sqrt(ds.reduce((v,d)=>v+d*d,0)/g.packing):null;
 return {s,members,d,estimated};
 });
 return {rows,bundles};
}
const api={fresh,path,addSegment,addNode,seed,analyze,upgradeStarter};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(!root?.document)return;
const $=id=>document.getElementById(id);
const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>v==null?'—':Number(v).toFixed(1);
const art=root.WFFormArt;
const {point,xy,curve,angle}=art;
const btn=(id,label,cls='')=>'<button type="button" data-fb="'+id+'" class="'+cls+'">'+label+'</button>';
const field=(label,id,value,placeholder='',step='.1')=>'<label>'+label+'<input id="'+id+'" type="number" min="0" step="'+step+'" value="'+h(value)+'" placeholder="'+placeholder+'"></label>';
const input=(label,id,value='',placeholder='')=>'<label>'+label+'<input id="'+id+'" value="'+h(value)+'" placeholder="'+placeholder+'"></label>';
const option=(v,label,selectedValue)=>'<option value="'+h(v)+'"'+(key(v)===key(selectedValue)?' selected':'')+'>'+h(label)+'</option>';
const select=(label,id,options)=>'<label>'+label+'<select id="'+id+'">'+options+'</select></label>';
const val=id=>$(id)?.value??'';
const numeric=(id,zero=false)=>(zero?nonnegative(val(id)):positive(val(id)))?Number(val(id)):null;
const view={snap:(()=>{try{return localStorage.getItem('wfSnap')==='1';}catch(e){return false;}})(),advanced:true,cam:null,mode:'select',page:'design',chosen:null,origin:null,trace:null,details:true,query:'',yaw:.32,pitch:.51,drag:null};

function graph(){
 const g=S.wfFormboard;
 if(!g||g.version!==1||!Array.isArray(g.nodes)||!Array.isArray(g.segments))S.wfFormboard=fresh();
 S.wfFormboard.od??={};
 if(upgradeStarter(S.wfFormboard,S.parts,S.wires))save();
 return S.wfFormboard;
}
function mutate(fn){
 commit();
 fn(graph());
 save();
 render();
}
function caption(n,p){return String(n.label||p?.name||(n.partId==null?'Breakout':'Connector'));}
function lookup(){return new Map(S.parts.map(p=>[key(p.id),p]));}
function boardBounds(g){
 const left=Math.min(0,...g.nodes.map(n=>n.x-180),...g.segments.map(s=>segmentExtent(g,s,'x',-1)));
 const top=Math.min(0,...g.nodes.map(n=>n.y-155),...g.segments.map(s=>segmentExtent(g,s,'y',-1)));
 const right=Math.max(740,...g.nodes.map(n=>n.x+180),...g.segments.map(s=>segmentExtent(g,s,'x',1)));
 const bottom=Math.max(530,...g.nodes.map(n=>n.y+155),...g.segments.map(s=>segmentExtent(g,s,'y',1)));
 return {x:left,y:top,w:right-left,h:bottom-top};
}
function segmentExtent(g,s,axis,direction){
 if(!s.bend)return 0;
 const a=g.nodes.find(n=>n.id===s.a),b=g.nodes.find(n=>n.id===s.b);
 if(!a||!b)return 0;
 const c=curve(a,b,s);
 return (direction<0?Math.min:Math.max)(c.c[axis],c.d[axis])+direction*42;
}
function fit(g,detail=false){
 const raw=boardBounds(g),svg=$('wfFormSvg');
 const box=view.demoFit&&view.page==='design'?{x:raw.x-raw.w*.05,y:raw.y-raw.h*.22,w:raw.w*1.1,h:raw.h*1.3}:raw;
 const width=svg?.clientWidth||840;
 if(detail&&box.w>1750)box.w=Math.max(650,width*1.1);
 const ratio=width/(svg?.clientHeight||580);
 const w=Math.max(box.w,box.h*ratio),height=w/ratio;
 view.cam={x:box.x+(box.w-w)/2,y:box.y+(box.h-height)/2,w,h:height};
}
function camera(svg,box=view.cam){
 svg.setAttribute('viewBox',[box.x,box.y,box.w,box.h].join(' '));
 const paper=svg.querySelector('#fb-paper');
 if(paper)for(const [name,v] of Object.entries({x:box.x,y:box.y,width:box.w,height:box.h}))paper.setAttribute(name,v);
}

function wiresMarkup(bundle,c,active){
 const {s,members}=bundle,n=members.length,gap=Math.max(3.4,Math.min(9,112/Math.max(n,1))),N=28;
 const pts=Array.from({length:N+1},(_,i)=>c.sample(i/N));
 const out=members.map((w,k)=>{
  const off=(k-(n-1)/2)*gap,line=pts.map((p,i)=>{
   const a=pts[Math.max(0,i-1)],b=pts[Math.min(N,i+1)],dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy)||1;
   const spread=n>12?Math.min(1,i/5,(N-i)/5):1;
   return point(p.x-dy/L*off*spread,p.y+dx/L*off*spread);
  });
  const d='M'+line.map(xy).join(' L'),on=key(w.id)===view.trace||(view.wsel===w.id)||view.multi?.includes(w.id)||(!!view.trace&&S.wires.some(x=>key(x.id)===view.trace&&chain(x).includes(w))),inChain=active.has(s.id)&&on;
  const col=cpart(w.color,0)||'#8e9ca3',stripe=cpart(w.color,1);
  const mid=line[Math.floor(N/2)+(n>12?(k%3-1)*4:0)];
  return `<g data-wire-hit="${h(w.id)}"><title>${h(wireName(w))} · ${h(w.color||'color TBD')} · ${h(endWho(w.a))} → ${h(endWho(w.b))}</title>
  <path d="${d}" stroke="transparent" stroke-width="${gap-1}" fill="none" stroke-linecap="round"/>
  ${on?`<path d="${d}" stroke="#4fd1c5" stroke-opacity=".55" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`:''}
  ${w.wfShield?`<path d="${d}" stroke="#c5cfd3" stroke-opacity=".85" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`:''}
  <path d="${d}" stroke="#10181b" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="${d}" stroke="${col}" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  ${stripe?`<path d="${d}" stroke="${stripe}" stroke-width="3.2" stroke-dasharray="4 5" fill="none" stroke-linejoin="round"/>`:''}
  ${w.tw?`<path d="${d}" stroke="#f4f7f8" stroke-width="1.3" stroke-dasharray="1.6 6" fill="none" stroke-linecap="round"/>`:''}
  ${n<=6||n>12||on?`<text x="${mid.x}" y="${mid.y-6}" text-anchor="middle" font-size="8.5" font-weight="700" fill="#1b3440" stroke="#edf2f3" stroke-width="2.6" paint-order="stroke" pointer-events="none">${h(w.wid||'#'+w.id)}</text>`:''}</g>`;
 }).join('');
 return `<g data-seg="${h(s.id)}" data-look="wires">${out}</g>`;
}
function branchMarkup(bundle,c,active,orbit){
 const {s,members}=bundle;
 if((view.look==='wires'?!s.collapsed:!!s.expanded)&&!orbit&&members.length&&!view.advanced)return wiresMarkup(bundle,c,active);
 const selected=view.chosen?.id===s.id;
 const traced=active.has(s.id);
 const width=Math.min(20,6+Math.sqrt(members.length)*1.65);
 const d=c.path,mid=orbit?null:c.sample(.5),sleeve=s.sleeve||'',covered=!!sleeve;
 const belt=s.label||s.id.toUpperCase();
 const dim=s.wfDemoMm?String(s.wfDemoMm)+' mm':positive(s.length)?num(s.length)+' in':'TBD';
 let labelAngle=orbit?0:angle(c.sample(.44),c.sample(.56));
 if(Math.abs(labelAngle)>90)labelAngle+=180;
 const shell=traced?'#007d70':selected?'#008d82':covered?'#162329':'#273940';
 const accent=traced||selected?'#6be8d5':'#899ca2';
 const textAngle=Math.abs(labelAngle)>63?0:labelAngle;
 const studioLabel=!view.advanced&&view.details&&!orbit;
 const band=s.label||s.sleeve||'';
 const bandText=band.length>44?band.slice(0,43)+'…':band;const widthLabel=Math.max(26,Math.min(300,bandText.length*5.6+14));
 const labels=studioLabel?`<g transform="translate(${xy(mid)}) rotate(${textAngle})">${band?`<rect x="${-widthLabel/2}" y="-7" width="${widthLabel}" height="14" rx="2" fill="#f4d452"/><text text-anchor="middle" y="3.5" fill="#17191a" font-size="10" font-weight="800">${h(bandText)}</text>`:''}${positive(s.length)?`<text text-anchor="middle" y="24" fill="#333" font-size="10">${h(dim)}</text>`:''}</g>`:view.details&&!orbit?`<g transform="translate(${xy(mid)}) rotate(${textAngle})"><rect x="-23" y="-29" width="46" height="15" rx="3" fill="#f9fbfa" stroke="${selected?'#008d82':'#a6b8bd'}"/><text y="-18.5" fill="#253a43" text-anchor="middle" font-size="9" font-weight="700">${h(dim)}</text><text y="22" stroke="#edf2f3" stroke-width="3" paint-order="stroke" text-anchor="middle" fill="#354c55" font-size="10" font-weight="700">${h(belt+(sleeve?' · '+sleeve+(positive(s.size)?' '+num(s.size)+' mm':''):''))}</text></g>`:'';
 const kind=!sleeve?'':/dr-?25/i.test(sleeve)?'dr25':/braid|pet/i.test(sleeve)?'braid':/split/i.test(sleeve)?'split':'hs';
 const skin=kind==='dr25'?`<path d="${d}" stroke="#6f7e86" stroke-opacity=".5" stroke-width="${width*.13}" fill="none" stroke-linecap="round" transform="translate(0 ${-width*.2})" pointer-events="none"/>`:kind==='braid'?`<path d="${d}" stroke="#c3ccd0" stroke-opacity=".5" stroke-width="${width*.86}" stroke-dasharray="1.8 2.2" fill="none" pointer-events="none"/>`:kind==='split'?`<path d="${d}" stroke="#05090a" stroke-opacity=".55" stroke-width="${width*.9}" stroke-dasharray="1.2 4.2" fill="none" pointer-events="none"/>`:'';
 let ends='';
 if(covered&&!orbit&&members.length){
  const L=Math.hypot(c.b.x-c.a.x,c.b.y-c.a.y);
  if(L>150){
   const seen=[],uniq=members.filter(w=>{const k=w.color||'x'+w.id;if(seen.includes(k))return false;seen.push(k);return true;}).slice(0,9),m=uniq.length;
   for(const [t0,t1] of [[.075,0],[.925,1]]){
    const P=c.sample(t0),Q=c.sample(t1),R=c.sample(t0+(t1>t0?.025:-.025)),dx=Q.x-P.x,dy=Q.y-P.y,Ln=Math.hypot(dx,dy)||1,nx=-dy/Ln,ny=dx/Ln;
    uniq.forEach((w,k)=>{const o0=(k-(m-1)/2)*1.7,o1=(k-(m-1)/2)*4.2,col=cpart(w.color,0)||'#8e9ca3';const pa=point(P.x+nx*o0,P.y+ny*o0),pb=point(Q.x+nx*o1,Q.y+ny*o1);ends+=`<path d="M${xy(pa)} L${xy(pb)}" stroke="#10181b" stroke-width="3.6" stroke-linecap="round" fill="none" pointer-events="none"/><path d="M${xy(pa)} L${xy(pb)}" stroke="${col}" stroke-width="2.2" stroke-linecap="round" fill="none" pointer-events="none"/>`;});
    const A=c.sample(t0>.5?t0-.045:t0-.0),B=c.sample(t0);ends+=`<path d="M${xy(c.sample(t0>.5?t0-.04:t0+.04))} L${xy(B)}" stroke="#0b0f11" stroke-width="${width+4}" stroke-linecap="butt" fill="none" pointer-events="none"/><path d="M${xy(c.sample(t0>.5?t0-.04:t0+.04))} L${xy(B)}" stroke="#3b474d" stroke-opacity=".5" stroke-width="2" stroke-linecap="butt" fill="none" transform="translate(0 ${-width*.25})" pointer-events="none"/>`;
   }
  }
 }
 const loopMark=Number(s.loop)>0&&!orbit?`<g pointer-events="none"><path d="M${mid.x-10} ${mid.y-width/2-2}c-6-24 26-24 20 0" fill="none" stroke="#f4d452" stroke-width="3" stroke-linecap="round"/><text x="${mid.x}" y="${mid.y-width/2-24}" text-anchor="middle" font-size="8" font-weight="800" fill="#f4d452" stroke="#101719" stroke-width="2.2" paint-order="stroke">SL ${h(num(Number(s.loop)))} in</text></g>`:'';
 const wpHandles=selected&&!orbit&&Array.isArray(s.pts)?s.pts.map((p,i)=>`<circle data-wp="${h(s.id)}" data-i="${i}" cx="${p.x}" cy="${p.y}" r="8" fill="#fff3b0" stroke="#a07800" stroke-width="2.5"><title>Waypoint ${i+1}: drag to move</title></circle>`).join(''):'';
 const handle=selected&&!orbit?`<circle data-bend="${h(s.id)}" cx="${mid.x}" cy="${mid.y}" r="7" fill="#eafff8" stroke="#007f77" stroke-width="2"><title>Drag to reshape branch</title></circle>`:'';
 return `<g data-seg="${h(s.id)}" ${view.trace&&!traced&&!selected?'opacity=".47"':''}><title>${h(belt)} · ${h(dim)} · ${members.length} wires</title>
 <path d="${d}" stroke="transparent" stroke-width="${Math.max(26,width+8)}" fill="none"/>
 <path d="${d}" stroke="${shell}" stroke-width="${width}" stroke-linecap="round" fill="none"/>
 <path d="${d}" stroke="${accent}" stroke-opacity=".52" stroke-width="${width*.52}" stroke-linecap="round" fill="none"/>
 <path d="${d}" stroke="${shell}" stroke-opacity=".64" stroke-width="${width*.31}" stroke-linecap="round" fill="none"/>
 ${covered&&/split|braid/i.test(sleeve)?`<path d="${d}" stroke="#759096" stroke-opacity=".5" stroke-width="${width*.66}" stroke-dasharray="1.5 3" fill="none"/>`:''}
 ${skin}${ends}${labels}${loopMark}${handle}${wpHandles}</g>`;
}
function nodeMarkup(n,p,neighbors,project,orbit){
 const type=p&&T[p.t],connector=n.partId!=null,chosen=view.chosen?.id===n.id||view.origin===n.id||view.drag?.target===n.id;
 const target=project(n),near=neighbors[0];
 const rotation=Number.isFinite(n.rotation)?n.rotation:(near?angle(near,n):0);
 const displayAngle=angle(target,project(point(n.x+Math.cos(rotation*Math.PI/180)*45,n.y+Math.sin(rotation*Math.PI/180)*45)));
 const bodyAngle=orbit?displayAngle:rotation;
 const label=caption(n,p);
 const family=type?.fam;
 const shellLength=family==='mxecu'?(p.t==='mxrace48'||p.t==='mxpig48'?94:76):family==='mx'?110:family==='term'?47:family==='bulk'||family==='maven'?72:family==='dt'||family==='pwr'?64:51;
 const center=point(target.x+Math.cos(bodyAngle*Math.PI/180)*shellLength*.54,target.y+Math.sin(bodyAngle*Math.PI/180)*shellLength*.54);
 const boot=n.boot?`<path d="M-26-5H-16L-8-11H4V11H-8L-16 5H-26Z" fill="url(#fb-rubber)" stroke="#1c282d"/><path d="M-19-5V5M-11-8V8M-4-10V10" stroke="#65767c" stroke-opacity=".5"/>`:'';
 const spread=view.chosen?.id===n.id && !view.advanced && !orbit && view.page==='design'
  && !view.run && !view.landing && (p?.t==='mxpig48'||p?.t==='mxpig32');
 let tails='';
 if(p?.wfFlying||p?.wfLeadDrafts||T[p?.t]?.pigtail){
  const wired=new Set(S.wires.flatMap(w=>[w.a,w.b]).filter(end=>end.p===p.id).map(end=>end.i));
  const count=type.pins.length;
  tails=type.pins.map((pin,i)=>{
   if(wired.has(i)||!isLead(p,i)||(!spread&&!view.showLoose&&!p.wfLeadDrafts?.[i]&&count>8))return '';
   const off=p.wfUnused?.[i];
   if(spread){
    // Four tips per cavity row. Leave a gap for the connector body.
    const row=Math.floor(i/4), half=count/8;
    const x=(i%4-1.5)*42, y=(row-half+(row<half?-1:2))*30;
    const pinLabel=h(pin.p);
    return `<g transform="rotate(${-bodyAngle})" pointer-events="none">
     <path d="M0 0 Q${x} 0 ${x} ${y}" fill="none" stroke="#70838a" stroke-width="1.2"/>
     <g data-lead-tip="${i}" data-spread-tip="${pinLabel}" pointer-events="all">
      <title>${pinLabel} · ${h(plabel(p,i))}${off?' · unused':''}</title>
      <rect x="${x-19}" y="${y-14}" width="38" height="28" rx="7" fill="${off?'#eee':'#f4faf9'}" stroke="#52716e"/>
      <text x="${x}" y="${y+4}" text-anchor="middle" font-size="12" font-weight="700" fill="#193936">${pinLabel}</text>
     </g></g>`;
   }
   if(count<=8){
    const dy=(i-(count-1)/2)*8,dx=-46-(i%2)*8,draft=p.wfLeadDrafts?.[i]||{},col=(typeof cpart==='function'&&cpart(draft.color,0))||'#8e9ca3',labelOf=h(pin.p);
    return `<g><title>${labelOf} · ${off?'unused lead':'flying lead'}${draft.sig?' · '+h(draft.sig):''}</title><path d="M0 ${dy*.35} C-16 ${dy*.35} -18 ${dy} ${dx} ${dy}" fill="none" stroke="#10181b" stroke-width="3.6" stroke-linecap="round"/><path d="M0 ${dy*.35} C-16 ${dy*.35} -18 ${dy} ${dx} ${dy}" fill="none" stroke="${col}" stroke-width="2.2" stroke-linecap="round"/>${off?`<path d="M${dx-2} ${dy-3}l-6 6M${dx-8} ${dy-3}l6 6" stroke="#c4564f" stroke-width="1.6"/>`:`<rect x="${dx-7}" y="${dy-2.2}" width="7" height="4.4" rx="1" fill="#d5bb87" stroke="#756448" stroke-width=".8"/>`}<text x="${dx-12}" y="${dy+2.6}" text-anchor="end" font-size="7.5" font-weight="700" fill="#1b3440" stroke="#edf2f3" stroke-width="2.4" paint-order="stroke" transform="rotate(${-bodyAngle} ${dx-12} ${dy})" pointer-events="none">${labelOf}</text>${!view.advanced&&!orbit?`<circle data-lead-tip="${i}" cx="${dx-6}" cy="${dy}" r="7" fill="transparent" pointer-events="all"/>`:''}</g>`;
   }
   const dy=(i-(count-1)/2)*1.65,dx=-52-(i%4)*4;
   return `<g pointer-events="none"><title>${h(pin.p)} · ${off?'unused lead':'flying lead'}</title><path d="M0 0 Q-20 0 ${dx} ${dy}" fill="none" stroke="#677984" stroke-width="1.2"/><path d="M${dx} ${dy}h-4" stroke="#b18b5e"/>${!view.advanced&&!orbit?`<circle data-lead-tip="${i}" cx="${dx-4}" cy="${dy}" r="3" fill="transparent" pointer-events="all"/>`:''}</g>`;
  }).join('');
 }
 const port=orbit?'':`<circle data-port="${h(n.id)}" class="fb-node-mark" r="${connector?6:6}" fill="${chosen?'#007e73':'#e0f2ed'}" stroke="#42686a" stroke-width="1.7"><title>Drag port to another port to route</title></circle>`;
 const rad=bodyAngle*Math.PI/180;
 const bottomOfShell=target.y+Math.max(0,Math.sin(rad)*shellLength)+Math.abs(Math.cos(rad))*23;
 const centerY=connector?(view.advanced?center.y+34:bottomOfShell+15):target.y+24;
 const text=view.details?`<text x="${connector?center.x:target.x}" y="${centerY}" text-anchor="middle" fill="#1b3440" stroke="#edf2f3" stroke-width="4" paint-order="stroke" font-size="11" font-weight="700">${h(label.length>35?label.slice(0,33)+'…':label)}</text>`:'';
 return `<g data-node="${h(n.id)}"><title>${h(label)}</title>
 <g transform="translate(${xy(target)}) rotate(${bodyAngle})">
 ${connector?`<path class="fb-node-mark" d="M-28-28H${shellLength+4}V29H-28Z" fill="transparent" stroke="${chosen?'#008d82':'transparent'}" rx="4" stroke-dasharray="4 3"/>${tails}${boot}${art.hardware(family,p?.t,{rear:!!n.rear})}`:
 `<circle r="20" fill="#4fd1c5" fill-opacity="${chosen?.18:.07}"/><circle class="fb-node-mark" r="12" fill="#273d43" stroke="${chosen?'#008d82':'#738a90'}" stroke-width="2"/>`}${port}</g>${text}</g>`;
}
function scene(g,report){
 const wpLive=view.drag?.type==='wp'&&view.drag.to;
 const moved=view.drag?.type==='node'&&view.drag.to,reshaped=view.drag?.type==='bend'&&view.drag.to;
 const nodes=g.nodes.map(n=>moved&&n.id===view.drag.id?{...n,...moved}:n);
 const ns=new Map(nodes.map(n=>[n.id,n])),parts=lookup(),neighbors=new Map();
 const tw=S.wires.find(w=>key(w.id)===view.trace),tchain=tw?chain(tw):[];
 const active=new Set(report.rows.filter(r=>tchain.includes(r.w)).flatMap(r=>r.route?.map(s=>s.id)||[]));
 const orbit=view.page==='orbit';
 const box=orbit?boardBounds(g):null;
 const projection=orbit?art.projectFor(view.yaw,view.pitch,point(box.x+box.w/2,box.y+box.h/2)):p=>point(p.x,p.y);
 const project=n=>projection(n,Number(n.elevation)||0);
 const branches=report.bundles.map(bundle=>{
  const s=bundle.s,a=ns.get(s.a),b=ns.get(s.b);
  if(!a||!b)return '';
  if(!neighbors.has(a.id))neighbors.set(a.id,[]);
  if(!neighbors.has(b.id))neighbors.set(b.id,[]);
  neighbors.get(a.id).push(b);
  neighbors.get(b.id).push(a);
  const c=curve(a,b,reshaped&&s.id===view.drag.id?{...s,bend:reshaped}:(wpLive&&s.id===view.drag.id?{...s,pts:s.pts.map((q,i)=>i===view.drag.i?view.drag.to:q)}:s));
  if(!orbit)return branchMarkup(bundle,c,active,false);
  const za=Number(a.elevation)||0,zb=Number(b.elevation)||0;
  const points=[project(a),projection(c.c,(2*za+zb)/3),projection(c.d,(za+2*zb)/3),project(b)];
  return branchMarkup(bundle,{path:'M'+xy(points[0])+' C'+points.slice(1).map(xy).join(' ')},active,true);
 }).join('');
 const byPart=new Map(nodes.filter(n=>n.partId!=null).map(n=>[key(n.partId),n]));
 const guides=new Map();
 if(!orbit&&view.guides!==false)for(const {w,route} of report.rows){
  if(route!==null)continue;
  const a=byPart.get(key(w.a.p)),b=byPart.get(key(w.b.p));
  if(!a||!b||a===b)continue;
  const id=[a.id,b.id].sort().join('/');
  if(!guides.has(id))guides.set(id,{a,b,count:0});guides.get(id).count++;
 }
 const guideMarkup=[...guides.values()].map(({a,b,count})=>`<path data-wiring-guide="" d="${curve(a,b,{}).path}" fill="none" stroke="#718d99" stroke-opacity=".52" stroke-width="1.5" stroke-dasharray="5 6" pointer-events="none"><title>${count} electrical connections · physical route pending</title></path>`).join('');
 const components=nodes.map(n=>nodeMarkup(n,parts.get(key(n.partId)),neighbors.get(n.id)||[],project,orbit)).join('');
 const from=view.drag?.type==='lead'?view.drag.start:view.drag?.type==='connect'?ns.get(view.drag.id):null,to=view.drag?.to;
 const preview=from&&to?`<path d="${curve(from,to,{}).path}" fill="none" stroke="#008578" stroke-width="3" stroke-dasharray="6 4" pointer-events="none"/>`:'';
 const mates=nodes.map(n=>{const p=part(n.partId),q=p?.mate&&byPart.get(key(p.mate));if(!q||key(p.id)>key(p.mate))return '';const on=tchain.some(w=>[w.a,w.b].some(e=>e.p===p.id||e.p===p.mate));return '<path data-mate-trace="'+(on?'active':'idle')+'" d="M'+xy(project(n))+' L'+xy(project(q))+'" stroke="'+(on?'#00a88e':'#87979a')+'" stroke-width="'+(on?7:3)+'" stroke-dasharray="6 4" fill="none" pointer-events="none"><title>Assumed mate interface, not a physical wire</title></path>';}).join('');
 return guideMarkup+branches+mates+components+preview;
}
function renderScene(g,report){
 const svg=$('wfFormSvg');if(!svg)return;
 art.setRouteMode(g.routeMode);
 if(!view.cam)fit(g,view.page==='design');
 camera(svg);
 svg.querySelector('#fb-scene').innerHTML=scene(g,report);twDecorate(g);secApply(g);guideDecorate(g);
}
function canvas(){
 return '<svg id="wfFormSvg" xmlns="http://www.w3.org/2000/svg" data-mode="'+view.mode+'" tabindex="0" role="group" aria-label="Physical harness canvas" font-family="system-ui,sans-serif">'+art.definitions()+'<rect id="fb-paper" fill="#f6f6f3"/><rect x="-1000000" y="-1000000" width="2000000" height="2000000" fill="url(#fb-grid)"/><g id="fb-scene"></g></svg>';
}

function wireName(w){return w.wid?w.wid+(w.sig?' · '+w.sig:''):(w.sig||'Wire '+w.id);}
function shortPin(p,i){return pinId(p,i)+(p.pl?.[i]?' · '+p.pl[i]:'');}
function displayCut(r){
 if(positive(r.w.len)){
  const allowance=nonnegative(r.w.proAllowance)?Number(r.w.proAllowance):null;
  return {...r,run:Number(r.w.len),cut:allowance===null?null:Number(r.w.len)+allowance,status:allowance===null?'Measured wire · enter allowance in Production Studio':'Measured wire'};
 }
 return r;
}
function materials(g,report){
 const groups=new Map();
 const shields=new Map();
 function add(kind,name,variant,amount,unit,status){
  const id=JSON.stringify([kind,name,variant,unit,status]);
  if(!groups.has(id))groups.set(id,{kind,name,variant,unit,status,qty:0});
  groups.get(id).qty+=amount;
 }
 for(const n of g.nodes){
  const p=n.partId==null?null:part(n.partId),t=p&&T[p.t];
  if(t&&!t.node)add('Hardware',t.name,t.pn||'',1,'ea',t.pn?'Catalog reference · verify installed part':'Part number TBD');
  for(const pin of Object.values(p?.wfTerminations||{})){
   if(pin.contact)add('Contact',pin.contact,'',1,'ea','User specified');
   if(pin.seal)add('Seal / plug',pin.seal,'',1,'ea','User specified');
  }
  if(n.boot)add('Boot',n.boot,'',1,'ea','Verify fit');
 }
 for(const x of S.wfExtras||[])add('Accessory',x.name,'',Number(x.qty)||1,'ea','User added');
 for(const {s} of report.bundles){
  if(!s.sleeve)continue;
  const variant=positive(s.size)?num(s.size)+' mm ID':'ID TBD';
  if(positive(s.length))add('Covering',s.sleeve,variant,Number(s.length),'in','Measured branch');
  else add('Covering',s.sleeve,variant,1,'branch','Length TBD');
 }
 for(const r of report.rows.map(displayCut)){
  const sh=r.w.wfShield;if(sh)shields.set(sh.id,sh);
  for(const marker of r.w.wfMarkers||[])add('Marker',marker,'',1,'ea','User specified');
  if(r.w.wfSupplied){add('Supplied lead',(T[[part(r.w.a.p),part(r.w.b.p)].find(x=>x&&T[x.t]?.suppliedLeads)?.t]?.name||'Prewired socket')+' · '+(wireName(r.w)),[r.w.awg?r.w.awg+' AWG':'AWG TBD',r.w.color||'color TBD'].join(' · '),1,'ea','Supplied with socket · not cut');continue;}
  const spec=[r.w.wfWirePart,r.w.color||'Color TBD'].filter(Boolean).join(' · ');
  if(r.cut!==null)add('Wire',r.w.awg?r.w.awg+' AWG':'AWG TBD',spec,r.cut,'in',r.status);
  else add('Wire',r.w.awg?r.w.awg+' AWG':'AWG TBD',spec,1,'wire',r.status);
 }
 for(const sh of shields.values())add('Shield',sh.part,(sh.from||'Source TBD')+' → '+(sh.to||'Target TBD'),1,'assembly','Measure shield length');
 return [...groups.values()].map(row=>({...row,total:row.unit==='in'?row.qty*(1+Number(g.waste)/100):row.qty}));
}
function cutRows(report){
 return report.rows.map(displayCut).map(r=>r.w.wfSupplied?[r.w.id,wireName(r.w),endName(r.w.a),endName(r.w.b),r.w.awg,r.w.color,r.route?.map(s=>s.id).join(' / ')||'','','','','Supplied with socket · not cut']:[r.w.id,wireName(r.w),endName(r.w.a),endName(r.w.b),r.w.awg,r.w.color,r.route?.map(s=>s.id).join(' / ')||'',r.run,r.cut==null?'':r.cut-r.run,r.cut,r.status]);
}
function csv(name,rows){
 proCSV(name,rows.map(r=>r.map(v=>typeof v==='string'&&/^[=+\-@\t\r]/.test(v)?"'"+v:v)));
}
const cutHeaders=['Wire ID','Circuit','From','To','AWG','Color','Branch IDs','Run in','Allowance in','Cut in','Status'];
const bomHeaders=['Category','Item','Part / size','Quantity','Unit','With waste','Status'];
function table(headers,rows){
 return '<div class="tw"><table><thead><tr>'+headers.map(v=>'<th>'+h(v)+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>';
}
function output(g,report,forPrint=false){
 const list=report.rows.map(displayCut).filter(r=>forPrint||!view.query||[wireName(r.w),r.w.id,endName(r.w.a),endName(r.w.b)].join(' ').toLowerCase().includes(view.query));
 const wires=list.map(r=>'<tr><td>'+(forPrint?h(wireName(r.w)):'<button type="button" data-fb="trace" data-wire="'+h(r.w.id)+'">'+h(wireName(r.w))+'</button>')+'<small>'+h(endName(r.w.a))+' → '+h(endName(r.w.b))+'</small></td><td>'+h(r.w.awg)+' / '+h(r.w.color)+'</td><td>'+h(r.route?.map(s=>s.id).join(' → ')||'—')+'</td><td>'+num(r.run)+'</td><td>'+num(r.cut)+'</td><td>'+h(r.status)+'</td></tr>');
 const bom=materials(g,report).map(r=>'<tr>'+[r.kind,r.name,r.variant,num(r.qty),r.unit,num(r.total),r.status].map(v=>'<td>'+h(v)+'</td>').join('')+'</tr>');
 const branches=report.bundles.map(({s,members,d,estimated})=>'<tr>'+[s.id,s.label||'',positive(s.length)?num(s.length):'TBD',s.sleeve||'TBD',positive(s.size)?num(s.size):'TBD',members.length,d?(estimated?'Approx. ':'')+num(d):'TBD'].map(v=>'<td>'+h(v)+'</td>').join('')+'</tr>');
 return '<section class="fb-output"><h3>Branch schedule</h3>'+table(['ID','Label','Length (in)','Covering','Sleeve ID (mm)','Wires','Bundle OD (mm)'],branches)+'</section>'+
 '<section class="fb-output"><h3>Wire cut list</h3><p class="fb-subtitle">Complete measured routes use the branch sum plus both end allowances and the service loop. An entered wire length takes precedence.</p>'+
 (forPrint?'':input('Find circuit','fbQuery',view.query,'Signal, endpoint or wire ID'))+table(['Circuit','AWG / color','Branch route','Run (in)','Cut (in)','Status'],wires)+'</section>'+
 '<section class="fb-output"><h3>Material schedule</h3><p class="fb-subtitle">Measured material totals include '+h(g.waste)+'% waste. Pending rows count wires or branches without adding any length.</p>'+table(bomHeaders,bom)+'</section>';
}
function pins(n){
 const p=part(n.partId),t=p&&T[p.t];
 if(!t||t.node)return '';
 const rows=t.pins.map((pin,i)=>{
  const ws=usedOn(p.id,i);
  return '<div><b>'+h(shortPin(p,i))+'</b><br><span>'+h(ws.length?ws.map(w=>wireName(w)+(t.bulk?' ['+faceOf(w,p.id,i)+']':'')).join(', '):'Open in schematic')+'</span></div>';
 }).join('');
 return '<details><summary>Cavities ('+t.pins.length+')</summary><div class="fb-pins">'+rows+'</div>'+btn('schematicPart','Edit in wiring diagram')+'</details>';
}
function conductorView(members){
 if(!members.length)return '';
 const radius=Math.min(12,40/Math.sqrt(members.length));
 const dots=members.map((w,i)=>{
  const distance=(45-radius)*Math.sqrt((i+.25)/members.length),angle=i*2.39996;
  const cx=54+distance*Math.cos(angle),cy=54+distance*Math.sin(angle);
  return '<circle cx="'+cx+'" cy="'+cy+'" r="'+radius+'" fill="'+h(cpart(w.color,0)||'#8c9294')+'" stroke="'+(view.trace===key(w.id)?'#67a5ff':'#222')+'" stroke-width="1.5"><title>'+h(wireName(w))+'</title></circle>';
 }).join('');
 return '<svg class="ds-conductors" role="img" aria-label="Cable conductors, schematic cross-section" viewBox="0 0 108 108"><circle cx="54" cy="54" r="51" fill="#141819" stroke="#899093" stroke-width="2"/>'+dots+'</svg>';
}
function branchInspector(seg){
 const {s,members,d,estimated}=seg;
 return '<div class="fb-panel-title">Branch '+h(s.id)+'</div>'+(s.needsMeasure&&!positive(s.length)?'<p class="ds-assume"><b>Needs measuring.</b> This branch was split'+(s.wasLength?' from a '+num(s.wasLength)+' in cable':'')+'. Enter its measured length.</p>':'')+(!view.advanced?conductorView(members):'')+input('Cable label','fbSegLabel',s.label)+
 '<div class="fb-unit">'+field('Measured length (in)','fbLength',s.length,'TBD')+field('Sleeve ID (mm)','fbSize',s.size,'TBD')+field('Service loop (in)','fbLoop',s.loop,'None')+'</div>'+
 '<label>Covering<input id="fbSleeve" list="fbCoverings" value="'+h(s.sleeve)+'" placeholder="Unspecified"></label><datalist id="fbCoverings">'+root.WF_LIB.searchMats('','protect').filter(m=>m.kind==='cover').map(m=>'<option value="'+h(m.name)+'">').join('')+'</datalist>'+
 '<p class="muted">'+members.length+' wires · '+(d?(estimated?'Approx. ':'Modeled ')+num(d)+' mm bundle OD':'Bundle OD TBD')+'</p><div class="fb-actions">'+btn('segSave','Save branch','fb-primary')+btn('segRoute','Route: '+(s.route||'project'))+btn('wpAdd','Add waypoint')+(s.pts&&s.pts.length?btn('wpClear','Clear waypoints'):'')+btn('segExpand',(view.look==='wires'?!s.collapsed:s.expanded)?'Collapse to loom':'Show conductors')+btn('split','Insert breakout')+btn('resetCurve','Reset curve')+btn('delete','Remove')+'</div>'+
 '<div class="fb-members">'+members.map(w=>'<button type="button" data-fb="trace" data-wire="'+h(w.id)+'">'+h(wireName(w))+'</button>').join('')+'</div>'+(members.length?'<div class="ds-exits"><h4>Wires in this loom</h4>'+exitList(seg,graph())+'</div>':'');
}
function nodeInspector(n){
 const p=part(n.partId),t=p&&T[p.t],hardware=n.partId!=null;
 return '<div class="fb-panel-title">'+(hardware?'Component':'Breakout')+'</div>'+
 (hardware?'<p class="muted">'+h(t?.name||'Schematic component unavailable')+(t?.pn?' · '+h(t.pn):'')+'</p>':'')+
 input('Canvas label','fbLabel',n.label)+(hardware?input('Cable boot part / label','fbBoot',n.boot,'Unspecified'):'')+(hardware?'<label class="ds-check"><input type="checkbox" id="fbRear"'+(n.rear?' checked':'')+'> Show rear view (mirrors cavity order)</label>':'')+
 '<div class="fb-unit"><label>Preview depth<input id="fbElevation" type="number" step="1" value="'+h(n.elevation??'')+'" placeholder="0"></label>'+
 (hardware?'<label>Rotation (°)<input id="fbRotation" type="number" step="1" value="'+h(n.rotation??'')+'" placeholder="Auto"></label>':'')+'</div>'+
 '<div class="fb-actions">'+btn('nodeSave','Save component','fb-primary')+btn('delete','Remove')+'</div>'+(hardware?btn('pinSchedule','Pin configuration')+(p.wfFlying||p.t==='mxrace32'||p.t==='mxrace48'?btn('flyingPart','Show flying leads'):'')+pins(n):'');
}
function bulkheadSelection(w){
 const choices=S.parts.filter(p=>T[p.t]?.bulk&&key(w.a.p)!==key(p.id)&&key(w.b.p)!==key(p.id));
 if(!choices.length)return '<p class="muted">Place a bulkhead in the wiring diagram to record a pass-through.</p>';
 return '<details class="fb-bulk" '+(view.bulk?'open':'')+'><summary>Route through bulkhead</summary>'+
 (w.tw||w.wfShield?'<p class="muted">Edit the grouped wires together in Pin configuration.</p>':
 select('Existing bulkhead','fbBulk',option('','Choose housing',view.bulk)+choices.map(p=>option(p.id,p.name,view.bulk)).join(''))+
 select('Verified cavity','fbCavity',option('','Choose cavity')+(T[part(view.bulk)?.t]?.pins||[]).map((p,i)=>option(i,pinId(part(view.bulk),i))).join(''))+
 select('Original From endpoint enters','fbFace',option('','Choose face')+option('L','Engine face')+option('R','Cabin face'))+
 '<p class="muted">Use the verified cavity and face from your hardware documentation. Both new legs need their own cut measurements.</p>'+btn('bulkApply','Insert pass-through'))+'</details>';
}
function sidebar(g,report){
 const n=g.nodes.find(n=>n.id===view.chosen?.id),seg=report.bundles.find(b=>b.s.id===view.chosen?.id);
 const placed=new Set(g.nodes.filter(n=>n.partId!=null).map(n=>key(n.partId)));
 const choices=S.parts.filter(p=>!placed.has(key(p.id)));
 const traced=report.rows.find(r=>key(r.w.id)===view.trace);
 const wires=report.rows.map(r=>option(r.w.id,wireName(r.w)+' · #'+r.w.id,view.trace)).join('');
 if(view.page==='orbit')return '<h3>3D routing preview</h3><p class="muted">Drag to orbit the physical branches. Preview depth is entered per component in Design and is used only for visualization.</p>'+btn('resetOrbit','Reset orientation')+'<details><summary>Pin-level hardware</summary><p class="muted">Open the existing schematic-based 3D Hardware Studio for individual cavity exits and housings.</p>'+btn('hardware3d','Open Hardware Studio')+'</details>';
 return '<h3>Inspector</h3>'+(n?nodeInspector(n):seg?branchInspector(seg):'<p class="muted">Select a connector or cable to inspect it. Drag a port to another port to route a cable.</p>')+
 '<details '+(!n&&!seg?'open':'')+'><summary>Place component</summary>'+select('Unplaced schematic component','fbPart',option('','Choose component')+choices.map(p=>option(p.id,p.name)).join(''))+btn('place','Place at view center')+select('Power hardware','fbHardware',powerHardware.map(t=>option(t,T[t].name)).join(''))+btn('addHardware','Add hardware')+'</details>'+
 '<details '+(traced?'open':'')+'><summary>Trace a circuit</summary>'+select('Schematic wire','fbTrace',option('','No highlight')+wires)+(traced?'<p class="muted">'+h(endName(traced.w.a))+' → '+h(endName(traced.w.b))+'</p><p>'+h(displayCut(traced).status)+'</p>'+field('Measured wire OD (mm)','fbOD',g.od[view.trace],'Approximate from gauge')+'<div class="fb-actions">'+btn('od','Save OD')+btn('schematicWire','Edit wiring')+'</div>'+bulkheadSelection(traced.w):'')+'</details>'+
 '<details><summary>Cut allowances</summary>'+field('Allowance per end (in)','fbAllowance',g.allowance)+field('Service loop per wire (in)','fbSlack',g.slack)+field('Material waste (%)','fbWaste',g.waste)+btn('settings','Save allowances')+'<p class="muted">The bundle model uses 65% packing by default. Verify insulation OD, sleeve fit and boot fit on the bench.</p></details>';
}
const powerHardware=['relay4','relay','rp4','rp5','dual','e90leash1','fuse6'];
function placeHardware(g,t,name,x,y,sx,sy){
 const p={id:nid(),t,name,pl:{},x:sx,y:sy};
 if(T[t]?.pigtail)p.wfFlying=true;
 S.parts.push(p);S.examples=false;
 return addNode(g,x,y,T[t]?.short||name,p.id);
}
function focusWire(g,w){
 const svg=$('wfFormSvg');if(!svg||!w)return;
 const ends=chain(w).flatMap(x=>[x.a.p,x.b.p]),ns=g.nodes.length<=10?g.nodes:g.nodes.filter(n=>ends.includes(n.partId));
 if(!ns.length)return;
 const x0=Math.min(...ns.map(n=>n.x))-90,x1=Math.max(...ns.map(n=>n.x))+130,y0=Math.min(...ns.map(n=>n.y))-80,y1=Math.max(...ns.map(n=>n.y))+110;
 const W=svg.clientWidth,H=svg.clientHeight,left=W>900?120:20,panel=W>900?Math.min(340,W*.42)+20:0,vw=Math.max(240,W-left-panel);
 const k=Math.max((x1-x0)/vw,(y1-y0)/(H*.7),.3);
 view.cam={x:(x0+x1)/2-(left+vw/2)*k,y:(y0+y1)/2-H/2*k,w:W*k,h:H*k};
}
function focusLoom(g){
 const n=g.nodes.find(n=>part(n.partId)?.t==='hd30_47'&&part(n.partId)?.wfHd30Loom);
 if(!n)return false;
 const svg=$('wfFormSvg'),ratio=(svg?.clientWidth||800)/(svg?.clientHeight||560);
 const w=Math.max(1170,640*ratio),height=w/ratio;
 view.cam={x:n.x+100-w/2,y:n.y+140-height/2,w,h:height};view.chosen={id:n.id};view.page='design';return true;
}
function insertLoom(){
 const g=graph();
 if(S.parts.some(p=>p.wfHd30Loom)){if(focusLoom(g))render();else toast('Your project already contains the loom. Place its bulkhead from the schematic.');return;}
 mutate(()=>{
  const x=g.nodes.length?Math.max(...g.nodes.map(n=>n.x))+450:120;
  const sx=S.parts.length?Math.max(...S.parts.map(p=>p.x))+650:0;
  function component(t,name,dx,dy,row){
   const n=placeHardware(g,t,name,x+dx,dy,sx+dx*2,row);
   part(n.partId).wfHd30Loom=true;
   return n;
  }
  const c1=component('mxrace48','C1 · RACE main',0,95,0);
  const c2=component('mxrace32','C2 · RACE auxiliary',0,385,1650);
  const a=component('hd30_47','BH-A · HD30 main',300,115,0);
  const b=component('hd30_47','BH-B · HD30 auxiliary',300,365,1650);

  const power=component('e90dt12','Power · DT12 interface',770,60,0);
  const analog=component('e90analog8','Analog · DT8 interface',770,245,620);
  const ctrl=component('e90can8','Control · DT8 interface',770,430,1200);
  const portrait=!view.advanced&&window.matchMedia('(max-width:650px)').matches;
  if(portrait){
   for(const [node,dx,dy,rotation] of [[c1,0,100,-90],[c2,180,100,-90],[a,15,330,90],[b,165,360,90],[power,-40,555,90],[analog,85,595,90],[ctrl,210,555,90]])Object.assign(node,{x:x+dx,y:dy,rotation});
  }
  const endpoints={
   'C1:C4':[power,3],'C1:B1':[power,4],'C1:D4':[power,5],
   'C1:G1':[analog,1],'C1:H1':[analog,2],'C1:J1':[analog,3],
   'C2:E4':[analog,5],'C2:F1':[analog,6],'C1:A1':[analog,8],
   'C1:E2':[ctrl,1],'C1:E1':[ctrl,2],'C1:K3':[ctrl,3],
   'C1:K4':[ctrl,4],'C2:F3':[ctrl,5],'C2:F4':[ctrl,6],'C1:E4':[ctrl,7]
  };
  function cable(from,to,label){
   addSegment(g,from.id,to.id);
   Object.assign(g.segments.at(-1),{label,sleeve:'DR-25'});
   if(portrait)g.segments.at(-1).bend={x:from===c1?-22:18,y:0};
  }
  cable(c1,a,'C1 / MAIN');cable(c2,b,'C2 / AUX');

  function wire(from,to,sig){
   S.wires.push(mkW(from,to,{id:nid(),sig,awg:0,color:'',measuredOnly:true,autoRoute:true}));
  }
  function bank(prefix,ecu,bulk,hold){
   const housing=part(bulk.partId);
   let cavity=0;
   T[part(ecu.partId).t].pins.forEach(({p,l},i)=>{
    if(hold.includes(p))return;
    const slot=cavity++;
    if(l.startsWith('EGT')){
     housing.pl[slot]=p+' · '+l+' reserved / thermocouple pass-through TBD';
     return;
    }
    housing.pl[slot]=l;
    wire({p:ecu.partId,i},{p:housing.id,i:slot,s:'R'},l);
    const end=endpoints[prefix+':'+p];
    if(end)wire({p:housing.id,i:slot,s:'L'},{p:end[0].partId,i:end[1]-1},l);
   });
  }
  bank('C1',c1,a,['L4','M4']);bank('C2',c2,b,['G4']);
  focusLoom(g);
  if(portrait){const r=$('wfFormSvg').getBoundingClientRect(),w=Math.max(415,930*r.width/r.height),height=w*r.height/r.width;view.cam={x:x+85-w/2,y:345-height/2,w,h:height};}
  if(!view.advanced)view.chosen=null;
 });
}
const leadTypes={
 mxpig48:'MaxxECU RACE C1 · 48-pin prewired pigtail',
 mxpig32:'MaxxECU RACE C2 · 32-pin prewired pigtail',
 mxrace32:'MaxxECU RACE C2 · 32-pin',
 mxrace48:'MaxxECU RACE C1 · 48-pin',
 cust32:'Molex · 32-pin blank layout',
 cust48:'Molex · 48-pin blank layout'
};
function leadSources(){
 return S.parts.filter(p=>p.wfFlying||T[p.t]?.pigtail||p.t==='mxrace32'||p.t==='mxrace48');
}
function leadRows(){
 const rows=[];
 for(const p of leadSources())for(const [i,pin] of T[p.t].pins.entries()){
  const ends=usedOn(p.id,i),draft=p.wfLeadDrafts?.[i]||{};
  for(const w of ends.length?ends:[null]){
   const e=w&&(w.a.p===p.id?w.b:w.a);
   const sp=window.WF_PIG?.isPig(p.t)?WF_PIG.spec(p.t,pin.p):null;
   rows.push({p,i,pin,w,e,sp,sig:w?.sig||draft.sig||plabel(p,i)||'',color:w?.color||draft.color||sp?.color||'',awg:w?.awg||draft.awg||sp?.awg||'',
    status:w?'Connected':(p.wfFlying||p.wfLeadDrafts?.[i])?'Flying lead':'Open cavity'});
  }
 }
 return rows;
}
function leadDrawing(rows){
 const bands=[];
 let last=null;
 for(const r of rows){
  if(r.p.id!==last){bands.push('<h5>'+h(r.p.name)+'</h5>');last=r.p.id;}
  const end=r.e?endName(r.e):r.status,tip=r.w?110:78;
  const line='M5 12C22 12 28 5 45 5S68 12 '+tip+' 12';
  const color=h(cpart(r.color,0)||'#84959b'),stripe=h(cpart(r.color,1));
  bands.push('<button type="button" class="fb-lead-line" data-lead-part="'+r.p.id+'" data-lead-pin="'+r.i+'" data-lead-wire="'+(r.w?.id||'')+'"><b>'+h(r.pin.p)+'</b>'+
   '<svg viewBox="0 0 120 22" aria-hidden="true"><path d="'+line+'" fill="none" stroke="#34424a" stroke-width="5"/><path d="'+line+'" fill="none" stroke="'+color+'" stroke-width="3"/>'+
   (stripe?'<path d="'+line+'" fill="none" stroke="'+stripe+'" stroke-width="2" stroke-dasharray="5 7"/>':'')+
   (r.e?'<rect x="109" y="8" width="9" height="8" rx="2" fill="#819691"/>':'<path d="M78 12h7" stroke="#bf9668" stroke-width="2"/>')+'</svg><span>'+h(r.sig||'Unnamed')+'<small>'+h(end)+'</small></span></button>');
 }
 return bands.join('');
}
function pigPanel(row){
 const sp=row.sp;if(!sp)return '';
 const m=WF_PIG.molex(row.p.t),n=WF_PIG.notes,tag={official:'Verified · MaxxECU wiring PDF',owner:'Owner-supplied',supplier:'Supplier sheet (owner-supplied)',tbd:'Not verified'}[sp.status];
 return '<div class="fb-lead-spec"><p><b>ECU function:</b> '+h(sp.fn)+' <small>(ECU pin function, separate from your vehicle assignment)</small></p>'+
  '<p><b>Wire:</b> '+h(row.color||'Color TBD')+' · '+h(row.awg?row.awg+' AWG':'size TBD (your design choice)')+'</p>'+
  '<p><b>Contact:</b> '+h(sp.contact)+'. '+h(n.contactStatus)+'</p>'+
  (sp.group?'<p><b>Twist / shield:</b> '+h(sp.group)+'</p>':'')+
  (sp.note?'<p>'+h(sp.note)+'</p>':'')+(sp.review?'<p><b>Review:</b> flag any intermediate bulkhead in this lead.</p>':'')+
  '<p><small>Status: '+h(tag)+'. Length and destination stay blank until you enter them.</small></p>'+
  '<details><summary>Molex reference · '+h(m.name)+'</summary><p>Housing '+h(m.housing)+' · cover '+h(m.cover)+' · contacts '+h(m.contacts.join(', '))+'</p><p><small>'+h(n.molexStatus)+'</small></p></details></div>';
}
function openFlyingLeads(initial){
 const visible=document.querySelector('dialog.fb-flying');
 if(visible){visible.focus();return;}
 const d=document.createElement('dialog');
 d.className='fb-mockup fb-cavity-sheet fb-flying';
 d.setAttribute('aria-label','Flying lead workbench');
 const sources=leadSources();
 let scope=initial?.id||'all',chosen=initial?.id||sources[0]?.id,idx=0,targetId=S.parts.find(p=>T[p.t]?.bulk)?.id,face='R';
 let status='',filter='all',wireId=null,diagram=false,query='';
 const faceName=s=>s==='L'?'engine':'cabin';
 function place(t,name){
  const g=graph(),x=Math.max(0,...g.nodes.map(n=>n.x))+250;
  const sx=Math.max(0,...S.parts.map(p=>p.x))+360;
  const n=placeHardware(g,t,name,x,180,sx,120);
  return part(n.partId);
 }
 function onward(r){
  if(!r.e||!T[part(r.e.p)?.t]?.bulk)return '—';
  const ends=usedOn(r.e.p,r.e.i).filter(w=>w!==r.w&&faceOf(w,r.e.p,r.e.i)!==r.e.s);
  return ends.length?ends.map(w=>endName(w.a.p===r.e.p?w.b:w.a)).join(', '):'Far face open';
 }
 function selected(p,i,id){
  chosen=p.id;idx=i;wireId=id;status='';update();
 }
 function update(){
  const all=leadRows(),src=leadSources(),bulkheads=S.parts.filter(p=>T[p.t]?.bulk);
  const qn=query.toLowerCase().replace(/\s+/g,'');
  const visible=all.filter(r=>(scope==='all'||r.p.id===Number(scope))&&(filter==='all'||r.status===filter)&&(!qn||r.pin.p.toLowerCase()===qn||(!/^[a-z]\d{1,2}$/.test(qn)&&[r.sig,r.sp?.fn,r.sp?.group].some(v=>String(v||'').toLowerCase().replace(/\s+/g,'').includes(qn)))));
  const matches=all.filter(r=>r.p.id===chosen&&r.i===idx);
  const row=matches.find(r=>wireId&&r.w?.id===wireId)||matches[0];

  const rowHtml=visible.map(r=>{
   const current=r===row;
   const route=r.e?endName(r.e):r.status;
   const wire=r.color||'Color TBD';
   return '<tr'+(current?' class="fb-current-lead"':'')+'><th><button type="button" data-lead-part="'+r.p.id+'" data-lead-pin="'+r.i+'" data-lead-wire="'+(r.w?.id||'')+'">'+h(r.pin.p)+'</button></th><td>'+h(r.p.name)+'</td><td>'+h(r.sig||'—')+'</td><td>'+h(wire)+' · '+h(r.awg?r.awg+' AWG':'AWG TBD')+'</td><td>'+(r.sp?h(r.sp.contact==='TBD'?'Contact TBD':r.sp.contact)+(r.sp.group?'<small> · '+h(r.sp.group)+'</small>':''):'—')+'</td><td>'+h(route)+'</td><td>'+h(onward(r))+'</td></tr>';
  });
  const newPart=select('Plug','fbLeadType',Object.entries(leadTypes).map(([t,label])=>option(t,label)).join(''))+input('Plug name','fbLeadName','','Optional')+'<button type="button" class="btn" data-lead-add>Add flying leads</button>';
  const head='<form method="dialog"><button class="btn">Close</button></form><h3>Flying lead workbench</h3>';
  let editor='';
  if(row){
   const linked=!!row.w,managed=!!row.w?.wfFlyingWire;
   editor='<section class="fb-lead-editor"><h4>'+h(row.p.name)+' · cavity '+h(row.pin.p)+'</h4>'+
    (linked?'<p>'+h(row.sig||'Unnamed wire')+' → '+h(endName(row.e))+'</p>':'')+
    pigPanel(row)+input('Circuit','fbLeadSignal',row.sig)+input('Color / stripe','fbLeadColor',row.color,'e.g. GRN/WHT')+
    field('Gauge (AWG)','fbLeadGauge',row.awg,'Unknown','1')+
    '<button type="button" class="btn" data-lead-save>Save wire details</button>'+
    (!linked?'<div>'+select('Bulkhead','fbLeadBulk',option('','Choose housing',targetId)+bulkheads.map(p=>option(p.id,p.name,targetId)).join(''))+
     select('Face','fbLeadFace',option('R','Cabin',face)+option('L','Engine',face))+
     select('Cavity','fbLeadCavity',option('','Choose cavity'))+'<button type="button" class="btn primary" data-lead-land>Land wire</button></div>':
     (T[part(row.e.p)?.t]?.bulk?select('Cable covering','fbLeadCover',option('','Unspecified / keep existing')+option('DR-25','DR-25')+option('Braided PET','Braided PET')+option('Split loom','Split loom'))+'<button type="button" class="btn" data-lead-run>Route / loom wires to bulkhead</button>':'')+(managed?'<button type="button" class="btn" data-lead-free>Return to flying lead</button>':''))+'</section>';
  }
  const batch=row&&!row.w&&bulkheads.length?'<details data-lead-batch><summary>Land a range of loose wires</summary><p>Start at the selected source and bulkhead cavity. Each following lead takes the next cavity in the displayed order. Verify keying, contacts, current capacity and thermocouple hardware before building.</p>'+field('Number of wires','fbLeadCount',1,'','1')+'<button type="button" class="btn" data-lead-preview>Preview assignments</button><div data-lead-proposal></div></details>':'';
  const connected=visible.filter(r=>r.w).length;
  d.innerHTML=head+'<details '+(!src.length?'open':'')+'><summary>Add a Molex plug</summary>'+newPart+
   '<p class="muted">Blank layouts use numbered planning positions. The RACE variants use the supplied ECU cavity labels.</p></details>'+
   '<details '+(src.length&&!bulkheads.length?'open':'')+'><summary>Add a bulkhead</summary>'+input('Housing name','fbLeadHousing','','e.g. BH-B')+
   '<button type="button" class="btn" data-lead-housing>Add 47-position HD30</button> <button type="button" class="btn" data-lead-custom>Add generic 48-position bulkhead</button></details>'+
   (src.length?select('View plugs','fbLeadScope',option('all','All plugs',scope)+src.map(p=>option(p.id,p.name,scope)).join(''))+
   '<label class="fb-lead-search"><span>Find a lead</span><input id="fbLeadQuery" type="search" value="'+h(query)+'" placeholder="J4, AIN 4, trigger, EGT 3+" autocomplete="off"></label>'+select('Show wires','fbLeadFilter',['all','Flying lead','Connected','Open cavity'].map(v=>option(v,v==='all'?'All wires':v,filter)).join(''))+
   '<button type="button" class="btn" data-lead-csv>Export visible wires</button><p>'+visible.length+' rows · '+connected+' connected</p>'+editor+batch+
   '<p role="status">'+h(status)+'</p><details data-lead-drawing '+(diagram?'open':'')+'><summary>Wire-by-wire drawing</summary><div class="fb-lead-lines">'+(diagram?leadDrawing(visible):'')+'</div></details>'+table(['Cavity','Source plug','Circuit','Wire','Contact · group','Destination','Beyond bulkhead'],rowHtml):'<p>Create a plug to start with a loose end at every cavity.</p>');
  d.querySelector('[data-lead-add]').onclick=()=>{
   const t=val('fbLeadType');if(!Object.hasOwn(leadTypes,t))return;
   const name=val('fbLeadName').trim()||leadTypes[t]+' #'+(S.parts.filter(p=>p.t===t).length+1);
   mutate(()=>{if(!T[t])makeCustom(t);const p=place(t,name);p.wfFlying=true;chosen=p.id;idx=0;scope=p.id;});filter='all';status='';update();
  };
  d.querySelector('[data-lead-housing]').onclick=()=>{
   const name=val('fbLeadHousing').trim()||'HD30 #'+(bulkheads.length+1);
   mutate(()=>{targetId=place('hd30_47',name).id;});status='Added '+name;update();
  };
  d.querySelector('[data-lead-custom]').onclick=()=>{
   const name=val('fbLeadHousing').trim()||'48-position bulkhead #'+(bulkheads.length+1);
   mutate(()=>{makeCustom('bulk48');targetId=place('bulk48',name).id;});status='Added generic planning housing.';update();
  };
  if(!src.length)return;
  d.querySelector('#fbLeadScope').onchange=e=>{scope=e.target.value;if(scope!=='all'){chosen=Number(scope);idx=0;}status='';update();};
  const qi=d.querySelector('#fbLeadQuery');
  qi.oninput=e=>{query=e.target.value;const at=e.target.selectionStart;update();const n=d.querySelector('#fbLeadQuery');n.focus();n.setSelectionRange(at,at);};
  d.querySelector('#fbLeadFilter').onchange=e=>{filter=e.target.value;status='';update();};
  d.querySelector('[data-lead-csv]').onclick=()=>csv('flying-lead-wire-list.csv',[['Source plug','Cavity','Circuit','AWG','Color','Status','Destination','Beyond bulkhead','Wire ID'],...visible.map(r=>[r.p.name,r.pin.p,r.sig,r.awg,r.color,r.status,r.e?endName(r.e):'',onward(r),r.w?.id||''])]);
  const drawing=d.querySelector('[data-lead-drawing]');
  drawing.ontoggle=()=>{
   diagram=drawing.open;
   if(diagram&&!drawing.querySelector('.fb-lead-lines').childElementCount)drawing.querySelector('.fb-lead-lines').innerHTML=leadDrawing(visible);
  };
  d.onclick=e=>{
   const button=e.target.closest('[data-lead-pin]');if(!button)return;
   selected(part(button.dataset.leadPart),Number(button.dataset.leadPin),Number(button.dataset.leadWire));
   d.querySelector('.fb-lead-editor')?.scrollIntoView({block:'nearest'});
  };
  if(!row)return;
  const showStatus=msg=>{status=msg;d.querySelector('[role=status]').textContent=msg;};
  function values(){
   const raw=val('fbLeadGauge'),awg=Number(raw);
   if(raw&&(!Number.isInteger(awg)||awg<1||awg>40)){showStatus('Enter a gauge from 1 to 40 AWG or leave it blank.');return null;}
   return {sig:val('fbLeadSignal').trim(),color:val('fbLeadColor').trim(),awg:raw?awg:0};
  }
  d.querySelector('[data-lead-save]').onclick=()=>{
   const attrs=values();if(!attrs)return;
   mutate(()=>{if(row.w)Object.assign(row.w,attrs);else{row.p.wfLeadDrafts??={};row.p.wfLeadDrafts[idx]={...row.p.wfLeadDrafts[idx],...attrs};}});
   status='Wire details saved.';update();
  };
  if(row.w){
   const run=d.querySelector('[data-lead-run]');
   if(run)run.onclick=()=>{
    const g=graph(),a=g.nodes.find(n=>n.partId===row.p.id),b=g.nodes.find(n=>n.partId===row.e.p);
    if(!a||!b){showStatus('Place both components on the formboard to route this cable.');return;}
    const existing=path(g,a.id,b.id),cover=val('fbLeadCover');
    if(cover&&existing?.length>1){showStatus('This run uses several branches. Select each branch on the formboard to set its covering.');return;}
    if(!existing||cover)mutate(()=>{
     if(!existing)addSegment(g,a.id,b.id);
     if(cover)path(g,a.id,b.id)[0].sleeve=cover;
    });
    const route=path(g,a.id,b.id)||[];
    view.page='design';view.chosen={id:route[0]?.id};view.trace=key(row.w.id);
    render();fit(g);camera($('wfFormSvg'));d.close();
   };
   const free=d.querySelector('[data-lead-free]');
   if(free)free.onclick=()=>{
    if(row.w.tw||row.w.wfShield){showStatus('Remove the wire from its twist or shield group before disconnecting.');return;}
    if(usedOn(row.e.p,row.e.i).length>1){showStatus('This cavity continues to another wire. Review both faces before disconnecting.');return;}
    if(!confirm('Disconnect this wire from '+endName(row.e)+' and keep its loose end?'))return;
    mutate(()=>{row.p.wfLeadDrafts??={};row.p.wfLeadDrafts[idx]={sig:row.sig,color:row.color,awg:row.awg,wirePart:row.w.wfWirePart,markers:row.w.wfMarkers};S.wires=S.wires.filter(w=>w.id!==row.w.id);});
    status='Lead disconnected.';update();
   };
   return;
  }
  function refreshPins(){
   const tgt=part(targetId),el=d.querySelector('#fbLeadCavity');
   el.innerHTML=option('','Choose cavity')+(T[tgt?.t]?.pins||[]).map((p,i)=>{
    const used=faceUsed(targetId,i,face);
    const far=usedOn(targetId,i).filter(w=>faceOf(w,targetId,i)!==face);
    return '<option value="'+i+'"'+(used?' disabled':'')+'>'+h(p.p+(used?' · occupied':far.length?' · onward to '+far.map(w=>endName(w.a.p===targetId?w.b:w.a)).join(', '):''))+'</option>';
   }).join('');
  }
  refreshPins();
  d.querySelector('#fbLeadBulk').onchange=e=>{targetId=Number(e.target.value);refreshPins();};
  d.querySelector('#fbLeadFace').onchange=e=>{face=e.target.value;refreshPins();};
  function rangeProposal(){
   const tgt=part(targetId),raw=val('fbLeadCavity'),start=Number(raw),count=Number(val('fbLeadCount'));
   if(!tgt||!T[tgt.t]?.bulk||raw===''||!Number.isInteger(count)||count<1)return {error:'Choose a starting cavity and a positive whole wire count.'};
   if(idx+count>T[row.p.t].pins.length||start+count>T[tgt.t].pins.length)return {error:'The range exceeds the available positions on one of the connectors.'};
   const assignments=[];
   for(let k=0;k<count;k++){
    const source=idx+k,dest=start+k,pin=T[tgt.t].pins[dest].p;
    if(usedOn(row.p.id,source).length||usedOn(tgt.id,dest).length||plabel(tgt,dest))return {error:'Range includes an occupied or labeled cavity. Review it individually.'};
    assignments.push({source,dest,label:T[row.p.t].pins[source].p+' → '+tgt.name+' / '+pin});
   }
   return {tgt,assignments};
  }
  const preview=d.querySelector('[data-lead-preview]');
  if(preview)preview.onclick=()=>{
   const proposal=rangeProposal(),panel=d.querySelector('[data-lead-proposal]');
   if(proposal.error){panel.textContent=proposal.error;return;}
   const stamp=JSON.stringify([chosen,idx,targetId,face,proposal.assignments]);
   panel.innerHTML='<p>'+h(row.p.name)+' → '+h(proposal.tgt.name)+' · '+faceName(face)+' face</p><ol>'+proposal.assignments.map(a=>'<li>'+h(a.label)+'</li>').join('')+'</ol><button type="button" class="btn" data-lead-accept>Apply these assignments</button>';
   panel.querySelector('button').onclick=()=>{
    const next=rangeProposal();
    if(next.error||stamp!==JSON.stringify([chosen,idx,targetId,face,next.assignments])){panel.textContent=next.error||'Settings changed. Preview the range again.';return;}
    const first=values();if(!first)return;
    mutate(()=>{for(const a of next.assignments){
     const draft=row.p.wfLeadDrafts?.[a.source]||{};
     const attrs=a.source===idx?first:{sig:draft.sig||plabel(row.p,a.source),color:draft.color||'',awg:draft.awg||0};
     S.wires.push(mkW({p:row.p.id,i:a.source},{p:targetId,i:a.dest,s:face},{...attrs,wfWirePart:draft.wirePart,wfMarkers:draft.markers,id:nid(),measuredOnly:true,autoRoute:true,wfFlyingWire:true}));
    }});status=next.assignments.length+' leads landed.';update();
   };
  };
  d.querySelector('[data-lead-land]').onclick=()=>{
   const tgt=part(targetId),raw=val('fbLeadCavity'),i=Number(raw),attrs=values();if(!attrs)return;
   if(!tgt||!T[tgt.t]?.bulk||raw===''||!T[tgt.t].pins[i]){showStatus('Choose a bulkhead and an open cavity.');return;}
   if(usedOn(row.p.id,idx).length||faceUsed(tgt.id,i,face)){showStatus('That endpoint is already occupied.');return;}
   mutate(()=>{
    const draft=row.p.wfLeadDrafts?.[idx]||{};
    S.wires.push(mkW({p:row.p.id,i:idx},{p:tgt.id,i,s:face},{wfWirePart:draft.wirePart,wfMarkers:draft.markers,...attrs,id:nid(),measuredOnly:true,autoRoute:true,wfFlyingWire:true}));
   });status='Landed at '+tgt.name+' · '+faceName(face)+' cavity '+T[tgt.t].pins[i].p+'.';update();
  };
 }
 document.body.append(d);update();d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();
}

function wireTools(dialog,update){
 const boxes=()=>Array.from(dialog.querySelectorAll('[data-schedule-wire]:checked'));
 const status=dialog.querySelector('[data-wire-status]');
 dialog.querySelector('[data-wire-apply]').onclick=()=>{
  const ws=boxes().map(el=>wireById(el.dataset.scheduleWire)).filter(Boolean);
  if(!ws.length){status.textContent='Select at least one wire in the table.';return;}
  const mode=val('fbWireAction'),value=val('fbWireValue').trim();
  if(['shield','wirePart','marker'].includes(mode)&&!value){status.textContent='Enter the part number or marking.';return;}
  if(mode==='twist'&&(ws.length!==2||ws[0].a.p!==ws[1].a.p||ws[0].b.p!==ws[1].b.p)){
   status.textContent='Select two parallel wires running in the same direction between the same components.';return;
  }
  if(mode==='shield'&&ws.some(w=>w.a.p!==ws[0].a.p||w.b.p!==ws[0].b.p)){
   status.textContent='Group cores running between the same two components in the same direction.';return;
  }
  if(mode==='shield'&&ws.some(w=>w.tw&&S.wires.some(q=>q.tw===w.tw&&!ws.includes(q)))){
   status.textContent='Include both members of the twisted pair.';return;
  }
  mutate(()=>{
   const groupId=['twist','shield'].includes(mode)?nid():null;
   for(const w of ws){
    if(mode==='twist')w.tw=groupId;
    if(mode==='untwist')delete w.tw;
    if(mode==='wirePart')w.wfWirePart=value;
    if(mode==='marker')w.wfMarkers=[...new Set([...(w.wfMarkers||[]),value])];
    if(mode==='shield')w.wfShield={id:groupId,part:value,from:val('fbShieldFrom').trim(),to:val('fbShieldTo').trim()};
    if(mode==='unshield')delete w.wfShield;
   }
   if(mode==='twist'||mode==='untwist'){
    const counts=new Map();for(const w of S.wires)if(w.tw)counts.set(w.tw,(counts.get(w.tw)||0)+1);
    for(const w of S.wires)if(w.tw&&counts.get(w.tw)===1)delete w.tw;
   }
  });update();
 };
}

function pinSchedule(p){
 const dialog=document.createElement('dialog');
 dialog.className='fb-mockup fb-cavity-sheet';
 function update(){
  const bulk=T[p.t].bulk;
  const rows=T[p.t].pins.map((pin,i)=>{
   const links=usedOn(p.id,i);
   const term=p.wfTerminations?.[i]||{};
   const cells=links.map(w=>{
    const other=w.a.p===p.id?w.b:w.a;
    const dest=(bulk?(faceOf(w,p.id,i)==='R'?'Cabin · ':'Engine · '):'')+endName(other);
    const info=[w.sig,w.awg?w.awg+' AWG':'Gauge TBD',w.color,w.wfWirePart,...(w.wfMarkers||[]),w.tw?'Twist '+w.tw:'',w.wfShield?'Shield '+w.wfShield.id+' · '+w.wfShield.part+' ('+(w.wfShield.from||'End TBD')+' → '+(w.wfShield.to||'End TBD')+')':''].filter(Boolean);
    return '<label><input type="checkbox" data-schedule-wire="'+h(w.id)+'"> '+h(dest)+'</label><small>'+h(info.join(' · '))+'</small>';
   });
   return '<tr><th>'+h(pin.p)+'</th><td>'+h(plabel(p,i)||'—')+'</td><td>'+h(term.contact||'—')+'</td><td>'+h(term.seal||'—')+'</td><td>'+cells.join('<br>')+(cells.length?'':'Open')+'</td></tr>';
  });
  dialog.innerHTML='<form method="dialog"><button class="btn" autofocus>Close</button></form><h3>'+h(p.name)+' · Pin configuration</h3>'+
   (p.wfHd30Loom?'<p>Proposed cavity allocation. Verify insert orientation, contact size, current and keying before termination. ECU supply and engine grounds require separate design. EGT positions are reserved pending thermocouple hardware.</p>':'')+
   (bulk?select('First cavity','fbSwap1',T[p.t].pins.map((v,i)=>option(i,v.p)).join(''))+select('Second cavity','fbSwap2',T[p.t].pins.map((v,i)=>option(i,v.p)).join(''))+'<button type="button" class="btn" data-swap>Swap both faces</button>':'')+
   '<details><summary>Edit cavity details</summary>'+select('Cavity','fbEditPin',T[p.t].pins.map((v,i)=>option(i,v.p)).join(''))+input('Description','fbPinLabel')+input('Contact part number','fbContact')+input('Seal or cavity plug','fbSeal')+'<button type="button" class="btn" data-save-pin>Save cavity</button></details>'+
   '<details><summary>Selected wires</summary>'+select('Operation','fbWireAction',[['twist','Twist pair'],['untwist','Remove twist'],['shield','Group under shield'],['unshield','Remove shield'],['wirePart','Assign wire part'],['marker','Add heat-shrink marker']].map(([id,text])=>option(id,text)).join(''))+
   input('Part number or marker','fbWireValue')+input('Shield source termination','fbShieldFrom','','Floating, housing or component and pin')+input('Shield target termination','fbShieldTo','','Floating, housing or component and pin')+'<button type="button" class="btn" data-wire-apply>Apply to selected wires</button><p aria-live="polite" data-wire-status></p></details>'+
   table(['Cavity','Function','Contact','Seal / plug','Connected endpoint'],rows)+
   '<details><summary>Connect a cavity</summary>'+select('Source cavity','fbSource',T[p.t].pins.map((v,i)=>option(i,v.p)).join(''))+
   (bulk?select('Source face','fbSourceFace',option('L','Engine')+option('R','Cabin')):'')+
   select('Destination component','fbDest',option('','Select component')+S.parts.filter(q=>q.id!==p.id).map(q=>option(q.id,q.name)).join(''))+
   select('Destination cavity','fbDestPin','')+'<div data-face></div>'+input('Circuit name','fbNet')+(!bulk?'<label><input id="fbDouble" type="checkbox"> Double crimp at source</label>':'')+
   '<button type="button" class="btn" data-connect>Connect cavities</button><p role="status"></p></details>';
  wireTools(dialog,update);
  const editPin=dialog.querySelector('#fbEditPin');
  function showPin(){
   const i=Number(editPin.value),term=p.wfTerminations?.[i]||{};
   for(const [id,value] of [['fbPinLabel',plabel(p,i)],['fbContact',term.contact],['fbSeal',term.seal]])dialog.querySelector('#'+id).value=value||'';
  }
  editPin.onchange=showPin;showPin();
  dialog.querySelector('[data-save-pin]').onclick=()=>{
   const i=Number(editPin.value);
   mutate(()=>{
    p.pl??={};p.pl[i]=val('fbPinLabel').trim();
    p.wfTerminations??={};p.wfTerminations[i]={contact:val('fbContact').trim(),seal:val('fbSeal').trim()};
   });update();
  };
  const dest=dialog.querySelector('#fbDest');
  dest.onchange=()=>{
   const target=part(dest.value);
   dialog.querySelector('#fbDestPin').innerHTML=(T[target?.t]?.pins||[]).map((v,i)=>option(i,v.p+' '+(plabel(target,i)||''))).join('');
   dialog.querySelector('[data-face]').innerHTML=T[target?.t]?.bulk?select('Destination face','fbDestFace',option('L','Engine')+option('R','Cabin')):'';
  };
  dialog.querySelector('[data-connect]').onclick=()=>{
   const target=part(dest.value),status=dialog.querySelector('[role=status]');
   if(!target){status.textContent='Choose a destination component.';return;}
   const from={p:p.id,i:Number(val('fbSource'))},to={p:target.id,i:Number(val('fbDestPin'))};
   if(bulk)from.s=val('fbSourceFace');
   if(T[target.t].bulk)to.s=val('fbDestFace');
   if([from,to].some(end=>end.s?faceUsed(end.p,end.i,end.s):!T[part(end.p).t].node&&usedOn(end.p,end.i).length>(end===from&&$('fbDouble')?.checked?1:0))){
    status.textContent='An endpoint is occupied. Select an open cavity or face.';return;
   }
   mutate(()=>{S.wires.push(mkW(from,to,{id:nid(),awg:0,measuredOnly:true,sig:val('fbNet').trim(),autoRoute:true}));});
   update();
  };
  dialog.querySelector('[data-swap]')?.addEventListener('click',()=>{
   const a=Number(val('fbSwap1')),b=Number(val('fbSwap2'));
   if(a===b)return;
   mutate(()=>{
    for(const w of S.wires)for(const end of [w.a,w.b])if(end.p===p.id){if(end.i===a)end.i=b;else if(end.i===b)end.i=a;}
    for(const props of [p.pl,p.wfTerminations].filter(Boolean)){
     const first=props[a],second=props[b];
     if(first==null)delete props[b];else props[b]=first;
     if(second==null)delete props[a];else props[a]=second;
    }
   });
   update();
  });
 }
 update();document.body.append(dialog);dialog.addEventListener('close',()=>{dialog.remove();if(S.tab==='draw'){draw();renderInsp();}},{once:true});dialog.showModal();
}

function bulkheadWorksheet(){
 const groups=[
  ['A','Connector 1 · Main engine harness',MAXXECU_MAIN,new Set(['L4','M4'])],
  ['B','Connector 2 · Auxiliary harness',MAXXECU_AUX,new Set(['G4'])]
 ];
 const pending=[];
 const sections=groups.map(([bank,name,pins,hold])=>{
  let count=0;
  const rows=pins.flatMap(([pin,signal])=>{
   if(hold.has(pin)){
    pending.push([bank==='A'?'C1':'C2',pin,signal]);
    return [];
   }
   const slot=bank+String(++count).padStart(2,'0');
   const note=signal.startsWith('EGT')?'EGT pass-through TBD':'Cavity TBD';
   return ['<tr><td>'+slot+'</td><td>'+h(pin)+'</td><td>'+h(signal)+'</td><td>'+note+'</td></tr>'];
  });
  return '<details class="fb-mockup-bank"><summary>BH-'+bank+' · '+name+' · '+count+' worksheet slots</summary>'+
   table(['Slot','ECU pin','Function','HD30 cavity'],rows)+'</details>';
 });
 return sections.join('')+
  '<details class="fb-mockup-bank"><summary>Power and grounds · '+pending.length+' routes pending</summary>'+
  table(['ECU plug','ECU pin','Function','Route'],pending.map(row=>'<tr>'+row.map(v=>'<td>'+h(v)+'</td>').join('')+'<td>TBD</td></tr>'))+'</details>';
}

function openBulkheadMockup(el){
 const existing=el.querySelector('.fb-mockup');
 if(existing?.open)return;
 const dialog=document.createElement('dialog');
 dialog.className='fb-mockup';
 dialog.setAttribute('aria-labelledby','fbMockupTitle');
 dialog.innerHTML=`<div class="fb-mockup-top">
  <div><h3 id="fbMockupTitle">E90 firewall bulkhead mockup</h3><p class="muted">Hypothetical engine-harness layout · illustrative only</p></div>
  <form method="dialog"><button class="btn" aria-label="Close bulkhead mockup" autofocus>Close</button></form>
 </div>
 <div class="fb-mockup-diagram"></div>
 <div class="fb-mockup-actions"><button type="button" class="btn primary" aria-pressed="false">Unplug engine loom</button><p aria-live="polite"></p></div>
 <p><strong>Oil-pressure example</strong> · C1/J4 (AIN4) → BH-A worksheet slot A36 → sensor signal. Both wire lengths are TBD.</p>
 <p class="muted">Two nominal 47-cavity HD30s. Worksheet slots are planning labels. The physical insert, contact sizes, cavity assignments and EGT pass-through remain TBD.</p>
 ${bulkheadWorksheet()}`;
 const visual=dialog.querySelector('.fb-mockup-diagram');
 const toggle=dialog.querySelector('.fb-mockup-actions button');
 const status=dialog.querySelector('.fb-mockup-actions p');
 function show(unplugged){
  visual.innerHTML=art.bulkheadMockup(unplugged);
  toggle.textContent=unplugged?'Reconnect engine loom':'Unplug engine loom';
  toggle.setAttribute('aria-pressed',String(unplugged));
  status.textContent=unplugged?'Engine loom detached. ECU and cabin loom stay in place.':'Engine loom connected through the firewall.';
 }
 toggle.addEventListener('click',()=>show(toggle.getAttribute('aria-pressed')==='false'));
 dialog.addEventListener('close',()=>{dialog.remove();if(S.tab==='draw'){draw();renderInsp();}},{once:true});
 show(false);
 el.append(dialog);
 dialog.showModal();
}

const palette=[
 ['mxrace48','C1 · RACE main','48 cavities'],['mxrace32','C2 · RACE auxiliary','32 cavities'],
 ['mxpig48','C1 · RACE pigtail','48 prewired leads'],['mxpig32','C2 · RACE pigtail','32 prewired leads'],
 ['hd30_demo_socket','HD36-24-47SE','47-position socket plug'],['hd30_demo_pin','HD34-24-47PE','47-position pin receptacle'],['demo_fused12','Local fused 12V','Fused output · TBD'],['dt04_4p','DT04-4P receptacle','DT 4-way'],['dt06_4s','DT06-4S plug','DT 4-way'],['load2','Device','2 terminals'],['hd30_47','HD30 · bulkhead','47 positions'],['rp4','4-pin relay + socket','30 85 86 87 leads'],['rp5','5-pin relay + socket','30 85 86 87 87a leads'],['relay4','4-pin relay','Power'],['relay','5-pin relay','Power'],
 ['inj2','Injector','2 pins · P/N TBD'],['coil3','Ignition coil','3 pins · P/N TBD'],['dual','Dual relay board','Leash'],['e90leash1','Single relay board','Leash'],['fuse6','Fuse box','6 circuits']
];
const toolPaths={parts:'M10 3v14M3 10h14',select:'M4 2l12 9-6 1-3 6z',connect:'M2 14h4c5 0 2-8 8-8h4M2 12v4m16-12v4',pan:'M5 10V6a1 1 0 012 0v4-6a1 1 0 012 0v6-7a1 1 0 012 0v7-5a1 1 0 012 0v6l2-2q2-1 2 1l-3 6q-2 3-5 2l-4-2-3-5q-1-2 1-2z',flying:'M2 6h6l4-3h6M2 10h16M2 14h6l4 3h6'};
function studioTool(action,label,active=false){
 return '<button type="button" data-fb="'+action+'" title="'+label+'" aria-label="'+label+'" class="'+(active?'active':'')+'"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="'+toolPaths[action]+'" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg><i>'+label+'</i></button>';
}
function previewLoom(){
 const fit=(x,y,angle,type,label,tag)=>'<g transform="translate('+x+' '+y+')"><g transform="rotate('+angle+')">'+art.hardware(T[type].fam,type)+'</g><text y="52" text-anchor="middle">'+label+'</text><text class="ds-id" y="69" text-anchor="middle">'+tag+'</text></g>';
 const run=(d,x,y,label)=>'<path d="'+d+'" stroke="#141719" stroke-width="11" fill="none"/><path d="'+d+'" stroke="#495157" stroke-width="3" opacity=".72" fill="none"/><g transform="translate('+x+' '+y+')"><rect x="-18" y="-7" width="36" height="14" rx="2" fill="#f4d452"/><text text-anchor="middle" y="3" class="ds-tag">'+label+'</text></g>';
 if(window.matchMedia('(max-width:650px)').matches){
  const plug=(x,y,rotation,type,label)=>'<g transform="translate('+x+' '+y+')"><g transform="rotate('+rotation+')">'+art.hardware(T[type].fam,type)+'</g><text text-anchor="middle" y="'+(rotation<0?-105:95)+'">'+label+'</text></g>';
  return '<svg class="ds-preview-svg ds-portrait" aria-label="Proposed RACE plug to bulkhead layout" viewBox="0 0 360 420">'+
   run('M91 134C91 185 117 192 117 260',103,195,'MAIN')+run('M251 134C251 184 246 206 246 260',248,193,'AUX')+
   plug(91,134,-90,'mxrace48','C1 · 48-pin')+plug(251,134,-90,'mxrace32','C2 · 32-pin')+plug(117,260,90,'hd30_47','BH-A')+plug(246,260,90,'hd30_47','BH-B')+'</svg>';
 }
 return '<svg class="ds-preview-svg" aria-label="Proposed RACE plug to bulkhead layout" viewBox="0 0 840 300">'+
 run('M222 94 C355 94 439 58 615 58',390,79,'MAIN')+run('M222 211 C374 211 463 199 615 199',495,203,'AUX')+
 fit(222,94,180,'mxrace48','RACE C1','48-PIN MOLEX')+fit(222,211,180,'mxrace32','RACE C2','32-PIN MOLEX')+
 fit(615,58,0,'hd30_47','BH-A','HD30  /  47 POS')+fit(615,199,0,'hd30_47','BH-B','HD30  /  47 POS')+'</svg>';
}
/* ---------- First five minutes: find a part, name it, bundle, export for the shop ---------- */
const pnOf=p=>{const t=T[p?.t];const v=(p?.wfPN||'').trim();if(v)return v;return t?.pn&&!/cavit|position|prewired|blank|leads?$/i.test(t.pn)?t.pn:'';};
const connLabel=(g,p)=>p?String(g.nodes.find(n=>n.partId===p.id)?.label||p.name):'TBD';
function incName(name){const m=/^(.*?)(\d+)$/.exec(String(name||'').trim());return m?m[1]+(Number(m[2])+1):(String(name||'Part').trim()+' 2');}
const allParts=()=>Object.values(T).filter(t=>t&&!t.node&&!/^(cust|bulk)\d/.test(t.id));
function registerPersonal(){for(const u of root.WF_LIB.loadPersonal())if(!T[u.id])T[u.id]={id:u.id,name:u.name,labeled:true,fam:'dt',sub:'My library'+(u.pn?' · P/N '+u.pn:''),pn:u.pn,short:u.name,cat:u.cat,personal:true,pins:u.pins.map(x=>({p:String(x.p),l:x.l||''}))};}
function partChoices(q,cat){
 registerPersonal();
 const L=root.WF_LIB,pal=new Set(palette.map(x=>x[0]));
 const r=L.search(allParts(),q,cat);
 if(!String(q||'').trim()&&!cat)return r.filter(t=>pal.has(t.id)||t.personal).slice(0,12);
 return r.slice(0,24);
}
function catChips(act,cur){return '<div class="ds-chips ds-cats" role="group" aria-label="Part categories">'+btn(act,'All',cur?'':'active').replace('<button','<button data-cat=""')+root.WF_LIB.CATS.map(c=>'<button type="button" class="ds-chip'+(cur===c[0]?' active':'')+'" data-fb="'+act+'" data-cat="'+c[0]+'">'+h(c[1])+'</button>').join('')+'</div>';}
function matCard(m){
 const act={wire:['useWire','Use on selected wire(s)'],cover:['useCover','Cover selected run'],boot:['useBoot','Add to selected connector'],count:['addExtra','Add to BOM']}[m.kind];
 return '<div class="ds-part ds-mat"><span><b>'+h(m.name)+'</b><small>'+h(root.WF_LIB.catName(m.cat)+(m.custom?' · mine':''))+'</small><small>'+h(m.desc)+'</small><button type="button" data-fb="'+act[0]+'" data-mat="'+h(m.name)+'">'+act[1]+'</button></span></div>';
}
function resultsHtml(q,cat,dflt){
 const parts=(q||cat)?partChoices(q,cat):[],mats=(q||cat)?root.WF_LIB.searchMats(q,cat):[];
 if(!q&&!cat)return dflt();
 return mats.map(matCard).join('')+parts.map(partBtn).join('')||'<p class="muted">No match.</p>';
}
function firstResults(){
 if(view.firstQ||view.firstCat)return resultsHtml(view.firstQ,view.firstCat);
 return partChoices(view.firstQ,view.firstCat).map(t=>'<button type="button" class="ds-part" data-fb="startPlace" data-type="'+h(t.id)+'"><svg viewBox="-4 -35 122 70" aria-hidden="true">'+art.hardware(t.fam,t.id)+'</svg><span>'+h(t.name)+'<small>'+h(root.WF_LIB.catName(root.WF_LIB.catOf(t))+' · '+(t.sub||(t.pins.length+' cavities')))+'</small></span></button>').join('')||'<p class="muted">No match. Try another word, or define your own housing.</p>';
}
const partBtn=t=>'<button type="button" class="ds-part" data-fb="startPlace" data-type="'+h(t.id)+'"><svg viewBox="-4 -35 122 70" aria-hidden="true">'+art.hardware(t.fam,t.id)+'</svg><span>'+h(t.name)+'<small>'+h(root.WF_LIB.catName(root.WF_LIB.catOf(t))+' · '+(t.sub||(t.pins.length+' cavities')))+'</small></span></button>';
const tile=(a,t,s)=>'<button type="button" class="ds-tile" data-fb="'+a+'"><b>'+h(t)+'</b><small>'+h(s)+'</small></button>';
const matForm=()=>'<div class="ds-customform"><label>Material name<input id="umName" placeholder="e.g. Tefzel 22 AWG"></label><label>Group<select id="umCat"><option value="cable">Wiring and cable</option><option value="protect">Harness protection and coverings</option></select></label><label>Notes<input id="umDesc" placeholder="Spec, supplier, rating (as you know it)"></label><div class="fb-actions">'+btn('matMake','Save material')+btn('matForm','Cancel')+'</div></div>';
function customForm(){
 return '<div class="ds-customform"><label>Name<input id="usrName" placeholder="e.g. Fuel pump plug"></label><label>Category<select id="usrCat">'+root.WF_LIB.CATS.map(c=>'<option value="'+c[0]+'">'+h(c[1])+'</option>').join('')+'</select></label><label>Housing part number (optional)<input id="usrPN" placeholder="e.g. DT04-2P"></label><label>Cavities: one per line, or commas. Add a function with =, like A=Pump power<textarea id="usrLabels" rows="4" placeholder="1=Signal&#10;2=Ground"></textarea></label><label class="ds-check"><input id="usrSave" type="checkbox" checked> Save to my library</label><div class="fb-actions">'+btn('firstMake','Create and place')+btn('firstCustom','Cancel')+'</div></div>';
}
function myLibrary(){
 const a=root.WF_LIB.loadPersonal();if(!a.length)return '';
 return '<div class="ds-mylib"><h3>My library</h3>'+a.map(u=>'<div class="ds-mylib-row"><span>'+h(u.name)+' <small>'+u.pins.length+' cavities · '+h(root.WF_LIB.catName(u.cat))+'</small></span>'+'<button type="button" data-fb="libDel" data-id="'+h(u.id)+'">Remove</button></div>').join('')+'</div>';
}
function firstCard(){
 const back=view.home&&S.parts.length?btn('home','Back to project'):'';
 const tiles='<div class="ds-dash">'+tile('dashBlank','Blank project','Start empty')+tile('dashOpen','Open project','Your saved projects')+tile('dashImport','Import project','Open a project file')+tile('dashCsv','Import CSV','Wire list from a spreadsheet')+'</div>';
 const tpl='<div class="ds-dash-sec"><h3>Templates</h3><div class="ds-dash">'+root.WF_LIB.TEMPLATES.map(t=>'<button type="button" class="ds-tile" data-fb="tpl" data-id="'+t.id+'"><b>'+h(t.name)+'</b><small>'+h(t.desc)+'</small></button>').join('')+'</div></div>';
 const demos='<div class="ds-dash-sec"><h3>Demonstration harnesses</h3><div class="ds-first-or">'+btn('loadHD30Demo','Load Demo Harness → MaxxECU Race / HD30')+btn('loadLSDemo','Load Demo Harness → E90 LS dual HD30')+btn('loadFlyLead','Load Demo Harness → MaxxECU flying lead / bulkhead')+btn('loom','Or open the sample E90 layout')+'</div></div>';
 return '<div class="ds-first"><h2>'+(view.home&&S.parts.length?'Home':'Start a harness')+'</h2>'+back+tiles+
  '<h3>Add a part</h3><p>Search or pick a category, then tap a result and tap the canvas to place it.</p>'+
  '<input id="dsFirstQ" type="search" placeholder="Search parts, connectors, sensors, relays" value="'+h(view.firstQ||'')+'" autocomplete="off">'+catChips('firstCat',view.firstCat)+
  '<div class="ds-chips"><button type="button" class="ds-chip" data-fb="firstChip" data-q="RACE pigtail">RACE C1/C2 pigtails</button><button type="button" class="ds-chip" data-fb="firstChip" data-q="bulkhead">Bulkhead</button><button type="button" class="ds-chip" data-fb="firstChip" data-q="injector">Injector</button><button type="button" class="ds-chip" data-fb="firstChip" data-q="coil">Coil</button><button type="button" class="ds-chip" data-fb="firstCustom">My own housing</button><button type="button" class="ds-chip" data-fb="matForm">Custom wire / material</button></div>'+
  (view.firstCustom?customForm():'')+(view.matForm?matForm():'')+'<div id="dsFirstRes" class="ds-firstres">'+firstResults()+'</div>'+myLibrary()+tpl+demos+'</div>';
}
function loadTemplate(id){
 const tp=root.WF_LIB.TEMPLATES.find(x=>x.id===id);if(!tp)return;
 if((S.parts.length||S.wires.length)&&!confirm('Start this template as a new project? Your current project will be saved separately first.'))return;
 if((S.parts.length||S.wires.length)&&!root.WFPro?.saveNamed({asNew:false,name:S.wfProjectName||S.projectName||'Previous harness'}))return;
 const parts=tp.parts.map(([t,name,x,y,rotation],i)=>({id:i+1,t,name,x,y,rotation,pl:{}}));
 const g=fresh();for(const p of parts){const n=addNode(g,p.x,p.y,p.name,p.id);n.rotation=p.rotation;}
 for(const [a,b] of tp.runs)addSegment(g,g.nodes[a].id,g.nodes[b].id);
 UNDO.length=0;REDO.length=0;syncUndo();S.parts=parts;S.wires=[];S.looms=[];S.nid=parts.length+10;S.zones=[];S.circuitBook=[];S.wfBranches=[];S.examples=false;S.pro=null;S.wfFormboard=g;S.wfVaultId=null;S.wfProjectName=tp.name;S.wfDemoNotice='';S.tab='formboard';
 resetDesignSelection();view.demoFit=true;view.cam=null;view.look='loom';view.page='design';view.advanced=false;save();render();
}
function stepsBar(g,report){
 const parts=g.nodes.filter(n=>n.partId!=null).length,runs=g.segments.length,brk=g.nodes.filter(n=>n.partId==null).length,measured=g.segments.some(s=>positive(s.length));
 const st=[['1 Place',parts>1,'parts'],['2 Make wires',S.wires.length>0,'runHelp'],['3 Bundle into loom',S.wires.length>0&&report.rows.every(r=>r.route?.length),'bundle'],['4 Breakout + measure',brk>0&&measured,'breakHelp'],['5 Export for manufacturer',false,'studioShop']];
 return '<div class="ds-steps" role="group" aria-label="Build steps">'+st.map(x=>'<button type="button" data-fb="'+x[2]+'" class="'+(x[1]?'done':'')+'">'+(x[1]?'✓ ':'')+h(x[0])+'</button>').join('')+'</div>';
}
function shopModel(g,report){
 const bund=new Map(report.bundles.map(b=>[b.s.id,b.members.length]));
 const label=id=>{const n=g.nodes.find(n=>n.id===id);return n?String(n.label||part(n.partId)?.name||'Breakout'):'?';};
 const endC=e=>{const p=part(e.p);return p?{c:connLabel(g,p),pn:pnOf(p)||'TBD',cav:(T[p.t]?.pins[e.i]?.p||'TBD')+(e.s?' '+faceLabel(p,e.s):'')}:{c:'TBD',pn:'TBD',cav:'TBD'};};
 const notes=S.wires.some(w=>w.auditNotes?.includes('UNVERIFIED EXAMPLE'))?[S.wfDemoNotice||root.WFHD30Demo.notice]:[],parts=g.nodes.filter(n=>n.partId!=null&&part(n.partId));
 const noPn=parts.filter(n=>!pnOf(part(n.partId)));
 if(noPn.length)notes.push('Housing part number TBD: '+noPn.map(n=>n.label||part(n.partId).name).join(', '));
 const mated=parts.filter(n=>part(n.partId).mate);
 if(mated.length)notes.push('Mate cavity mapping is assumed 1:1 and NOT verified against manufacturer drawings (TBD): '+mated.map(n=>n.label||part(n.partId).name).join(', '));
 const segs=g.segments.map(s=>({id:s.id,a:s.a,b:s.b,fromLabel:label(s.a),toLabel:label(s.b),length:positive(s.length)?Number(s.length):null,loop:Number(s.loop)>0?Number(s.loop):0,wires:bund.get(s.id)||0,sleeve:s.sleeve||'',label:s.label||''}));
 const un=segs.filter(s=>s.length==null);
 if(un.length)notes.push('Cable run length TBD (not measured): '+un.map(s=>s.fromLabel+' to '+s.toLabel).join('; '));
 const by=new Map(report.rows.map(r=>[r.w,r]));
 const rows=S.wires.map(w=>{
  const a=endC(w.a),b=endC(w.b),[base,stripe]=String(w.color||'').split('/');
  return{id:w.wid||String(w.id),circuit:w.sig||'',loom:(S.looms||[]).find(l=>l.id===w.loom)?.name||'',awg:w.awg||'TBD',color:w.color||'TBD',base:base||'TBD',stripe:stripe||'',aConn:a.c,aPn:a.pn,aCav:a.cav,bConn:b.c,bPn:b.pn,bCav:b.cav,len:positive(w.len)?String(w.len):(rt=>rt.length&&rt.every(x=>positive(x.length))?String(Math.round(rt.reduce((t,x)=>t+Number(x.length)+(Number(x.loop)>0?Number(x.loop):0),0)*100)/100):'TBD')(by.get(w)?.route||[]),source:w.wfSupplied?'Supplied lead':'Cut wire',mate:[w.a,w.b].some(e=>part(e.p)?.mate)?'TBD - assumed 1:1, unverified':'',routed:!!by.get(w)?.route?.length};
 });
 const c=f=>rows.filter(f).length;
 if(c(r=>r.awg==='TBD'))notes.push(c(r=>r.awg==='TBD')+' wire(s) have AWG TBD');
 if(c(r=>r.color==='TBD'))notes.push(c(r=>r.color==='TBD')+' wire(s) have color TBD');
 if(c(r=>r.len==='TBD'))notes.push(c(r=>r.len==='TBD')+' wire(s) have no measured length (TBD)');
 {const thin=S.wires.filter(w=>Number(w.awg)>=22&&[w.a,w.b].some(e=>/^hd30/.test(part(e.p)?.t||''))).length;if(thin)notes.push(thin+' wire(s) are 22 AWG or finer on HD30 cavities: contact size per cavity and gauge compatibility are UNVERIFIED (size 16 contacts need verification against TE drawing 0425-014-2400)');}
 {const sug=S.wires.filter(w=>w.wfSuggested||w.auditStatus==='unverified').length;if(sug)notes.push(sug+' wire(s) carry SUGGESTED planning gauge/color/destination values, not verified specifications');}
 if(c(r=>!r.routed))notes.push(c(r=>!r.routed)+' wire(s) are not bundled into a loom yet');
 return{project:String(S.wfProjectName||S.projectName||'Harness'),date:new Date().toISOString().slice(0,10),
  nodes:g.nodes.map(n=>{const p=part(n.partId);return{id:n.id,x:n.x,y:n.y,kind:p?'part':'breakout',label:String(n.label||p?.name||'Breakout'),pn:p?pnOf(p)||'TBD':'',cav:p?T[p.t]?.pins.length:0};}),
  segments:segs,breakouts:g.nodes.filter(n=>n.partId==null).map(n=>({label:String(n.label)})),
  parts:parts.map(n=>{const p=part(n.partId);return{label:String(n.label||p.name),name:T[p.t]?.name||p.t,pn:pnOf(p),cav:T[p.t]?.pins.length,mate:p.mate?connLabel(g,part(p.mate)):''};}),rows,notes};
}
function saveBlob(name,data,type){
 const bytes=new Uint8Array(data.length);for(let i=0;i<data.length;i++)bytes[i]=data.charCodeAt(i)&255;
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([type==='text/csv'?data:bytes],{type}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);
}
function exportPdf(g,report){saveBlob('harness-bench-manufacturer.pdf',WF_EXPORT.pdf(shopModel(g,report)),'application/pdf');}
function exportShopCsv(g,report){
 const m=shopModel(g,report),q=v=>{v=String(v??'');if(/^[=+\-@\t\r]/.test(v))v="'"+v;return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;};
 saveBlob('harness-bench-manufacturer.csv',[WF_EXPORT.csvHeaders,...WF_EXPORT.csvRows(m)].map(r=>r.map(q).join(',')).join('\n'),'text/csv');
}
function shopPanel(g,report){
 const m=shopModel(g,report);
 return '<div class="ds-report ds-shop"><div class="ds-panelhead"><h3>Export for manufacturer</h3></div>'+
  '<p>One drawing PDF and one wire CSV. Each connector shows its housing part number and each cable run shows the length you entered. Anything not entered or not verified prints as TBD.</p>'+
  '<div class="fb-actions"><button type="button" class="fb-primary" data-fb="shopPdf">Download drawing PDF</button><button type="button" class="fb-primary" data-fb="shopCsv">Download wire CSV</button>'+btn('bom','Download BOM CSV')+'</div>'+
  '<h4>'+m.parts.length+' connectors · '+m.segments.length+' cable runs · '+m.rows.length+' wires</h4>'+
  '<h4>Carried into the quote as TBD</h4>'+(m.notes.length?'<ul>'+m.notes.map(t=>'<li>'+h(t)+'</li>').join('')+'</ul>':'<p>Nothing open.</p>')+'</div>';
}
function bundleLoom(g){
 let n=0;
 for(const w of S.wires){
  const a=g.nodes.find(x=>x.partId===w.a.p),b=g.nodes.find(x=>x.partId===w.b.p);
  if(a&&b&&a.id!==b.id&&path(g,a.id,b.id)===null&&addSegment(g,a.id,b.id))n++;
 }
 return n;
}
function studioParts(){
 return '<aside class="ds-panel ds-palette'+(view.partCat==='cable'||view.partCat==='protect'?' ds-dock':'')+'"><div class="ds-panelhead"><h3>Place a part</h3>'+btn('dismiss','Close')+'</div>'+
 '<input id="dsPartQ" type="search" placeholder="Search all parts" value="'+h(view.partQ||'')+'" autocomplete="off">'+catChips('partCat',view.partCat)+'<div id="dsPartRes">'+(view.partQ||view.partCat?resultsHtml(view.partQ,view.partCat):palette.map(([id,label,tag])=>'<button class="ds-part" type="button" data-fb="startPlace" data-type="'+id+'"><svg viewBox="-4 -35 122 70" aria-hidden="true">'+art.hardware(T[id].fam,id)+'</svg><span>'+h(label)+'<small>'+h(tag)+'</small></span></button>').join(''))+'</div>'+
 '<button type="button" data-fb="junction">+ Branch point</button></aside>';
}
function wiringSheet(g){
 const parts=new Map(g.nodes.filter(n=>n.partId!=null&&part(n.partId)).map(n=>[n.partId,n]));
 const groups=[...parts.values()].sort((a,b)=>a.x-b.x||a.y-b.y);
 const pins=new Map(),blocks=[],lines=[];
 const columns=Math.min(3,Math.max(1,groups.length)),bottom=Array(columns).fill(65);
 for(const [i,n] of groups.entries()){
  const p=part(n.partId),t=T[p.t],col=Math.min(columns-1,Math.floor(i*columns/groups.length));
  const x=col*395+90,y=bottom[col],height=t.pins.length*15+38;
  bottom[col]+=height+55;
  const pinRows=t.pins.map((pin,i)=>{
   const cy=y+32+i*15;
   pins.set(p.id+'/'+i,{x,y:cy,right:x+187,col});
   return '<circle cx="'+x+'" cy="'+cy+'" r="2.3"/><circle cx="'+(x+187)+'" cy="'+cy+'" r="2.3"/><text x="'+(x+7)+'" y="'+(cy+3)+'">'+h(pin.p+'   '+(plabel(p,i)||'').slice(0,20))+'</text>';
  }).join('');
  blocks.push('<g class="ds-block" data-wirepart="'+p.id+'" role="button" tabindex="0" aria-label="'+h(p.name)+'"><rect x="'+x+'" y="'+y+'" width="187" height="'+height+'" rx="3"/><text class="ds-comp-title" x="'+(x+7)+'" y="'+(y+15)+'">'+h(p.name.slice(0,26))+'</text>'+pinRows+'</g>');
 }
 for(const w of S.wires){
  const a=pins.get(w.a.p+'/'+w.a.i),b=pins.get(w.b.p+'/'+w.b.i);if(!a||!b)continue;
  const ax=a.col<=b.col?a.right:a.x,bx=b.col<a.col||a.col===b.col?b.right:b.x;
  const lane=a.col===b.col?Math.max(ax,bx)+18+(w.id%11)*4:(ax+bx)/2+(w.id%13-6)*4;
  const d='M'+ax+' '+a.y+'H'+lane+'V'+b.y+'H'+bx;
  lines.push('<g data-wiredetail="'+w.id+'"><path d="'+d+'" fill="none" stroke="'+h(cpart(w.color,0)||'#54717d')+'" stroke-width="1.5"/><path d="'+d+'" fill="none" stroke="transparent" stroke-width="8"><title>'+h(wireName(w))+'</title></path></g>');
 }
 const width=columns*395;
 return '<div class="ds-schematic">'+(!groups.length?'<p>Place a connector in Design to see its cavities here.</p>':'')+'<svg role="group" aria-label="Cavity wiring" width="'+width+'" height="'+Math.max(...bottom)+'" viewBox="0 0 '+width+' '+Math.max(...bottom)+'">'+lines.join('')+blocks.join('')+'</svg></div>';
}

function landingPanel(g){
 const a=g.nodes.find(n=>n.id===view.landing?.src),b=g.nodes.find(n=>n.id===view.landing?.dst);
 if(!a)return '';
 const p=part(a.partId),q=b&&part(b.partId);
 if(!q)return '<div class="ds-prompt">Tap the destination bulkhead '+btn('dismiss','Cancel')+'</div>';
 return '<aside class="ds-panel ds-landing"><div class="ds-panelhead"><h3>Land a wire</h3>'+btn('dismiss','Cancel')+'</div>'+
 select(p.name,'dsSource',T[p.t].pins.map((pin,i)=>'<option value="'+i+'"'+(usedOn(p.id,i).length?' disabled':'')+(i===view.landing.i?' selected':'')+'>'+h(pin.p+' · '+(plabel(p,i)||'Unlabeled'))+'</option>').join(''))+
 select('Face of '+q.name,'dsFace',option('','Choose face')+option('R','Cabin')+option('L','Engine'))+
 select('Destination cavity','dsCavity',option('','Choose face first'))+btn('land','Connect wire','fb-primary')+'<p aria-live="polite" id="dsStatus"></p></aside>';
}
function finishLanding(g){
 const a=g.nodes.find(n=>n.id===view.landing?.src),b=g.nodes.find(n=>n.id===view.landing?.dst);
 if(!a||!b)return;
 const p=part(a.partId),q=part(b.partId),i=Number(val('dsSource')),j=Number(val('dsCavity')),side=val('dsFace');
 if(!val('dsSource')||!['L','R'].includes(side)||!val('dsCavity')||!T[q.t].pins[j]||usedOn(p.id,i).length||faceUsed(q.id,j,side)){
  $('dsStatus').textContent='Choose an available source, face and cavity.';return;
 }
 const draft=p.wfLeadDrafts?.[i]||{};
 mutate(()=>{
  const w=mkW({p:p.id,i},{p:q.id,i:j,s:side},{id:nid(),sig:draft.sig||plabel(p,i),awg:draft.awg||0,color:draft.color||'',wfWirePart:draft.wirePart,wfMarkers:draft.markers,measuredOnly:true,wfFlyingWire:true,autoRoute:true});
  S.wires.push(w);
  const run=path(g,a.id,b.id);if(!run)addSegment(g,a.id,b.id);
  view.chosen={id:(run||g.segments.slice(-1))[0]?.id};view.trace=key(w.id);view.landing=null;
 });
}

/* ---------- Wire workflow: cavity picker, Run wire, wire editor, mate trace ---------- */
const faceLabel=(p,s)=>T[p?.t]?.faces?.[s]||(s==='R'?'Cabin':'Engine');
const stripeOf=c=>String(c||'').split('/')[1]||'';
const baseOf=c=>String(c||'').split('/')[0]||'';
function cavOcc(p,i,s){return usedOn(p.id,i).filter(w=>!T[p.t].bulk||faceOf(w,p.id,i)===s);}
function endWho(e){const p=part(e.p),t=T[p?.t];return (p?.name||'?')+' · '+(t?.pins[e.i]?.p??e.i+1)+(t?.bulk&&e.s?' · '+faceLabel(p,e.s):'');}
function isLead(p,i){return !!(p&&!p.wfUnused?.[i]&&(p.wfFlying||T[p.t]?.pigtail||p.wfLeadDrafts?.[i]));}
function contactOf(p,i){return p?.wfTerminations?.[i]?.contact||(T[p?.t]?.contactNote?'Size 16; part no. TBD':'TBD');}
function mateNote(w){const out=[];for(const e of [w.a,w.b]){const p=part(e.p),t=T[p?.t];if(p?.mate&&t?.mapNote)out.push(t.mapNote);}return [...new Set(out)].join(' ');}
function nextWid(){const n=S.wires.map(w=>/^W(\d+)$/.exec(w.wid||'')).filter(Boolean).map(m=>+m[1]);return 'W'+String((n.length?Math.max(...n):0)+1).padStart(2,'0');}
function chain(w){
 const out=[w];
 for(const dir of ['a','b']){
  let cur=w,end=dir;
  for(let k=0;k<12;k++){
   const e=cur[end],p=part(e.p),m=p?.mate&&part(p.mate);let next=null,np=null;
   if(m){np=m;next=usedOn(m.id,e.i).find(x=>x!==cur);}
   else if(T[p?.t]?.bulk&&e.s){np=p;next=usedOn(p.id,e.i).find(x=>x!==cur&&faceOf(x,p.id,e.i)!==e.s);}
   if(!next||out.includes(next))break;
   if(dir==='a')out.unshift(next);else out.push(next);
   end=(next.a.p===np.id&&next.a.i===e.i)?'b':'a';cur=next;
  }
 }
 return out;
}
function makeWire(g,src,dst){
 const sn=g.nodes.find(n=>n.id===src.nid),dn=g.nodes.find(n=>n.id===dst.nid),p=part(sn?.partId),q=part(dn?.partId);
 if(!p||!q||p.id===q.id)return null;
 const A={p:p.id,i:src.i},B={p:q.id,i:dst.i};
 if(T[p.t].bulk)A.s=src.s;if(T[q.t].bulk)B.s=dst.s;
 if(cavOcc(p,A.i,A.s).length||cavOcc(q,B.i,B.s).length){toast('That cavity is already used.');return null;}
 const lead=isLead(p,A.i)?[p,A.i]:isLead(q,B.i)?[q,B.i]:null,draft=lead?lead[0].wfLeadDrafts?.[lead[1]]||{}:{};
 const spec=lead&&root.WF_PIG?.isPig(lead[0].t)?WF_PIG.spec(lead[0].t,T[lead[0].t].pins[lead[1]].p):null;
 const w=mkW(A,B,{id:nid(),wid:nextWid(),sig:draft.sig||(lead?plabel(lead[0],lead[1]):''),awg:draft.awg||spec?.awg||0,color:draft.color||spec?.color||'',wfWirePart:draft.wirePart,wfMarkers:draft.markers,measuredOnly:true,autoRoute:true,wfFlyingWire:!!lead,wfSupplied:!!(lead&&T[lead[0].t].suppliedLeads)});
 S.wires.push(w);
 if(path(g,sn.id,dn.id)===null)addSegment(g,sn.id,dn.id);
 return w;
}
function cavityGrid(p,face,run){
 const t=T[p.t];view.cavCtx={p,face,run};
 const q=String(view.cavQ||'').toLowerCase().split(/\s+/).filter(Boolean);
 return (t.pins.length>12?'<input id="dsCavQ" type="search" class="ds-cavq" placeholder="Find a cavity: J4, AIN 4, IGN 1" value="'+h(view.cavQ||'')+'" autocomplete="off">':'')+'<div class="ds-cavs" id="dsCavs">'+t.pins.map((pin,i)=>{
  if(q.length&&!q.every(k=>(pin.p+' '+(plabel(p,i)||'')).toLowerCase().includes(k)))return '';
  const ws=cavOcc(p,i,face),fn=plabel(p,i)||'';
  const sel=view.cav&&view.cav.pid===p.id&&view.cav.i===i&&(view.cav.s||'')===(face||'');
  const st=ws.length?wireName(ws[0]):p.wfUnused?.[i]?'Unused':isLead(p,i)?'Loose lead':'Open';
  return '<button type="button" class="ds-cav'+(ws.length?' used':isLead(p,i)?' lead':'')+(sel?' sel':'')+'" data-fb="cav" data-i="'+i+'" data-s="'+face+'" aria-pressed="'+sel+'" aria-label="Cavity '+h(pin.p)+', '+h(fn||'no function')+', '+h(st)+'"><b>'+h(pin.p)+'</b><span>'+h(fn||'—')+'</span><small>'+h(st)+'</small></button>';
 }).join('')+'</div>';
}
function mateSel(p){
 const w=T[p.t]?.mateWith;if(!w)return '';
 const opts=S.parts.filter(q=>q.t===w&&(!q.mate||q.mate===p.id));
 return '<label class="ds-mate">Mated with<select id="dsMate"><option value="">Not mated</option>'+opts.map(q=>option(q.id,q.name,p.mate)).join('')+'</select></label>'+(p.mate?'<p class="muted">Cavity n joins cavity n. The mate adds no wire to the cut list.</p>':'');
}
function idRow(n,p){
 return '<div class="ds-idrow"><label>Name<input id="dsName" value="'+h(n.label||p.name)+'" placeholder="INJ1"></label><label>Housing P/N<input id="dsPN" value="'+h(p.wfPN||'')+'" placeholder="'+h(pnOf(p)||'TBD')+'"></label>'+btn('partSave','Save')+btn('partDup','Duplicate')+'</div>';
}
function wirePanel(g,n){
 const p=part(n.partId),t=T[p.t],run=view.run,srcNode=run&&g.nodes.find(x=>x.id===run.nid),srcPart=part(srcNode?.partId);
 const dst=!!run&&run.nid!==n.id,bulk=!!t.bulk,face=bulk?(view.face||'L'):'';
 const tabs=bulk?'<div class="ds-faces" role="group" aria-label="Connector side">'+['L','R'].map(s=>'<button type="button" data-fb="face" data-s="'+s+'" aria-pressed="'+(face===s)+'">'+h(faceLabel(p,s))+'</button>').join('')+'</div>':'';
 let msg='';
 if(run&&!dst)msg='<p class="ds-hint">Wire starts at <b>'+h(endWho({p:srcPart.id,i:run.i,s:run.s}))+'</b>. Tap the destination connector.</p><div class="fb-actions">'+btn('runCancel','Cancel')+'</div>';
 else if(dst)msg='<p class="ds-hint">From <b>'+h(endWho({p:srcPart.id,i:run.i,s:run.s}))+'</b>. Tap an open cavity here to finish.</p><div class="fb-actions">'+btn('runCancel','Cancel')+'</div>';
 else{
  const c=view.cav&&view.cav.pid===p.id?view.cav:null;
  if(c){
   const ws=cavOcc(p,c.i,c.s);
   msg='<div class="ds-cavinfo"><b>'+h(t.pins[c.i].p)+'</b> '+h(plabel(p,c.i)||'No function set')+'<br><small>'+(ws.length?'Used by '+h(wireName(ws[0])):isLead(p,c.i)?'Loose lead · contact '+h(contactOf(p,c.i)):'Open · contact '+h(contactOf(p,c.i)))+'</small></div>'+
    '<div class="fb-actions">'+(ws.length?btn('selWire','Edit wire','fb-primary').replace('<button','<button data-wire="'+ws[0].id+'"'):btn('runWire','Run wire','fb-primary')+(isLead(p,c.i)||p.wfUnused?.[c.i]?btn('unused',p.wfUnused?.[c.i]?'Restore lead':'Mark unused'):''))+'</div>';
  }else msg='<p class="ds-hint">Tap a cavity to choose where the wire starts.</p>';
 }
 const here=S.wires.filter(w=>w.a.p===p.id||w.b.p===p.id);
 const list=here.length&&!run?'<div class="ds-wirelist"><h4>Wires on this connector</h4>'+here.map(w=>'<button type="button" data-fb="selWire" data-wire="'+w.id+'"><b>'+h(w.wid||'#'+w.id)+'</b> '+h(w.sig||'')+'<small>'+h(endWho(w.a))+' → '+h(endWho(w.b))+'</small></button>').join('')+'</div>':'';
 return '<aside class="ds-panel ds-wirepanel"><div class="ds-panelhead"><h3>'+h(n.label||p.name)+'</h3>'+btn('dismiss','Close')+'</div>'+
  '<p class="ds-sub">'+h(t.name)+'</p>'+idRow(n,p)+'<div class="fb-actions">'+btn('partRear',n.rear?'Front view':'Rear view')+btn('deleteComponent','Delete component')+((p.wfFlying||t.pigtail||p.wfLeadDrafts)?btn('pruneLeads','Remove all unused leads')+btn('toggleLoose',view.showLoose?'Hide loose leads':'Show loose leads'):'')+'</div>'+mateSel(p)+tabs+cavityGrid(p,face,run)+msg+list+
  '<details class="ds-more"><summary>Component details</summary>'+nodeInspector(n)+'</details></aside>';
}
function pickPanel(g){
 const ws=(view.pick||[]).map(id=>S.wires.find(w=>w.id===id)).filter(Boolean);
 return '<aside class="ds-panel ds-wirepanel"><div class="ds-panelhead"><h3>'+ws.length+' wires here</h3>'+btn('dismiss','Close')+'</div><p class="ds-hint">Choose a wire, or edit the cable run itself.</p><div class="fb-actions">'+btn('editRun','Cable run: length + breakout','fb-primary')+'</div><div class="ds-wirelist">'+ws.map(w=>'<button type="button" data-fb="selWire" data-wire="'+w.id+'"><b>'+h(w.wid||'#'+w.id)+'</b> '+h(w.sig||'')+'<small>'+h(endWho(w.a))+' → '+h(endWho(w.b))+'</small></button>').join('')+'</div><div class="fb-actions">'+btn('loomEdit','Edit loom')+'</div></aside>';
}
function contTarget(w){
 for(const e of [w.b,w.a]){
  const p=part(e.p),t=T[p?.t];if(!p)continue;
  if(t.bulk){const s=(e.s||'L')==='L'?'R':'L';return{p,i:e.i,s};}
  if(p.mate&&part(p.mate)){const q=part(p.mate);if(q.id!==w.a.p&&q.id!==w.b.p||true)return{p:q,i:e.i,s:''};}
 }
 return null;
}
function wireEditor(g,w){
 const d=view.wdraft&&view.wdraft.id===w.id?view.wdraft:(view.wdraft={id:w.id,a:{...w.a},b:{...w.b}});
 const endSel=(k,e)=>{
  const p=part(e.p),t=T[p?.t];
  const parts=S.parts.filter(x=>!T[x.t]?.node);
  return '<fieldset class="ds-end"><legend>'+(k==='a'?'From':'To')+'</legend>'+
   select('Connector','we'+k.toUpperCase()+'P',parts.map(x=>option(x.id,x.name,e.p)).join(''))+
   (t?.bulk?select('Side','we'+k.toUpperCase()+'S',['L','R'].map(s=>option(s,faceLabel(p,s),e.s||'L')).join('')):'')+
   select('Cavity','we'+k.toUpperCase()+'I',(t?.pins||[]).map((pin,i)=>{
    const busy=usedOn(p.id,i).filter(x=>x!==w&&(!t.bulk||faceOf(x,p.id,i)===(e.s||'L'))).length;
    return '<option value="'+i+'"'+(i===e.i?' selected':'')+(busy?' disabled':'')+'>'+h(pin.p+(plabel(p,i)?' · '+plabel(p,i):'')+(busy?' (used)':''))+'</option>';
   }).join(''))+'<small>Contact: '+h(contactOf(p,e.i))+'</small></fieldset>';
 };
 const ch=chain(w);
 const mate=contTarget(w);const trace=ch.length>1?'<div class="ds-chain"><h4>Through the connector</h4>'+ch.map((x,k)=>'<div'+(x===w?' class="cur"':'')+'><b>'+h(x.wid||'#'+x.id)+'</b> '+h(endWho(x.a))+' → '+h(endWho(x.b))+'<small>'+(positive(x.len)?num(x.len)+' in':'length TBD')+'</small></div>').join('')+'<p class="muted">The mated connector joins these electrically and adds no wire to the cut list.</p></div>':'';
 return '<aside class="ds-panel ds-wireeditor"><div class="ds-panelhead"><h3>Wire '+h(w.wid||'#'+w.id)+'</h3>'+btn('wireDone','Done')+'</div>'+
  '<div class="ds-ends"><div><small>From</small><b>'+h(endWho(w.a))+'</b></div><span aria-hidden="true">→</span><div><small>To</small><b>'+h(endWho(w.b))+'</b></div></div>'+'<div class="fb-actions">'+(contTarget(w)?btn('contMate','Continue from mate','fb-primary'):'')+(graph().segments.some(x=>x.id===view.chosen?.id)?btn('editRun','Cable run: length + breakout'):'')+'</div>'+(mate?'<p>Mate continuation: '+h(mate.p.name)+' · '+h(T[mate.p.t].pins[mate.i]?.p)+' (assumed)</p>':'')+(w.wfSuggested||w.auditStatus==='unverified'?'<p class="ds-assume"><b>Suggested, not verified.</b> Gauge, color and destination are planning values. Unknown details stay TBD.</p>':'')+(mateNote(w)?'<p class="ds-assume"><b>Mate assumption.</b> '+h(mateNote(w))+'</p>':'')+
  '<div class="fb-unit">'+input('Wire ID','weId',w.wid||'','W01')+input('Circuit','weSig',w.sig||'','Circuit name')+'</div>'+
  '<div class="fb-unit">'+'<label>Color<input id="weColor" list="weColors" value="'+h(baseOf(w.color))+'" placeholder="TBD"></label><datalist id="weColors">'+Object.keys(typeof COLORS!=='undefined'?COLORS:{}).filter(k=>k.length===3).map(k=>'<option value="'+k+'">').join('')+'</datalist>'+input('Stripe','weStripe',stripeOf(w.color),'None')+'</div>'+
  '<div class="fb-unit">'+field('Gauge (AWG)','weAwg',w.awg||'','TBD','1')+field('Measured length (in)','weLen',w.len||'','TBD')+'</div>'+
  '<div>'+select('Loom','weLoom',option('','None',w.loom)+(S.looms||[]).map(l=>option(l.id,(l.ref?l.ref+' · ':'')+l.name,w.loom)).join(''))+'</div>'+(w.tw?'<p>Twisted pair · '+h(w.tw)+'</p>':'')+(w.wfShield?'<p>'+h(w.wfShield.part)+'</p>':'')+(w.auditNotes?'<p class="ds-assume">'+h(w.auditNotes)+'</p>':'')+'<details class="ds-endpoints"><summary>Edit endpoints</summary>'+endSel('a',d.a)+endSel('b',d.b)+'</details>'+
  '<div class="fb-actions">'+btn('wireSave','Save wire','fb-primary')+btn('loomEdit','Loom')+btn('wireTrace','Trace')+btn('wireSwap','Swap ends')+btn('wireDelete','Delete')+'</div><p role="status" id="weStatus"></p>'+trace+'</aside>';
}
function saveWire(g,w){
 const d=view.wdraft,get=id=>val(id);
 const awgRaw=get('weAwg'),awg=Number(awgRaw||0);
 if(awgRaw&&(!Number.isInteger(awg)||awg<1||awg>40)){$('weStatus').textContent='Gauge must be 1 to 40 AWG, or blank.';return false;}
 const lenRaw=get('weLen');if(lenRaw&&!(Number(lenRaw)>0)){$('weStatus').textContent='Length must be above 0, or blank.';return false;}
 const ends={a:{p:Number(get('weAP')),i:Number(get('weAI')),s:$('weAS')?get('weAS'):undefined},b:{p:Number(get('weBP')),i:Number(get('weBI')),s:$('weBS')?get('weBS'):undefined}};
 for(const k of ['a','b']){const e=ends[k],p=part(e.p);if(!p||!T[p.t].pins[e.i]){$('weStatus').textContent='Choose a cavity for each end.';return false;}
  if(!T[p.t].bulk)delete e.s;
  if(usedOn(p.id,e.i).some(x=>x!==w&&(!T[p.t].bulk||faceOf(x,p.id,e.i)===e.s))){$('weStatus').textContent=endWho(e)+' is already used.';return false;}}
 if(ends.a.p===ends.b.p){$('weStatus').textContent='Choose two different connectors.';return false;}
 const id=get('weId').trim();
 if(id&&S.wires.some(x=>x!==w&&x.wid===id)){$('weStatus').textContent='Wire ID '+id+' is already used.';return false;}
 const color=(get('weColor').trim().toUpperCase()+(get('weStripe').trim()?'/'+get('weStripe').trim().toUpperCase():'')).replace(/^\//,'');
 mutate(g=>{
  Object.assign(w,{loom:Number(get('weLoom'))||null,wid:id,sig:get('weSig').trim(),color,awg:awgRaw?awg:0,len:lenRaw?Number(lenRaw):0,a:ends.a,b:ends.b});
  const an=g.nodes.find(n=>n.partId===w.a.p),bn=g.nodes.find(n=>n.partId===w.b.p);
  if(an&&bn&&path(g,an.id,bn.id)===null)addSegment(g,an.id,bn.id);
 });
 view.wdraft=null;return true;
}
function scheduleRows(g,report){
 const by=new Map(report.rows.map(r=>[r.w,r]));
 return S.wires.map(w=>{
  const r=by.get(w),dr=r&&displayCut(r),A=part(w.a.p),B=part(w.b.p);
  const covers=[...new Set((r?.route||[]).map(s=>s.sleeve).filter(Boolean))].join(' / ');
  return [w.wid||'',w.sig||'',A?.name||'',A?.id??'',T[A?.t]?.pins[w.a.i]?.p||'',w.a.s?faceLabel(A,w.a.s):'',contactOf(A,w.a.i),B?.name||'',B?.id??'',T[B?.t]?.pins[w.b.i]?.p||'',w.b.s?faceLabel(B,w.b.s):'',contactOf(B,w.b.i),w.awg||'TBD',w.color||'TBD',positive(w.len)?w.len:'TBD',(r?.route||[]).map(s=>s.id).join(' / '),covers||'TBD',dr?.status||'Unrouted',w.wfSupplied?'Supplied lead':'Cut wire',mateNote(w)];
 });
}
const scheduleHeaders=['Wire ID','Circuit','From connector','From instance','From cavity','From side','From contact','To connector','To instance','To cavity','To side','To contact','AWG','Color','Measured length in','Branch IDs','Covering','Status','Wire source','Mate assumption'];
function exitList(seg,g){
 return seg.members.map(w=>{
  const a=g.nodes.find(n=>n.partId===w.a.p),b=g.nodes.find(n=>n.partId===w.b.p),route=path(g,a?.id,b?.id)||[];
  const i=route.findIndex(s=>s.id===seg.s.id),ends=[i<=0?endWho(w.a):null,i===route.length-1?endWho(w.b):null].filter(Boolean);
  return '<div><b>'+h(w.wid||'#'+w.id)+'</b> '+h(w.sig||'')+'<small>'+h(endWho(w.a))+' → '+h(endWho(w.b))+(ends.length?' · exits here: '+h(ends.join(', ')):' · continues')+'</small></div>';
 }).join('');
}

function loadHD30Demo(){
 if((S.parts.length||S.wires.length)&&!confirm('Load the unverified demo as a new working project? Your current project will be saved separately first.'))return;
 if((S.parts.length||S.wires.length)&&!root.WFPro?.saveNamed({asNew:false,name:S.wfProjectName||S.projectName||'Previous harness'}))return;
 const D=root.WFHD30Demo;
 const parts=[['mxrace48','C1',135,315,180],['hd30_demo_socket','X1',785,315,0],['hd30_demo_pin','X2',935,315,180],['demo_fused12','F1',335,595,0]].map(([t,name,x,y,rotation],i)=>({id:i+1,t,name,x,y,rotation,pl:{}}));
 parts[0].wfPN='643203311';parts[1].mate=3;parts[2].mate=2;
 const wires=D.plan(D.demoCSV,parts,T,[]).map((w,i)=>mkW(w.a,w.b,{...w,id:i+10,loom:i<47?60:null,proAllowance:0}));
 wires[16].tw=wires[17].tw=61;
 for(const i of [29,30,31])wires[i].wfShield={id:62,part:'Trigger shield (example; P/N TBD)',from:'ECU end / termination TBD',to:'Remote end / termination TBD'};
 const g=fresh();
 for(const p of parts){const n=addNode(g,p.x,p.y,p.name,p.id);n.rotation=p.rotation;}
 addSegment(g,g.nodes[0].id,g.nodes[1].id);Object.assign(g.segments[0],{length:450/25.4,label:'L01 · ECU Main Bulkhead',sleeve:'DR-25',wfDemoMm:450});
 addSegment(g,g.nodes[0].id,g.nodes[3].id);Object.assign(g.segments[1],{length:5.91,label:'Local fused supply'});
 UNDO.length=0;REDO.length=0;syncUndo();S.parts=parts;S.wires=wires;S.looms=[{id:60,name:'ECU Main Bulkhead',ref:'L01',cover:'DR-25',color:'#343b40',lengthMm:450}];S.nid=63;S.zones=[];S.circuitBook=[];S.wfBranches=[];S.examples=false;S.pro=null;S.wfFormboard=g;S.wfVaultId=null;S.wfProjectName=D.name;S.wfDemoNotice=D.notice;S.tab='formboard';
 resetDesignSelection();view.demoFit=true;view.cam=null;view.look='loom';view.page='design';view.advanced=false;save();root.WFPro?.saveNamed({asNew:true,name:D.name});render();
}
function loadFlyingLeadDemo(){
 if((S.parts.length||S.wires.length)&&!confirm('Load the flying-lead bulkhead example as a new project? Your current project will be saved separately first.'))return;
 if((S.parts.length||S.wires.length)&&!root.WFPro?.saveNamed({asNew:false,name:S.wfProjectName||S.projectName||'Previous harness'}))return;
 const name='MaxxECU Race flying lead → HD30 bulkhead (car example, proposed)';
 const notice='PROPOSED EXAMPLE — NOT APPROVED, NOT FOR FABRICATION. Lead colors, gauges and circuits come from the supplier sheet; lengths, contacts, shield construction, fusing and HD30 cavity sizes are TBD. Only circuits that must reach the engine bay cross the bulkhead; the rest are marked unused (restorable).';
 const p=(id,t,nm,x,y,rotation)=>({id,t,name:nm,x,y,rotation,pl:{}});
 const parts=[p(1,'mxsho_a','C1 · Flying lead A',140,180,180),p(2,'mxsho_b','C2 · Flying lead B',140,520,180),p(3,'hd30_demo_socket','X1 plug (cabin)',720,300,0),p(4,'hd30_demo_pin','X2 recept. (engine bay)',1010,300,180)];
 parts[0].wfPN=root.WF_SHOAYER.pnA;parts[1].wfPN=root.WF_SHOAYER.pnB;parts[2].mate=4;parts[3].mate=3;
 /* bulkhead order: noisy power-switching first, low-level signals last, spares at the end */
 const order=[['A','K1'],['A','K2'],['A','M1'],['A','M2'],['A','M3'],['A','L3'],['A','L2'],['A','L1'],
  ['A','A2'],['A','A3'],['A','B2'],['A','B3'],['A','C2'],['A','C3'],['A','D2'],['A','D3'],
  ['B','H4'],['B','H2'],['B','H1'],['B','H3'],
  ['A','G1'],['A','H1'],['A','F1'],['A','F2'],['A','G2'],
  ['A','H3'],['A','H2'],['A','H4'],
  ['B','E1'],['B','E2'],['B','E3'],
  ['A','F3'],['A','F4'],['A','G3'],['A','G4'],['A','D1'],
  ['A','E1'],['A','E2']];
 const g=fresh(),wires=[];let next=20;
 for(const q of parts){const n=addNode(g,q.x,q.y,q.name,q.id);n.rotation=q.rotation;}
 addSegment(g,g.nodes[0].id,g.nodes[2].id);Object.assign(g.segments[0],{length:450/25.4,label:'L01 · Flying lead A to bulkhead',sleeve:'DR-25',wfDemoMm:450,needsMeasure:true});
 addSegment(g,g.nodes[1].id,g.nodes[2].id);Object.assign(g.segments[1],{length:450/25.4,label:'L02 · Flying lead B to bulkhead',sleeve:'DR-25',wfDemoMm:450,needsMeasure:true});
 const plug=parts[2],mate=parts[3],used=new Set();
 order.forEach(([side,pin],slot)=>{
  const ecu=parts[side==='A'?0:1],row=root.WF_SHOAYER[side].find(r=>r.pin===pin),i=T[ecu.t].pins.findIndex(x=>x.p===pin);
  plug.pl[slot]=mate.pl[slot]=row.fn;used.add(ecu.id+':'+i);
  wires.push(mkW({p:ecu.id,i},{p:plug.id,i:slot},{id:next++,wid:'W'+String(wires.length+1).padStart(2,'0'),sig:row.fn,awg:row.awg,color:row.color,loom:60,measuredOnly:true,auditStatus:'unverified',auditNotes:'Supplier sheet lead '+side+'-'+pin+(row.code==='SH'?' · shielded '+row.cores+'-core cable, construction TBD':'')+'. '+notice,wfFlyingWire:true,wfSupplied:true,wfBulkSlot:slot}));
 });
 const can=wires.filter(w=>/^CAN [HL]$/.test(w.sig));if(can.length===2){const pair=next++;can.forEach(w=>w.tw=pair);}
 const stay=new Set(['0:M4','0:E3','0:L4','1:G4']);
 for(const q of parts.slice(0,2))for(const [i,pin] of T[q.t].pins.entries()){if(used.has(q.id+':'+i)||stay.has((q.id-1)+':'+pin.p))continue;q.wfUnused??={};q.wfUnused[i]=true;}
 UNDO.length=0;REDO.length=0;syncUndo();S.parts=parts;S.wires=wires;S.looms=[{id:60,name:'ECU flying leads to bulkhead',ref:'L01',cover:'DR-25',color:'#343b40',lengthMm:450}];S.nid=next+3;S.zones=[];S.circuitBook=[];S.wfBranches=[];S.examples=false;S.pro=null;S.wfFormboard=g;S.wfVaultId=null;S.wfProjectName=name;S.wfDemoNotice=notice;S.tab='formboard';
 resetDesignSelection();view.demoFit=true;view.cam=null;view.look='loom';view.page='design';view.advanced=false;save();root.WFPro?.saveNamed({asNew:true,name});render();
}
function importWireCSV(){
 const d=document.createElement('dialog');d.innerHTML='<h3>Import wire CSV</h3><p>Use existing connector names and cavity labels. Includes no automatic electrical approval. Bulk connectors require FromSide/ToSide.</p><input type="file" accept=".csv,text/csv" id="hdCsvFile"><textarea id="hdCsvText" rows="9" style="width:100%" placeholder="WireID,From,FromPin,To,ToPin,Circuit,Color,Stripe,AWG,LengthIn"></textarea><p role="status" id="hdCsvStatus"></p><button type="button" id="hdCsvApply">Validate and import</button> <button type="button" id="hdCsvClose">Cancel</button>';
 document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();
 d.querySelector('#hdCsvClose').onclick=()=>d.close();
 d.querySelector('#hdCsvFile').onchange=async e=>{const f=e.target.files[0];if(f)d.querySelector('#hdCsvText').value=await f.text();};
 d.querySelector('#hdCsvApply').onclick=()=>{try{const rows=root.WFHD30Demo.plan(d.querySelector('#hdCsvText').value,S.parts,T,S.wires);if(!rows.length)throw Error('No wire rows');if(!confirm('Import '+rows.length+' unverified wires?'))return;mutate(g=>{for(const r of rows){S.wires.push(mkW(r.a,r.b,{...r,id:nid()}));const a=g.nodes.find(n=>n.partId===r.a.p),b=g.nodes.find(n=>n.partId===r.b.p);if(a&&b&&path(g,a.id,b.id)===null)addSegment(g,a.id,b.id);}});d.close();}catch(e){d.querySelector('#hdCsvStatus').textContent=e.message;}};
}
function loadLSBulkheadDemo(){
 if((S.parts.length||S.wires.length)&&!confirm('Load a separate LS bulkhead planning example? Save the current drawing first.'))return;
 if((S.parts.length||S.wires.length)&&!root.WFPro?.saveNamed({asNew:false,name:S.wfProjectName||S.projectName||'Previous harness'}))return;
 const name='E90 LS – Dual HD30 Bulkhead Planning Demo',notice='UNVERIFIED EXAMPLE — NOT FOR FABRICATION. Logical ECU-to-bulkhead planning only; colors and AWG are suggested planning values, not approved sizes; per-cavity contact assignments, ratings, shielding, lengths and vehicle-side destinations require verification. Engine grounds and thermocouples intentionally remain unrouted.';
 const p=(id,t,name,x,y,rotation)=>({id,t,name,x,y,rotation,pl:{}});
 const parts=[p(1,'mxrace48','C1 · RACE main',140,180,180),p(2,'mxrace32','C2 · RACE auxiliary',140,490,180),p(3,'hd30_demo_socket','X1A plug',720,180,0),p(4,'hd30_demo_pin','X1B recept.',870,180,180),p(5,'hd30_demo_socket','X2A plug',720,490,0),p(6,'hd30_demo_pin','X2B recept.',870,490,180),p(7,'demo_fused12','F1 · Local ECU supply',350,720,0)];
 parts[2].mate=4;parts[3].mate=3;parts[4].mate=6;parts[5].mate=5;
 const g=fresh(),wires=[];let next=20;
 for(const q of parts){const n=addNode(g,q.x,q.y,q.name,q.id);n.rotation=q.rotation;}
 for(const [a,b,label] of [[0,2,'L01 · Main'],[1,4,'L02 · Auxiliary'],[0,6,'Local ECU power']]){addSegment(g,g.nodes[a].id,g.nodes[b].id);Object.assign(g.segments.at(-1),{label,sleeve:b===6?'':'DR-25'});}
 for(const [ecu,plug,mate,loom] of [[parts[0],parts[2],parts[3],10],[parts[1],parts[4],parts[5],11]]){
  let slot=0;
  for(const [i,pin] of T[ecu.t].pins.entries()){
   if(/^EGT|^Engine GND|^Engine Ground|^GND Shield|^\+12V ECU/i.test(pin.l||'')||pin.p==='M4'&&ecu.id===1||pin.l==='-')continue;
   if(slot>=47)break;
   plug.pl[slot]=mate.pl[slot]=pin.l;
   wires.push(mkW({p:ecu.id,i},{p:plug.id,i:slot},{id:next++,wid:'W'+String(wires.length+1).padStart(2,'0'),sig:pin.l,...(root.WFHD30Demo.suggestedSpec(ecu.t,pin.p)||{awg:0,color:''}),loom,measuredOnly:true,auditStatus:'unverified',auditNotes:notice}));slot++;
  }
 }
 const can=wires.filter(w=>/^CAN [HL]$/.test(w.sig));if(can.length===2){const pair=next++;can.forEach(w=>w.tw=pair);} const shield=next++;for(const w of wires.filter(w=>w.a.p===1&&['E3','H2','H3','H4'].includes(T[parts[0].t].pins[w.a.i].p)))w.wfShield={id:shield,part:'Trigger shielding example · verify cable and termination',from:'ECU',to:'Remote end TBD'};
 /* Vehicle side from the owner's E90 LS circuit names. Pins/colors/gauges are SUGGESTED; destinations beyond the bulkhead are examples. */
 const devs=new Map(),extraLooms=[];
 const VEH=[[/^CLT/,'clt','sens2','Coolant temp sensor (CLT)','SIG'],[/^IAT/,'iat','sens2','Intake air temp sensor (IAT)','SIG'],[/^AIN 4/,'oil','sens3','Oil pressure sensor (AIN4)','SIG'],[/^AIN 2/,'ntp','sens3','Nitrous pressure sensor (AIN2)','SIG'],[/^AIN 6/,'fpr','sens3','Fuel pressure sensor (AIN6)','SIG'],[/^DIN 5/,'flex','flex','Flex fuel sensor (DIN5)','SIG'],[/^DIN 1/,'brk','bmwx60001if','BMW X60001 DME box (brake, fan)','38'],[/^GPO 5/,'fan','bmwx60001if','BMW X60001 DME box (brake, fan)','20'],[/^GPO 6/,'ac','relay','A/C compressor relay','85'],[/^GPO 4/,'ssr','ssr','Nitrous SSR (GPO4 trigger)','3'],[/^CAN H/,'can','cansplit','Installed CAN1 DT splitter','H-IN'],[/^CAN L/,'can','cansplit','Installed CAN1 DT splitter','L-IN']];
 {
  const loomV=12,nodeOf=id=>g.nodes.find(n=>n.partId===id);
  const bo=[addNode(g,1040,180,'Vehicle breakout · main'),addNode(g,1040,490,'Vehicle breakout · aux')];
  addSegment(g,nodeOf(4).id,bo[0].id);Object.assign(g.segments.at(-1),{label:'L03 · Vehicle side (main)',sleeve:'DR-25'});
  addSegment(g,nodeOf(6).id,bo[1].id);Object.assign(g.segments.at(-1),{label:'L03 · Vehicle side (aux)',sleeve:'DR-25'});
  const row=[0,0];let vn=1;
  for(const w of [...wires]){
   const idx=w.a.p===1?0:1,mate=idx?parts[5]:parts[3],fn=String(T[parts[idx].t].pins[w.a.i].l||'');
   const m=VEH.find(v=>v[0].test(fn));if(!m)continue;
   let d=devs.get(m[1].replace(/^(brk|fan)$/,'x60'));
   const key=m[1].replace(/^(brk|fan)$/,'x60');
   if(!d){const part={id:parts.length+1,t:m[2],name:m[3],x:idx?1460:1260,y:(idx?330:40)+row[idx]*80,rotation:0,pl:{}};row[idx]++;parts.push(part);const n=addNode(g,part.x,part.y,part.name,part.id);addSegment(g,bo[idx].id,n.id);Object.assign(g.segments.at(-1),{label:''});devs.set(key,d=part);}
   const pi=T[d.t].pins.findIndex(p=>String(p.p)===m[4]);if(pi<0)continue;
   wires.push(mkW({p:mate.id,i:w.b.i},{p:d.id,i:pi},{id:next++,wid:'V'+String(vn++).padStart(2,'0'),sig:w.sig,awg:w.awg,color:w.color,loom:loomV,measuredOnly:true,wfSuggested:true,auditStatus:'unverified',auditNotes:'Vehicle-side destination taken from the owner E90 circuit list; pin, color and gauge are suggested, not verified.'}));
  }
 }
 /* Engine-bay power and ground studs. Which circuits land on which stud is SUGGESTED from the owner's description, not verified. */
 {
  const sp=(name,x,y)=>{const part={id:parts.length+1,t:'stud',name,x,y,rotation:0,pl:{}};parts.push(part);addNode(g,x,y,name,part.id);return part;};
  const nd=id=>g.nodes.find(n=>n.partId===id),link=(a,b,label,sleeve)=>{addSegment(g,a.id,b.id);Object.assign(g.segments.at(-1),{label:label||'',sleeve:sleeve||''});};
  const pbo=addNode(g,1040,1000,'Engine bay power branch'),gbo=addNode(g,1040,1190,'Engine bay ground branch');
  const big=sp('Engine bay +12V large stud (unfused)',1260,950),small=sp('Engine bay +12V small stud (OEM fused constant 12V)',1260,1050),chassis=sp('Engine bay chassis ground stud',1260,1160),ehead=sp('ECU ground – back of head',1260,1260);
  const starter=sp('Starter B+ terminal (feed wire TBD)',1480,910),alt=sp('Alternator B+ terminal (feed wire TBD)',1480,990);
  link(nd(7),pbo,'Engine bay power feed · routing TBD');link(pbo,gbo,'Engine bay power/ground trunk · length TBD','DR-25');link(g.nodes.find(n=>n.partId===4)&&g.nodes.find(n=>n.partId===4),g.nodes.find(n=>/ground branch/.test(n.label)),'Vehicle ground drop · routing TBD');
  link(pbo,big,'Large stud lead');link(pbo,small,'Small stud lead');link(gbo,chassis,'Chassis ground lead');link(gbo,ehead,'ECU head ground lead');link(nd(big.id),nd(starter.id),'Starter feed · TBD');link(nd(big.id),nd(alt.id),'Alternator feed · TBD');
  const note='Suggested from the owner description of the engine bay. Gauge, color and termination are not verified.';
  const mk=(a,b,wid,sig,awg,color,loom)=>wires.push(mkW(a,b,{id:next++,wid,sig,awg,color,loom,measuredOnly:true,wfSuggested:true,auditStatus:'unverified',auditNotes:note}));
  mk({p:1,i:T.mxrace48.pins.findIndex(q=>q.p==='L4')},{p:ehead.id,i:0},'G01','Engine GND to ECU ground – back of head',16,'BLK',14);
  mk({p:2,i:T.mxrace32.pins.findIndex(q=>q.p==='G4')},{p:ehead.id,i:1},'G02','Engine Ground 2 to ECU ground – back of head (MaxxECU: same spot as Engine GND)',16,'BLK',14);
  mk({p:big.id,i:0},{p:starter.id,i:0},'P02','Starter B+ feed',0,'RED',13);
  mk({p:big.id,i:1},{p:alt.id,i:0},'P03','Alternator B+ feed',0,'RED',13);
  mk({p:small.id,i:0},{p:7,i:1},'P04','ECU 12V constant (OEM fused stud) to F1',16,'RED',13);
 }
 /* Harness sections laid out from the owner E90 project. Anything not in that project stays TBD. */
 {
  const nd=id=>g.nodes.find(n=>n.partId===id),mateOf=w=>w.a.p===1?parts[3]:parts[5];
  const eW=fn=>wires.find(w=>(w.a.p===1||w.a.p===2)&&!/^[VGPHS]/.test(w.wid||'')&&String(T[parts[w.a.p-1].t].pins[w.a.i].l||'')===fn);
  const dev=(t,name,x,y)=>{const part={id:parts.length+1,t,name,x,y,rotation:0,pl:{}};parts.push(part);addNode(g,x,y,name,part.id);return part;};
  const bn=(label,x,y)=>addNode(g,x,y,label),lk=(a,b,label,sleeve)=>{addSegment(g,a.id,b.id);Object.assign(g.segments.at(-1),{label:label||'',sleeve:sleeve||''});};
  const LM=[[15,'4 · Ignition coils'],[16,'4 · Injectors'],[17,'5 · Engine sensors'],[18,'6 · DBW throttle + pedal'],[19,'7 · ZF 8HP'],[20,'8 · BMW chassis'],[21,'9 · Cabin + trunk']];
  const sug='Suggested from ECU labels and the owner E90 project. Pin polarity, color, gauge and termination are not verified.',own='Assignment from the owner E90 project. Gauge/fuse details not confirmed (TBD).';
  const wv=(A,B,wid,sig,awg,color,loom,note,suggested)=>wires.push(mkW(A,B,{id:next++,wid,sig,awg,color,loom,measuredOnly:true,wfSuggested:!!suggested,auditStatus:'unverified',auditNotes:note}));
  const fromEcu=(fn,devPart,pin,wid,loom,sig)=>{const w=eW(fn);if(!w||pin<0)return;wv({p:mateOf(w).id,i:w.b.i},{p:devPart.id,i:pin},wid,sig||fn,w.awg,w.color,loom,sug,true);};
  // 4 ignition coils + injectors (cylinder assignment TBD)
  const bI=bn('4 · Ignition branch',1040,-60),bJ=bn('4 · Injector branch',1040,-330);
  lk(nd(4),bI,'Engine harness trunk · length TBD','DR-25');lk(bI,bJ,'');
  for(let k=1;k<=8;k++){
   const c=dev('coil3','Ignition coil '+k+' (cylinder TBD)',1260+((k-1)%4)*210,-110-Math.floor((k-1)/4)*80),j=dev('inj2','Injector '+k+' (cylinder TBD)',1260+((k-1)%4)*210,-380-Math.floor((k-1)/4)*80);
   lk(bI,nd(c.id),'');lk(bJ,nd(j.id),'');
   fromEcu('IGN '+k,c,0,'I'+String(k).padStart(2,'0'),15,'IGN '+k);fromEcu('INJ '+k,j,0,'J'+String(k).padStart(2,'0'),16,'INJ '+k);
  }
  // 5 engine sensors: dedicated returns, crank/cam
  const sRet=dev('stud','Sensor GND return junction (ECU-referenced; never chassis or engine GND)',1700,330),tRet=dev('stud','Trigger GND return junction (dedicated)',1700,-600);
  const bS=bn('5 · Engine sensor branch',1040,-560);lk(nd(4),bS,'');lk(bS,nd(tRet.id),'');
  const crank=dev('sens3','Crank sensor (type TBD · shield drain at ECU end only)',1260,-640),cam=dev('sens3','Cam sensor (type TBD · shield drain at ECU end only)',1260,-720);
  lk(bS,nd(crank.id),'');lk(bS,nd(cam.id),'');
  const gp=d=>d.t==='stud'?0:T[d.t].pins.findIndex(q=>/GND/i.test(q.p+q.l)),sg=d=>T[d.t].pins.findIndex(q=>/SIG/i.test(q.p));
  fromEcu('TRIGGER',crank,sg(crank),'S01',17,'Crank (TRIGGER)');fromEcu('HOME',cam,sg(cam),'S02',17,'Cam (HOME)');
  const tg=eW('Trigger GND'),sgw=eW('Sensor GND');
  if(tg)wv({p:mateOf(tg).id,i:tg.b.i},{p:tRet.id,i:0},'S03','Trigger GND (dedicated return)',tg.awg,tg.color,17,sug,true);
  wv({p:tRet.id,i:1},{p:crank.id,i:gp(crank)},'S04','Trigger GND to crank sensor',0,'BRN',17,sug,true);wv({p:tRet.id,i:2},{p:cam.id,i:gp(cam)},'S05','Trigger GND to cam sensor',0,'BRN',17,sug,true);
  if(sgw){wv({p:mateOf(sgw).id,i:sgw.b.i},{p:sRet.id,i:0},'S06','Sensor GND (ECU-referenced return)',sgw.awg,sgw.color,17,sug,true);lk(nd(4),nd(sRet.id),'Sensor return · routing TBD');}
  let r=1;for(const key of ['clt','iat','oil','ntp','fpr','flex']){const d=devs.get(key);if(!d)continue;const q=gp(d);if(q<0)continue;wv({p:sRet.id,i:r++},{p:d.id,i:q},'S'+String(6+r).padStart(2,'0'),'Sensor GND to '+d.name,22,'BRN',17,sug,true);lk(nd(sRet.id),nd(d.id),'');}
  // 6 DBW throttle + pedal
  const bD=bn('6 · DBW + pedal branch',1040,640);lk(g.nodes.find(n=>n.partId===6),bD,'Cabin pedal run · length TBD','DR-25');
  const etb=dev('etb6','E-throttle 6-pin (engine side)',1260,1420),epd=dev('mxpedal','E-pedal 6-pin (MaxxECU side)',1260,1530),oem=dev('mxpedal','OEM BMW pedal (DBW) · connector TBD',1480,1530);
  lk(bD,nd(etb.id),'');lk(bD,nd(epd.id),'');lk(nd(epd.id),nd(oem.id),'Pedal pigtail · length TBD');
  fromEcu('Motor 1+',etb,T.etb6.pins.findIndex(q=>q.p==='B'),'D01',18,'Motor 1+');fromEcu('Motor 1−',etb,T.etb6.pins.findIndex(q=>q.p==='A'),'D02',18,'Motor 1−');
  fromEcu('AIN 5 (0–5 V)',epd,2,'D03',18,'AIN 5 pedal main');fromEcu('AIN 8 (0–5 V)',epd,5,'D04',18,'AIN 8 pedal backup');
  [[1,1,'BRN','Pedal ground (maxx pin 1)'],[2,2,'BRN/GRN','Pedal ground (maxx pin 2)'],[3,3,'BLU','Pedal TPS 1 signal (maxx pin 3)'],[4,4,'YEL','Pedal 5V reference (maxx pin 4)'],[5,5,'YEL/GRN','Pedal 5V reference (maxx pin 5)'],[6,6,'WHT/YEL','Pedal TPS 2 signal (maxx pin 6)']].forEach(([a,b,c,sig],k)=>wv({p:epd.id,i:a-1},{p:oem.id,i:b-1},'D'+String(5+k).padStart(2,'0'),sig,0,c,18,own,false));
  // 7 ZF 8HP (E90 project: pin 2 switched +12V from trunk fuse F3, pins 4/5 CAN to splitter branch 3)
  const bH=bn('7 · ZF 8HP branch',1040,1700),hp=dev('e908hp','8HP harness (6-position, owner map)',1260,1700),fb=dev('fuse6','Trunk 6-slot fuse box (fuse ratings TBD)',1480,1760),spl=parts.find(q=>q.t==='cansplit');
  lk(g.nodes.find(n=>n.partId===6),bH,'Transmission run · length TBD','DR-25');lk(bH,nd(hp.id),'');lk(bH,nd(fb.id),'Trunk feed · routing TBD');
  wv({p:fb.id,i:3},{p:hp.id,i:1},'H01','Switched +12V (F3) to 8HP pin 2',14,'RED',19,own,false);
  if(spl){lk(nd(spl.id),bH,'CAN branch 3');wv({p:spl.id,i:T.cansplit.pins.findIndex(q=>q.p==='L-OUT3')},{p:hp.id,i:3},'H02','8HP pin 4 CAN Low (verify CAN compatibility)',20,'PUR',19,own,false);wv({p:spl.id,i:T.cansplit.pins.findIndex(q=>q.p==='H-OUT3')},{p:hp.id,i:4},'H03','8HP pin 5 CAN High (verify CAN compatibility)',20,'BLU',19,own,false);}
  extraLooms.push(...LM.map(([id,name])=>({id,name,cover:'DR-25',color:'#2f4650'})));
 }
 {const vc=wires.filter(w=>/^V/.test(w.wid||'')&&/^CAN [HL]$/.test(w.sig));if(vc.length===2){const t=next++;vc.forEach(w=>w.tw=t);}}
 const i=T[parts[0].t].pins.findIndex(p=>p.p==='M4');wires.push(mkW({p:1,i},{p:7,i:0},{id:next++,wid:'P01',sig:'ECU fused supply (rating TBD)',awg:16,color:'RED',measuredOnly:true,auditStatus:'unverified',auditNotes:notice}));
 UNDO.length=0;REDO.length=0;syncUndo();Object.assign(S,{parts,wires,looms:[{id:10,name:'Main bulkhead',cover:'DR-25',color:'#343b40'},{id:11,name:'Aux bulkhead',cover:'DR-25',color:'#343b40'},{id:12,name:'Vehicle side · E90 LS',cover:'DR-25',color:'#2f4650'},{id:13,name:'Engine bay power',cover:'DR-25',color:'#7a2b2b'},{id:14,name:'Engine bay ground',cover:'DR-25',color:'#262b2e'},...extraLooms],nid:next,zones:[],circuitBook:[],wfBranches:[],examples:false,pro:null,wfFormboard:g,wfVaultId:null,wfProjectName:name,wfDemoNotice:notice,tab:'formboard'});
 resetDesignSelection();view.demoFit=true;view.cam=null;view.look='loom';view.page='design';view.advanced=false;save();root.WFPro?.saveNamed({asNew:true,name});render();
}
/* ---------- Universal tap-to-tap wiring ---------- */
const SUGGEST=[[/gnd|ground|0 ?v\b|return/i,'BLK',18,'ground'],[/can ?-?h(?:igh)?\b|canh/i,'YEL',22,'CAN high'],[/can ?-?l(?:ow)?\b|canl/i,'GRN',22,'CAN low'],
 [/\+?5 ?v|vref|sensor supply/i,'ORG',22,'5 V supply'],[/\+?12 ?v|batt|\bpwr\b|power|\bb\+|supply|fused/i,'RED',18,'power'],
 [/inj|coil|ign|solenoid|pump|heater|motor|output/i,'',18,'output'],[/./,'',22,'signal']];
function suggestWire(w,p,q){
 const text=[w.sig,plabel(p,w.a.i),plabel(q,w.b.i)].filter(Boolean).join(' ');
 const hit=text?SUGGEST.find(r=>r[0].test(text)):null;
 const hd=root.WFHD30Demo?.suggestedSpec(p.t,T[p.t].pins[w.a.i].p)||root.WFHD30Demo?.suggestedSpec(q.t,T[q.t].pins[w.b.i].p);
 const spec=hd?{awg:hd.awg,color:hd.color}:hit?{awg:hit[2],color:hit[1]}:null;if(!spec)return;
 if(!w.awg&&spec.awg)w.awg=spec.awg;if(!w.color&&spec.color)w.color=spec.color;
 w.wfSuggested=true;w.auditStatus='unverified';w.auditNotes=(hd?root.WFHD30Demo.notice:'Suggested '+(hit?hit[3]+' ':'')+'color/AWG from the cavity function. Not verified; confirm for the real load and length.');
}
const twNodes=g=>g.nodes.filter(n=>n.partId!=null&&part(n.partId)&&!T[part(n.partId).t]?.node);
function twAssign(g,nid){
 const tw=view.tw=view.tw||{a:null,b:null,src:null,fa:'L',fb:'R'};
 if(!twNodes(g).some(n=>n.id===nid))return;
 if(tw.src&&tw.a&&nid!==tw.a){tw.b=nid;}else if(!tw.src||nid===tw.a){tw.a=nid;if(tw.b===nid)tw.b=null;tw.src=null;}
 view.tw.msg=tw.src?'Now tap the destination cavity.':tw.a?'Tap a source cavity on '+(part(g.nodes.find(n=>n.id===tw.a).partId).name)+'.':'Tap a connector.';
 render();
}
function twPick(side,i,s){
 const tw=view.tw,g=graph();
 const scrolls=[...document.querySelectorAll('.ds-tw-cavs')].map(x=>x.scrollTop);const repaint=()=>{render();document.querySelectorAll('.ds-tw-cavs').forEach((x,k)=>x.scrollTop=scrolls[k]||0);};
 if(side==='a'){tw.src={nid:tw.a,i,s};tw.msg=tw.b?'Source selected. Tap the destination cavity.':'Source selected. Tap a second connector.';repaint();return;}
 if(!tw.src){tw.msg='Tap a source cavity first.';repaint();return;}
 commit();const w=makeWire(g,tw.src,{nid:tw.b,i,s});
 if(w){const p=part(w.a.p),q=part(w.b.p);if(!w.sig)w.sig=plabel(p,w.a.i)||plabel(q,w.b.i);suggestWire(w,p,q);view.quickLast=w.id;tw.src=null;tw.msg=w.wid+' created ('+(w.awg?w.awg+' AWG':'AWG TBD')+(w.color?' '+w.color:'')+'). Tap the next source cavity.';save();}
 repaint();
}
/* On-canvas cavity cards: a temporary enlarged cavity grid beside the armed connector. Works for any connector type. */
function twOverlay(g){
 const svg=document.querySelector('#wfFormSvg'),tw=view.tw||{};if(!svg||!view.cam)return '';
 const u=1/Math.min((svg.clientWidth||840)/view.cam.w,(svg.clientHeight||580)/view.cam.h),cell0=48*u; // 46 screen px per cavity, touch friendly
 let out='';
 for(const side of ['a','b']){
  const n=g.nodes.find(x=>x.id===tw[side]),p=n&&part(n.partId);if(!p)continue;
  const t=T[p.t],cnt=t.pins.length,face=t.bulk?(side==='a'?tw.fa:tw.fb)||'L':'';
  const cols=cnt<=4?cnt:cnt<=8?4:Math.min(12,Math.ceil(Math.sqrt(cnt*1.9))),rows=Math.ceil(cnt/cols),cell=Math.max(36*u,Math.min(cell0,(view.cam.w*.9-10*u)/cols,(view.cam.h*.46-30*u)/rows)),W=cols*cell+10*u,H=rows*cell+30*u;
  const above=((n.y-view.cam.y)/view.cam.h)>.5,cx=Math.max(view.cam.x+8*u,Math.min(view.cam.x+view.cam.w-W-8*u,n.x-W/2)),x0=cx,y0=Math.max(view.cam.y+60*u,Math.min(view.cam.y+view.cam.h-H-70*u,above?n.y-H-56*u:n.y+60*u));
  out+='<g class="ds-ov" data-side="'+side+'"><rect x="'+x0+'" y="'+y0+'" width="'+W+'" height="'+H+'" rx="'+8*u+'" fill="#0f1a20" fill-opacity=".94" stroke="'+(side==='a'?'#4cc2ff':'#6fe39a')+'" stroke-width="'+2*u+'"/><text x="'+(x0+8*u)+'" y="'+(y0+16*u)+'" font-size="'+12*u+'" font-weight="800" fill="#e9f3f6" pointer-events="none">'+(side==='a'?'FROM ':'TO ')+h(n.label||p.name)+'</text>';
  t.pins.forEach((pin,i)=>{
   const c=i%cols,r=Math.floor(i/cols),x=x0+5*u+c*cell,y=y0+24*u+r*cell;
   const used=cavOcc(p,i,face).length>0,sel=tw.src&&tw.src.nid===n.id&&tw.src.i===i&&(tw.src.s||'')===face,ok=side==='b'&&tw.src&&!used&&n.id!==tw.a;
   const st=used?'#3a2528':sel?'#17506b':ok?'#173d2b':'#1d2b32',sk=used?'#7a4a50':sel?'#4cc2ff':ok?'#6fe39a':'#4b6069';
   const fn=(plabel(p,i)||'').slice(0,9);
   out+='<g data-ov-cav="1" data-side="'+side+'" data-i="'+i+'" data-s="'+face+'" '+(used?'opacity=".75"':'')+'><rect x="'+(x+2*u)+'" y="'+(y+2*u)+'" width="'+(cell-4*u)+'" height="'+(cell-4*u)+'" rx="'+6*u+'" fill="'+st+'" stroke="'+sk+'" stroke-width="'+(sel||ok?2.4:1.2)*u+'"/><text x="'+(x+cell/2)+'" y="'+(y+cell*.44)+'" text-anchor="middle" font-size="'+15*u+'" font-weight="800" fill="#f2f7f8" pointer-events="none">'+h(String(pin.p).slice(0,4))+'</text><text x="'+(x+cell/2)+'" y="'+(y+cell*.74)+'" text-anchor="middle" font-size="'+8.5*u+'" fill="'+(used?'#e0a0a8':'#9fc0cb')+'" pointer-events="none">'+h(used?'IN USE':fn||'open')+'</text></g>';
  });
  out+='</g>';
 }
 return out;
}
function twCard(g,side){
 const tw=view.tw||{},nid=tw[side],n=g.nodes.find(x=>x.id===nid),p=n&&part(n.partId);
 const title=side==='a'?'Source':'Destination';
 if(!p)return '<section class="ds-tw-card"><h4>'+title+'</h4><p class="muted">Tap a connector on the canvas.</p></section>';
 const t=T[p.t],face=t.bulk?(side==='a'?tw.fa:tw.fb)||'L':'';
 const aOcc=tw.src&&tw.src.nid===nid;
 return '<section class="ds-tw-card"><h4>'+title+' · '+h(n.label||p.name)+'</h4>'+(t.bulk?'<div class="ds-chips">'+['L','R'].map(x=>'<button type="button" class="ds-chip'+(face===x?' active':'')+'" data-fb="twFace" data-side="'+side+'" data-face="'+x+'">'+h(faceLabel(p,x))+'</button>').join('')+'</div>':'')+
  (t.pins.length>12?'<input type="search" data-tw-query="'+side+'" placeholder="Find a cavity" value="'+h(tw['q'+side]||'')+'">':'')+
  '<div class="ds-cavs ds-tw-cavs">'+t.pins.map((pin,i)=>{
   const txt=(pin.p+' '+(plabel(p,i)||'')).toLowerCase(),qq=String(tw['q'+side]||'').toLowerCase();if(qq&&!txt.includes(qq))return '';
   const used=cavOcc(p,i,face).length>0,sel=aOcc&&tw.src.i===i&&(tw.src.s||'')===face;
   const ok=side==='b'&&tw.src&&!used&&nid!==tw.a;
   return '<button type="button" class="ds-cav'+(used?' used':'')+(sel?' sel':'')+(ok?' ok':'')+'" data-fb="twCav" data-side="'+side+'" data-i="'+i+'" data-s="'+face+'" aria-pressed="'+sel+'" '+(used?'disabled ':'')+'aria-label="Cavity '+h(pin.p)+' '+h(plabel(p,i)||'')+(used?' used':'')+'"><b>'+h(pin.p)+'</b><span>'+h(plabel(p,i)||'—')+'</span><small>'+(used?'In use':sel?'Source':'Open')+'</small></button>';
  }).join('')+'</div></section>';
}
function tapWirePanel(g){
 const tw=view.tw||{};
 return '<aside class="ds-panel ds-quick ds-tw'+(view.twOverlay===false?'':' compact')+'"><div class="ds-panelhead"><h3>Tap wire</h3>'+btn('tapWire','Close')+'</div><p role="status" id="dsTwMsg">'+h(tw.msg||'Tap a connector, tap a source cavity, tap a second connector, tap a destination cavity.')+'</p>'+(view.twOverlay===false?'<div class="ds-quick-columns">'+twCard(g,'a')+twCard(g,'b')+'</div>':'')+'<div class="fb-actions">'+btn('twOv',view.twOverlay===false?'Tap cavities on canvas':'Use cavity lists')+btn('twCancel','Clear source')+btn('twSwap','Swap')+btn('twEdit','Edit last wire')+btn('quickWire','Use Quick wire list')+'</div></aside>';
}
function twDecorate(g){
 const scene=document.querySelector('#fb-scene');if(!scene||!view.tap||view.page!=='design')return;const tw=view.tw||{};
 const at=id=>g.nodes.find(n=>n.id===id);const A=at(tw.a),B=at(tw.b);
 let s='';
 for(const [n,c] of [[A,'#4cc2ff'],[B,'#6fe39a']])if(n)s+='<circle cx="'+n.x+'" cy="'+n.y+'" r="64" fill="none" stroke="'+c+'" stroke-width="3" stroke-dasharray="6 5" pointer-events="none"/>';
 if(A&&B&&tw.src)s+='<line x1="'+A.x+'" y1="'+A.y+'" x2="'+B.x+'" y2="'+B.y+'" stroke="#4cc2ff" stroke-width="3" stroke-dasharray="9 6" pointer-events="none" data-tw-preview="1"/>';
 scene.insertAdjacentHTML('beforeend','<g class="ds-tw-deco">'+s+(view.twOverlay!==false?twOverlay(g):'')+'</g>');
}
/* ---------- Sections: user-named groups of connectors/branch points (any project) ---------- */
const secList=()=>S.wfSections=S.wfSections||[];
const secNodes=(g,s)=>new Set(s.nodes.filter(id=>g.nodes.some(n=>n.id===id)));
function secPanel(g){
 const rows=secList().map(s=>{const c=secNodes(g,s).size,on=view.secFocus===s.id;
  return '<div class="ds-sec'+(on?' on':'')+'"><input class="ds-secname" data-sec-name="'+s.id+'" value="'+h(s.name)+'" aria-label="Section name"><small>'+c+' item'+(c===1?'':'s')+'</small><div class="ds-secbtns">'+
  '<button type="button" data-fb="secZoom" data-id="'+s.id+'">Zoom</button><button type="button" data-fb="secFocus" data-id="'+s.id+'" aria-pressed="'+(on&&!view.secHide)+'">Focus</button><button type="button" data-fb="secHide" data-id="'+s.id+'" aria-pressed="'+(on&&!!view.secHide)+'">Isolate</button>'+
  '<button type="button" data-fb="secAssign" data-id="'+s.id+'" aria-pressed="'+(view.secAssign===s.id)+'">'+(view.secAssign===s.id?'Done adding':'Add / remove items')+'</button><button type="button" data-fb="secDel" data-id="'+s.id+'">Delete</button></div></div>';}).join('');
 return '<aside class="ds-panel ds-secpanel"><div class="ds-panelhead"><h3>Sections</h3>'+btn('sections','Close')+'</div><p role="status">'+h(view.secAssign?'Tap connectors or branch points on the canvas to add or remove them.':'Group parts into your own sections, then zoom, focus or isolate them.')+'</p>'+
  '<div class="ds-secnew"><input id="dsSecNew" placeholder="New section name" autocomplete="off">'+btn('secNew','Create')+'</div>'+(rows||'<p class="muted">No sections yet.</p>')+'<div class="fb-actions">'+btn('secAll','Show all')+'</div></aside>';
}
function secApply(g){
 const svg=document.querySelector('#fb-scene');if(!svg||view.page!=='design')return;
 const s=secList().find(x=>x.id===view.secFocus);if(!s)return;
 const ids=secNodes(g,s),parts=new Set(g.nodes.filter(n=>ids.has(n.id)&&n.partId!=null).map(n=>n.partId));
 const hide=el=>{if(view.secHide)el.style.display='none';else el.style.opacity='.14';};
 svg.querySelectorAll('[data-node]').forEach(el=>{if(!ids.has(el.dataset.node))hide(el);});
 const segOk=new Set(g.segments.filter(x=>ids.has(x.a)&&ids.has(x.b)).map(x=>x.id));
 svg.querySelectorAll('[data-seg]').forEach(el=>{if(!segOk.has(el.dataset.seg))hide(el);});
 const wOk=new Set(S.wires.filter(w=>parts.has(w.a.p)&&parts.has(w.b.p)).map(w=>String(w.id)));
 svg.querySelectorAll('[data-wire],[data-wire-hit],[data-lead-wire]').forEach(el=>{const id=el.dataset.wire||el.dataset.wireHit||el.dataset.leadWire;if(id!=null&&!wOk.has(String(id)))hide(el);});
}
/* ---------- Workspace: zoom to selection, snapping + guides, node multi-select, panel folding, full screen ---------- */
const GRID=25;
function zoomBox(box,pad=1.5){
 const svg=$('wfFormSvg');if(!svg||!box)return;const ratio=(svg.clientWidth||840)/(svg.clientHeight||580);
 const w0=Math.max(box.w*pad,260),h0=Math.max(box.h*pad,180),w=Math.max(w0,h0*ratio),height=w/ratio;
 view.cam={x:box.x+box.w/2-w/2,y:box.y+box.h/2-height/2,w,h:height};
}
const boxOf=ns=>{if(!ns.length)return null;const xs=ns.map(n=>n.x),ys=ns.map(n=>n.y),x=Math.min(...xs),y=Math.min(...ys);return{x:x-60,y:y-60,w:Math.max(...xs)-x+120,h:Math.max(...ys)-y+120};};
function zoomSelection(g){
 let ns=[];
 if(view.nmsel?.length)ns=g.nodes.filter(n=>view.nmsel.includes(n.id));
 else if(view.wsel!=null){const w=S.wires.find(x=>x.id===view.wsel);if(w){const m=new Map(g.nodes.filter(n=>n.partId!=null).map(n=>[key(n.partId),n]));ns=[m.get(key(w.a.p)),m.get(key(w.b.p))].filter(Boolean);}}
 else if(view.chosen){const n=g.nodes.find(x=>x.id===view.chosen.id),s=g.segments.find(x=>x.id===view.chosen.id);if(n)ns=[n];else if(s)ns=g.nodes.filter(x=>x.id===s.a||x.id===s.b);}
 if(!ns.length&&view.secFocus){const sec=secList().find(x=>x.id===view.secFocus);if(sec){const ids=secNodes(g,sec);ns=g.nodes.filter(n=>ids.has(n.id));}}
 if(!ns.length){fit(g,true);return false;}
 zoomBox(boxOf(ns),ns.length===1?2.6:1.35);return true;
}
function snapMove(g,d,pt){
 if(!view.snap)return pt;
 let x=Math.round(pt.x/GRID)*GRID,y=Math.round(pt.y/GRID)*GRID;const guides={};
 const sc=Math.min(($('wfFormSvg')?.clientWidth||840)/view.cam.w,($('wfFormSvg')?.clientHeight||580)/view.cam.h),tol=8/sc;
 for(const o of g.nodes){if(o.id===d.id)continue;if(Math.abs(o.x-pt.x)<tol){x=o.x;guides.x=o.x;}if(Math.abs(o.y-pt.y)<tol){y=o.y;guides.y=o.y;}}
 d.guides=guides;return point(x,y);
}
function guideDecorate(g){
 const scene=document.querySelector('#fb-scene');if(!scene||!view.cam)return;
 let s='';
 const d=view.drag;
 if(view.snap&&d&&d.type==='node'&&d.guides){const c=view.cam;if(d.guides.x!=null)s+='<line x1="'+d.guides.x+'" y1="'+c.y+'" x2="'+d.guides.x+'" y2="'+(c.y+c.h)+'" stroke="#e0407a" stroke-width="'+c.w/900+'" stroke-dasharray="'+c.w/150+'" pointer-events="none"/>';if(d.guides.y!=null)s+='<line y1="'+d.guides.y+'" x1="'+c.x+'" y2="'+d.guides.y+'" x2="'+(c.x+c.w)+'" stroke="#e0407a" stroke-width="'+c.w/900+'" stroke-dasharray="'+c.w/150+'" pointer-events="none"/>';}
 for(const id of view.nmsel||[]){const n=g.nodes.find(x=>x.id===id);if(n)s+='<circle cx="'+n.x+'" cy="'+n.y+'" r="58" fill="#ffd54a" fill-opacity=".12" stroke="#ffd54a" stroke-width="3" pointer-events="none"/>';}
 if(s)scene.insertAdjacentHTML('beforeend','<g class="ds-guides">'+s+'</g>');
}
function viewBar(){
 const b=(a,t,on,l)=>'<button type="button" data-fb="'+a+'"'+(on?' class="active" aria-pressed="true"':'')+' aria-label="'+l+'">'+t+'</button>';
 return '<button type="button" class="ds-toolsbtn" data-fb="tools" aria-expanded="'+!!view.tools+'">'+(view.tools?'Close tools':'Tools')+'</button>'+(view.tools?'<div class="ds-viewbar" role="toolbar" aria-label="Canvas tools">':'<div class="ds-viewbar" hidden role="toolbar" aria-label="Canvas tools">')+b('route',(g0=>({auto:'Auto route',angled:'Angled',manual:'Manual'})[g0.routeMode||'manual'])(graph()),(graph().routeMode||'manual')!=='manual','Routing mode: manual, automatic or angled')+b('tidy','Tidy',false,'Automatic layout')+b('zoomSel','Zoom to',false,'Zoom to selection')+b('snap','Snap',view.snap,'Grid snapping and alignment guides')+b('nmode','Multi',view.nmode,'Multi-select connectors')+b('foldPanels',view.fold?'Expand':'Fold',view.fold,'Fold panels')+b('hidePanels','Panels',!view.hidePanels,'Show or hide panels')+b('full',view.full?'Exit full':'Full',view.full,'Full screen canvas')+'</div>'+
  (view.nmode?'<div class="ds-ctx" role="toolbar" aria-label="Selection tools"><span>'+(view.nmsel?.length||0)+' selected</span>'+btn('alignH','Align row')+btn('alignV','Align column')+btn('distH','Space evenly')+btn('nmAll','Select all')+btn('nmClear','Clear')+'</div>':'');
}
/* Automatic layout: columns by distance from the leftmost connector, rows ordered by neighbour position to reduce crossings.
   Moves node x/y only. Segments, wires, measured lengths and loops are untouched. */
function autoLayout(){
 const g0=graph();if(g0.nodes.length<2)return toast('Place at least two connectors first.');
 mutate(g=>{
  const adj=new Map(g.nodes.map(n=>[n.id,[]]));for(const s of g.segments){adj.get(s.a)?.push(s.b);adj.get(s.b)?.push(s.a);}
  const seen=new Set(),COLW=330,ROWH=170;let offY=0;
  const byX=[...g.nodes].sort((p,q)=>p.x-q.x||p.y-q.y);
  for(const root0 of byX){
   if(seen.has(root0.id)||!(adj.get(root0.id)||[]).length)continue;
   const depth=new Map([[root0.id,0]]),queue=[root0.id];seen.add(root0.id);
   while(queue.length){const id=queue.shift();for(const nb of adj.get(id)){if(!depth.has(nb)){depth.set(nb,depth.get(id)+1);seen.add(nb);queue.push(nb);}}}
   const cols=[];for(const [id,d] of depth){(cols[d]=cols[d]||[]).push(g.nodes.find(n=>n.id===id));}
   cols.forEach(c=>c&&c.sort((p,q)=>p.y-q.y));
   const idx=new Map();const reindex=()=>cols.forEach(c=>c&&c.forEach((n,i)=>idx.set(n.id,i-(c.length-1)/2)));reindex();
   for(let pass=0;pass<4;pass++){
    for(let d=pass%2?cols.length-1:1;pass%2?d>=0:d<cols.length;d+=pass%2?-1:1){
     const c=cols[d];if(!c)continue;
     const bary=n=>{const nb=(adj.get(n.id)||[]).filter(x=>depth.get(x)===d+(pass%2?1:-1));return nb.length?nb.reduce((t,x)=>t+(idx.get(x)||0),0)/nb.length:idx.get(n.id);};
     c.sort((p,q)=>bary(p)-bary(q));reindex();
    }
   }
   const rows=Math.max(...cols.map(c=>c?c.length:0));
   const x0=Math.round(Math.min(...[...depth.keys()].map(id=>g.nodes.find(n=>n.id===id).x))/GRID)*GRID;
   cols.forEach((c,d)=>c&&c.forEach((n,i)=>{n.x=x0+d*COLW;n.y=offY+140+Math.round((i-(c.length-1)/2+(rows-1)/2)*ROWH);delete n.rotation;}));
   offY+=rows*ROWH+120;
  }
  g.routeMode='auto';
 });
 view.cam=null;view.demoFit=true;render();toast('Layout tidied. Drag any connector to refine it, or switch routing to Manual.');
}
function quickWirePanel(g){
 const ps=g.nodes.filter(n=>n.partId!=null&&part(n.partId)&&!T[part(n.partId).t]?.node);
 const src=ps.find(n=>n.id===view.quickSource)||ps[0],dst=ps.find(n=>n.id===view.quickDest&&n!==src)||ps.find(n=>n!==src);
 if(!src||!dst)return '<aside class="ds-panel"><h3>Quick wire</h3><p>Place at least two connectors first.</p>'+btn('quickWire','Close')+'</aside>';
 view.quickSource=src.id;view.quickDest=dst.id;
 const col=(n,side)=>{const p=part(n.partId),t=T[p.t],face=t.bulk?(view['quickFace'+side]||'L'):'',q=(view['quickQuery'+side]||'').toLowerCase();return '<section><label>'+side+' connector<select data-quick-connector="'+side+'">'+ps.map(x=>option(x.id,part(x.partId).name,n.id)).join('')+'</select></label>'+(t.bulk?'<label>Face<select data-quick-face="'+side+'">'+['L','R'].map(x=>option(x,faceLabel(p,x),face)).join('')+'</select></label>':'')+'<input type="search" data-quick-query="'+side+'" placeholder="Find cavity" value="'+h(q)+'"><div class="ds-quick-pins">'+t.pins.map((pin,i)=>{const used=cavOcc(p,i,face).length,sel=view.quickStart?.nid===n.id&&view.quickStart.i===i&&view.quickStart.s===face;return '<button type="button" data-fb="quickPin" data-node-id="'+n.id+'" data-i="'+i+'" data-s="'+face+'" data-side="'+side+'" data-search="'+h((pin.p+' '+plabel(p,i)).toLowerCase())+'" '+(q&&!(pin.p+' '+plabel(p,i)).toLowerCase().includes(q)?'hidden ':'')+(used?'disabled':'')+' aria-pressed="'+!!sel+'"><b>'+h(pin.p)+'</b> '+h(plabel(p,i))+(used?' · used':'')+'</button>';}).join('')+'</div></section>';};
 return '<aside class="ds-panel ds-quick"><div class="ds-panelhead"><h3>Quick wire · tap to tap</h3>'+btn('quickWire','Close')+'</div><p role="status">'+h(view.quickMessage||(view.quickStart?'Tap destination cavity':'Tap source cavity, then destination cavity'))+'</p><div class="ds-quick-columns">'+col(src,'Source')+col(dst,'Destination')+'</div><div class="fb-actions">'+btn('quickCancel','Cancel source')+btn('quickEdit','Edit last wire')+'</div></aside>';
}
function resetDesignSelection(){
 Object.assign(view,{nmode:false,nmsel:[],secPanel:false,secAssign:null,tap:false,tw:null,home:false,chosen:null,origin:null,trace:null,wsel:null,wdraft:null,pick:null,cav:null,run:null,landing:null,placing:null,panel:null,drag:null,mode:'select',multi:[],multiMode:false,quick:false,quickStart:null,quickMessage:'',quickSource:null,quickDest:null,quickLast:null});
}
function deleteDesignSelection(){
 const g=graph(),n=g.nodes.find(n=>n.id===view.chosen?.id),seg=g.segments.find(s=>s.id===view.chosen?.id);
 const w=S.wires.find(w=>w.id===view.wsel);
 if(view.multi?.length){const ids=new Set(view.multi);if(!confirm('Delete '+ids.size+' selected wires?'))return;mutate(g=>{S.wires=S.wires.filter(w=>!ids.has(w.id));for(const id of ids)delete g.od[key(id)];resetDesignSelection();});return;}
 if(w){mutate(g=>{S.wires=S.wires.filter(x=>x!==w);delete g.od[key(w.id)];resetDesignSelection();});return;}
 if(view.pick?.length){toast('Choose an individual wire or edit the cable run first.');return;}
 const p=n&&part(n.partId);
 if(p&&view.cav?.pid===p.id&&isLead(p,view.cav.i)&&!usedOn(p.id,view.cav.i).length){
  const i=view.cav.i;mutate(()=>{p.wfUnused??={};p.wfUnused[i]=true;view.cav=null;});return;
 }
 if(n){
  if(p&&!confirm('Delete '+p.name+' and its connected wires? Undo is available.'))return;
  mutate(g=>{
   if(p){
    const removed=S.wires.filter(w=>w.a.p===p.id||w.b.p===p.id);
    for(const w of removed)delete g.od[key(w.id)];
    for(const q of S.parts)if(q.mate===p.id)delete q.mate;
    delPart(p.id);
   }
   g.nodes=g.nodes.filter(x=>x.id!==n.id);
   g.segments=g.segments.filter(x=>x.a!==n.id&&x.b!==n.id);
   resetDesignSelection();
  });return;
 }
 if(seg){mutate(g=>{g.segments=g.segments.filter(x=>x!==seg);resetDesignSelection();});return;}
 toast('Select a component, wire or cable run first.');
}
function studioRender(el,g,report){
 const tst=document.getElementById('toast');if(tst&&/^Blank harness ready/.test(tst.textContent))tst.hidden=true;
 const page=view.page,stage=page==='design'||page==='orbit';
 const n=g.nodes.find(n=>n.id===view.chosen?.id),seg=report.bundles.find(b=>b.s.id===view.chosen?.id);
 const selected=n||seg,empty=!g.nodes.length;
 const name=h(S.wfProjectName||S.projectName||'E90 LS');
 const toolbar='<div class="ds-modes" aria-label="Workspace views">'+btn('studioWiring','Schematic',page==='studioWiring'?'active':'')+btn('design','Layout',page==='design'?'active':'')+btn('splitView','Split',view.split&&page==='design'?'active':'')+btn('studioBom','Parts',page==='studioBom'?'active':'')+btn('studioConn','Connections',page==='studioConn'?'active':'')+btn('orbit','3D',page==='orbit'?'active':'')+btn('studioCuts','Cut list',page==='studioCuts'?'active':'')+btn('studioShop','Export',page==='studioShop'?'active':'')+'</div>';
 const caption=view.run?'Tap the destination connector':view.placing?'Tap the canvas to place '+palette.find(p=>p[0]===view.placing)?.[1]:view.mode==='junction'?'Tap the split location':view.mode==='connect'?'Drag between connector ports':'';
 const tools='<div class="ds-rail">'+studioTool('parts','Parts',view.panel==='parts')+studioTool('select','Select',view.mode==='select')+studioTool('connect','Route',view.mode==='connect')+studioTool('pan','Pan',view.mode==='pan')+studioTool('flying','Wires')+btn('tapWire','Tap wire',view.tap?'active':'')+btn('quickWire','Quick wire',view.quick?'active':'')+'</div>';
 const wsel=view.wsel&&S.wires.find(w=>w.id===view.wsel);
 const inspector=view.secPanel&&page==='design'?secPanel(g):view.tap&&page==='design'?tapWirePanel(g):view.quick&&page==='design'?quickWirePanel(g):view.multiMode&&page==='design'?'<aside class="ds-panel ds-wirepanel"><h3>Select wires</h3>'+btn('deleteSelected','Delete selected wires')+'<div class="ds-wirelist">'+S.wires.map(w=>'<button type="button" data-fb="multiWire" data-wire="'+w.id+'" aria-pressed="'+!!view.multi?.includes(w.id)+'">'+(view.multi?.includes(w.id)?'✓ ':'')+h(wireName(w))+'<small>'+h(endWho(w.a))+' → '+h(endWho(w.b))+'</small></button>').join('')+'</div></aside>':wsel&&page==='design'?wireEditor(g,wsel):view.pick&&page==='design'?pickPanel(g):view.landing?landingPanel(g):page==='design'&&n?.partId!=null&&part(n.partId)&&!T[part(n.partId).t]?.node?wirePanel(g,n):page==='design'&&selected?'<aside class="ds-panel ds-inspector"><div class="ds-panelhead"><h3>'+h(n?captionForNode(n):seg.s.label||'Cable run')+'</h3>'+btn('dismiss','Close')+'</div>'+(n?.partId&&['mxrace32','mxrace48'].includes(part(n.partId)?.t)?btn('landStart','Land a wire','fb-primary'):'')+(n?nodeInspector(n):branchInspector(seg))+'</aside>':'';
 const preview=(empty||view.home)&&page==='design'&&!view.placing&&view.mode==='select'?'<div class="ds-start ds-start-first">'+firstCard()+'</div>':'';
 const controls='<div class="ds-look" role="group" aria-label="Harness view">'+btn('lookLoom','Loom',view.look!=='wires'?'active':'')+btn('lookWires','Individual wires',view.look==='wires'?'active':'')+'</div><div class="ds-zoom">'+btn('zoomOut','−')+btn('fit','Fit')+btn('zoomIn','+')+'</div>'+(page==='design'?viewBar():'');
 el.innerHTML='<div class="ds-shell fb-workspace'+(view.split&&page==='design'?' ds-split':'')+(view.full?' ds-full':'')+(view.hidePanels?' ds-nopanels':'')+(view.fold?' ds-fold':'')+'"><div class="ds-head"><strong>Loomwright</strong>'+btn('home','Home')+btn('sections','Sections',view.secPanel?'active':'')+'<span class="ds-project">'+name+'</span><div><select id="dsDemoSelect" aria-label="Load demo harness"><option value="">Demo harnesses</option><option value="hd30">MaxxECU / HD30</option><option value="ls">E90 LS / dual HD30</option></select>'+btn('studioShop','Export for manufacturer','fb-primary')+(page==='design'?'<details class="ds-demomenu"><summary>Design actions</summary><div>'+btn('loadHD30Demo','Load Demo Harness → MaxxECU Race / HD30')+btn('loadLSBulkheadDemo','Load E90 LS / dual HD30')+btn('importWireCSV','Import CSV')+btn('multiMode',view.multiMode?'Exit multi-select':'Multi-select')+btn('deleteSelected','Delete selected'+(view.multi?.length?' ('+view.multi.length+')':''))+btn('designUndo','Undo')+btn('designRedo','Redo')+btn('clearDesign','Clear Design')+'</div></details>':'')+btn('advanced','Project tools')+'<button type="button" data-tab="project">Overview</button></div></div>'+
 '<div class="ds-desk">'+toolbar+(S.wires.some(w=>w.auditNotes?.includes('UNVERIFIED EXAMPLE'))?'<p role="note" class="ds-demo-warning">UNVERIFIED EXAMPLE — NOT FOR FABRICATION</p>':'')+(page==='design'&&!empty?stepsBar(g,report):'')+(page==='design'&&view.split&&!empty?'<div class="ds-splitpane" aria-label="Schematic">'+wiringSheet(g)+'</div>':'')+(page==='studioShop'?shopPanel(g,report):stage?canvas()+preview+(page==='design'?tools:'')+(caption?'<div class="ds-prompt">'+h(caption)+' '+btn('dismiss','Cancel')+'</div>':'')+
 (view.panel==='parts'&&page==='design'?studioParts():inspector)+controls:page==='studioWiring'?wiringSheet(g):page==='studioConn'?connectionsView(g,report):'<div class="ds-report"><div class="ds-panelhead"><h3>'+(page==='studioBom'?'Bill of materials':'Wire cut list')+'</h3>'+btn(page==='studioBom'?'bom':'cut','Cut list CSV')+(page==='studioBom'?'':btn('schedule','Wire schedule CSV'))+'</div>'+studioReport(page,report,g)+'</div>')+
 '</div><div class="ds-foot"><b>Formboard</b><span>'+g.nodes.filter(n=>n.partId!=null).length+' parts &nbsp;·&nbsp; '+g.segments.length+' cable runs</span><span>'+ (page==='orbit'?'Drag to orbit':'Dimensions in inches')+'</span></div></div>';
 if(stage){renderScene(g,report);bindCanvas(g,report);}
 splitHighlight(el,g);
 el.querySelectorAll('.ds-panel .ds-panelhead').forEach(hd=>{if(!hd.querySelector('[data-fb="panelFold"]'))hd.insertAdjacentHTML('beforeend','<button type="button" data-fb="panelFold" aria-label="Fold panel">'+(view.fold?'▸':'▾')+'</button>');});
}
function splitHighlight(el,g){
 const pane=el.querySelector('.ds-splitpane');if(!pane)return;
 pane.querySelectorAll('.hl').forEach(x=>x.classList.remove('hl'));
 const n=g.nodes.find(n=>n.id===view.chosen?.id);
 if(n&&n.partId!=null)pane.querySelectorAll('[data-wirepart="'+n.partId+'"]').forEach(x=>x.classList.add('hl'));
 if(view.wsel){pane.querySelectorAll('[data-wiredetail="'+view.wsel+'"]').forEach(x=>x.classList.add('hl'));const w=S.wires.find(x=>x.id===view.wsel);if(w)[w.a?.p,w.b?.p].forEach(id=>pane.querySelectorAll('[data-wirepart="'+id+'"]').forEach(x=>x.classList.add('hl')));}
 const first=pane.querySelector('.hl');if(first&&first.scrollIntoView&&!view.splitNoScroll)try{first.scrollIntoView({block:'nearest',inline:'nearest'});}catch(e){}
}
function captionForNode(n){return n.label||'Component';}
/* Connections view: every connection in one reviewable table. Tap a row to find it in Layout. */
function connectionsView(g,report){
 const q=String(view.connQ||'').toLowerCase();
 const rows=S.wires.map(w=>{
  const cut=displayCut(report.rows.find(r=>r.w===w)||{w});
  const a=endName(w.a),b=endName(w.b);
  return{w,a,b,cut,text:[wireName(w),a,b,w.sig,w.color,w.awg,w.loom].join(' ').toLowerCase()};
 }).filter(r=>!q||r.text.includes(q));
 const groups=new Map();for(const r of rows){const k=r.w.tw?'Twisted pair '+r.w.tw:r.w.wfShield?'Shielded '+(r.w.wfShield.id||''):'';if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}
 const sw=c=>{const col=cpart(c,0)||'#8e9ca3',st=cpart(c,1);return '<span class="ds-sw" style="background:'+col+'">'+(st?'<i style="background:'+st+'"></i>':'')+'</span>';};
 const body=[...groups.entries()].map(([k,rs])=>(k?'<tr class="ds-conn-group"><th colspan="8">'+h(k)+'</th></tr>':'')+rs.map(r=>'<tr tabindex="0" role="button" data-fb="connPick" data-id="'+h(r.w.id)+'"><td>'+h(wireName(r.w))+'</td><td>'+h(r.a)+'</td><td>'+h(r.b)+'</td><td>'+h(r.w.sig||'')+'</td><td>'+sw(r.w.color)+h(r.w.color||'TBD')+'</td><td>'+h(r.w.awg?r.w.awg+' AWG':'TBD')+'</td><td>'+h(r.w.loom||'')+'</td><td>'+h(r.cut&&r.cut.run!=null?num(r.cut.run):'TBD')+'</td></tr>').join('')).join('');
 return '<div class="ds-report ds-conn"><div class="ds-panelhead"><h3>Connections <small>'+rows.length+' of '+S.wires.length+'</small></h3><input id="dsConnQ" type="search" placeholder="Search wires, connectors, signals" value="'+h(view.connQ||'')+'" autocomplete="off">'+btn('schedule','Wire schedule CSV')+'</div>'+
  (S.wires.length?'<div class="ds-tablewrap"><table><thead><tr><th>Wire</th><th>From</th><th>To</th><th>Signal</th><th>Color</th><th>Gauge</th><th>Loom</th><th>Length (in)</th></tr></thead><tbody id="dsConnBody">'+body+'</tbody></table></div>':'<p class="muted">No connections yet. Use Tap wire in Layout to create the first one.</p>')+'</div>';
}
function studioReport(page,r,g){
 const rows=page==='studioBom'?materials(g,r).map(v=>[v.kind,v.name,v.variant,num(v.qty),v.unit,v.status]):r.rows.map(displayCut).map(v=>[wireName(v.w),endName(v.w.a),endName(v.w.b),(v.w.awg?v.w.awg+' AWG':'AWG TBD')+' · '+(v.w.color||'color TBD'),v.run==null?'TBD':num(v.run),v.cut==null?'TBD':num(v.cut),v.status]);
 return table(page==='studioBom'?['Category','Part','Specification','Qty','Unit','Status']:['Wire','From','To','Wire','Measured (in)','Cut (in)','Status'],rows.map(cols=>'<tr>'+cols.map(c=>'<td>'+h(c)+'</td>').join('')+'</tr>'));
}

function render(){
 const el=$('t-formboard');if(!el)return;
 const g=graph(),report=analyze(g,S.wires,S.parts);art.setRouteMode(g.routeMode);
 if(view.graph!==g){view.cam=null;view.graph=g;view.chosen=null;view.origin=null;}
 if(!view.advanced)return studioRender(el,g,report);
 const count=report.rows.map(displayCut).filter(r=>r.cut!==null).length;
 const stage=view.page!=='build';
 const hint=view.page==='orbit'?'Drag to orbit · scroll to zoom':view.mode==='junction'?'Click open space to place a breakout':view.origin?'Select a destination port':view.mode==='connect'?'Drag between ports or click two endpoints':'Dashed lines show electrical connections awaiting a physical route. Drag ports to route a cable.';
 const actions=stage?'<div class="fb-actions">'+(view.page==='design'?btn('select','Select',view.mode==='select'?'active':'')+btn('connect','Route',view.mode==='connect'?'active':'')+btn('guides',view.guides===false?'Show wiring guides':'Hide wiring guides')+btn('junction','+ Breakout',view.mode==='junction'?'active':'')+btn('pan','Pan',view.mode==='pan'?'active':''):'')+btn('zoomOut','−')+btn('zoomIn','+')+btn('fit','Fit')+btn('labels',view.details?'Hide labels':'Show labels')+'</div>':
 '<div class="fb-actions">'+btn('svg','Formboard SVG')+btn('cut','Cut list CSV')+btn('bom','Materials CSV')+btn('print','Print build pack','fb-primary')+'</div>';
 el.innerHTML='<header class="fb-header"><div><h2>Physical Formboard</h2><p class="muted">Harness layout and fabrication for '+h(S.wfProjectName||S.projectName||'the active project')+'.</p></div><div class="fb-counts"><span><b>'+g.nodes.filter(n=>n.partId!=null).length+'</b> components</span><span><b>'+g.nodes.filter(n=>n.partId==null).length+'</b> breakouts</span><span><b>'+g.segments.length+'</b> cable runs</span><span><b>'+report.rows.filter(r=>r.route?.length).length+' / '+report.rows.length+'</b> wires routed</span><span><b>'+count+'</b> cut lengths</span></div></header>'+
 '<div class="fb-workspace"><div class="fb-bar"><div class="fb-actions">'+btn('design','Design',view.page==='design'?'active':'')+'<button class="btn" data-tab="draw">Wiring</button>'+btn('orbit','3D Routing',view.page==='orbit'?'active':'')+btn('build','Fabrication',view.page==='build'?'active':'')+'</div><details class="fb-more-tools"><summary>More tools</summary><div class="fb-actions">'+btn('flying','Flying leads')+btn('loom',S.parts.some(p=>p.wfHd30Loom)?'Find pinned HD30 loom':'Add pinned HD30 loom','fb-primary')+btn('bulkheadMockup','Bulkhead Mockup')+btn('hardware3d','3D Hardware Studio')+btn('studio','Canvas studio')+'</div></details>'+actions+'</div>'+
 (stage?'<div class="fb-wrap"><div class="fb-stage">'+canvas()+
 (g.nodes.length?'':'<div class="fb-empty"><article><h3>Lay out the harness</h3><p>Place the wired components together, then route the physical cables where they run in the vehicle.</p>'+btn('seed','Generate starter layout','fb-primary')+'</article></div>')+
 '<div class="fb-overlay"><span class="fb-canvas-help" id="fbHint">'+hint+'</span><span>Layout units · '+(view.page==='orbit'?'3D preview':'inches for entered lengths')+'</span></div></div><aside class="fb-sidebar">'+sidebar(g,report)+
 (view.page==='design'&&g.nodes.length?'<details><summary>Layout setup</summary>'+btn('seed','Restage components without breakouts')+'</details>':'')+'</aside></div>':
 '<div class="fb-sidebar" style="height:auto;border:0"><p class="muted">Review the branch and wire schedules before cutting. Verify cavity orientation, measurements and fit at the bench.</p><div class="fb-actions"><button class="btn" data-tab="pro">Production Studio</button><button class="btn" data-tab="bom">Electrical parts BOM</button><button class="btn" data-tab="book">Harness Book</button><button class="btn" data-tab="build">Build tracker</button></div></div>')+'</div>'+
 (stage?'':output(g,report));
 if(stage){renderScene(g,report);bindCanvas(g,report);}
}

function position(svg,x,y){
 const p=svg.createSVGPoint();p.x=x;p.y=y;
 return p.matrixTransform(svg.getScreenCTM().inverse());
}
function zoomAt(svg,x,y,factor){
 const p=position(svg,x,y),c=view.cam;
 const actual=Math.max(110,Math.min(22000,c.w*factor))/c.w;
 view.cam={x:p.x-(p.x-c.x)*actual,y:p.y-(p.y-c.y)*actual,w:c.w*actual,h:c.h*actual};
 camera(svg);
}
function route(a,b,g){
 if(!a||!b||a===b)return false;
 if(!g.nodes.some(n=>n.id===a)||!g.nodes.some(n=>n.id===b)||path(g,a,b)!==null){
  toast('These points already share a route. Choose a different endpoint.');
  return false;
 }
 mutate(g=>{
  addSegment(g,a,b);
  view.chosen={id:g.segments.at(-1).id};
  view.origin=null;
 });
 return true;
}
function bindCanvas(g,report){
 const svg=$('wfFormSvg');
 const repaint=()=>renderScene(g,report);
 if(!view.advanced){
  let pinch=null;
  const pair=e=>{
   const [a,b]=e.touches;
   return {x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,d:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)};
  };
  svg.addEventListener('touchstart',e=>{if(e.touches.length===2){view.drag=null;pinch=pair(e);e.preventDefault();}},{passive:false});
  svg.addEventListener('touchmove',e=>{
   if(!pinch||e.touches.length!==2)return;
   const now=pair(e);e.preventDefault();
   if(now.d>0&&pinch.d>0)zoomAt(svg,now.x,now.y,pinch.d/now.d);
   pinch=now;
  },{passive:false});
  svg.addEventListener('touchend',()=>{pinch=null;});
  svg.addEventListener('touchcancel',()=>{pinch=null;});
 }
 svg.addEventListener('wheel',e=>{
  e.preventDefault();
  zoomAt(svg,e.clientX,e.clientY,Math.exp(Math.max(-100,Math.min(100,e.deltaY))*.0025));
 },{passive:false});
 let lp=null;
 const targetAt=e=>{const seg=e.target.closest('[data-seg]')?.dataset.seg,node=e.target.closest('[data-node]')?.dataset.node;return seg?{seg,pt:position(svg,e.clientX,e.clientY)}:node?{node}:null;};
 svg.addEventListener('contextmenu',e=>{const t=targetAt(e);if(view.page&&view.page!=='design')return;e.preventDefault();if(t){view.drag=null;showMenu(e.clientX,e.clientY,t);}});
 svg.addEventListener('pointermove',e=>{if(lp&&Math.hypot(e.clientX-lp.x,e.clientY-lp.y)>8){clearTimeout(lp.t);lp=null;}});
 ['pointerup','pointercancel'].forEach(ev=>svg.addEventListener(ev,()=>{if(lp){clearTimeout(lp.t);lp=null;}}));
 svg.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'&&view.mode==='select'&&!view.placing){const t=targetAt(e);if(t){const cx=e.clientX,cy=e.clientY;lp={x:cx,y:cy,t:setTimeout(()=>{lp=null;view.drag=null;showMenu(cx,cy,t);},520)};}}
  if(view.drag||![0,1].includes(e.button))return;
  const p=position(svg,e.clientX,e.clientY);
  if(view.placing){
   const t=view.placing;view.placing=null;view.panel=null;
   mutate(()=>{const n=placeHardware(g,t,T[t].name,Math.round(p.x),Math.round(p.y),Math.round(p.x),Math.round(p.y));view.chosen={id:n.id};});return;
  }
  const node=e.target.closest('[data-node]')?.dataset.node;
  const port=e.target.closest('[data-port]')?.dataset.port;
  const segment=e.target.closest('[data-seg]')?.dataset.seg;
  const bend=e.target.closest('[data-bend]')?.dataset.bend;
  const wpEl=e.target.closest('[data-wp]');
  const xyStart={clientX:e.clientX,clientY:e.clientY,pointerId:e.pointerId};
  const tip=e.target.closest('[data-lead-tip]');
  const ovc=e.target.closest('[data-ov-cav]');
  if(ovc&&view.tap){e.preventDefault();e.stopPropagation();twPick(ovc.dataset.side,Number(ovc.dataset.i),ovc.dataset.s||'');return;}
  if(view.nmode&&view.page==='design'&&node&&!tip){e.preventDefault();const a=view.nmsel=view.nmsel||[];view.nmsel=a.includes(node)?a.filter(x=>x!==node):[...a,node];render();return;}
  if(view.secAssign&&view.page==='design'&&node&&!tip){e.preventDefault();const s=secList().find(x=>x.id===view.secAssign);if(s){s.nodes=s.nodes.includes(node)?s.nodes.filter(x=>x!==node):[...s.nodes,node];save();render();}return;}
  if(view.tap&&view.page==='design'&&node&&!tip){e.preventDefault();twAssign(g,node);return;}
  if(!view.advanced&&view.page==='design'&&view.landing&&!view.landing.dst&&node){
   const dst=part(g.nodes.find(n=>n.id===node)?.partId);
   if(dst&&T[dst.t].bulk){view.landing.dst=node;render();}return;
  }
  if(tip&&!view.advanced&&view.page==='design'){
   view.drag={type:'lead',spread:tip.hasAttribute('data-spread-tip'),id:node,i:Number(tip.dataset.leadTip),start:p,...xyStart};
  }else if(view.page==='orbit'){
   view.drag={type:e.button===1?'pan':'orbit',cam:{...view.cam},yaw:view.yaw,pitch:view.pitch,...xyStart};
  }else if(e.button===1||view.mode==='pan'||(!node&&!segment&&view.mode==='select')){
   view.drag={type:'pan',cam:{...view.cam},...xyStart};
  }else if(view.mode==='junction'&&!node&&!segment){
   mutate(g=>{view.chosen={id:addNode(g,Math.round(p.x),Math.round(p.y),'Breakout '+g.next).id};view.mode='select';});
   return;
  }else if(port||node&&view.mode==='connect'){
   view.drag={type:'connect',id:port||node,...xyStart};
  }else if(wpEl&&view.mode==='select'){
   const sg=g.segments.find(s=>s.id===wpEl.dataset.wp),i=Number(wpEl.dataset.i);view.chosen={id:sg.id};
   view.drag={type:'wp',id:sg.id,i,start:point(sg.pts[i].x,sg.pts[i].y),p,...xyStart};
  }else if(bend&&view.mode==='select'){
   const start=g.segments.find(s=>s.id===bend).bend||point(0,0);
   view.drag={type:'bend',id:bend,start,p,...xyStart};
  }else if(node&&view.mode==='select'){
   const start=g.nodes.find(n=>n.id===node);
   view.chosen={id:node};view.wsel=null;view.wdraft=null;view.pick=null;view.cav=null;view.trace=null;
   view.drag={type:'node',id:node,start,p,...xyStart};
  }else if(segment&&view.mode==='select'){
   view.chosen={id:segment};view.wsel=null;view.pick=null;view.cav=null;
   const wh=e.target.closest('[data-wire-hit]')?.dataset.wireHit;
   if(wh&&view.look==='wires'){const w=S.wires.find(x=>key(x.id)===wh);if(w){view.wsel=w.id;view.wdraft=null;view.trace=key(w.id);focusWire(g,w);}}
   else if(!view.advanced&&view.page==='design'){
    const ids=[...new Set(document.elementsFromPoint(e.clientX,e.clientY).map(x=>x.closest?.('[data-seg]')?.dataset.seg).filter(Boolean))];
    const ws=analyze(g,S.wires,S.parts).rows.filter(r=>r.route?.some(sg=>ids.includes(sg.id))).map(r=>r.w);
    if(ws.length===1){view.wsel=ws[0].id;view.wdraft=null;view.trace=key(ws[0].id);focusWire(g,ws[0]);}
    else if(ws.length>1){view.pick=ws.map(w=>w.id);}
   }
   render();
   return;
  }else{
   return;
  }
  e.preventDefault();
  svg.setPointerCapture(e.pointerId);
 });
 svg.addEventListener('pointermove',e=>{
  const d=view.drag;
  if(!d||d.pointerId!==e.pointerId)return;
  const dx=e.clientX-d.clientX,dy=e.clientY-d.clientY;
  if(Math.hypot(dx,dy)<4&&!d.moved)return;
  d.moved=true;
  if(d.type==='pan'){
   const k=d.cam.w/svg.clientWidth;
   view.cam={...d.cam,x:d.cam.x-dx*k,y:d.cam.y-dy*k};
   camera(svg);
   return;
  }
  if(d.type==='orbit'){
   view.yaw=d.yaw+dx*.009;
   view.pitch=Math.max(-1.35,Math.min(1.35,d.pitch+dy*.009));
   repaint();
   return;
  }
  const a=position(svg,e.clientX,e.clientY);
  if(d.type==='connect'||d.type==='lead'){
   const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-node]')?.dataset.node;
   d.target=target&&target!==d.id?target:null;
   d.to=g.nodes.find(n=>n.id===d.target)||a;
  }
  else {
   const k=d.type==='bend'?4/3:1;
   d.to=point(Math.round(d.start.x+(a.x-d.p.x)*k),Math.round(d.start.y+(a.y-d.p.y)*k));
   if(d.type==='node')d.to=snapMove(g,d,d.to);
  }
  repaint();
 });
 svg.addEventListener('pointerup',e=>{
  const d=view.drag;
  if(!d||d.pointerId!==e.pointerId)return;
  view.drag=null;
  if(d.type==='pan'||d.type==='orbit'){
   if(!d.moved&&view.page==='design'){view.chosen=null;view.origin=null;view.wsel=null;view.pick=null;view.cav=null;view.wdraft=null;view.trace=null;render();}
   return;
  }
  if(d.type==='lead'){
   if(!d.moved && d.spread){
    const src=g.nodes.find(n=>n.id===d.id);
    view.chosen={id:src.id};view.cav={pid:src.partId,i:d.i,s:''};
    view.cavQ='';view.wsel=null;view.panel=null;render();return;
   }
   const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-node]')?.dataset.node;
   const dst=part(g.nodes.find(n=>n.id===target)?.partId);
   view.landing={src:d.id,i:d.i,dst:dst&&T[dst.t].bulk?target:null};view.panel=null;render();return;
  }
  if(d.type==='connect'){
   if(d.moved){
    const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-node]')?.dataset.node;
    view.origin=null;
    if(route(d.id,target,g))return;
   }else if(view.origin&&view.origin!==d.id){
    const start=view.origin;view.origin=null;
    if(route(start,d.id,g))return;
   }else{
    view.origin=view.origin===d.id?null:d.id;
    view.chosen={id:d.id};
   }
  }
  if(d.to&&d.type==='node')return mutate(g=>Object.assign(g.nodes.find(n=>n.id===d.id),d.to));
  if(d.to&&d.type==='wp')return mutate(g=>{const s=g.segments.find(x=>x.id===d.id);if(s&&s.pts&&s.pts[d.i])s.pts[d.i]=point(d.to.x,d.to.y);});
  if(d.to&&d.type==='bend')return mutate(g=>{g.segments.find(s=>s.id===d.id).bend=d.to;});
  render();
 });
 function cancel(e){
  if(view.drag?.pointerId!==e.pointerId)return;
  view.drag=null;repaint();
 }
 svg.addEventListener('pointercancel',cancel);
 svg.addEventListener('lostpointercapture',cancel);
 svg.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  view.origin=null;view.chosen=null;view.mode='select';render();$('wfFormSvg')?.focus();
 });
}
function saveBranch(s){
 const length=numeric('fbLength'),size=numeric('fbSize');
 if((val('fbLength')&&length===null)||(val('fbSize')&&size===null))return toast('Enter positive dimensions or leave the fields blank.');
 mutate(()=>{if(s.wfDemoMm&&length!==s.length)delete s.wfDemoMm;Object.assign(s,{length,size,label:val('fbSegLabel').trim(),sleeve:val('fbSleeve').trim(),loop:val('fbLoop')!==''&&Number(val('fbLoop'))>0?Number(val('fbLoop')):undefined});});
}
function saveNode(n){
 const z=val('fbElevation'),rotation=val('fbRotation');
 if([z,rotation].some(v=>v&&!Number.isFinite(Number(v))))return toast('Enter valid preview values.');
 mutate(()=>Object.assign(n,{label:val('fbLabel').trim(),boot:val('fbBoot').trim(),rear:!!$('fbRear')?.checked,elevation:z===''?null:Number(z),rotation:rotation===''?null:Number(rotation)}));
}
function splitAt(g,s,pt){
 const a=g.nodes.find(n=>n.id===s.a),b=g.nodes.find(n=>n.id===s.b);if(!a||!b)return;
 const c=curve(a,b,s);let best=.5,bd=1e9;
 for(let i=1;i<40;i++){const q=c.sample(i/40),d=Math.hypot(q.x-pt.x,q.y-pt.y);if(d<bd){bd=d;best=i/40;}}
 const p=c.sample(best),had=positive(s.length)?Number(s.length):null;
 mutate(g=>{
  const j=addNode(g,Math.round(p.x),Math.round(p.y),'Breakout '+g.next);
  g.segments=g.segments.filter(q=>q!==s);
  addSegment(g,a.id,j.id);addSegment(g,j.id,b.id);
  for(const sg of g.segments.slice(-2))Object.assign(sg,{sleeve:s.sleeve,size:s.size,label:s.label,needsMeasure:true,wasLength:had});
  view.chosen={id:j.id};
 });
 toast('Breakout added. Measure both new branches.');
}
function closeMenu(){document.getElementById('dsMenu')?.remove();}
function showMenu(cx,cy,t){
 closeMenu();
 const g=graph(),node=t.node&&g.nodes.find(n=>n.id===t.node),p=node&&part(node.partId);
 const items=t.seg?[['breakout','Add breakout here'],['wires','Choose wires for branch'],['covering','Set covering'],['label','Label'],['length','Enter measured length']]
  :p&&!T[p.t]?.node?[['cavities','Inspect cavities'],['run','Run wire'],['mate','Show mate']]
  :[['delnode','Delete breakout']];
 const m=document.createElement('div');m.id='dsMenu';m.className='ds-menu';m.setAttribute('role','menu');
 m.innerHTML=items.map(([k,l])=>'<button type="button" role="menuitem" data-menu="'+k+'">'+l+'</button>').join('');
 document.body.appendChild(m);
 const W=innerWidth,H=innerHeight,r=m.getBoundingClientRect();
 m.style.left=Math.max(8,Math.min(cx,W-r.width-8))+'px';m.style.top=Math.max(8,Math.min(cy,H-r.height-8))+'px';
 m.addEventListener('click',e=>{
  const k=e.target.closest('[data-menu]')?.dataset.menu;if(!k)return;closeMenu();
  const g=graph(),seg=t.seg&&g.segments.find(x=>x.id===t.seg);
  view.wsel=null;view.pick=null;view.cav=null;
  if(seg){
   view.chosen={id:seg.id};
   if(k==='breakout')return splitAt(g,seg,t.pt);
   if(k==='wires'){const rep=analyze(g,S.wires,S.parts).rows.filter(r=>r.route?.some(x=>x.id===seg.id)).map(r=>r.w.id);view.pick=rep;render();return;}
   render();setTimeout(()=>{const id={covering:'fbSleeve',label:'fbSegLabel',length:'fbLength'}[k];const el=$(id);if(el){el.scrollIntoView({block:'center'});el.focus();}},30);return;
  }
  if(node){
   view.chosen={id:node.id};
   if(k==='mate'){const q=p?.mate&&part(p.mate),qn=q&&g.nodes.find(x=>x.partId===q.id);if(!qn)return toast(p?.mate?'The mated half is not on the formboard.':'This connector is not mated.');view.chosen={id:qn.id};render();return;}
   if(k==='delnode'){mutate(g=>{g.segments=g.segments.filter(x=>x.a!==node.id&&x.b!==node.id);g.nodes=g.nodes.filter(x=>x!==node);});view.chosen=null;return;}
   if(k==='run')toast('Tap a cavity, then Run wire.');
   render();
  }
 });
 setTimeout(()=>document.addEventListener('pointerdown',function f(ev){if(!ev.target.closest('#dsMenu')){closeMenu();}document.removeEventListener('pointerdown',f,true);},true),0);
}
function splitBranch(g,s){
 const a=g.nodes.find(n=>n.id===s.a),b=g.nodes.find(n=>n.id===s.b);
 if(!a||!b)return;
 if(positive(s.length)&&!confirm('Insert a breakout and remeasure both resulting branches?'))return;
 const geometry=curve(a,b,s),p=geometry.sample(.5);
 mutate(g=>{
  const j=addNode(g,p.x,p.y,'Breakout '+g.next);
  g.segments=g.segments.filter(q=>q!==s);
  addSegment(g,a.id,j.id);
  addSegment(g,j.id,b.id);
  for(const segment of g.segments.slice(-2))Object.assign(segment,{sleeve:s.sleeve,size:s.size});
  view.chosen={id:j.id};
 });
}
function applyBulkhead(g,w){
 const p=part(val('fbBulk')),raw=val('fbCavity'),side=val('fbFace');
 const i=Number(raw),t=p&&T[p.t];
 if(!w||!t?.bulk||!raw||!Number.isInteger(i)||!t.pins[i]||!['L','R'].includes(side))return toast('Choose a housing, verified cavity and entry face.');
 if(w.tw||w.wfShield||[w.a.p,w.b.p].includes(p.id))return toast('This wire requires editing in the wiring diagram.');
 if(usedOn(p.id,i).length)return toast('That cavity is already used. Choose an unused, verified cavity.');
 if(!confirm('Split this circuit at '+p.name+' cavity '+pinId(p,i)+'? Existing endpoints stay connected through the cavity. Measure both resulting legs.'))return;
 mutate(()=>{
  const first={p:p.id,i,s:side},second={...first,s:side==='L'?'R':'L'};
  const {a,b,...attrs}=w;
  const reset={len:0,proAllowance:'',proBranch:''};
  for(const field of ['v','auditStatus','auditNotes','autoRoute'])delete attrs[field];
  const next={...attrs,...reset,id:nid(),a:second,b};
  const original={...attrs,...reset,a,b:first};
  S.wires.splice(S.wires.indexOf(w),1,original,next);
  delete g.od[key(next.id)];
  if(positive(g.od[key(w.id)]))g.od[key(next.id)]=g.od[key(w.id)];
  S.examples=false;
  view.bulk=null;
 });
 toast('Bulkhead added to the circuit. Place its component on the formboard and measure the two routes.');
}
function printableSvg(g,report){
 const before={page:view.page,details:view.details,trace:view.trace,chosen:view.chosen,drag:view.drag};
 Object.assign(view,{page:'design',details:true,trace:null,chosen:null,drag:null});
 try{
  const box=boardBounds(g);
  return '<svg xmlns="http://www.w3.org/2000/svg" font-family="system-ui,sans-serif" width="'+box.w+'" height="'+box.h+'" viewBox="'+[box.x,box.y,box.w,box.h].join(' ')+'">'+art.definitions()+'<rect x="'+box.x+'" y="'+box.y+'" width="'+box.w+'" height="'+box.h+'" fill="#edf2f3"/>'+scene(g,report)+'</svg>';
 }finally{Object.assign(view,before);}
}
function printPack(g,report){
 const w=window.open('','_blank');
 if(!w)return toast('Allow pop-ups to print the build pack.');
 const project=h(S.wfProjectName||S.projectName||'Loomwright harness');
 w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>'+project+' · Fabrication</title><style>body{font:13px system-ui;color:#19313c;margin:24px}h1{margin-bottom:4px}svg{display:block;width:100%;height:auto;max-height:65vh;print-color-adjust:exact;-webkit-print-color-adjust:exact}table{width:100%;border-collapse:collapse}td,th{padding:5px;border:1px solid #b2c2c8;text-align:left}tr{break-inside:avoid}small{display:block}caption{text-align:left}</style></head><body><h1>'+project+'</h1><p>Fabrication worksheet · Reference layout. Use the entered dimensions and verify hardware and pin orientation before assembly.</p>'+printableSvg(g,report)+output(g,report,true)+'</body></html>');
 w.document.close();
 w.focus();
 w.print();
}

document.addEventListener('input',e=>{if(e.target.dataset.quickQuery){const side=e.target.dataset.quickQuery,q=e.target.value.toLowerCase();view['quickQuery'+side]=q;for(const b of e.target.parentElement.querySelectorAll('[data-search]'))b.hidden=!b.dataset.search.includes(q);return;}if(e.target.id==='dsCavQ'&&view.cavCtx){view.cavQ=e.target.value;const c=view.cavCtx,tmp=document.createElement('div');tmp.innerHTML=cavityGrid(c.p,c.face,c.run);const g=tmp.querySelector('#dsCavs');if(g&&$('dsCavs'))$('dsCavs').replaceWith(g);}
 if(e.target.id==='dsConnQ'){view.connQ=e.target.value;const pos=e.target.selectionStart;render();const i=$('dsConnQ');if(i){i.focus();i.setSelectionRange(pos,pos);}return;}
 if(e.target.dataset?.secName){const s=secList().find(x=>x.id===e.target.dataset.secName);if(s){s.name=e.target.value;save();}return;}
 if(e.target.dataset?.twQuery){view.tw['q'+e.target.dataset.twQuery]=e.target.value;const pos=e.target.selectionStart;render();const i=document.querySelector('[data-tw-query="'+e.target.dataset.twQuery+'"]');if(i){i.focus();i.setSelectionRange(pos,pos);}return;}
 if(e.target.id==='dsPartQ'){view.partQ=e.target.value;const r=$('dsPartRes');if(r)r.innerHTML=view.partQ||view.partCat?resultsHtml(view.partQ,view.partCat):palette.map(([id,label,tag])=>'<button class="ds-part" type="button" data-fb="startPlace" data-type="'+id+'"><svg viewBox="-4 -35 122 70" aria-hidden="true">'+art.hardware(T[id].fam,id)+'</svg><span>'+h(label)+'<small>'+h(tag)+'</small></span></button>').join('');}
 if(e.target.id==='dsFirstQ'){view.firstQ=e.target.value;const r=$('dsFirstRes');if(r)r.innerHTML=firstResults();}});
document.addEventListener('click',e=>{
 const inSplit=e.target.closest('.ds-splitpane');
 if(inSplit){
  const sp=e.target.closest('[data-wirepart]'),sw=e.target.closest('[data-wiredetail]');
  const g0=graph();
  if(sw){const w=wireById(sw.dataset.wiredetail);if(w){view.wsel=w.id;view.trace=key(w.id);view.chosen=null;view.splitNoScroll=true;render();view.splitNoScroll=false;try{focusWire(g0,w);}catch(e){}return;}}
  if(sp){const n=g0.nodes.find(n=>String(n.partId)===sp.dataset.wirepart);if(n){view.chosen={id:n.id};view.wsel=null;view.trace=null;view.splitNoScroll=true;render();view.splitNoScroll=false;try{zoomSelection(g0);}catch(e){}return;}}
 }
 const wirepart=e.target.closest('#t-formboard [data-wirepart]');
 if(wirepart)return pinSchedule(part(wirepart.dataset.wirepart));
 const wireline=e.target.closest('#t-formboard [data-wiredetail]');
 if(wireline){const w=wireById(wireline.dataset.wiredetail);if(w)return pinSchedule(part(w.a.p));}
 const config=e.target.closest('[data-pin-config]');
 if(config)return pinSchedule(part(config.dataset.pinConfig));
 const button=e.target.closest('#t-formboard [data-fb]');
 if(!button)return;
 const action=button.dataset.fb;
 if(action==='quickWire'){view.tap=false;view.quick=!view.quick;view.quickStart=null;view.quickMessage='';view.wsel=null;view.pick=null;view.panel=null;view.run=null;view.multiMode=false;render();return;}
 if(action==='useWire'||action==='useCover'||action==='useBoot'||action==='addExtra'){
  const name=button.dataset.mat,g=graph();
  if(action==='addExtra'){S.wfExtras=S.wfExtras||[];const x=S.wfExtras.find(e=>e.name===name);if(x)x.qty++;else S.wfExtras.push({name,qty:1});save();toast(name+' added to the BOM.');return;}
  if(action==='useWire'){const ids=(view.multi&&view.multi.length?view.multi:[view.wsel]).filter(Boolean);if(!ids.length)return toast('Select a wire first (tap a wire, or use Select wires).');mutate(()=>{for(const w of S.wires)if(ids.includes(w.id))w.wfWirePart=name;});toast(name+' set on '+ids.length+' wire'+(ids.length>1?'s':'')+'.');render();return;}
  if(action==='useCover'){const s=g.segments.find(x=>x.id===view.chosen?.id);if(!s)return toast('Select a cable run first.');mutate(g2=>{const t=g2.segments.find(x=>x.id===s.id);if(t)t.sleeve=name;});toast(name+' set on the run.');render();return;}
  if(action==='useBoot'){const n=g.nodes.find(x=>x.id===view.chosen?.id&&x.partId!=null);if(!n)return toast('Select a connector first.');mutate(g2=>{const t=g2.nodes.find(x=>x.id===n.id);if(t)t.boot=name;});toast(name+' added to the connector.');render();return;}
 }
 if(action==='sections'){view.secPanel=!view.secPanel;view.secAssign=null;if(view.secPanel){view.tap=false;view.quick=false;view.multiMode=false;view.panel=null;view.placing=null;}render();return;}
 if(action==='secNew'){const nm=($('dsSecNew')?.value||'').trim();if(!nm)return toast('Type a section name.');const id='sec'+Date.now().toString(36);secList().push({id,name:nm,nodes:[]});view.secAssign=id;save();render();return;}
 if(action==='secAssign'){view.secAssign=view.secAssign===button.dataset.id?null:button.dataset.id;render();return;}
 if(action==='secDel'){S.wfSections=secList().filter(s=>s.id!==button.dataset.id);if(view.secFocus===button.dataset.id)view.secFocus=null;if(view.secAssign===button.dataset.id)view.secAssign=null;save();render();return;}
 if(action==='secFocus'||action==='secHide'){const id=button.dataset.id,hide=action==='secHide';if(view.secFocus===id&&!!view.secHide===hide)view.secFocus=null;else{view.secFocus=id;view.secHide=hide;}render();return;}
 if(action==='secAll'){view.secFocus=null;view.secHide=false;fit(graph(),true);render();return;}
 if(action==='secZoom'){const g=graph(),s=secList().find(x=>x.id===button.dataset.id),ids=s&&secNodes(g,s);if(!ids||!ids.size)return toast('Add items to this section first.');fit({...g,nodes:g.nodes.filter(n=>ids.has(n.id)),segments:g.segments.filter(x=>ids.has(x.a)&&ids.has(x.b))},true);render();return;}
 if(action==='partRear'){const id=view.chosen?.id;mutate(g2=>{const x=g2.nodes.find(q=>q.id===id);if(x)x.rear=!x.rear;});render();return;}
 if(action==='segExpand'){const id=view.chosen?.id;mutate(g2=>{const s=g2.segments.find(x=>x.id===id);if(!s)return;if(view.look==='wires')s.collapsed=!s.collapsed;else s.expanded=!s.expanded;});render();return;}
 if(action==='route'){const order=['manual','auto','angled'],cur=graph().routeMode||'manual';mutate(g2=>{g2.routeMode=order[(order.indexOf(cur)+1)%3];});toast('Routing: '+({manual:'manual curves and waypoints',auto:'automatic, orthogonal',angled:'automatic, chamfered'})[graph().routeMode]);render();return;}
 if(action==='segRoute'){const id=view.chosen?.id,order=[undefined,'manual','auto','angled'];mutate(g2=>{const s=g2.segments.find(x=>x.id===id);if(!s)return;const i=order.indexOf(s.route);const nx=order[(i+1)%4];if(nx===undefined)delete s.route;else s.route=nx;});render();return;}
 if(action==='wpAdd'){const id=view.chosen?.id;mutate(g2=>{const s=g2.segments.find(x=>x.id===id);if(!s)return;const a=g2.nodes.find(n=>n.id===s.a),b=g2.nodes.find(n=>n.id===s.b);if(!a||!b)return;const c=curve(a,b,s).sample(.5);s.pts=s.pts||[];s.pts.push(point(Math.round(c.x),Math.round(c.y)));s.pts.sort((p,q)=>Math.hypot(p.x-a.x,p.y-a.y)-Math.hypot(q.x-a.x,q.y-a.y));s.route='manual';});toast('Waypoint added. Drag the yellow dot.');render();return;}
 if(action==='wpClear'){const id=view.chosen?.id;mutate(g2=>{const s=g2.segments.find(x=>x.id===id);if(s)delete s.pts;});render();return;}
 if(action==='tidy'){autoLayout();return;}
 if(action==='splitView'){if(view.page==='design'&&view.split)view.split=false;else{view.page='design';view.split=true;}render();return;}
 if(action==='tools'){view.tools=!view.tools;render();return;}
 if(action==='zoomSel'){const g=graph();zoomSelection(g);render();return;}
 if(action==='snap'){view.snap=!view.snap;try{localStorage.setItem('wfSnap',view.snap?'1':'0');}catch(e){}render();return;}
 if(action==='foldPanels'){view.fold=!view.fold;render();return;}
 if(action==='hidePanels'){view.hidePanels=!view.hidePanels;render();return;}
 if(action==='full'){view.full=!view.full;try{const sh=document.querySelector('.ds-shell');if(view.full)sh?.requestFullscreen?.().catch(()=>{});else if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});}catch(e){}render();return;}
 if(action==='nmode'){view.nmode=!view.nmode;if(view.nmode){view.tap=false;view.quick=false;view.secAssign=null;view.nmsel=[];}render();return;}
 if(action==='nmClear'){view.nmsel=[];render();return;}
 if(action==='nmAll'){view.nmsel=graph().nodes.map(n=>n.id);render();return;}
 if(action==='alignH'||action==='alignV'||action==='distH'){
  const ids=view.nmsel||[];if(ids.length<2)return toast('Select two or more connectors first.');
  mutate(g2=>{const ns=g2.nodes.filter(n=>ids.includes(n.id));
   if(action==='alignH'){const y=Math.round(ns.reduce((t,n)=>t+n.y,0)/ns.length);ns.forEach(n=>n.y=y);}
   else if(action==='alignV'){const x=Math.round(ns.reduce((t,n)=>t+n.x,0)/ns.length);ns.forEach(n=>n.x=x);}
   else{ns.sort((a,b)=>a.x-b.x);const x0=ns[0].x,x1=ns[ns.length-1].x;ns.forEach((n,i)=>n.x=Math.round(x0+(x1-x0)*i/(ns.length-1)));}
  });render();return;
 }
 if(action==='panelFold'){view.fold=!view.fold;render();return;}
 if(action==='tapWire'){view.nmode=false;view.secPanel=false;view.secAssign=null;view.tap=!view.tap;if(view.tap){view.quick=false;view.multiMode=false;view.wsel=null;view.pick=null;view.panel=null;view.run=null;view.placing=null;view.mode='select';view.tw=view.tw||{a:null,b:null,src:null,fa:'L',fb:'R'};}render();return;}
 if(action==='twOv'){view.twOverlay=view.twOverlay===false?true:false;render();return;}
 if(action==='twFace'){view.tw['f'+button.dataset.side]=button.dataset.face;if(view.tw.src&&view.tw.src.nid===view.tw[button.dataset.side])view.tw.src=null;render();return;}
 if(action==='twCancel'){view.tw.src=null;view.tw.msg='Source cleared.';render();return;}
 if(action==='twSwap'){const t=view.tw;[t.a,t.b]=[t.b,t.a];[t.fa,t.fb]=[t.fb,t.fa];t.src=null;render();return;}
 if(action==='twEdit'){if(!S.wires.some(w=>w.id===view.quickLast))return toast('Create a wire first.');view.tap=false;view.wsel=view.quickLast;view.wdraft=null;render();return;}
 if(action==='twCav')return twPick(button.dataset.side,Number(button.dataset.i),button.dataset.s||'');
 if(action==='quickCancel'){view.quickStart=null;view.quickMessage='';render();return;}
 if(action==='quickEdit'){if(!S.wires.some(w=>w.id===view.quickLast))return toast('Create a wire first.');view.quick=false;view.wsel=view.quickLast;view.wdraft=null;render();return;}
 if(action==='quickPin'){
  const e={nid:button.dataset.nodeId,i:Number(button.dataset.i),s:button.dataset.s||''};
  const scrolls=[...document.querySelectorAll('.ds-quick-pins')].map(x=>x.scrollTop);const repaint=()=>{render();document.querySelectorAll('.ds-quick-pins').forEach((x,i)=>x.scrollTop=scrolls[i]||0);};
  if(button.dataset.side==='Source'){view.quickStart=e;view.quickMessage='Source selected. Tap destination cavity.';repaint();return;}
  if(!view.quickStart){view.quickMessage='Tap source cavity first.';render();return;}
  if(view.quickStart.nid===e.nid)return toast('Choose different connectors.');
  const g=graph(),src=view.quickStart;commit();const w=makeWire(g,src,e);
  if(w){const p=part(w.a.p),q=part(w.b.p);if(!w.sig)w.sig=plabel(p,w.a.i);const spec=root.WFHD30Demo?.suggestedSpec(p.t,T[p.t].pins[w.a.i].p)||root.WFHD30Demo?.suggestedSpec(q.t,T[q.t].pins[w.b.i].p);if(spec){if(!w.awg)w.awg=spec.awg;if(!w.color)w.color=spec.color;w.auditStatus='unverified';w.auditNotes=root.WFHD30Demo.notice;}view.quickLast=w.id;view.quickStart=null;view.quickMessage=w.wid+' created. Tap next source.';save();repaint();}return;
 }
 if(action==='loadLSBulkheadDemo')return loadLSBulkheadDemo();
 if(action==='loadHD30Demo')return loadHD30Demo();
 if(action==='importWireCSV')return importWireCSV();
 if(action==='multiMode'){view.multiMode=!view.multiMode;view.multi=[];view.wsel=null;render();return;}
 if(action==='multiWire'){const id=Number(button.dataset.wire);view.multi??=[];view.multi=view.multi.includes(id)?view.multi.filter(x=>x!==id):[...view.multi,id];render();return;}
 if(action==='deleteComponent'){view.cav=null;view.wsel=null;view.pick=null;return deleteDesignSelection();}
 if(action==='deleteSelected')return deleteDesignSelection();
 if(action==='designUndo'||action==='designRedo'){resetDesignSelection();return action==='designUndo'?doUndo():doRedo();}
 if(action==='toggleLoose'){view.showLoose=!view.showLoose;render();return;}
 if(action==='pruneLeads'){const n=graph().nodes.find(x=>x.id===view.chosen?.id),p=part(n?.partId);if(p)mutate(()=>{p.wfUnused??={};T[p.t].pins.forEach((_,i)=>{if(isLead(p,i)&&!usedOn(p.id,i).length)p.wfUnused[i]=true;});view.cav=null;});return;}
 if(action==='clearDesign'){if(!confirm('Clear all components, wires and routes in this project? Undo is available.'))return;mutate(g=>{S.parts=[];S.wires=[];S.looms=[];S.examples=false;Object.assign(g,fresh());resetDesignSelection();view.cam=null;});return;}
 if(!['land','landStart'].includes(action))view.landing=null;
 if(action==='landStart'){const src=graph().nodes.find(n=>n.id===view.chosen?.id);if(src){view.landing={src:src.id,i:T[part(src.partId).t].pins.findIndex((_,i)=>!usedOn(src.partId,i).length)};view.panel=null;render();}return;}
 if(action==='land')return finishLanding(graph());
 if(action==='advanced'||action==='studio'){view.advanced=action==='advanced';view.page='design';view.panel=null;view.placing=null;render();return;}
 if(action==='parts'){view.panel=view.panel==='parts'?null:'parts';view.placing=null;render();return;}
 if(action==='dismiss'){view.run=null;view.cav=null;view.wsel=null;view.wdraft=null;view.panel=null;view.chosen=null;view.placing=null;view.origin=null;view.mode='select';render();return;}
 if(action==='startPlace'&&(palette.some(p=>p[0]===button.dataset.type)||T[button.dataset.type])){
  const pt=T[button.dataset.type];if(pt?.personal&&!S.wfCustom?.[pt.id]){S.wfCustom=S.wfCustom||{};S.wfCustom[pt.id]={name:pt.name,pn:pt.pn,labels:pt.pins.map(x=>x.p),pins:pt.pins.map(x=>({p:x.p,l:x.l})),cat:pt.cat,short:pt.name};save();}
  view.home=false;view.placing=button.dataset.type;view.panel=null;view.chosen=null;view.mode='select';render();return;}
  if(action==='firstChip'){view.firstQ=button.dataset.q;const i=$('dsFirstQ');if(i)i.value=view.firstQ;const r=$('dsFirstRes');if(r)r.innerHTML=firstResults();return;}
 if(action==='firstCustom'){view.firstCustom=!view.firstCustom;render();return;}
 if(action==='firstMake'){
  const pn=($('usrPN')?.value||'').trim(),nm=($('usrName')?.value||'').trim(),cat=$('usrCat')?.value||'conn';
  if(!pn&&!nm)return toast('Enter a name or a part number.');
  const made=root.WF_LIB.makePersonal({name:nm||pn,pn,cat,text:$('usrLabels')?.value||''});
  if(made.error)return toast(made.error);
  const u=made.part;
  S.wfCustom=S.wfCustom||{};S.wfCustom[u.id]={name:pn?pn+' housing':nm,pn,labels:u.pins.map(x=>x.p),pins:u.pins,cat,short:nm||pn};makeCustom(u.id);
  if($('usrSave')?.checked!==false){const L=root.WF_LIB.loadPersonal();L.push(u);if(!root.WF_LIB.savePersonal(L))toast('Could not save to your library in this browser.');}
  save();view.placing=u.id;view.home=false;view.firstCustom=false;render();return;
 }
 if(action==='matForm'){view.matForm=!view.matForm;render();return;}
 if(action==='matMake'){const m=root.WF_LIB.makeMat({name:$('umName')?.value,desc:$('umDesc')?.value,cat:$('umCat')?.value});if(m.error)return toast(m.error);const a=root.WF_LIB.loadMats();a.push(m.mat);root.WF_LIB.saveMats(a);view.matForm=false;view.firstCat=m.mat.cat;view.firstQ='';render();return;}
 if(action==='libDel'){const id=button.dataset.id;root.WF_LIB.savePersonal(root.WF_LIB.loadPersonal().filter(x=>x.id!==id));if(T[id]&&T[id].personal)delete T[id];render();return;}
 if(action==='firstCat'){view.firstCat=button.dataset.cat||'';render();return;}
 if(action==='partCat'){view.partCat=button.dataset.cat||'';render();return;}
 if(action==='home'){view.home=!view.home;view.placing=null;view.panel=null;render();return;}
 if(action==='dashBlank'){if(S.parts.length||S.wires.length){root.WFStartBlank?.();}view.home=false;render();setTimeout(()=>$('dsFirstQ')?.focus(),0);return;}
 if(action==='dashOpen'){showTab('vault');return;}
 if(action==='dashImport'){$('wfOpenImport')?.click();return;}
 if(action==='dashCsv')return importWireCSV();
 if(action==='tpl')return loadTemplate(button.dataset.id);
 if(action==='loadLSDemo')return loadLSBulkheadDemo();
 if(action==='loadFlyLead')return loadFlyingLeadDemo();
 if(action==='editRun'){view.wsel=null;view.pick=null;view.wdraft=null;render();return;}
 if(action==='contMate'){
  const w=S.wires.find(x=>x.id===view.wsel),c=w&&contTarget(w),g0=graph(),nn=c&&g0.nodes.find(x=>x.partId===c.p.id);
  if(!nn)return;
  if(cavOcc(c.p,c.i,c.s).length){toast('The cavity on the other side is already used.');return;}
  view.chosen={id:nn.id};view.wsel=null;view.wdraft=null;view.face=c.s||view.face;view.cav=null;view.run={nid:nn.id,i:c.i,s:c.s};render();return;
 }
 if(action==='bundle'){let c=0;mutate(g=>{c=bundleLoom(g);});toast(c?'Bundled '+c+' run'+(c===1?'':'s')+' into the loom. Enter each length.':'Nothing to bundle yet. Run a wire first.');return;}
 if(action==='runHelp')return toast('Tap a connector, tap a cavity, then Run wire.');
 if(action==='breakHelp')return toast('Tap a cable run, then Insert breakout. Enter its measured length.');
 if(action==='shopPdf'){exportPdf(graph(),analyze(graph(),S.wires,S.parts));return;}
 if(action==='shopCsv'){exportShopCsv(graph(),analyze(graph(),S.wires,S.parts));return;}
 if(action==='partSave'||action==='partDup'){
  const n=graph().nodes.find(x=>x.id===view.chosen?.id),p=part(n?.partId);if(!p)return;
  const nm=($('dsName')?.value||'').trim(),pn=($('dsPN')?.value||'').trim();
  mutate(g=>{const nn=g.nodes.find(x=>x.id===n.id);if(nm){p.name=nm;nn.label=nm;}p.wfPN=pn;
   if(action==='partDup'){const d=placeHardware(g,p.t,incName(nm||p.name),Math.round(n.x+90),Math.round(n.y+70),Math.round(n.x+90),Math.round(n.y+70)),q=part(d.partId);q.name=d.label=incName(nm||p.name);q.wfPN=pn;if(p.wfFlying)q.wfFlying=true;view.chosen={id:d.id};}});
  return;
 }
 if(action==='studioShop'){view.page='studioShop';view.panel=null;view.placing=null;render();return;}
 if(action==='startPlace'&&(palette.some(p=>p[0]===button.dataset.type)||T[button.dataset.type])){view.placing=button.dataset.type;view.panel=null;view.chosen=null;view.mode='select';render();return;}
 
if(action==='connPick'){const w=S.wires.find(x=>String(x.id)===button.dataset.id);if(!w)return;view.page='design';view.panel=null;view.trace=key(w.id);view.wsel=w.id;view.cam=null;const g=graph();render();zoomSelection(g);render();return;}
 if(action==='studioBom'||action==='studioCuts'||action==='studioWiring'||action==='studioConn'){view.page=action;view.panel=null;view.placing=null;render();return;}
 if(['design','orbit','select','connect','pan','junction','loom'].includes(action)){view.panel=null;view.placing=null;}
 if(action==='bulkheadMockup')return openBulkheadMockup($('t-formboard'));
 const g=graph();
 if(action==='lookLoom'||action==='lookWires'){view.look=action==='lookWires'?'wires':'loom';render();return;}
 if(action==='face'){view.face=button.dataset.s;view.cav=null;render();return;}
 if(action==='cav'){view.cavQ='';
  const nn=g.nodes.find(x=>x.id===view.chosen?.id),p=part(nn?.partId);if(!p)return;
  const i=Number(button.dataset.i),sd=button.dataset.s||'',ws=cavOcc(p,i,sd);
  if(view.run&&view.run.nid!==nn.id){
   if(ws.length){toast('That cavity is already used.');return;}
   commit();
   const w=makeWire(g,view.run,{nid:nn.id,i,s:sd});
   if(w){view.run=null;view.cav=null;view.wsel=w.id;view.wdraft=null;view.trace=key(w.id);focusWire(g,w);save();render();}
   return;
  }
  if(ws.length){view.wsel=ws[0].id;view.wdraft=null;view.trace=key(ws[0].id);render();return;}
  view.cav={pid:p.id,i,s:sd};render();return;
 }
 if(action==='runWire'&&view.cav){view.run={nid:view.chosen.id,i:view.cav.i,s:view.cav.s};view.cav=null;render();return;}
 if(action==='unused'&&view.cav){const p=part(g.nodes.find(x=>x.id===view.chosen?.id)?.partId);if(p){commit();p.wfUnused??={};if(p.wfUnused[view.cav.i])delete p.wfUnused[view.cav.i];else p.wfUnused[view.cav.i]=true;save();render();}return;}
 if(action==='runCancel'){view.run=null;view.cav=null;render();return;}
 if(action==='loomEdit'){
  const w=S.wires.find(x=>x.id===view.wsel),r=w&&analyze(g,S.wires,S.parts).rows.find(x=>x.w===w);
  if(r?.route?.length)view.chosen={id:r.route[0].id};
  view.pick=null;view.wsel=null;render();return;}
 if(action==='selWire'){view.pick=null;view.wsel=Number(button.dataset.wire);view.wdraft=null;view.trace=key(view.wsel);focusWire(g,S.wires.find(x=>x.id===view.wsel));render();return;}
 if(action==='wireDone'){view.wsel=null;view.wdraft=null;render();return;}
 if(['wireSave','wireTrace','wireSwap','wireDelete'].includes(action)){
  const w=S.wires.find(x=>x.id===view.wsel);if(!w)return;
  if(action==='wireSave'){saveWire(g,w);return;}
  if(action==='wireTrace'){view.trace=key(w.id);render();return;}
  if(action==='wireSwap'){commit();[w.a,w.b]=[w.b,w.a];view.wdraft=null;save();render();return;}
  if(action==='wireDelete')return deleteDesignSelection();
 }
 const n=g.nodes.find(n=>n.id===view.chosen?.id),s=g.segments.find(s=>s.id===view.chosen?.id);
 if(['design','orbit','build'].includes(action)){
  view.page=action;view.origin=null;if(action==='orbit')view.cam=null;render();return;
 }
 if(['select','connect','junction','pan'].includes(action)){
  view.mode=action;view.origin=null;render();return;
 }
 if(action==='guides'){view.guides=view.guides===false;render();return;}
 if(action==='labels'){view.details=!view.details;render();return;}
 if(action==='fit'){fit(g);camera($('wfFormSvg'));renderScene(g,analyze(g,S.wires,S.parts));return;}
 if(action==='zoomIn'||action==='zoomOut'){
  const svg=$('wfFormSvg'),r=svg.getBoundingClientRect();
  zoomAt(svg,r.x+r.width/2,r.y+r.height/2,action==='zoomIn'?.8:1.25);return;
 }
 if(action==='resetOrbit'){view.yaw=.32;view.pitch=.51;render();return;}
 if(action==='seed'){
  if(g.nodes.length&&!confirm('Replace the physical layout and its measurements with a draft from the wiring diagram?'))return;
  mutate(()=>{
   S.wfFormboard=seed(S.parts,S.wires);view.chosen=null;view.trace=null;view.origin=null;view.cam=null;view.mode='select';
  });
  return;
 }
 if(action==='flyingPart'&&n)return openFlyingLeads(part(n.partId));
 if(action==='flying')return openFlyingLeads();
 if(action==='loom')return insertLoom();
 if(action==='pinSchedule'&&n?.partId!=null)return pinSchedule(part(n.partId));
 if(action==='addHardware'){
  const t=val('fbHardware');if(!powerHardware.includes(t))return;
  const c=view.cam,x=Math.round(c.x+c.w/2),y=Math.round(c.y+c.h/2);
  mutate(()=>{const n=placeHardware(g,t,T[t].name,x,y,x,y);view.chosen={id:n.id};});return;
 }
 if(action==='place'){
  const p=part(val('fbPart'));
  if(!p)return toast('Choose a schematic component.');
  if(g.nodes.some(n=>key(n.partId)===key(p.id)))return toast('That component is already placed.');
  const c=view.cam;
  mutate(g=>{
   view.chosen={id:addNode(g,Math.round(c.x+c.w/2),Math.round(c.y+c.h/2),p.name,p.id).id};
  });
  return;
 }
 if(action==='nodeSave'&&n)return saveNode(n);
 if(action==='segSave'&&s)return saveBranch(s);
 if(action==='split'&&s)return splitBranch(g,s);
 if(action==='resetCurve'&&s&&s.bend)return mutate(()=>{delete s.bend;});
 if(action==='delete'&&(n||s)){
  if(!confirm('Remove this item from the physical layout?'))return;
  mutate(g=>{
   if(n){
    g.nodes=g.nodes.filter(q=>q!==n);
    g.segments=g.segments.filter(q=>q.a!==n.id&&q.b!==n.id);
   }else g.segments=g.segments.filter(q=>q!==s);
   view.chosen=null;view.origin=null;
  });
  return;
 }
 if(action==='settings'){
  const allowance=numeric('fbAllowance',true),slack=numeric('fbSlack',true),waste=numeric('fbWaste',true);
  if([allowance,slack,waste].includes(null))return toast('Enter nonnegative allowances and waste.');
  return mutate(g=>Object.assign(g,{allowance,slack,waste}));
 }
 if(action==='od'&&view.trace){
  const od=numeric('fbOD');
  if(val('fbOD')&&od===null)return toast('Enter a positive diameter or leave it blank.');
  return mutate(g=>{if(od===null)delete g.od[view.trace];else g.od[view.trace]=od;});
 }
 if(action==='trace'){view.trace=key(button.dataset.wire);view.bulk=null;view.page='design';render();return;}
 if(action==='schematicPart'&&n&&part(n.partId)){
  selection={type:'part',id:n.partId};pending=null;showTab('draw');return;
 }
 if(action==='schematicWire'&&wireById(view.trace)){
  selection={type:'wire',id:wireById(view.trace).id};pending=null;showTab('draw');return;
 }
 if(action==='hardware3d')return wf3dOpen();
 if(action==='bulkApply')return applyBulkhead(g,wireById(view.trace));
 const report=analyze(g,S.wires,S.parts);
 if(action==='print')return printPack(g,report);
 if(action==='schedule')return csv('harness-bench-wire-schedule.csv',[scheduleHeaders,...scheduleRows(g,report)]);
 if(action==='cut')return csv('wireforge-formboard-cut-list.csv',[cutHeaders,...cutRows(report)]);
 if(action==='bom')return csv('wireforge-formboard-materials.csv',[bomHeaders,...materials(g,report).map(r=>[r.kind,r.name,r.variant,r.qty,r.unit,r.total,r.status])]);
 if(action==='svg')downloadTextFile('wireforge-physical-formboard.svg',printableSvg(g,report),'image/svg+xml');
});
let cavDrag=null;
document.addEventListener('pointerdown',e=>{
 const b=e.pointerType==='mouse'&&e.target.closest('#t-formboard .ds-cav:not(.used)');
 cavDrag=b&&!view.run?{b,x:e.clientX,y:e.clientY}:null;
});
document.addEventListener('pointerup',e=>{
 const d=cavDrag;cavDrag=null;
 if(!d||Math.hypot(e.clientX-d.x,e.clientY-d.y)<10)return;
 const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-node]')?.dataset.node,g=graph(),src=view.chosen?.id;
 const tn=g.nodes.find(n=>n.id===target);
 if(!tn||tn.partId==null||tn.id===src)return;
 view.run={nid:src,i:Number(d.b.dataset.i),s:d.b.dataset.s||''};view.cav=null;view.chosen={id:tn.id};render();
});
document.addEventListener('change',e=>{if(e.target.dataset.quickConnector){const side=e.target.dataset.quickConnector;view['quick'+side]=e.target.value;view['quickQuery'+side]='';view.quickStart=null;view.quickMessage='';render();return;}if(e.target.dataset.quickFace){view['quickFace'+e.target.dataset.quickFace]=e.target.value;view.quickStart=null;render();return;}if(e.target.id==='dsDemoSelect'){const v=e.target.value;e.target.value='';if(v==='hd30')loadHD30Demo();if(v==='ls')loadLSBulkheadDemo();return;}
 if(e.target.id==='dsMate'){
  const n=graph().nodes.find(x=>x.id===view.chosen?.id),p=part(n?.partId);if(!p)return;
  commit();
  const old=p.mate&&part(p.mate);if(old)delete old.mate;delete p.mate;
  const q=part(Number(e.target.value));if(q){p.mate=q.id;q.mate=p.id;}
  save();render();return;
 }
 if(/^we[AB][PSI]$/.test(e.target.id||'')&&view.wdraft){
  const k=e.target.id[2]==='A'?'a':'b',d=view.wdraft,f=e.target.id[3];
  if(f==='P'){const p=part(Number(e.target.value));d[k]={p:p.id,i:0,s:T[p.t].bulk?'L':undefined};}
  else if(f==='S')d[k]={...d[k],s:e.target.value};
  else d[k]={...d[k],i:Number(e.target.value)};
  const keep=['weId','weSig','weColor','weStripe','weAwg','weLen'].map(id=>[id,val(id)]);
  render();keep.forEach(([id,v])=>{if($(id))$(id).value=v;});return;
 }
 if(e.target.id==='dsFace'){
  const q=part(graph().nodes.find(n=>n.id===view.landing?.dst)?.partId),side=e.target.value;
  $('dsCavity').innerHTML=option('','Choose cavity')+(q&&side?T[q.t].pins.map((pin,i)=>'<option value="'+i+'"'+(faceUsed(q.id,i,side)?' disabled':'')+'>'+h(pin.p+(plabel(q,i)?' · '+plabel(q,i):''))+'</option>').join(''):'');
 }
 if(e.target.id==='fbTrace'){view.trace=e.target.value||null;view.bulk=null;render();}
 if(e.target.id==='fbQuery'){view.query=e.target.value.toLowerCase();render();}
 if(e.target.id==='fbBulk'){view.bulk=e.target.value||null;render();$('fbBulk')?.closest('details')?.setAttribute('open','');}
});
const studioEntry=document.createElement('a');
studioEntry.href='#studio';studioEntry.className='btn';studioEntry.textContent='Open harness canvas';
studioEntry.onclick=e=>{e.preventDefault();if(location.hash!=='#studio')location.hash='studio';else{view.advanced=false;showTab('formboard');}};
document.querySelector('.wf-top-actions')?.prepend(studioEntry);
root.WFFormboard={...api,render,loadHD30Demo,report:()=>analyze(graph(),S.wires,S.parts)};
document.addEventListener('keydown',e=>{
 if(S.tab!=='formboard'||document.querySelector('dialog[open]'))return;
 if(view.page==='design'&&!view.advanced&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&(e.key==='Delete'||e.key==='Backspace')&&!e.target.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])')){e.preventDefault();deleteDesignSelection();return;}
 if(e.key==='Escape'&&!view.advanced){view.landing=null;view.placing=null;view.panel=null;view.chosen=null;view.mode='select';render();}
 if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-wirepart]')){e.preventDefault();pinSchedule(part(e.target.dataset.wirepart));}
});
function openFormboardLink(){
 if(location.hash==='#flying-leads'){showTab('formboard');openFlyingLeads();return;}
 if(location.hash==='#studio'||location.hash==='#hd30'){view.advanced=false;showTab('formboard');}
}
root.addEventListener('hashchange',openFormboardLink);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',openFormboardLink,{once:true});
else openFormboardLink();
})(typeof window!=='undefined'?window:null);
