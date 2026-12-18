/* Original, illustrative formboard geometry. All coordinates are drawing units. */
(function(root){
'use strict';
const coordinate=v=>Number.isFinite(Number(v))?Number(v):0;
const point=(x,y)=>({x:coordinate(x),y:coordinate(y)});
const mix=(a,b,t)=>point(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t);
const xy=p=>p.x+' '+p.y;
const offset=(p,x,y)=>point(p.x+x,p.y+y);
let ROUTE='manual';
function setRouteMode(m){ROUTE=m==='auto'||m==='angled'?m:'manual';}
/* Polyline through points with rounded (or chamfered) corners. Returns an SVG path and an arc-length sampler. */
function polyRoute(P,radius,chamfer){
 const dist=(p,q)=>Math.hypot(q.x-p.x,q.y-p.y),unit=(p,q)=>{const L=dist(p,q)||1;return point((q.x-p.x)/L,(q.y-p.y)/L);};
 let d='M'+xy(P[0]);const dense=[P[0]];
 for(let i=1;i<P.length-1;i++){
  const r=Math.min(radius,dist(P[i-1],P[i])/2,dist(P[i],P[i+1])/2),u=unit(P[i],P[i-1]),v=unit(P[i],P[i+1]);
  const E=point(P[i].x+u.x*r,P[i].y+u.y*r),X=point(P[i].x+v.x*r,P[i].y+v.y*r);
  d+=' L'+xy(E)+(chamfer?' L'+xy(X):' Q'+xy(P[i])+' '+xy(X));
  dense.push(E);
  if(!chamfer)for(let k=1;k<8;k++){const t=k/8,m=1-t;dense.push(point(m*m*E.x+2*m*t*P[i].x+t*t*X.x,m*m*E.y+2*m*t*P[i].y+t*t*X.y));}
  dense.push(X);
 }
 d+=' L'+xy(P[P.length-1]);dense.push(P[P.length-1]);
 const cum=[0];for(let i=1;i<dense.length;i++)cum.push(cum[i-1]+dist(dense[i-1],dense[i]));
 const total=cum[cum.length-1]||1;
 const sample=t=>{const s=Math.max(0,Math.min(1,t))*total;let i=1;while(i<cum.length-1&&cum[i]<s)i++;const seg=(cum[i]-cum[i-1])||1;return mix(dense[i-1],dense[i],(s-cum[i-1])/seg);};
 return{a:P[0],b:P[P.length-1],c:P[1]||mix(P[0],P[P.length-1],.33),d:P[P.length-2]||mix(P[0],P[P.length-1],.66),sample,path:d,length:total};
}
function orthoPoints(a,b){
 const dx=b.x-a.x,dy=b.y-a.y;
 if(Math.abs(dx)<6||Math.abs(dy)<6)return[a,b];
 if(Math.abs(dx)>=Math.abs(dy)){const mx=a.x+dx/2;return[a,point(mx,a.y),point(mx,b.y),b];}
 const my=a.y+dy/2;return[a,point(a.x,my),point(b.x,my),b];
}
function curve(start,end,segment){
 const mode=segment.route==='auto'||segment.route==='angled'||segment.route==='manual'?segment.route:ROUTE;
 if(mode==='auto'||mode==='angled'){const s0=point(start.x,start.y),e0=point(end.x,end.y);return polyRoute(orthoPoints(s0,e0),mode==='angled'?60:44,mode==='angled');}
 if(Array.isArray(segment.pts)&&segment.pts.length){const s0=point(start.x,start.y),e0=point(end.x,end.y);return polyRoute([s0,...segment.pts.map(p=>point(p.x,p.y)),e0],60,false);}
 return curveBezier(start,end,segment);
}
function curveBezier(start,end,segment){
 const a=point(start.x,start.y),b=point(end.x,end.y);
 const dx=b.x-a.x,dy=b.y-a.y;
 const bend=point(segment.bend?.x,segment.bend?.y);
 let c=offset(a,dx*.52+bend.x,dy*.1+bend.y);
 let d=offset(b,-dx*.52+bend.x,-dy*.1+bend.y);
 const tn=segment.tan;
 if(tn&&(tn.ta||tn.tb)){
  /* Tangent-aware: leave/arrive along the supplied directions so trunks and branches meet smoothly. */
  const len=Math.hypot(dx,dy)||1,h=Math.min(len*.42,260),u={x:dx/len,y:dy/len},ta=tn.ta||u,tb=tn.tb||u;
  c=offset(a,ta.x*h+bend.x,ta.y*h+bend.y);d=offset(b,-tb.x*h+bend.x,-tb.y*h+bend.y);
 }
 const sample=t=>mix(mix(mix(a,c,t),mix(c,d,t),t),mix(mix(c,d,t),mix(d,b,t),t),t);
 return {a,b,c,d,sample,path:'M'+xy(a)+' C'+xy(c)+' '+xy(d)+' '+xy(b)};
}
function definitions(){
 return `<defs>
 <pattern id="fb-grid-small" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#dfdfdc" stroke-width=".8"/></pattern>
 <pattern id="fb-grid" width="100" height="100" patternUnits="userSpaceOnUse"><rect width="100" height="100" fill="url(#fb-grid-small)"/><path d="M100 0H0V100" fill="none" stroke="#c9cac7" stroke-width="1"/></pattern>
 <linearGradient id="fb-shell" x2="0" y2="1"><stop stop-color="#e2e7e7"/><stop offset=".21" stop-color="#a9b3b7"/><stop offset=".64" stop-color="#77868e"/><stop offset="1" stop-color="#48575f"/></linearGradient>
 <linearGradient id="fb-rubber" x2="0" y2="1"><stop stop-color="#596870"/><stop offset=".32" stop-color="#303f46"/><stop offset=".64" stop-color="#242c30"/><stop offset="1" stop-color="#111719"/></linearGradient>
 <linearGradient id="fb-module" x2="0" y2="1"><stop stop-color="#667880"/><stop offset=".36" stop-color="#424f56"/><stop offset="1" stop-color="#20292d"/></linearGradient>
 </defs>`;
}
function angle(a,b){return Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;}
/* Generic connector graphic from the cavity count: used for custom and generated housings. rear=true mirrors the face. */
function genericConnector(t,rear){
 const n=t.pins.length,cols=n<=4?n:n<=8?4:Math.ceil(Math.sqrt(n*1.8)),rows=Math.ceil(n/cols),pitch=n>60?6:n>24?7.5:9,r=n>60?1.7:n>24?2.4:3.2;
 const w=cols*pitch+10,hgt=rows*pitch+10,x0=18,y0=-hgt/2;
 let cav='';
 t.pins.forEach((pin,i)=>{
  const c=i%cols,rw=Math.floor(i/cols),cc=rear?cols-1-c:c,x=x0+5+pitch/2+cc*pitch,y=y0+5+pitch/2+rw*pitch;
  cav+='<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="#12181b" stroke="#7f8f96" stroke-width=".8" data-cav-i="'+i+'"/>'+(n<=24?'<text x="'+x+'" y="'+(y+1.4)+'" text-anchor="middle" font-size="'+(r*1.1)+'" fill="#cfe0e5" pointer-events="none">'+String(pin.p).replace(/[<&]/g,'').slice(0,3)+'</text>':'');
 });
 return '<path d="M0-6H10L16-10V10L10 6H0Z" fill="url(#fb-rubber)" stroke="#161b1d"/><rect x="'+x0+'" y="'+y0+'" width="'+w+'" height="'+hgt+'" rx="5" fill="url(#fb-shell)" stroke="#45555e" stroke-width="1.4"/><path d="M'+(x0+6)+' '+y0+'v-4h12v4" fill="none" stroke="#6b7c84" stroke-width="2"/>'+cav+'<g data-face="'+(rear?'rear':'front')+'"/>';
}
function hardware(family,type,opts){
 const td=typeof T!=='undefined'?T[type]:null;
 if(td&&td.pins&&(/^usr/.test(type)||/^(cust|bulk)\d+$/.test(type)))return genericConnector(td,!!(opts&&opts.rear));
if(td&&td.circ&&typeof WF_MS3476!=='undefined'){
  const M=WF_MS3476,pts=td.circ==='male'?M.male:M.female,k=2.3,cx=62,rear=!!(opts&&opts.rear);
  const dots=pts.map(([x,y],i)=>{const px=cx+(rear?-x:x)*k,py=y*k,label=M.labels?.[i]||String(i+1);return '<g data-cav-i="'+i+'"><title>Cavity '+label+'</title><circle cx="'+px.toFixed(1)+'" cy="'+py.toFixed(1)+'" r="3.1" fill="'+(td.circ==='male'?'#c8a34a':'#12181b')+'" stroke="#9aa6aa" stroke-width=".7"/><text x="'+(px+3.5).toFixed(1)+'" y="'+(py+1.1).toFixed(1)+'" font-size="3.4" font-family="monospace" font-weight="700" fill="#e8eff1" stroke="#172126" stroke-width=".65" paint-order="stroke" pointer-events="none">'+label+'</text></g>';}).join('');
  return '<path d="M0-7H14L26-14V14L14 7H0Z" fill="url(#fb-rubber)" stroke="#161b1d"/><circle cx="'+cx+'" cy="0" r="'+(M.shellDia/2*k+5).toFixed(1)+'" fill="url(#fb-shell)" stroke="#45555e" stroke-width="2"/><circle cx="'+cx+'" cy="0" r="'+(M.shellDia/2*k).toFixed(1)+'" fill="#20282c" stroke="#101619"/><rect x="'+(cx-4.3)+'" y="'+(M.keyY*k-3)+'" width="8.6" height="6.4" fill="#12181b" stroke="#6b7c84"/>'+dots+'<g data-face="'+(rear?'rear':'front')+'"></g>';
 }
 if(type==='dtm4_shift'){let o='<rect x="0" y="-25" width="62" height="50" rx="8" fill="#23272d" stroke="#59616c" stroke-width="2"/><path d="M8 -17h40a5 5 0 0 1 5 5v24a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5v-24a5 5 0 0 1 5-5z" fill="#7a7466" stroke="#4a463c" stroke-width="1.5"/><rect x="11" y="-13" width="34" height="26" rx="4" fill="#9a9482" stroke="#4a463c"/>'+[[20,-6],[36,-6],[20,6],[36,6]].map(d=>'<circle cx="'+d[0]+'" cy="'+d[1]+'" r="3.2" fill="#14171a" stroke="#c9a24a" stroke-width="1"/>').join('');return '<path d="M-14-6H0V6H-14Z" fill="url(#fb-rubber)" stroke="#161b1d"/>'+o;}
 if(/^canhub[46]$/.test(type)){
  const n=type==='canhub6'?6:4,W=26+n*36,H=50;let o='<rect x="0" y="'+(-H/2)+'" width="'+W+'" height="'+H+'" rx="8" fill="#23272d" stroke="#59616c" stroke-width="2"/>';
  for(let k=0;k<n;k++){const x=8+k*36;o+='<path d="M'+x+' -17h28a5 5 0 0 1 5 5v24a5 5 0 0 1-5 5H'+x+'a5 5 0 0 1-5-5v-24a5 5 0 0 1 5-5z" fill="#7a7466" stroke="#4a463c" stroke-width="1.5"/><rect x="'+(x+3)+'" y="-13" width="22" height="26" rx="4" fill="#9a9482" stroke="#4a463c"/>'+[[7,-6],[19,-6],[7,6],[19,6]].map(d=>'<circle cx="'+(x+d[0]+0)+'" cy="'+d[1]+'" r="3.2" fill="#14171a" stroke="#c9a24a" stroke-width="1"/>').join('')+'<rect x="'+(x+7)+'" y="-21" width="14" height="5" rx="1.5" fill="#6a655a"/>';}
  return '<path d="M-14-6H0V6H-14Z" fill="url(#fb-rubber)" stroke="#161b1d"/>'+o;
 }
 if(/^rtmr[35]$/.test(type)){
  const n=type==='rtmr5'?5:3,W=Math.max(150,52+Math.max(n,5)*28),H=64;let o='<path d="M0-6H14L22-12V12L14 6H0Z" fill="url(#fb-rubber)" stroke="#161b1d"/><rect x="22" y="'+(-H/2)+'" width="'+W+'" height="'+H+'" rx="7" fill="#1b1e22" stroke="#4a515b" stroke-width="2"/><circle cx="38" cy="0" r="8" fill="#c9a24a" stroke="#8a6c1e"/><circle cx="38" cy="0" r="3" fill="#3a3f47"/>';
  for(let k=0;k<n;k++){const x=56+k*28;o+='<rect x="'+x+'" y="-28" width="24" height="26" rx="3" fill="#2b2f35" stroke="#8a929c"/><rect x="'+(x+3)+'" y="-25" width="18" height="9" rx="1.5" fill="#3a3f47"/>';}
  for(let k=0;k<10;k++){const x=56+k*((W-50)/10);o+='<rect x="'+x.toFixed(1)+'" y="3" width="10" height="24" rx="2" fill="#262a30" stroke="#6a727d"/><rect x="'+(x+2).toFixed(1)+'" y="6" width="6" height="12" fill="#d8c07a"/><rect x="'+(x+3.6).toFixed(1)+'" y="20" width="2.8" height="5" fill="#9aa1ab"/>';}
  return o;
 }
 if(type==='mxrace32'||type==='mxrace48'||type==='mxpig32'||type==='mxpig48'){
  const pins=td?.pins||[],count=pins.length||(type.endsWith('48')?48:32);
  const cols=count>=48?8:8,rows=Math.ceil(count/cols),w=count>=48?104:92,h=Math.min(42,rows*5.4+9);
  const cavities=Array.from({length:count},(_,i)=>{
   const col=i%cols,row=Math.floor(i/cols),x=31+col*7.0,y=-h/2+5+row*5.4;
   return '<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="1.65" fill="#111719" stroke="#9aa6aa" stroke-width=".65"/>';
  }).join('');
  const rib=Array.from({length:8},(_,i)=>'<path d="M'+(18+i*9)+' '+(-h/2-5)+'v-3h5v3" fill="none" stroke="#68767c" stroke-width="1.5"/>').join('');
  return '<path d="M0-7H9L16-15H'+(w-3)+'V15H16L9 7H0Z" fill="url(#fb-rubber)" stroke="#111719" stroke-width="1.8"/>'+
   '<rect x="13" y="'+(-h/2-8)+'" width="'+(w-15)+'" height="'+(h+16)+'" rx="5" fill="url(#fb-module)" stroke="#12191d" stroke-width="2"/>'+
   '<rect x="22" y="'+(-h/2-3)+'" width="'+(w-29)+'" height="'+(h+6)+'" rx="3" fill="#303a3e" stroke="#879399" stroke-width="1.1"/>'+
   '<rect x="25" y="'+(-h/2)+'" width="'+(w-35)+'" height="'+h+'" rx="2" fill="#20282c" stroke="#101619"/>'+cavities+
   '<path d="M'+(w-10)+' '+(-h/2-6)+'v'+(h+12)+'" stroke="#101719" stroke-width="3"/>'+rib+
   '<path d="M20 '+(h/2+7)+'H'+(w-14)+'" stroke="#a4afb1" stroke-width="2"/>'+
   '<rect x="25" y="'+(-h/2-13)+'" width="18" height="5" rx="1.5" fill="#b85a43" stroke="#60362e"/>'+
   '<path d="M'+(w-23)+' '+(-h/2-13)+'h12v5h-12z" fill="#c2a86c" stroke="#625438"/>';
 }
 if(type==='dt04_4p'||type==='dt06_4s'){
  const plug=type==='dt06_4s',tone=plug?'#c9733a':'#2c9a90';
  const holes=[[0,-1],[1,-1],[0,1],[1,1]].map(([c,r])=>plug?'<circle cx="'+(46+c*9)+'" cy="'+(r*6)+'" r="3.4" fill="#12181b" stroke="'+tone+'" stroke-width="1.2"/>':'<circle cx="'+(46+c*9)+'" cy="'+(r*6)+'" r="1.8" fill="#e0c07a" stroke="#6a5630"/>').join('');
  const body=plug
   ?'<rect x="14" y="-15" width="40" height="30" rx="6" fill="url(#fb-shell)" stroke="#3f4d55" stroke-width="1.5"/><path d="M22-15V-23H44V-15" fill="none" stroke="#56646b" stroke-width="3"/><path d="M26-23H40" stroke="'+tone+'" stroke-width="3" stroke-linecap="round"/><rect x="52" y="-12" width="10" height="24" rx="3" fill="#161d21" stroke="'+tone+'" stroke-width="1.5"/>'
   :'<path d="M14-14H46L58-10V10L46 14H14Z" fill="url(#fb-shell)" stroke="#3f4d55" stroke-width="1.5"/><rect x="26" y="-19" width="14" height="6" rx="2" fill="'+tone+'" stroke="#1c5f59"/><rect x="38" y="-12" width="20" height="24" rx="3" fill="#161d21" stroke="'+tone+'" stroke-width="1.5"/>';
  return '<path d="M0-6H10L16-12H20V12H16L10 6H0Z" fill="url(#fb-rubber)" stroke="#161b1d"/><path d="M4-6V6M8-8V8" stroke="#7c8a90" stroke-opacity=".6"/>'+body+holes+'<text x="34" y="30" text-anchor="middle" font-size="8" font-weight="700" fill="'+tone+'" transform="rotate(0 34 30)" pointer-events="none"></text>';
 }
 if(type==='hd30_47'||type==='hd30_demo_socket'||type==='hd30_demo_pin'){
  const grip=Array.from({length:8},(_,i)=>'<path d="M'+(30+i*3)+' -17l-2 34" stroke="#697177" stroke-width="1.2"/>').join('');
  return '<path d="M0-9H12L16-16H30V16H16L12 9H0Z" fill="url(#fb-rubber)" stroke="#161b1d"/><rect x="24" y="-20" width="38" height="40" rx="5" fill="url(#fb-shell)" stroke="#41464a"/>'+grip+'<path d="M52-23H60L65-16V16L60 23H52Z" fill="url(#fb-shell)" stroke="#3b4348"/><rect x="63" y="-17" width="12" height="34" rx="2" fill="#737d85" stroke="#394247"/><path d="M65-14v28m3-29v30m3-30v30" stroke="#bdc2c3"/><path d="M20-16v32" stroke="#a48860" stroke-width="3"/>';
 }
 if(type==='relay4'||type==='relay'||type==='rp4'||type==='rp5'){
  const n=type==='relay4'||type==='rp4'?4:5;
  const base='<rect x="0" y="-19" width="64" height="38" rx="4" fill="#1b2327" stroke="#0e1417"/><rect x="2" y="-17" width="60" height="34" rx="3" fill="none" stroke="#4a5a62" stroke-dasharray="3 3"/>';
  const stubs=Array.from({length:n},(_,i)=>'<path d="M0 '+((i-(n-1)/2)*7)+'H-9" stroke="#8b9aa1" stroke-width="2.2"/>').join('');
  const slots=Array.from({length:n},(_,i)=>'<rect x="'+(10+i*(44/(n-1)))+'" y="14" width="4" height="9" fill="#d5bb87" stroke="#756448"/>').join('');
  return stubs+slots+base+'<path d="M7-14L15-21H50L57-14V12L51 16H7Z" fill="url(#fb-module)" stroke="#162125"/><path d="M7-14H51V16M51-14L57-19" fill="none" stroke="#87949a"/><rect x="12" y="-9" width="26" height="12" rx="2" fill="#0f1518" opacity=".55"/><circle cx="46" cy="9" r="2" fill="#9fb0b8"/>';
 }
 if(type==='fuse6'){
  return '<rect y="-19" width="68" height="38" rx="4" fill="url(#fb-module)"/>'+Array.from({length:6},(_,i)=>'<rect x="'+(5+i*10)+'" y="-12" width="7" height="23" rx="2" fill="#93a6af" stroke="#29373e"/><circle cx="'+(8+i*10)+'" cy="4" r="1.4" fill="#d6cfac"/>').join('');
 }
 if(type==='dual'||type==='e90leash1'){
  return '<rect y="-19" width="72" height="38" rx="4" fill="#305048" stroke="#24382f"/><rect x="8" y="-15" width="24" height="21" rx="2" fill="url(#fb-module)"/>'+(type==='dual'?'<rect x="39" y="-15" width="24" height="21" rx="2" fill="url(#fb-module)"/>':'')+'<path d="M8 12H63" stroke="#c7ae75" stroke-width="5" stroke-dasharray="5 4"/>';
 }
 if(family==='mxecu')family='mx';
 if(family==='term'&&(type==='splice'||type==='sgnd'))return '<rect x="2" y="-7" width="30" height="14" rx="6" fill="#b9c4c9" stroke="#49575e" stroke-width="1.4"/><rect x="0" y="-8.5" width="6" height="17" rx="3" fill="#d8393d" stroke="#6b1c1e"/><rect x="28" y="-8.5" width="6" height="17" rx="3" fill="#d8393d" stroke="#6b1c1e"/><path d="M10-5V5M16-5V5M22-5V5" stroke="#6e7f87" stroke-width="1"/>';
 if(family==='term')return '<defs><linearGradient id="rtM" x2="0" y2="1"><stop offset="0" stop-color="#f4f6f7"/><stop offset=".5" stop-color="#aab4ba"/><stop offset="1" stop-color="#5f6b72"/></linearGradient><linearGradient id="rtR" x2="0" y2="1"><stop offset="0" stop-color="#ff6a5f"/><stop offset=".55" stop-color="#c8302b"/><stop offset="1" stop-color="#6e1411"/></linearGradient></defs><path d="M0-5H4V5H0Z" fill="#d99a55"/><path d="M3-6.5H17Q19-6.5 19-4.5V4.5Q19 6.5 17 6.5H3Z" fill="url(#rtR)" stroke="#4a0f0d"/><path d="M5-5H17" stroke="#fff" stroke-opacity=".4" stroke-width="1.2"/><path d="M19-3.5H25L29-12A13 13 0 1 1 29 12L25 3.5H19Z" fill="url(#rtM)" stroke="#4a565c"/><circle cx="36" cy="0" r="5.6" fill="#14171c" stroke="#3b454a"/><path d="M26-3V3" stroke="#fff" stroke-opacity=".5"/>';
 if(family==='bulk'||family==='maven')return '<path d="M0-12H13V-19H21L27-23H52L60-17H71V17H60L52 23H27L21 19H13V12H0Z" fill="url(#fb-rubber)" stroke="#101719"/><path d="M21-25V25M49-22V22M54-20V20M60-16V16M65-16V16" stroke="#607078" stroke-width="2"/><path d="M68-17V17" stroke="#b85749" stroke-width="2"/>';
 if(family==='mx')return '<path d="M0-10H15L23-19H37V19H23L15 10H0Z" fill="url(#fb-shell)" stroke="#34414a"/><rect x="37" y="-28" width="73" height="56" rx="5" fill="url(#fb-module)" stroke="#1a252a" stroke-width="2"/><path d="M42-25V25M102-24V24M48-19H96M48-12H96M48-5H96M48 2H96M48 9H96M48 16H96" stroke="#87989c" stroke-opacity=".56" stroke-width="2"/>'+'<rect x="33" y="-14" width="8" height="28" rx="2" fill="#e2552b" stroke="#7a2a14" stroke-width="1"/><rect x="41" y="-24" width="18" height="7" rx="2" fill="#8b9298" stroke="#3a4247"/>';
 const ribs=(c1,c2)=>[0,1,2].map(k=>'<rect x="'+(11+k*4.4)+'" y="-9.5" width="3.4" height="19" rx="1.7" fill="'+c1+'" stroke="'+c2+'" stroke-width=".7"/>').join('');
 if(type==='inj2'||type==='jpt2'){
  /* Bosch EV1 plug with 90-degree overmolded boot (ref photo): plug on top, boot elbows down, wire exits sideways. */
  return '<path d="M0 8H16V16H0Z" fill="#0d0f10"/><rect x="15" y="5.5" width="3.4" height="13" rx="1.7" fill="#0d0f10" stroke="#2c3033" stroke-width=".6"/>'+
   '<path d="M18 6H34Q42 6 42 -2H58Q58 18 36 18H18Z" fill="url(#fb-rubber)" stroke="#000" stroke-width="1"/><path d="M22 8.5H36Q46 8.5 51 2" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="2" stroke-linecap="round"/>'+
   '<rect x="32" y="-26" width="30" height="25" rx="2.5" fill="#15171a" stroke="#000" stroke-width="1.3"/>'+
   '<rect x="30.5" y="-30" width="33" height="4.5" rx="1" fill="#c9d0d4" stroke="#6c777d" stroke-width=".8"/><path d="M33-28.3H61" stroke="#fff" stroke-opacity=".75"/>'+
   '<rect x="42" y="-22" width="10" height="16" rx="1.5" fill="#0a0b0c" stroke="#2c3033" stroke-width=".8"/>';
 }
 if(type==='d510c'||type==='coil4'){
  /* GM 4-way coil plug (ref photo): grey latch, black lock arm, cream/white body with four slots, blue three-rib seal. */
  return '<path d="M0-5H11V5H0Z" fill="#1b1d20"/>'+ribs('#2f5fc4','#16306b')+
   '<rect x="25" y="-9" width="34" height="18" rx="2.5" fill="#f1efe8" stroke="#8c887a" stroke-width="1"/>'+
   [0,1,2,3].map(k=>'<rect x="'+(29+k*7)+'" y="-4" width="4.4" height="8" rx="1" fill="#2a2a28"/>').join('')+
   '<path d="M23-9V-12Q23-14 26-14H54L52-9Z" fill="#17191b" stroke="#000" stroke-width="1"/><path d="M40-14V-17H55V-14" fill="#17191b" stroke="#000" stroke-width="1"/>'+
   '<rect x="20" y="-11" width="8" height="22" rx="2" fill="#a2a7ab" stroke="#585e62" stroke-width=".9"/><rect x="22" y="3" width="4" height="6" rx="1" fill="none" stroke="#585e62" stroke-width=".7"/>';
 }
 if(/^crank3/.test(type||'')){
  /* GM crank 3-way plug (ref photo): tan body, purple 3-rib seal, tan lock bar across top. */
  return '<path d="M0-4H11V4H0Z" fill="#3a2a40"/>'+ribs('#8c3f9e','#4a1c57')+
   '<rect x="25" y="-9" width="34" height="18" rx="2.5" fill="#e9dcb4" stroke="#a79a6e" stroke-width="1"/>'+
   '<rect x="22" y="-13" width="30" height="6" rx="1.5" fill="#efe3bd" stroke="#a79a6e" stroke-width="1"/><path d="M26-13V-17H48V-13" fill="#efe3bd" stroke="#a79a6e" stroke-width="1"/>'+
   [0,1,2].map(k=>'<rect x="'+(31+k*8.6)+'" y="-3" width="5" height="7" rx="1" fill="#6f6542"/>').join('');
 }
 if(/^cam3/.test(type||'')){
  /* GM cam 3-way plug (ref photo): black body, purple seal, black latch, tan TPA tab. */
  return '<path d="M0-4H11V4H0Z" fill="#3a2a40"/>'+ribs('#8c3f9e','#4a1c57')+
   '<rect x="25" y="-9" width="34" height="18" rx="2.5" fill="#26292c" stroke="#000" stroke-width="1"/>'+
   '<path d="M22-9V-12Q22-14 25-14H52L56-9Z" fill="#1a1c1e" stroke="#000" stroke-width="1"/><rect x="48" y="-16" width="8" height="4" rx="1" fill="#e4d7a8" stroke="#8d8159" stroke-width=".7"/>'+
   [0,1,2].map(k=>'<rect x="'+(31+k*8.6)+'" y="-3" width="5" height="7" rx="1" fill="#0a0b0c" stroke="#555a5e" stroke-width=".6"/>').join('');
 }
 if(/^(map3|oilp3|crank3|cam3|tps3|sens3)/.test(type||'')){
  /* Metri-Pack style 3-way sealed plug: rounded body, three cavities in a row, TPA tab. Illustrative. */
  return '<path d="M0-6H9L14-10H22V10H14L9 6H0Z" fill="url(#fb-rubber)" stroke="#151c20"/>'+
   '<path d="M22-13H52Q58-13 58-8V8Q58 13 52 13H22Z" fill="#23272b" stroke="#050607" stroke-width="1.4"/><rect x="25" y="-11" width="28" height="4" rx="2" fill="#fff" opacity=".13"/>'+
   '<path d="M28-13V-19H44L46-13" fill="#2f3439" stroke="#050607" stroke-width="1.1"/><rect x="48" y="-17" width="7" height="4" rx="1" fill="#c36b49" stroke="#5d3025" stroke-width=".7"/>'+
   [0,1,2].map(k=>'<rect x="'+(31+k*8)+'" y="-3" width="5.5" height="8" rx="1.5" fill="#0b0c0d" stroke="#c9a24a" stroke-width=".8"/>').join('')+
   '<path d="M58-8V8" stroke="#050607" stroke-width="2"/>';
 }
 if(family==='sens'){
  const pins=td?.pins||[],n=Math.max(1,pins.length),cols=n<=2?n:n<=4?2:3,rows=Math.ceil(n/cols),pitch=11;
  const faceX=53,faceY=-rows*pitch/2-5,faceW=cols*pitch+10,faceH=rows*pitch+10;
  const cavities=pins.map((pin,i)=>{
   const x=faceX+5+(i%cols)*pitch+pitch/2,y=faceY+5+Math.floor(i/cols)*pitch+pitch/2;
   return '<circle cx="'+x+'" cy="'+y+'" r="3.1" fill="#101619" stroke="#c4a76e" stroke-width="1.1"/>'+(n<=4?'<circle cx="'+x+'" cy="'+y+'" r="1.1" fill="#d9c08c"/>':'');
  }).join('');
  const tpa=n>=3?'<path d="M25-21H45V-16H25Z" fill="#c36b49" stroke="#5d3025" stroke-width="1"/><path d="M27-19H43" stroke="#e9a17f"/>':'';
  const latch=n>=4?'<path d="M23-19V-27H39L44-22V-19" fill="#626f75" stroke="#20282c" stroke-width="1.5"/><path d="M29-27v-4h9v4" stroke="#9ba7a9" stroke-width="1.4"/>':'<path d="M26-17V-24H43L48-17" fill="#68767b" stroke="#222c30" stroke-width="1.4"/>';
  const ribs=Array.from({length:4},(_,i)=>'<path d="M'+(13+i*7)+' -13v26" stroke="#1c2529" stroke-width="1.6"/><path d="M'+(14+i*7)+' -13v26" stroke="#758187" stroke-width=".7"/>').join('');
  return '<path d="M0-6H9L16-13H24V13H16L9 6H0Z" fill="url(#fb-rubber)" stroke="#151c20"/>'+
   '<path d="M17-16H49L56-10V10L49 16H17Z" fill="url(#fb-shell)" stroke="#26343a" stroke-width="1.5"/>'+
   '<path d="M22-13H46L51-8V8L46 13H22Z" fill="#414d53" stroke="#202b30"/>'+ribs+
   '<rect x="'+(faceX-2)+'" y="'+(faceY-2)+'" width="'+(faceW+4)+'" height="'+(faceH+4)+'" rx="3" fill="#252e33" stroke="#9aa5a7" stroke-width="1.2"/>'+
   '<rect x="'+faceX+'" y="'+faceY+'" width="'+faceW+'" height="'+faceH+'" rx="2" fill="#141b1f" stroke="#0c1114"/>'+cavities+
   latch+tpa+
   '<path d="M18 15H49" stroke="#aeb9b9" stroke-width="1.3"/><path d="M19-16v32" stroke="#101719" stroke-width="2"/>';
 }
 if(family==='mol'){
  const n=td?.pins?.length||32,cols=8,rows=Math.ceil(n/cols),pitch=5.6,w=cols*pitch+8,h=rows*pitch+8;
  const cav=Array.from({length:n},(_,i)=>'<circle cx="'+(33+(i%cols)*pitch)+'" cy="'+(-h/2+4+Math.floor(i/cols)*pitch)+'" r="1.55" fill="#101619" stroke="#a6b2b5" stroke-width=".55"/>').join('');
  return '<path d="M0-8H12L19-16H27V16H19L12 8H0Z" fill="url(#fb-rubber)" stroke="#151c20"/><rect x="20" y="'+(-h/2-5)+'" width="'+(w+12)+'" height="'+(h+10)+'" rx="5" fill="url(#fb-module)" stroke="#1c272b" stroke-width="1.7"/><rect x="29" y="'+(-h/2)+'" width="'+w+'" height="'+h+'" rx="3" fill="#182126" stroke="#98a5a8"/>'+cav+'<path d="M23 '+(-h/2-7)+'h12v-4h24v4h12" fill="none" stroke="#b4a16d" stroke-width="2"/><path d="M24 '+(h/2+7)+'H'+(w+25)+'" stroke="#7b898d" stroke-width="2"/>';
 }
 if(family==='pwr')return '<rect x="0" y="-17" width="62" height="34" rx="4" fill="url(#fb-module)" stroke="#25333a"/><path d="M14-5H50M14 0H50M14 5H50" stroke="#b59a68" stroke-width="2"/><rect x="53" y="-13" width="9" height="26" rx="2" fill="#7f3734"/>';
 if(family==='dt'||family==='dtm'||family==='dtp'){
  const sc=family==='dtm'?.82:family==='dtp'?1.12:1,sy=family==='dtp'?1.3:1;
  const g='<defs><linearGradient id="dtG" x2="0" y2="1"><stop offset="0" stop-color="#b9c0c4"/><stop offset=".45" stop-color="#8e979d"/><stop offset="1" stop-color="#5d666c"/></linearGradient><linearGradient id="dtB" x2="0" y2="1"><stop offset="0" stop-color="#3b3f44"/><stop offset=".5" stop-color="#16181b"/><stop offset="1" stop-color="#050607"/></linearGradient></defs>';
  const latch=family==='dtm'?'<path d="M30-15V-19H52V-15" fill="#9aa3a8" stroke="#3a4247" stroke-width="1.2"/><rect x="36" y="-22" width="10" height="4" rx="1" fill="#d2d8db" stroke="#3a4247" stroke-width=".6"/>':family==='dtp'?'<path d="M28-15V-20L33-24H54L58-20V-12M28 15V20L33 24H54L58 20V12" fill="none" stroke="#7d878d" stroke-width="3.2" stroke-linejoin="round"/>':'<path d="M28-15V-20L33-24H54L58-20V-12" fill="none" stroke="#7d878d" stroke-width="3.2" stroke-linejoin="round"/><path d="M33-24H54" stroke="#d2d8db" stroke-width="1.2"/>';
  return '<g transform="scale('+sc+' '+sc*sy+')">'+g+
  '<ellipse cx="36" cy="17" rx="32" ry="3" fill="#000" opacity=".13"/>'+
  '<path d="M0-7H10C16-7 20-12 26-12V12C20 12 16 7 10 7H0Z" fill="url(#dtB)" stroke="#000"/><path d="M3-5H12C16-5 20-9 24-9.5" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="1.6" stroke-linecap="round"/><path d="M13-6.4V6.4M16.5-8V8M20-9.6V9.6" stroke="#000" stroke-opacity=".4" stroke-width="1"/>'+
  '<path d="M24-15H46L50-12H64V12H50L46 15H24Z" fill="url(#dtG)" stroke="#3a4247"/><path d="M26-13H45M26 13H45" stroke="#fff" stroke-opacity=".45"/><rect x="50" y="-9" width="14" height="18" rx="2" fill="#a3acb1" stroke="#3a4247" stroke-opacity=".7"/>'+
  latch+
  '<rect x="52" y="-5" width="3" height="10" fill="#d9532a" stroke="#6b230f" stroke-width=".6"/>'+
  '<path d="M64-6V6" stroke="#2a2f33" stroke-width="2"/></g>';
 }
 return '<path d="M0-8H10L15-13H42L51-8V8L42 13H15L10 8H0Z" fill="url(#fb-shell)" stroke="#45555e"/><path d="M17-11V11M40-12V12M22-5H36M22 5H36" stroke="#637881"/><path d="M51-6V6" stroke="#34454c" stroke-width="3"/>';
}
function projectFor(yaw,pitch,center){
 return (p,z=0)=>{
  const x=p.x-center.x,y=p.y-center.y;
  const u=x*Math.cos(yaw)+z*Math.sin(yaw),v=z*Math.cos(yaw)-x*Math.sin(yaw);
  return point(center.x+u,center.y+y*Math.cos(pitch)-v*Math.sin(pitch));
 };
}
function bulkheadMockup(unplugged){
 const start=unplugged?366:328;
 const breakout=start+65;
 const fitting=family=>hardware(family).replaceAll('fb-','fb-demo-');
 function route(y,bank,label,color){
  return `<g transform="translate(0 ${y})">
   <text x="36" y="-37">MaxxECU ${bank==='A'?'C1 · 48-pin':'C2 · 32-pin'}</text>
   <text x="272" y="42" text-anchor="middle">BH-${bank} · HD30</text>
   <text x="583" y="-34" text-anchor="end">${label}</text>
   <path d="M147 0H238M${start} 0H${breakout}C${breakout+35} 0 477 -18 532 -18" fill="none" stroke="#1b2b33" stroke-width="13" stroke-linecap="round"/>
   <path d="M147 0H238M${start} 0H${breakout}C${breakout+35} 0 477 -18 532 -18" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round"/>
   <g transform="translate(148) scale(-1 .72)">${fitting('mx')}</g>
   <path d="M236-12H251V-18H276V18H251V12H236Z" fill="url(#fb-demo-shell)" stroke="#31464f" stroke-width="2"/>
   <path d="M268-20V20M280-17V17" stroke="#253a42" stroke-width="5"/>
   <g transform="translate(${start}) scale(-.66 .8)">${fitting('bulk')}</g>
   <g transform="translate(532 -18) scale(.72)">${fitting('dt')}</g>
  </g>`;
 }
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 604 277" role="img" aria-label="${unplugged?'Engine-side plug detached from the firewall':'Cabin loom connected to engine loom through the firewall'}">
 ${definitions().replaceAll('fb-','fb-demo-')}
 <rect width="604" height="277" fill="#edf2f3"/>
 <rect width="604" height="277" fill="url(#fb-demo-grid)"/>
 <path d="M272 0V277" stroke="#688088" stroke-width="8"/>
 <path d="M272 0V277" stroke="#9aafb4" stroke-width="2" stroke-dasharray="4 7"/>
 <g font-family="system-ui,sans-serif" font-weight="700" fill="#20343d" font-size="15">
  <text x="20" y="29">CABIN</text><text x="292" y="29">ENGINE BAY</text>
  ${route(103,'A','Main engine loom','#2dc4b0')}
  ${route(222,'B','Auxiliary loom','#d19b54')}
 </g>
 </svg>`;
}
root.WFFormArt={setRouteMode,point,xy,curve,definitions,angle,hardware,projectFor,bulkheadMockup};
})(window);
