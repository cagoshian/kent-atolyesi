// Project data holds only user decisions. Everything else is reconstructed
// from road geometry when the inspector is opened.
function readRoadTest(d,v){
 if(!v||typeof v!=='object')return;
 const pin=p=>({id:p.id,at:num(p.at,0,1,.5),step:p.step===-1?-1:1,lane:Math.round(num(p.lane,-2,5,0))});
 const rules=[];
 if(Array.isArray(v.rules))for(const r of v.rules.slice(0,30000)){
  if(!Number.isSafeInteger(r?.a?.id)||!Number.isSafeInteger(r?.b?.id))continue;
  const m={a:pin(r.a),b:pin(r.b),ring:Number.isSafeInteger(r.ring)?r.ring:0};
  if(typeof r.on==='boolean')m.on=r.on;
  if(Array.isArray(r.shift)&&r.shift.length===2&&r.shift.every(Number.isFinite))m.shift=r.shift.map(x=>clamp(x,-8,8));
  if(m.shift||m.on!=null)rules.push(m)
 }
 d.simulation={rules,...(v.region?{region:sim.regionSettings(v.region)}:{}),driving:v.driving==='aggressive'?'aggressive':'normal',...(Array.isArray(v.flows)?{flows:sim.readFlows(v.flows)}:{}),stud:num(v.stud,0,10000,0),hatch:v.hatch===true,crosswalkSlow:v.crosswalkSlow!==false}
}
function remapRoadTest(d,fn){
 for(const v of d.simulation?.flows||[])for(const ref of v.arms){fn(ref);ref.at=clamp(ref.at,0,1)}
 for(const rule of d.simulation?.rules||[])for(const ref of [rule.a,rule.b]){fn(ref);ref.at=clamp(ref.at,0,1)}
}
const sim=(()=>{
 const TAU=2*Math.PI,track=$('track'),carCanvas=$('vehicle'),left=$('simLeft'),right=$('simRight'),player=$('simPlayer');
 const ctx=track.getContext('2d'),car=carCanvas.getContext('2d');
 const live=()=>doc.simulation||{rules:[],stud:0,hatch:false};
 const lw=g=>g.o.k==='road'?g.o.lw:g.o.w/(g.o.dir?1:2);
 const count=(g,d)=>g.o.k==='road'?lanes(g.o,d):g.o.dir&&d!==g.o.dir?0:1;
 const median=arr=>arr.length?arr.slice().sort((a,b)=>a-b)[Math.floor((arr.length-1)/2)]:3;
 const short=g=>g.o.name||('Yol '+g.o.id);
 const compass=d=>['Doğu','Güneydoğu','Güney','Güneybatı','Batı','Kuzeybatı','Kuzey','Kuzeydoğu'][(Math.round(Math.atan2(d[1],d[0])*4/Math.PI)+8)%8];
 const ord=d=>(Math.atan2(d[0],-d[1])+TAU)%TAU;
 const polar=(c,r,a)=>[c[0]+r*Math.cos(a),c[1]+r*Math.sin(a)];
 const vec=(a,b)=>unit(delta(b,a)),rad=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]);
 const title={round:'Dönel kavşak',fork:'Y ayrımı',cross:'Kavşak',tee:'T kavşağı',seam:'Yol birleşimi',taper:'Şerit geçişi',uturn:'Refüj açıklığı'};
 const motionNames={through:'Düz',right:'Sağ',left:'Sol',uturn:'U dönüşü',fork:'Ayrım',merge:'Birleşme'};
 const diagName={gap:'Yakın uçlar',end:'Açık uç',stuck:'Çıkış yok',off:'Asfalt dışı',median:'Refüj',island:'Ada',hatch:'Tarama',narrow:'Dar kesit',lost:'Eşleşmeyen kural',short:'Kısa kol',shape:'Asfalt dolgu',ring:'Göbek',curve:'Keskin dönüş',entry:'Giriş yok'};
 let compiledRoads=null,nodes=[],connections=[],pieces=[],issues=[],orphans=[],blocks=[],widths=[],n=null,m=null,overview=true,listMode='nodes',warning=null;
 let held=null,savedView=null,dpr=1,w=0,h=0,showOther=true,showBody=false;
 let tick=0,playing=false,rate=1,raf=0,prev=0,carry=0,maskCache=[];
 const last=arr=>arr[arr.length-1];
 /*fleet*/
 function issue(k,label,p,node=null,move=null,g=null){issues.push({k,label,p,node,move,g})}
 function carUnits(node){
  const factor=doc.scale?(doc.unit==='m'?doc.scale:live().stud>0?doc.scale/live().stud:0):0;
  const px=factor||mapScale();
  return {px,len:4.25/px,wid:1.78/px,estimate:!factor}
 }
 // Detect ports on the real, bent road centerline. The sign on a port
 // always points away from the junction, regardless of the road's A/B order.
 function newNode(p,type,props={}){
  const j={p,type,arms:[],ins:[],outs:[],moves:[],...props};nodes.push(j);return j
 }
 function addArm(j,g,s,step){
  s=clamp(s,0,g.L);
  if(j.arms.some(a=>a.g===g&&a.step===step&&Math.abs(s-a.s)<lw(g)*.35))return;
  const free=step>0?g.L-s:s;
  if(free<Math.max(.0002,lw(g)*.035))return;
  const u=at(g,s),v=at(g,s+step*Math.min(free,lw(g)*.58)),d=vec(u,v);
  j.arms.push({j,g,s,step,base:u,dir:d,free,ins:[],outs:[]})
 }
 function ringPorts(o){
  const way=ringWays.get(o.id),node=newNode(way.c,'round',{ring:o,r:way.R});
  for(const g of roads)for(const {s,step} of ringContacts(way,g))addArm(node,g,s,step)
 }
 function discover(){
  nodes=[];issues=[];pieces=[];orphans=[];maskCache=[];
  widths=roads.map(lw);if(!widths.length)widths=[3.5];
  for(const o of doc.items)if(o.k==='circle'&&o.ring>0)ringPorts(o);
  const rings=nodes.slice();
  const within=(g,s)=>g.o.level===0&&rings.some(j=>dist(j.p,at(g,s))<j.r*1.002);
  for(const f of forks){
   const node=newNode(f.P,'fork',{fork:f});
   addArm(node,f.trunk,endS(f.trunk,f.end),f.end?-1:1);
   for(const a of f.arms)addArm(node,a.g,endS(a.g,a.e),a.e?-1:1)
  }
  const sets=[];
  for(const u of roadLinks){
   if(u.fork||within(u.a,u.s)||within(u.b,u.t))continue;
   const refs=[{g:u.a,s:u.s},{g:u.b,s:u.t}],p=mix(at(u.a,u.s),at(u.b,u.t),.5);
   let merged={refs,p};
   for(let i=sets.length-1;i>=0;i--){
    const t=sets[i];
    if(!t.refs.some(a=>refs.some(b=>{
     if(a.g!==b.g||Math.abs(a.s-b.s)>=lw(a.g)*.42+.008)return false;
     // Distinct ends of a tiny connector still carry a direction.
     // groupNodes handles its interior after linking the two arms.
     const pins=a.g.o.pins,from=pins?.[endAt(a.g,a.s)]?.n,to=pins?.[endAt(a.g,b.s)]?.n;
     return !(from&&to&&from!==to)
    })))continue;
    sets.splice(i,1);merged.refs.push(...t.refs)
   }
   sets.push(merged)
  }
  for(const s of sets){
   const reps=new Map();
   for(const a of s.refs){
    const prev=reps.get(a.g);
    if(!prev||Math.min(a.s,a.g.L-a.s)<Math.min(prev.s,a.g.L-prev.s))reps.set(a.g,a)
   }
   const vals=[...reps.values()],p=[0,1].map(i=>vals.reduce((v,a)=>v+at(a.g,a.s)[i],0)/vals.length);
   const j=newNode(p,'cross');
   for(const {g,s} of vals)for(const d of [-1,1])addArm(j,g,s,d);
   if(j.arms.length===3)j.type='tee';
   else if(j.arms.length===2){
    j.tap=taperSet.find(t=>t.rec&&reps.has(t.wide)&&reps.has(t.narrow)&&Math.abs(endS(t.wide,t.ea)-reps.get(t.wide).s)<.1);
    j.type=j.tap?'taper':'seam'
   }
  }
  for(const g of roads)if(g.isle&&separate(g.o)){
   const gaps=[...(g.o.pockets||[]).filter(t=>t.uturn).map(t=>({s:t.at*g.L+t.flow*(t.gap||2.5*lw(g))*.5,t})),...(g.o.medCuts||[]).map(t=>({s:t.at*g.L}))];
   for(const {s,t} of gaps){
    if(s<=0||s>=g.L||within(g,s)||nodes.some(j=>j.arms.some(a=>a.g===g&&Math.abs(a.s-s)<lw(g)*1.5)))continue;
    const j=newNode(at(g,s),'uturn',{pocket:t});for(const d of [-1,1])addArm(j,g,s,d)
   }
  }
  groupNodes();
  nodes=nodes.filter(j=>j.type==='round'||j.arms.length>=2);
  nodes.sort((a,b)=>a.p[1]-b.p[1]||a.p[0]-b.p[0]);
  const ports=new Map(roads.map(g=>[g,[]]));
  for(const j of nodes)for(const a of j.arms)ports.get(a.g).push(a);
  for(const j of nodes){
   j.id=nodes.indexOf(j)+1;j.lw=median(j.arms.map(a=>lw(a.g)));j.size=carUnits(j);
   j.levels=[...new Set(j.arms.map(a=>a.g.o.level))];
   j.name=j.cluster?'Birleşik kavşak · '+j.cluster:j.ring?.name||title[j.type];j.label=[...new Set(j.arms.map(a=>short(a.g)))].join(' · ');
   j.arms.sort((a,b)=>ord(a.dir)-ord(b.dir));
   for(const [idx,a] of j.arms.entries()){
    a.idx=idx;a.label=compass(a.dir);
    const matches=j.arms.filter(b=>compass(b.dir)===a.label);
    if(matches.length>1)a.label+=' '+(matches.indexOf(a)+1);
    for(const b of ports.get(a.g))if(b.j!==j){
     const gap=(b.s-a.s)*a.step;
     if(gap>.001&&gap<=a.free){a.free=gap;a.near=b}
    }
    prepareLanes(j,a);
   }
   if(!j.ins.length||!j.outs.length||j.arms.length<2)issue('short',j.name+' · Giriş veya çıkış kolu eksik',j.p,j)
  }
  roadAudit(ports)
 }
 function roadAudit(ports){
  // Weak road components are a connectivity diagnostic, not a guarantee
  // of reachability with turn rules.
  const parents=new Map(roads.map(g=>[g,g]));
  function root(a){while(parents.get(a)!==a){parents.set(a,parents.get(parents.get(a)));a=parents.get(a)}return a}
  for(const j of nodes)if(j.arms.length)for(const a of j.arms)parents.set(root(a.g),root(j.arms[0].g));
  for(const j of nodes)if(j.internal)for(const g of j.internal)parents.set(root(g),root(j.arms[0].g));
  const groups=new Map();
  for(const g of roads){const a=root(g);if(!groups.has(a))groups.set(a,[]);groups.get(a).push(g)}
  pieces=[...groups.values()].sort((a,b)=>b.length-a.length);
  for(const g of roads)for(const e of [0,1]){
   const s=endS(g,e),p=at(g,s),pad=lw(g);
   if(g.driveways?.some(r=>r.terminal&&r.end===e)||g.innerEnds?.has(e)||ports.get(g).some(a=>Math.abs(a.s-s)<pad*.15)||!g.o.level&&nodes.some(j=>j.ring&&dist(j.p,p)<=j.r*1.04))continue;
   let near=null,delta=Infinity;
   for(const h of roads){
    if(h===g||h.o.level!==g.o.level)continue;
    const q=transitionProject(h,p),gap=q.dist-roadRadius(h,q.s);
    if(gap<delta){delta=gap;near=h}
   }
   const apron=doc.items.some(o=>o.k==='apron'&&o.kind==='asphalt'&&o.level===g.o.level&&inside(p,o.p));
   const msg=short(g)+' · '+(e?'B':'A')+' ucu';
   if(apron)issue('shape',msg+' dolguya değiyor, bağlantı yok',p,null,null,g);
   else if(near&&delta<pad*1.65)issue('gap',msg+' · '+short(near)+' yakında',p,null,null,g);
   else if(Math.min(p[0],p[1],doc.W-p[0],doc.H-p[1])>pad*.3)issue('end',msg,p,null,null,g)
  }
 }
 function lanePoint(l,s){
  const g=l.arm.g,d=l.d;
  if(l.pocket)return at(g,s,pocketCenter(g,l.pocket,s));
  if(g.o.k==='dirt')return at(g,s,g.o.dir?0:d*g.o.w*.25);
  return at(g,s,g.singleTrack?0:parkLane(l,s))
 }
 function prepareLanes(j,a){
  const {g,s,step,free}=a,wide=lw(g),closest=a.near?free*.8:free;
  const span=Math.max(...j.arms.map(b=>width(b.g.o)*.5));
  let reach=j.ring?wide*.84:j.fork?wide*1.05:j.tap&&g===j.tap.wide?j.tap.len+wide*.18:Math.max(span+wide*.76,wide*1.75);
  if(j.type==='uturn')reach=Math.max(reach,j.pocket?.gap*.5+wide*.4||0);
  reach=turnSpace(j,a,reach);
  // A straight, single-lane seam needs only a small exit port. Leave
  // the rest of the widened connector available for the next turn.
  if(quick()&&j.type==='seam'&&continuousJoint(j)&&a.near&&a.step===g.o.dir&&g.edgePad&&count(g,a.step)===1&&
     j.arms.every(t=>t.g.o.dir&&!t.g.o.pockets?.length)&&dot(j.arms[0].dir,j.arms[1].dir)<-.97)reach=Math.min(reach,wide*.66);
  a.reach=Math.min(closest*(a.near?.60:.64),reach);a.far=Math.min(closest,a.reach+wide*4.2);
  if(free<j.size.len*.82)issue('short',a.label+' kolunda deneme alanı kısa',a.base,j);
  function lane(incoming,i,pocket=null){
   const d=(incoming?-1:1)*step;
   const l={arm:a,g,i,d,pocket,incoming,ref:{id:g.o.id,at:s/g.L,step,lane:i}};
   let near=a.reach,far=a.far;
   if(pocket){
    const r=pocketSpan(g,pocket),ep=(r.end-s)*step;
    near=Math.max(ep+wide*.18,Math.min(near,(r.full-s)*step-wide*.3));
    far=Math.min((r.full-s)*step,Math.max(far,near+wide*1.7),closest);
    if(near<=0||far-near<wide*.35)return
   }
   l.s=s+step*near;
   l.station=s+step*Math.max(near,far-Math.min(j.size.len*.56,(far-near)*.58));
   l.p=lanePoint(l,l.s);
   const h=step*Math.min(wide*.06,near*.24,(free-near)*.9);
   const ab=vec(lanePoint(l,l.s-h),lanePoint(l,l.s+h));
   l.v=incoming?ab.map(x=>-x):ab;
   l.name=a.label+' · '+(pocket?(pocket.uturn?'U cebi':i===-1?'Sol cep':'Sağ cep'):'Ş'+(i+1));
   l.key=(incoming?'G':'Ç')+((incoming?j.ins:j.outs).length+1);
   (incoming?a.ins:a.outs).push(l);(incoming?j.ins:j.outs).push(l)
  }
  for(const incoming of [true,false]){
   const d=step*(incoming?-1:1);
   for(let i=0;i<count(g,d);i++)lane(incoming,i)
  }
  for(const t of g.o.pockets||[]){
   if(isBay(t)||t.flow!==-step)continue;
   const diff=(t.at*g.L-s)*step;
   if(diff>=-.3*wide&&diff<Math.min(free,reach+wide*1.35)){
    const id=t.side<0?-1:-2;
    if(!a.ins.some(l=>l.i===id))lane(true,id,t)
   }
  }
 }

 // Compile the same pavement and island outlines used in the SVG into
 // local occupancy tiles. No screenshot or colour read from the background.
 function surfaces(){
  blocks=[];
  const holder=document.createElementNS('http://www.w3.org/2000/svg','svg');
  function paths(svg,level,kind,filter){
   holder.innerHTML=svg;
   for(const el of holder.querySelectorAll('path,circle')){
    if(el.closest('[data-dirt-ink]')||filter&&!filter(el))continue;
    const get=k=>+el.getAttribute(k);
    let d;
    if(el.localName==='circle'){d=new Path2D();d.arc(get('cx'),get('cy'),get('r'),0,TAU)}
    else d=new Path2D(el.getAttribute('d')||'');
    const fill=el.getAttribute('fill')!=='none';
    if(fill||get('stroke-width'))blocks.push({d,level,kind,fill,stroke:get('stroke-width')})
   }
  }
  const isAsphalt=el=>el.getAttribute('fill')===pavement;
  for(const [name,svg] of drawingLayers()){
   const level=['Tünel','Zemin','Köprü'].indexOf(name.split(' · ')[0])-1;
   if(name.endsWith(' · Yol kaplaması'))paths(svg,level,1);
   if(name.endsWith(' · Yuvarlatılmış köşeler'))paths(svg,level,1,isAsphalt);
   if(name==='Kavşak adaları')paths(svg,0,1,isAsphalt)
  }
  // The driveway is part of the surface at a short terminal. Otherwise
  // even a legal turn can fail when the front bumper passes the road tip.
  const px=mapScale();
  for(const g of roads)for(const r of g.driveways||[]){
   if(!r.terminal)continue;
   const d=endDir(g,r.end),n=r.n;
   const a=along(r.edge,d,-.55/px),b=along(r.gate,n,2.35/px);
   const offset=(p,u,s)=>along(p,[-u[1],u[0]],s);
   const w=Math.min(width(g.o),6.4/px)*.5,h=gateWidth(r,px)*.5/px;
   const pts=[offset(a,d,-w),offset(a,d,w),offset(b,n,h),offset(b,n,-h)];
   blocks.push({d:new Path2D(polygon(pts)),level:0,kind:1,fill:true,stroke:0})
  }
  for(const g of isles){
   const loose=g.o.k==='median',kind=loose?g.o.kind:g.o.median;
   if(kind==='paint'&&live().hatch)continue;
   for(const [s,t] of g.isle.runs)paths(renderMedianRun(g,s,t)[0],loose?(g.o.level||0):g.o.level,kind==='paint'?4:2)
  }
  for(const f of forks)if(f.link&&!(f.trunk.o.median==='paint'&&live().hatch))paths(f.link.shell,f.trunk.o.level,2);
  for(const o of doc.items){
   if(o.filled&&!(o.kind==='paint'&&live().hatch))paths(filledMedianArt(o),0,o.kind==='paint'?4:2);
   if(o.k==='circle'&&!(o.kind==='paint'&&live().hatch))paths(hubIsland(o),0,3);
   if(o.k==='apron'&&o.kind!=='asphalt'&&!(o.kind==='hatch'&&live().hatch)){
    const d=new Path2D(roundedArea(o.p,o.radius));
    blocks.push({d,level:o.level,kind:o.kind==='hatch'?4:3,fill:true,stroke:o.curb==='none'?0:o.rim})
   }
  }
 }
 const maskCanvas=document.createElement('canvas'),pen=maskCanvas.getContext('2d',{willReadFrequently:true});
 function getMask(j){
  const old=maskCache.find(x=>x.j===j);if(old)return old;
  let range=j.lw*8;
  for(const a of j.arms)range=Math.max(range,dist(j.p,a.base)+a.far+width(a.g.o)+j.lw*2);
  const side=clamp(Math.ceil(2*range*19/j.lw),200,1160),scale=side/(2*range);
  maskCanvas.width=maskCanvas.height=side;
  pen.setTransform(scale,0,0,scale,side/2-scale*j.p[0],side/2-scale*j.p[1]);
  const colors=['','#00ff00','#ff0000','#0000ff','#ff00ff'];
  for(const b of blocks){
   if(!j.levels.includes(b.level))continue;
   pen.fillStyle=pen.strokeStyle=colors[b.kind];
   if(b.fill)pen.fill(b.d);
   if(b.stroke){pen.lineJoin='round';pen.lineWidth=b.stroke;pen.stroke(b.d)}
  }
  const img=pen.getImageData(0,0,side,side).data,field=new Uint8Array(side*side);
  for(let i=0,u=0;i<field.length;i++,u+=4){
   field[i]=img[u+3]<70?0:img[u+2]>115?(img[u]>115?4:3):img[u]>115?2:1
  }
  function test(x,y){
   const a=Math.floor((x-j.p[0])*scale+side*.5),b=Math.floor((y-j.p[1])*scale+side*.5);
   return a<0||b<0||a>=side||b>=side?0:field[b*side+a]
  }
  const result={j,test,scale};maskCache.unshift(result);if(maskCache.length>3)maskCache.pop();return result
 }
 function posAt(route,d){
  const {pts,lens,L}=route;d=clamp(d,0,L);let i=0,k=pts.length-1;
  while(i+1<k){const h=(i+k)>>1;if(lens[h]<=d)i=h;else k=h}
  return mix(pts[i],pts[k],clamp((d-lens[i])/(lens[k]-lens[i]||1),0,1))
 }
 function makePath(points){
  const pts=[],lens=[];let L=0;
  for(const p of points){
   if(pts.length){const l=dist(last(pts),p);if(l<1e-7)continue;L+=l}
   pts.push(p);lens.push(L)
  }
  if(pts.length<2){pts.push([pts[0][0]+.0001,pts[0][1]]);lens.push(.0001);L=.0001}
  return {pts,lens,L}
 }
 function pose(route,s,l){
  s=clamp(s,0,route.L);
  const p=posAt(route,s),q=posAt(route,s-l*.16),r=posAt(route,s+l*.16);
  return {p,v:vec(q,r)}
 }
 function cubic(a,b,u,v,h,k,N=26){
  const p=along(a,u,h),q=along(b,v,-k),arr=[];
  for(let i=0;i<=N;i++){
   const t=i/N,r=1-t;arr.push([0,1].map(i=>r*r*r*a[i]+3*r*r*t*p[i]+3*t*t*r*q[i]+t*t*t*b[i]))
  }
  return arr
 }
 function straightCurve(x,gain){
  const {j,a,b}=x,p=a.p,q=b.p,d=dist(p,q);
  if(x.turn==='uturn'){
   const limit=Math.max(j.lw,Math.abs(dot(delta(j.p,p),a.v))),h=limit*gain;
   return cubic(p,q,a.v,b.v,h,h,45)
  }
  let h=d*gain,k=h;
  const sin=cross2(a.v,b.v);
  if(Math.abs(sin)>.23){
   const t=cross2(delta(q,p),b.v)/sin,u=cross2(a.v,delta(q,p))/sin;
   if(t>0&&u>0){h=clamp(t*.99*gain*1.32,.11*d,.9*d);k=clamp(u*.99*gain*1.32,.11*d,.9*d)}
  }
  return cubic(p,q,a.v,b.v,h,k)
 }
 function ringCurve(x,fraction,lead){
  const {j,a,b}=x,c=j.p,O=j.r,inner=O-Math.min(j.ring.ring,O*.95);
  const R=inner+(O-inner)*fraction;
  const start=rad(c,a.p),end=rad(c,b.p),sweep=(start-end+TAU)%TAU;
  const cut=Math.min(sweep*.48,lead);
  const l=start-cut,r=start-sweep+cut;
  const p=polar(c,R,l),q=polar(c,R,r),tangent=t=>[Math.sin(t),-Math.cos(t)];
  const i=dist(a.p,p),o=dist(q,b.p);
  const pts=cubic(a.p,p,a.v,tangent(l),i*.46,i*.41);
  const N=Math.max(2,Math.ceil((l-r)*R/(j.lw*.1)));
  for(let v=1;v<N&&v<480;v++)pts.push(polar(c,R,l+(r-l)*v/Math.min(N,480)));
  return pts.concat(cubic(q,b.p,tangent(r),b.v,o*.41,o*.46))
 }
 function leg(l,from,to){
  const arr=[],steps=clamp(Math.ceil(Math.abs(to-from)/lw(l.g)*8),3,120);
  for(let i=0;i<=steps;i++)arr.push(lanePoint(l,from+(to-from)*i/steps));
  return arr
 }
 function viaSeam(x){
  // Interpolate the two real lane traces at the shared cross-section.
  const {a,b,j}=x;
  function endOffset(l,other,s){
   const g=l.g,d=l.d;
   if(j.fork&&g!==j.fork.trunk){
    const arm=j.fork.arms.find(t=>t.g===g);
    if(arm){
     const edge=lanePoint(other,other.arm.s);
     return dot(delta(edge,at(g,s)),unit(frame(g,s).n))
    }
   }
   if(g===j.tap?.wide){
    const edge=lanePoint(other,other.arm.s);
    return dot(delta(edge,at(g,s)),unit(frame(g,s).n))
   }
   return dot(delta(lanePoint(l,s),at(g,s)),unit(frame(g,s).n))
  }
  function trace(l,other){
   const g=l.g,side=l.arm.s,off=endOffset(l,other,side),res=[];
   const start=dot(delta(l.p,at(g,l.s)),unit(frame(g,l.s).n));
   for(let i=0;i<=40;i++){
    const u=i/40,s=l.s+(side-l.s)*u;
    const t=g===j.tap?.wide||j.type==='fork'&&g!==j.fork.trunk;
    if(t){
     const v=easeRoad(u),center=start*(1-v)+off*v;
     res.push(at(g,s,center))
    }else res.push(lanePoint(l,s))
   }
   return res
  }
  return trace(a,b).concat(trace(b,a).reverse())
 }
 function shiftPath(j,mid,shift){
  if(!shift)return mid;
  return mid.map((p,i)=>{
   const t=i/(mid.length-1),f=16*t*t*(1-t)*(1-t);
   return along(p,shift,j.lw*f)
  })
 }
 function footprint(j,path,mask){
  const {len,wid}=j.size;
  const n=clamp(Math.ceil(path.L/Math.min(wid*.19,j.lw*.12)),10,840);
  let prev=null;
  for(let i=0;i<=n;i++){
   const s=path.L*i/n,{p,v}=pose(path,s,len);
   if(prev&&dot(v,prev)<.54)return {kind:'curve',p,s};
   prev=v;
   for(const y of [-.49,.49,0,-.245,.245]){
    const x0=p[0]-v[1]*wid*y,y0=p[1]+v[0]*wid*y;
    for(let k=-5;k<=5;k++){
     const a=x0+v[0]*k*len*.098,b=y0+v[1]*k*len*.098;
     const q=mask.test(a,b);
     if(q!==1)return {kind:['off',null,'median','island','hatch'][q],p:[a,b],s}
    }
   }
  }
  return null
 }
 function curves(x){
  const {j,a,b}=x;
  const list=[];
  if(j.ring){
   const sweep=(rad(j.p,a.p)-rad(j.p,b.p)+TAU)%TAU;
   if(sweep<1.66)list.push(straightCurve(x,.52));
   const f=a.i===0&&a.arm.ins.length>1?.39:.6;
   const runs=[[f,.65],[.52,.82],[.47,.52],[.64,.46],[.35,.87],[.5,1.03],[.7,.73]];
   for(const [r,t] of runs)list.push(ringCurve(x,r,t));
   // Longer ports let the outer lane use a fillet. Keep tangential entries
   // for the inner lanes by following their own lane up to the circular part.
   const shorten=l=>{
    const h=lw(l.g)*.05,s=l.arm.s+l.arm.step*Math.min(l.arm.reach,lw(l.g)*.84);
    const v=vec(lanePoint(l,s-l.d*h),lanePoint(l,s+l.d*h));
    return {...l,s,v,p:lanePoint(l,s)}
   };
   const A=shorten(a),B=shorten(b),inlet=leg(a,a.s,A.s),outlet=leg(b,B.s,b.s);
   if(Math.abs(a.s-A.s)+Math.abs(b.s-B.s)>j.lw*.08){
    for(const [r,t] of runs)list.push(inlet.concat(ringCurve({...x,a:A,b:B},r,t),outlet))
   }
  }else{
   if(j.cluster)for(const h of [.25,.39,.52]){const path=viaConnector(x,h);if(path)list.push(path)}
   if(j.fork||j.tap)list.push(viaSeam(x));
   const gains=x.turn==='uturn'?[1.38,1.15,1.6,1.85]:[.47,.34,.62,.25,.78];
   for(const g of gains)list.push(straightCurve(x,g))
  }
  return list
 }
 function tryRoute(x,shift=x.rule?.shift){
  const {j,a,b}=x,mask=getMask(j),start=leg(a,a.station,a.s),end=leg(b,b.s,b.station);
  const opts=curves(x);
  const chosen=fitTurn(x,opts,start,end,mask);
  if(shift){
   const pts=shiftPath(j,chosen.mid.pts,shift),way=makePath(start.concat(pts,end));
   return {mid:makePath(pts),way,bad:footprint(j,way,mask),base:chosen.mid}
  }
  return {...chosen,base:chosen.mid}
 }
 function turnOf(j,a,b){
  if(a.arm===b.arm)return 'uturn';
  if(j.fork)return a.g===j.fork.trunk?'fork':'merge';
  const opposite=a.g.o.dual&&a.g.o.dual===b.g.o.dual&&a.d!==b.d;
  if((j.ring||opposite)&&dot(a.v,b.v)<-.78)return 'uturn';
  const d=Math.atan2(cross2(a.v,b.v),dot(a.v,b.v));
  return Math.abs(d)<.64?'through':d>0?'right':'left'
 }
 function pinnedLane(x){
  // A lane pick adds a preferred movement, never an exemption from signs.
  if(x.turn==='uturn'||x.a.pocket||axisOf(x.a.g.o)===axisOf(x.b.g.o))return false;
  for(const [branch,main] of [[x.a,x.b],[x.b,x.a]]){
   const k=endAt(branch.g,branch.arm.s),p=branch.g.o.pins?.[k];
   if(p?.host===axisOf(main.g.o)&&main.d===p.d&&(p.i<0||p.i===main.i))return true
  }
  return false
 }
 function suggest(x){
  const {j,a,b,turn}=x;
  const first=a.i===0,outer=a.i===count(a.g,a.d)-1;
  if(turn==='uturn'){
   if(j.ring||a.arm!==b.arm)return a.arm!==b.arm&&first&&b.i===0;
   return !!a.pocket?.uturn&&b.i===0
  }
  if(a.pocket)return !a.pocket.uturn&&turn===(a.i===-1?'left':'right')&&b.i===(a.i===-1?0:count(b.g,b.d)-1);
  if(j.fork){
   const stem=a.g===j.fork.trunk?a:b,twig=a===stem?b:a;
   const pa=lanePoint(stem,stem.arm.s),pb=lanePoint(twig,twig.arm.s);
   return dist(pa,pb)<j.lw*.71
  }
  if(j.arms.length>2){
   if(turn==='left')return first&&b.i===0&&!a.arm.ins.some(l=>l.i===-1&&!l.pocket.uturn);
   if(turn==='right')return outer&&b.i===count(b.g,b.d)-1&&!a.arm.ins.some(l=>l.i===-2)
  }
  if(j.tap){
   const wide=a.g===j.tap.wide?a:b,small=wide===a?b:a;
   const u=wide.arm.s;
   const p=lanePoint(wide,u),q=lanePoint(small,small.arm.s);
   const alternatives=(small===a?a.arm.ins:b.arm.outs).map(l=>dist(p,lanePoint(l,l.arm.s)));
   return dist(p,q)<=Math.min(...alternatives)+.001
  }
  const countA=count(a.g,a.d),countB=count(b.g,b.d);
  return countA<=countB?Math.min(b.i,countA-1)===a.i:Math.min(a.i,countB-1)===b.i
 }
 function allowed(x){return !!x&&!x.ban&&(x.rule?.on??x.auto)&&!x.bad}
 function testPairs(){
  const claimed=new Set();
  for(const j of nodes){
   for(const a of j.ins)for(const b of j.outs){
    if(j.fork&&(a.g===j.fork.trunk)===(b.g===j.fork.trunk))continue;
    if(a.arm===b.arm){
     if(j.ring){if(a.i!==0||b.i!==0)continue}
     else if(j.fork||j.type==='seam'||j.type==='taper'||!separate(a.g.o)||a.i>0||a.i===-2||b.i>0)continue;
     if(!a.pocket&&a.arm.ins.some(l=>l.pocket?.uturn))continue
    }
    if(j.type==='uturn'&&a.arm!==b.arm&&a.pocket)continue;
    const x={j,a,b,id:j.moves.length,turn:turnOf(j,a,b)};
    x.preferred=pinnedLane(x);
    const mark=laneInstruction(a),turn=directedTurn(x);
    const nominal=x.preferred||suggest(x)||!!mark&&mark.options.includes(turn)&&arrowTarget(x,turn);
    x.mark=mark;x.ban=turnBan(x);
    if(!x.ban&&mark&&!mark.options.includes(turn)){
     x.banSign='laneArrow';x.ban='Şerit oku · '+arrowNames[mark.type]
    }
    x.auto=!x.ban&&nominal;
    x.signPath=!!x.banSign&&nominal;
    j.moves.push(x)
   }
  }
  for(const rule of live().rules){
   const matches=[];
   for(const j of nodes)if((j.ring?.id||0)===rule.ring){
    const fits=(p,l)=>l.ref.id===p.id&&p.step===l.ref.step&&p.lane===l.i&&Math.abs(p.at-l.ref.at)<=Math.min(.09,Math.max(.003,.65*lw(l.g)/l.g.L));
    for(const x of j.moves)if(fits(rule.a,x.a)&&fits(rule.b,x.b))matches.push(x)
   }
   if(matches.length===1&&!claimed.has(matches[0])){matches[0].rule=rule;claimed.add(matches[0])}
   else orphans.push(rule)
  }
  for(const j of nodes){
   for(const x of j.moves)if(x.auto||x.rule)Object.assign(x,tryRoute(x));
   // If the nominal target is cramped, prefer a valid lane of the same
   // exit. Never reinstate a disabled movement or cross an obstacle.
   for(const x of j.moves.filter(x=>x.auto&&x.bad&&!x.rule)){
    const alt=j.moves.filter(v=>v.a===x.a&&v.b.arm===x.b.arm&&!v.ban&&!v.auto&&!v.rule);
    for(const v of alt){
     if(!v.way)Object.assign(v,tryRoute(v));
     if(!v.bad){v.auto=true;x.auto=false;break}
    }
   }
   for(const x of j.moves){
    if((x.rule?.on??x.auto)&&x.bad)issue(x.bad.kind,x.a.name+' → '+x.b.name,x.bad.p,j,x)
   }
   for(const a of j.ins)if(!j.moves.some(x=>x.a===a&&allowed(x)))issue('stuck',a.name+' · Kullanılabilir çıkış yok',a.p,j,j.moves.find(x=>x.a===a));
   for(const b of j.outs)if(!j.moves.some(x=>x.b===b&&allowed(x)))issue('entry',b.name+' · Bu şeride bağlanan giriş yok',b.p,j,j.moves.find(x=>x.b===b));
   j.trips=[];
   for(const a of j.arms)for(const b of j.arms){
    const list=j.moves.filter(x=>x.a.arm===a&&x.b.arm===b);
    if(!list.length)continue;
    // A sign can override a stored connection. Keep its trace inspectable
    // without putting it back into the set of driveable movements.
    for(const x of list)if(x.banSign&&x.rule?.on)x.signPath=true;
    if(list.every(x=>x.banSign)&&!list.some(x=>x.signPath))list[0].signPath=true;
    const best=list.find(x=>x.preferred&&allowed(x))||list.find(allowed)||list.find(x=>x.auto)||list.find(x=>x.signPath)||list[0];
    j.trips.push({a,b,list,best})
   }
   if(j.ring)j.trips.sort((u,v)=>Number(u.a===u.b)-Number(v.a===v.b))
  }
  for(const r of orphans){
   const g=geoms.get(r.a.id);
   issue('lost','Yol '+r.a.id+' → Yol '+r.b.id+' · Kural askıda',g?at(g,r.a.at*g.L):null,null,null,g)
  }
 }
 function compile(){
  discover();surfaces();testPairs();
  // Keep every physical connection in the lane graph. Only real decisions
  // and connections needing inspection belong on the junction map.
  compiledRoads=roads;connections=nodes;
  nodes=connections.filter(j=>{
   j.passThrough=plainContinuation(j);
   return !j.passThrough
  })
 }
 function ensure(x){if(x&&!x.way)Object.assign(x,tryRoute(x));return x}

 // Build the time axis once with fixed 0.1 s steps. Playback speed and
 // frame cadence only change which samples are shown.
 let profile=[],batch=[],completed=new Set(),editingCurve=false,filter='all',piece=null,query='',focusInput=null;
 const stops=[.5,1,2,5];
 const travel=()=>!!m&&allowed(m)&&profile.length>1;
 function buildProfile(){
  profile=[];tick=0;carry=0;
  if(!allowed(m))return;
  const {way,j}=m,{px,len}=j.size,L=way.L;
  const r=Math.max(6,Math.min(5000,Math.ceil(L/len*6))),ds=L/r;
  const limits=[];
  const cap=roadSpeed(m.a.g)/3.6;
  for(let i=0;i<=r;i++){
   const s=ds*i,A=pose(way,s-len*.35,len).v,B=pose(way,s+len*.35,len).v;
   const curvature=Math.acos(clamp(dot(A,B),-1,1))/(len*.7*px);
   limits.push(Math.min(cap,Math.sqrt(2.25/(curvature+.00001))))
  }
  for(let i=r-1;i>=0;i--)limits[i]=Math.min(limits[i],Math.sqrt(limits[i+1]**2+2*2.6*ds*px));
  const demo={a:m.a,b:m.b,way,limits,px,L:L*px,ds:ds*px,enter:dist(m.a.p,way.pts[0])*px,leave:(L-dist(m.b.p,last(way.pts)))*px};
  prepareRoadEffects(demo);
  const single={r:demo,factor:1,accel:.18,events:demo.effects.filter(t=>t.kind!=='Yaya geçidi'||(t.id+m.id)%3===0)};
  const preset=localConfig(j).entries.find(e=>e.i===m.a.arm.idx)?.control||'auto';
  const postedRule=laneSigns(m.a).rule,control=signalPlan(j,localConfig(j))?'priority':preset==='auto'?postedRule:preset;
  const line=Math.max(0,demo.enter-lenCar/2-.4);
  const roll=quick()&&control==='stop'&&postedRule==='stop';
  if(roll)single.rollLine=line;
  let needStop=control==='stop'&&!roll;
  let s=0,v=Math.min(3.6,limits[0],needStop?Math.sqrt(5*line):Infinity);
  profile.push({s,v});
  for(let i=0;i<50000&&s<L;i++){
   const k=Math.min(r-1,Math.floor(s/ds)),t=clamp(s/ds-k,0,1);
   const next=Math.min(desiredV(single,s*px,v,1,true),limits[k]*(1-t)+limits[k+1]*t,needStop?Math.sqrt(5*Math.max(0,line-s*px)):Infinity);
   if(needStop&&s*px+.05*(v+next)>=line-.001){
    needStop=false;s=line/px;v=0;
    for(let t=0;t<=10;t++)profile.push({s,v});
    continue
   }
   s=Math.min(L,s+.05*(v+next)/px);v=next;profile.push({s,v})
  }
 }
 function stop(clear=true){
  if(raf)cancelAnimationFrame(raf);
  raf=0;playing=false;prev=0;carry=0;
  if(clear)batch=[]
 }
 function advance(){
  if(!travel())return;
  if(tick<profile.length-1)tick++;
  if(tick===profile.length-1){
   completed.add(m);
   if(batch.length&&playing){
    m=batch.shift();buildProfile();refresh(false);prev=0
   }else{stop();renderRight(true);showPlayer()}
  }
 }
 function animate(now){
  if(!playing||!inSim||!travel())return;
  if(prev)carry+=Math.min(300,now-prev)*rate;prev=now;
  while(carry>=100&&playing){carry-=100;advance()}
  updatePlayer();vehicle();
  if(playing)raf=requestAnimationFrame(animate)
 }
 function play(){
  if(!travel()){toast('Önce geçerli bir bağlantı seç.');return}
  if(playing)stop(false);
  else{
   if(tick===profile.length-1)tick=0;
   playing=true;prev=0;raf=requestAnimationFrame(animate)
  }
  showPlayer();vehicle()
 }
 function runBatch(){
  stop();const queue=validTrips(n).map(t=>t.best);
  if(!queue.length)return;
  completed.clear();m=queue.shift();batch=queue;editingCurve=false;buildProfile();refresh();play()
 }
 function choose(x){
  stop();editingCurve=false;focusInput=null;m=ensure(x);buildProfile();refresh(false)
 }
 function targets(j){return j.moves.filter(allowed)}
 function validTrips(j){return j.trips.filter(t=>t.list.some(allowed))}
 function bestMove(j){
  const moves=targets(j);
  return moves.find(x=>x.turn==='uturn')||moves.find(x=>x.turn==='left')||moves[0]||j.moves.find(x=>x.auto)||j.moves[0]||null
 }
 function selectNode(j,x=null,focus=true){
  district=regionTool=null;
  n=j;overview=false;piece=null;warning=null;focusInput=null;
  stop();fleet=multi?prepareFlow(j):null;
  if(focus)fitNode();
  choose(x||bestMove(j));main.classList.remove('showleft','showright');
  const row=left.querySelector('.simRow.selected');row?.scrollIntoView({block:'nearest'})
 }
 function goMap(){
  district=regionTool=null;
  stop();fleet=null;overview=true;n=m=warning=piece=held=focusInput=null;editingCurve=false;buildProfile();fitMap();refresh()
 }
 function findPair(a,b){return n?.moves.find(x=>x.a===a&&x.b===b)}
 function saveChange(fn){
  const id=n?.id,mid=m?.id;
  stop();historyPush();doc.simulation??={rules:[],hatch:false,stud:0};fn(live());changed();recompile(id,mid)
 }
 function recompile(id,mid){
  compile();completed.clear();piece=warning=held=focusInput=null;editingCurve=false;
  n=nodes.find(j=>j.id===id)||null;
  if(!n){overview=true;m=null}else m=ensure(n.moves[mid]||bestMove(n));
  fleet=multi&&n?prepareFlow(n):null;
  buildProfile();refresh(false)
 }
 function recordRule(x,fields){
  const list=live().rules;
  if(x.rule)list.splice(list.indexOf(x.rule),1);
  const rule={...x.rule,a:{...x.a.ref},b:{...x.b.ref},ring:x.j.ring?.id||0,...fields};
  if(rule.on==null)delete rule.on;if(!rule.shift)delete rule.shift;
  if(rule.on!=null||rule.shift)list.push(rule)
 }
 function changeRule(x,mode){
  if(!x)return;
  if(x.banSign&&typeof mode==='boolean'){choose(x);toast(banMessage(x));return}
  if(mode===true&&x.ban){toast('Geçişe izin yok · '+x.ban);return}
  if(mode===true&&x.bad){toast('Önce güzergâhtaki engeli gider.');return}
  m=x;
  saveChange(()=>recordRule(x,mode==='clear'?{on:null,shift:null}:mode==='curve'?{shift:null}:{on:mode}))
 }
 function inspectIssue(i){
  const q=issues[i];if(!q)return;
  if(q.node){multi=false;selectNode(q.node,q.move||null)}
  else{
   goMap();
   if(q.p)placeCamera(q.p,Math.min(w,h)/(20*(q.g?lw(q.g):median(widths))));
  }
  warning=q;refresh(false);main.classList.remove('showleft','showright')
 }
 function fitRect(points,pad){
  let xl=Infinity,yl=Infinity,xh=-Infinity,yh=-Infinity;
  for(const p of points){xl=Math.min(xl,p[0]);yl=Math.min(yl,p[1]);xh=Math.max(xh,p[0]);yh=Math.max(yh,p[1])}
  const rw=Math.max(w-62,85),rh=Math.max(h-224,100);
  placeCamera([(xl+xh)/2,(yl+yh)/2],Math.min(rw/Math.max(xh-xl+pad*2,.1),rh/Math.max(yh-yl+pad*2,.1)))
 }
 function fitNode(){
  if(!n)return;
  const pts=[n.p];
  for(const a of n.arms)for(const l of [...a.ins,...a.outs])pts.push(l.p,lanePoint(l,l.station));
  if(n.r)pts.push([n.p[0]-n.r,n.p[1]-n.r],[n.p[0]+n.r,n.p[1]+n.r]);
  if(inFlow())for(const r of fleet.routes)pts.push(r.way.pts[0],last(r.way.pts));
  fitRect(pts,1.12*n.lw)
 }
 function fitMap(){
  if(district?.zone.length&&!regionTool){fitRect(district.zone,median(widths)*1.7);return}
  if(piece)fitRect(piece.flatMap(g=>[[g.xmin,g.ymin],[g.xmax,g.ymax]]),median(widths)*2);
  else if(doc.W&&doc.H)placeCamera([doc.W/2,doc.H/2],Math.min(Math.max(w-44,50)/doc.W,Math.max(h-132,60)/doc.H))
 }
 function placeCamera(p,zoom){
  z=clamp(zoom,.0001,300);tx=w/2-p[0]*z;ty=h/2-(overview?6:33)-p[1]*z;camera()
 }
 function resize(){
  if(!inSim)return;
  const W=v.clientWidth,H=v.clientHeight;
  if(!W||!H)return;
  dpr=Math.min(2,window.devicePixelRatio||1);
  if(w!==W||h!==H||track.width!==Math.round(W*dpr)){
   w=W;h=H;for(const c of [track,carCanvas]){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr)}
   if(n)fitNode();else fitMap()
  }
  draw()
 }
 function screen(p){return [p[0]*z+tx,p[1]*z+ty]}
 function world(p){return [(p[0]-tx)/z,(p[1]-ty)/z]}
 function eventXY(e){const r=track.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
 function penStart(c){
  c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);c.lineCap=c.lineJoin='round';c.textAlign='center';c.textBaseline='middle'
 }
 function trail(points,color,size,dash=[]){
  if(points.length<2)return;
  ctx.beginPath();ctx.moveTo(...screen(points[0]));
  for(let i=1;i<points.length;i++)ctx.lineTo(...screen(points[i]));
  ctx.strokeStyle=color;ctx.setLineDash(dash);ctx.lineWidth=size;ctx.stroke();ctx.setLineDash([])
 }
 function disc(p,r,bg,stroke='#fff',line=1.8){
  ctx.beginPath();ctx.arc(...p,r,0,TAU);ctx.fillStyle=bg;ctx.fill();
  if(stroke){ctx.lineWidth=line;ctx.strokeStyle=stroke;ctx.stroke()}
 }
 function print(p,t,c,size=11){
  ctx.fillStyle=c;ctx.font='700 '+size+'px Inter, sans-serif';ctx.fillText(t,p[0],p[1]+.5)
 }
 const blue='#2166ca',green='#027957',amber='#c65d14',dark='#173734',orange='#ffcc54';
 function arrow(route,f,c,r){
  const p=screen(posAt(route,f*route.L)),s=f*route.L;
  const a=rad(posAt(route,s-4/z),posAt(route,s+4/z));
  ctx.save();ctx.translate(...p);ctx.rotate(a);
  ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(r,0);ctx.lineTo(-r,-r*.68);ctx.lineTo(-r*.51,0);ctx.lineTo(-r,r*.68);ctx.closePath();ctx.fill();
  ctx.restore()
 }
 function mapArt(){
  ctx.fillStyle='rgba(238,246,243,.22)';ctx.fillRect(0,0,w,h);
  if(piece)for(const g of piece)trail(pathFrames(g).map(f=>f.p),'#008779b8',Math.max(4,Math.min(16,width(g.o)*z*.8)));
  if(listMode==='issues')for(const q of issues){
   if(!q.p||q.node||filter!=='all'&&q.k!==filter)continue;
   disc(screen(q.p),4.7,q.k==='end'?'#64787d':'#df731c','#fff',1.5)
  }
  for(const j of nodes){
   if(piece&&!j.arms.some(a=>piece.includes(a.g)))continue;
   const p=screen(j.p),bad=issues.some(q=>q.node===j),r=nodes.length>18?10.5:13;
   if(p[0]<-20||p[1]<-20||p[0]>w+20||p[1]>h+20)continue;
   disc(p,r+2,'#123b3725',null);disc(p,r,bad?amber:green);print(p,j.id,'white',r>11?12:10)
  }
 }
 function laneR(l){return clamp(z*lw(l.g)*.285,7.5,13)}
 function drawLane(l,active){
  const p=screen(l.p),color=l.incoming?blue:green,r=laneR(l);
  if(active)disc(p,r+3,'#ffffffbb',dark,1.4);
  disc(p,r,color,'#fff',active?2:1.35);
  print(p,l.key,'#fff',clamp(r*.82,7,10.5))
 }
 function bendHandle(x){
  return screen(x.mid.pts[Math.round((x.mid.pts.length-1)*.5)])
 }
 const banMessage=x=>(x.banSign==='laneArrow'?'Şerit oku izin vermiyor':'Bu dönüş levha ile yasaklı')+' · '+x.ban;
 const visibleMovement=x=>x.signPath||(!x.ban&&(x.rule?.on??x.auto));
 function focusArt(){
  if(!n)return;
  const current=held?.type==='bend'?held.temp||m:m;
  const path=held?.type==='lane'?held.hover:current;
  const paintSize=clamp(n.lw*z*.115,3.5,7);
  if(showOther)for(const x of n.moves){
   if(x===path||!visibleMovement(x))continue;
   if(x.signPath)ensure(x);
   if(!x.mid)continue;
   const hot=focusInput===x.a||path?.a===x.a;
   const ink=x.signPath?'#ff5859':x.bad?'#ff9a51':hot?'#83f6d1':'#d4f6ebae';
   trail(x.mid.pts,'#203f4c88',hot?4:3);
   trail(x.mid.pts,ink,x.signPath?(hot?3.6:2.9):hot?2.5:1.8,x.signPath?[7,5]:x.bad?[4,5]:[]);
   arrow(x.mid,.65,ink,hot||x.signPath?6:4.6)
  }
  if(path?.way){
   const ink=path.banSign?'#ff5257':path.bad?'#ff8b4b':path.rule?.on===false?'#ff7367':orange;
   if(showBody){
    ctx.save();ctx.fillStyle=path.bad?'#f9733832':'#2cf8d815';ctx.beginPath();
    const N=Math.min(400,Math.ceil(path.way.L/n.size.wid*4));
    for(let i=0;i<=N;i++){
     const {p,v}=pose(path.way,path.way.L*i/N,n.size.len);ctx.save();ctx.translate(...screen(p));ctx.rotate(Math.atan2(v[1],v[0]));
     ctx.rect(-n.size.len*z*.5,-n.size.wid*z*.5,n.size.len*z,n.size.wid*z);ctx.restore()
    }
    ctx.fill();ctx.restore()
   }
   trail(path.way.pts,'#192c35ac',paintSize+2.8);
   trail(path.way.pts,ink,paintSize,path.banSign?[11,8]:path.bad||!allowed(path)?[6,5]:[]);
   arrow(path.mid,.45,ink,paintSize*1.95);arrow(path.way,.912,ink,paintSize*1.68)
  }
  if(held?.type==='lane'&&!held.hover)trail([held.l.p,world(held.to)],orange,3,[5,4]);
  for(const l of [...n.ins,...n.outs])drawLane(l,l===(focusInput||path?.a)||l===path?.b);
  if(path?.bad&&!path.banSign)crossMark(path.bad.p);
  if(editingCurve&&current){
   const p=bendHandle(current);
   ctx.save();ctx.translate(...p);ctx.rotate(Math.PI/4);ctx.fillStyle='#eb631b';ctx.fillRect(-6,-6,12,12);ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.strokeRect(-6,-6,12,12);ctx.restore()
  }
 }
 function crossMark(p){
  const q=screen(p);disc(q,9,'#b93426','#fff',2);print(q,'×','#fff',15)
 }
 function draw(){
  if(!inSim)return;
  penStart(ctx);if(district||regionTool)regionScene();else if(overview)mapArt();else if(inFlow())flowScene();else focusArt();
  if(warning?.p){const p=screen(warning.p);disc(p,18,'#ffc74938','#ca5015',3);if(!warning.node)crossMark(warning.p)}
  vehicle()
 }
 function vehicle(){
  penStart(car);if(regionTool)return;if(district){paintRegion();return}if(inFlow()){paintFleet();return}
  if(!travel()||!profile[tick]||held?.type==='bend'||held?.type==='lane')return;
  const now=profile[tick],next=profile[tick+1]||now;
  const s=now.s+(next.s-now.s)*(playing?clamp(carry/100,0,1):0);
  const {p,v}=pose(m.way,s,n.size.len);
  paintCar(p,v,'#ffbc30',false)
 }
 function paintCar(p,v,color,brake){
  const units=district?.net.size||n.size,L=units.len*z,W=units.wid*z;
  car.save();car.translate(...screen(p));car.rotate(Math.atan2(v[1],v[0]));
  const block=(x,y,l,h,r,col,stroke='')=>{
   car.beginPath();car.roundRect(x*L,y*W,l*L,h*W,r*W);
   car.fillStyle=col;car.fill();
   if(stroke){car.strokeStyle=stroke;car.lineWidth=Math.min(W*.05,1.5);car.stroke()}
  };
  block(-.5,-.43,1,.94,.23,'#0a171d66');
  for(const x of [-.36,.2])for(const y of [-.5,.32])block(x,y,.16,.18,.04,'#172732');
  block(-.49,-.46,.98,.92,.21,color,'#1c333f');
  block(-.36,-.405,.63,.81,.17,'#193c52');block(-.23,-.327,.36,.654,.07,color);
  block(.15,-.32,.07,.63,.025,'#547889');block(-.32,-.29,.055,.58,.03,'#365a70');
  for(const y of [-.35,.15]){block(-.49,y,.055,.2,.04,'#c12f21');block(.421,y,.062,.2,.04,'#ffffef')}
  if(brake){block(-.52,-.4,.075,.8,.035,'#ff4a32','#ffb798')}
  car.restore()
 }

 // Controls deliberately keep heading, lane and travel direction separate.
 const sb=(action,label,ic='',cls='',data='',disabled=false)=>'<button data-sim="'+action+'" class="'+cls+'" '+data+(disabled?' disabled':'')+'>'+(ic?icon(ic):'')+label+'</button>';
 const si=(name,ic,label,off=false)=>sb(name,'',ic,'icon','title="'+label+'" aria-label="'+label+'"',off);
 const sx=(key,i)=>'data-'+key+'="'+i+'"';
 const tagId=j=>'K'+String(j.id).padStart(2,'0');
 const isBad=j=>issues.some(x=>x.node===j);
 function sampleButtons(){
  return '<div class="sExamples">'+sb('opsDemoTest','Sahil ringi ve metro','lines','full')+sb('lanesDemoTest','İki şerit, iki öncelik','sign','full')+sb('signedDemoTest','Kurtuluş’a iki rota','sign','full')+sb('ptDemoTest','Otobüs ve metro aktarması','lines','full')+sb('flareDemoTest','Geniş kavşak girişi','drive','full')+sb('districtTest','Mahalle trafiği','building','full')+sb('kurt','Kurtuluş kavşağı','circle','full')+sb('split','Refüjlü Y ayrımı','taper','full')+sb('crossTest','DUR ve YOL VER','sign','full')+sb('zipTest','Fermuar · 2 → 1','join','full')+sb('uTest','U dönüş cebi','curves','full')+sb('hoop','Göbekte eşzamanlı geçiş','drive','full')+'</div>'
 }
 function renderLeft(keep=true){
  if(district||regionTool)return regionLeft();
  const offset=keep?$('siteList')?.scrollTop||0:0;
  const byIssue=listMode==='issues',groups=[...new Set(issues.map(x=>x.k))];
  left.innerHTML='<div class="sHead"><div class="heading"><h2>Yol ağı</h2><span class="badge">Beta 7.3</span></div>'+
   '<p>'+roads.length+' yol · '+nodes.length+' bağlantı noktası</p>'+
   '<div class="segments">'+sb('nodes','Kavşaklar','',''+(!byIssue?'on':''))+sb('issues','Denetim '+issues.length,'',byIssue?'on':'')+'</div>'+
   (byIssue?'<select id="issueType" aria-label="Uyarı türü"><option value="all">Bütün uyarılar</option>'+groups.map(k=>'<option value="'+k+'" '+(filter===k?'selected':'')+'>'+diagName[k]+' ('+issues.filter(x=>x.k===k).length+')</option>').join('')+'</select>':
    '<input id="siteSearch" type="search" placeholder="Yol veya kavşak ara" aria-label="Yol veya kavşak ara" value="'+esc(query)+'">')+'</div>'+
   '<div id="siteList"></div><div class="sFoot">'+sb('audit','Ağı denetle','reset','full')+sb('examples','Örnekler','demo','full')+'</div>';
  renderList();$('siteList').scrollTop=offset
 }
 function renderList(){
  const clean=s=>s.toLocaleLowerCase('tr-TR').replaceAll('ı','i').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const rows=listMode==='issues'?issues.map((q,i)=>filter==='all'||filter===q.k?sb('issue','<i class="sNumber warn">'+icon(q.k==='end'?'pin':'warn')+'</i><span><b>'+diagName[q.k]+'</b><small>'+esc(q.label)+'</small></span>','','simRow'+(q===warning?' selected':''),sx('i',i)):'').join(''):
   nodes.map((j,i)=>clean(tagId(j)+' '+j.name+' '+j.label).includes(clean(query))?sb('node','<i class="sNumber">'+j.id+'</i><span><b>'+esc(j.name)+'</b><small>'+esc(j.label||'Bağlı yol yok')+'</small></span>'+(isBad(j)?'<i class="sDot"></i>':''),'','simRow'+(j===n?' selected':''),sx('i',i)):'').join('');
  $('siteList').innerHTML=rows||tip(listMode==='issues'?'Bu görünümde uyarı yok.':nodes.length?'Aramayla eşleşen kavşak yok.':'Kavşak bulunamadı. Uç uca devam eden yollar tek güzergâh sayılır.')
 }
 function crosswalkToggle(){
  return '<label class="check" title="Açıkken bazı sürücüler yaya geçidine yaklaşırken yavaşlar. Kasisler her zaman etkilidir.">Yaya geçidinde yavaşla<input type="checkbox" id="crosswalkSlow" '+(live().crosswalkSlow!==false?'checked':'')+'></label>'
 }
 function settings(unit){
  return sect(heading('Deneme ayarları',si('settings','sliders','Ölçek ve tarama'))+
   '<div class="sStat"><span>Ölçek</span><b>'+(unit.estimate?'Yaklaşık · 3,5 m / şerit':'1 px ≈ '+fnum(unit.px)+' m')+'</b></div>'+
   '<div class="sStat"><span>Otomobil</span><b>4,25 × 1,78 m</b></div>'+(inFlow()&&fleet.drivable?'':crosswalkToggle()))
 }
 function overviewPanel(){
  let all=nodes.reduce((sum,j)=>sum+targets(j).length,0);
  let out=scopeButtons()+sect(heading('Harita özeti',badge('Trafik'))+
   '<div class="sTotals"><div><b>'+nodes.length+'</b>Bağlantı noktası</div><div><b>'+all+'</b>Açık hareket</div></div>'+
   tip('Bir kavşağa tıkla. Trafik talebini belirleyip simülasyonu başlat. Tek araç sekmesinden şeritleri düzenleyebilirsin.')+
   (nodes.length?sb('first','Kavşağa git','target','primary full'):''));
  if(warning)out+=sect(heading(diagName[warning.k])+note(esc(warning.label))+
   tip(({end:'Çıkmaz bir sokak veya bilinçli bir yol sonu olabilir.',gap:'Yol ucunu diğer yola yakala. Seviyelerin de uyuştuğunu kontrol et.',shape:'Dolgu asfaltı genişletir. Bağlantı için yolun eksenini de birleştir.',lost:'Kuralın bağlı olduğu yol veya şerit değişmiş. Kural başka bir noktaya aktarılmadı.'})[warning.k]||'Planı kontrol et.')+
   (warning.g?sb('edit','Planda göster','shapeEdit','full'):'')+(warning.k==='lost'?sb('clearLost','Askıdaki kuralları temizle','trash','danger full'):''));
  if(pieces.length)out+=sect(heading('Bağlı bölgeler',badge(String(pieces.length)))+
   '<div class="sGroups">'+pieces.map((v,i)=>sb('piece','<i style="background:hsl('+(165+i*47)%360+' 50% 41%)"></i>'+(i+1)+'. bölge <b>'+v.length+' yol</b>','',''+(v===piece?'on':''),sx('i',i))).join('')+'</div>'+
   tip('Uç uca devam eden şeritler kavşak sayılmaz. Tek yönler ve dönüş yasakları ayrıca denetlenir.'));
  return out+settings(carUnits({lw:median(widths)}))+sect(cap('Hazır denemeler')+sampleButtons())
 }
 function directionHints(x){
  const {a,turn}=x,g=a.g,r=[];
  const check=(type,options)=>r.push({type,conflict:options&&!options.includes(turn)});
  if(x.mark)check('Şerit oku · '+arrowNames[x.mark.type]);
  const hint=laneSigns(a);if(hint.split)check('Bu şerit · '+controls[hint.rule]);
  for(const type of new Set(hint.all)){
   if(signs[type]&&['rules','direct','junction','info','walk'].includes(signBook[type].group))check(signs[type]+(hint.limit&&['zone','limit'].includes(type)?' · '+hint.limit+' km/sa':''))
  }
  if(x.ban&&!r.some(t=>t.type===x.ban))check(x.ban);
  if(!r.length)return '';
  const conflict=!x.ban&&r.some(h=>h.conflict);
  return sect(heading('Yaklaşımdaki işaretler')+(conflict?note('Manuel şerit oku ile hareket yönü farklı.'):'')+
    tip(esc(r.map(v=>v.type).join(' • ')))+tip('Yöne bağlı yasaklar ve mecburi yönler otomatik uygulanır.'))
 }
 function laneSelect(dir,l,list){
  return '<label class="sLane"><span class="'+dir+'">'+(dir==='in'?'Giriş':'Çıkış')+'</span><select data-selector="'+dir+'" aria-label="'+(dir==='in'?'Giriş':'Çıkış')+' şeridi">'+list.map((v,i)=>'<option value="'+i+'" '+(l===v?'selected':'')+'>'+v.key+' · '+esc(v.name)+'</option>').join('')+'</select></label>'
 }
 function movementPanel(){
  let out=sect(heading(esc(n.name),badge(tagId(n)))+
   '<p class="sDesc">'+esc(n.label)+'</p>'+
   '<div class="heading">'+cap('Kol hareketleri')+'<small>'+validTrips(n).length+' / '+n.trips.length+' açık</small></div>'+
   '<div class="sTrips">'+n.trips.map((t,i)=>{
    const valid=t.list.some(allowed),done=t.list.some(x=>completed.has(x));
    return sb('trip','<span>'+t.a.label+' → '+t.b.label+'</span>'+(done?icon('check'):!valid?icon('warn'):''),'',(t.list.includes(m)?'on ':'')+(!valid?t.best.banSign?'sBan':'sFail':''),sx('i',i))
   }).join('')+'</div>'+
   (n.moves.some(x=>x.signPath)?'<div class="signLegend">Levha veya şerit okuyla yasaklı</div>':'')+
   (validTrips(n).length>1?sb('allTrips','Açık yönleri sırayla dene','play','full mini'):''));
  if(!m)return out+sect(note('Bu noktada uygun giriş ve çıkış çifti bulunamadı. Tek yönleri ve bağlantı noktalarını kontrol et.')+sb('edit','Planda göster','shapeEdit','full'));
  const trip=n.trips.find(t=>t.list.includes(m)),enabled=m.rule?.on??m.auto;
  const selected=focusInput||m.a;
  const stat=m.ban?'Yasak':m.bad?'Engelli':enabled?'Açık':m.rule?.on===false?'Yasak':'Kapalı';
  const iconsFor={through:'↑',left:'↰',right:'↱',fork:'↗',merge:'↖',uturn:'↶'};
  const subset=trip.list.filter(x=>allowed(x)||x.signPath||x===m);
  out+=sect(heading('Şerit bağlantısı','<span class="sState '+(allowed(m)?'ok':'')+'">'+stat+'</span>')+
    (m.banSign?'<div class="signNotice" role="status"><b>'+(m.banSign==='laneArrow'?'Bu dönüş şerit okuyla yasaklı.':'Bu dönüş levha ile yasaklı.')+'</b><span>'+esc(m.ban)+'</span></div>':'')+
    laneSelect('in',selected,n.ins)+laneSelect('out',m.b,n.outs)+
    (subset.length>1?'<div class="sPairs">'+subset.map(x=>sb('pair',x.a.key+' → '+x.b.key,'',(x===m?'on ':'')+(x.banSign?'sBan':''),sx('i',x.id))).join('')+'</div>':'')+
    '<div class="sStat"><b>'+iconsFor[m.turn]+' '+motionNames[m.turn]+'</b><span>'+(m.rule?'Elle düzenlendi':m.auto?'Otomatik':'Aday')+'</span></div>'+
    (m.preferred&&!m.ban?tip('Çizimde seçilen şeride öncelik veriliyor.'):'')+
    (m.side&&!m.bad?tip('Ada '+(m.side>0?'sağdan':'soldan')+' geçiliyor.'):'')+
    (m.ban&&!m.banSign?note('Geçiş kapalı · '+esc(m.ban)):'')+
    (m.bad&&!m.banSign?note(diagName[m.bad.kind]+' · '+({off:'Araç asfaltın dışına taşıyor.',curve:'Yön çok kısa mesafede değişiyor.',median:'Araç orta refüje taşıyor.',island:'Araç adaya taşıyor.',hatch:'Araç taralı alana giriyor.'})[m.bad.kind]+' Turuncu noktayı taşı veya yolu düzenle.'):'')+
    (m.banSign?'':'<div class="flex">'+sb('flip',enabled?'Yasakla':'İzin ver',enabled?'close':'check',enabled?'danger':'primary','',!!m.ban||!enabled&&!!m.bad)+
    sb('curve',editingCurve?'Bitir':'Eğriyi düzenle','curves',editingCurve?'on':'')+'</div>')+
    (!m.ban&&enabled&&n.moves.some(v=>v.a===m.a&&v!==m&&!v.ban)?sb('redirect','Hedef şeridi değiştir','target','mini full'):'')+
    (editingCurve?tip('Turuncu baklavayı sürükle. İki uç kendi şeridine teğet kalır.'):'')+
    (m.rule?'<div class="spread">'+sb('auto','Varsayılana dön','undo','link')+(m.rule.shift?sb('resetCurve','Eğriyi sıfırla','','link'):'')+'</div>':'')+
    tip('Mavi girişten yeşil çıkışa sürükle. Ş1, yolun orta çizgisine en yakın şerittir.'));
  out+=sect('<label class="check">Diğer bağlantılar<input type="checkbox" id="showOther" '+(showOther?'checked':'')+'></label>'+
    '<label class="check">Aracın taradığı alan<input type="checkbox" id="showBody" '+(showBody?'checked':'')+'></label>'+
    sb('edit','Planda göster','shapeEdit','full mini'));
  return out+directionHints(m)+settings(n.size)
 }
 function renderRight(keep=false){
  const scroll=keep?right.scrollTop:0;
  right.innerHTML=district||regionTool?regionPanel():overview?overviewPanel():simModes()+(inFlow()?trafficPanel():movementPanel());right.scrollTop=scroll
 }
 function topBar(){
  $('simTop').innerHTML='<div class="float bar">'+sb('map','Harita','map',overview&&!district&&!regionTool?'on':'')+
   (regionTool?'':si('drawRegion','apron','Bölge çiz')+si('city','city','Tüm şehir'))+
   (n?sb('refocus',tagId(n),'target','on'):'')+
   (piece?sb('map','Tümü','close'):'')+'</div>'+
   '<div class="float bar sKey">'+(regionTool?'<span>Alan seçimi</span>':district?'<span>'+(district.zone.length?'Seçili bölge':'Tüm şehir')+'</span>':inFlow()?'<span><i class="rolling"></i>Akış</span><span><i class="brake"></i>Duruş</span>':overview?'<span><i></i>Bağlı</span><span><i class="warn"></i>İncele</span>':'<span><i class="enter"></i>Giriş</span><span><i></i>Çıkış</span>')+'</div>'+
   '<div class="float bar">'+si('smaller','minus','Uzaklaştır')+si('fit','fit','Sığdır')+si('larger','plus','Yakınlaştır')+'</div>'
 }
 function showPlayer(){
  if(district||regionTool)return regionPlayer();
  if(inFlow()){trafficPlayer();return}
  if(overview||!m){player.innerHTML='';return}
  const off=!travel(),label=off?(m.banSign?(m.banSign==='laneArrow'?'Şerit oku izin vermiyor':'Levha ile yasaklı'):m.bad?'Geometriyi düzelt':'Bu bağlantı kapalı'):playing?'Duraklat':tick===profile.length-1?'Tekrar dene':tick?'Devam et':'Başlat';
  player.innerHTML='<div class="sRead"><b>'+m.a.key+' → '+m.b.key+'</b><input id="driveTime" type="range" min="0" max="'+Math.max(0,profile.length-1)+'" value="'+tick+'" step="1" aria-label="Deneme konumu" '+(off?'disabled':'')+'><span id="sTime"></span></div>'+
   '<div class="sActions">'+sb('play',label,playing?'pause':'play','primary','',off)+si('step','skip','Tek adım · 0,1 sn',off)+si('restart','reset','Başa dön',off)+
   '<div class="segments">'+stops.map((x,i)=>sb('rate',String(x).replace('.',',')+'×','',x===rate?'on':'',sx('i',i))).join('')+'</div><span id="sSpeed"></span></div>';
  updatePlayer()
 }
 function updatePlayer(){
  if(!$('driveTime'))return;
  $('driveTime').value=tick;
  $('sTime').textContent=travel()?(tick/10).toFixed(1).replace('.',',')+' / '+((profile.length-1)/10).toFixed(1).replace('.',',')+' sn':'—';
  $('sSpeed').textContent=travel()?(n.size.estimate?'≈ ':'')+Math.round(profile[tick].v*3.6)+' km/sa':'';
  hint(m.banSign?banMessage(m):playing?'Tek araç denemesi · '+m.a.name+' → '+m.b.name+(batch.length?' · Sırada '+batch.length+' yön':''):travel()&&tick===profile.length-1?'Geçiş tamamlandı. Başka bir yön seçebilir veya tekrar deneyebilirsin.':'Mavi girişten yeşil çıkışa sürükle. Boşluk ile oynat veya duraklat. Esc ile plana dön.')
 }
 function refresh(reset=true){
  document.body.classList.toggle('livePark',!!district);
  renderLeft();renderRight(!reset);topBar();showPlayer();draw();
  if(district||regionTool)return;
  if(overview)hint('Numaralı bir kavşak seç. Haritayı sürükle veya tekerlekle yakınlaştır. Esc ile plana dön.');
  else if(!inFlow()&&!m)hint('Bu kavşakta test edilebilecek bir hareket yok.');
  if(editingCurve)hint('Eğriyi değiştirmek için turuncu baklavayı sürükle. Esc ile bitir.')
 }

 function settingsDialog(){
  stop();showPlayer();
  const stud=doc.scale&&doc.unit==='stud';
  openDialog('Deneme ayarları',tip(!doc.scale?'Ölçek girilmedi. Haritadaki tipik taşıt şeridi 3,5 m kabul ediliyor. Kesin değer için plandaki Ölç aracıyla iki nokta seç.':stud?'Projende bir metrenin kaç stud olduğunu gir. Boş bırakırsan şerit genişliğine göre yaklaşık ölçüm yapılır.':'Mevcut metre ölçeği kullanılacak.')+
    (stud?field('1 metre kaç stud?','<input id="studMeter" type="number" min=".001" max="10000" step=".01" placeholder="Yaklaşık önizleme" value="'+(live().stud||'')+'">'):'')+
    '<label class="check">Taralı alanlardan geçişe izin ver<input type="checkbox" id="crossHatch" '+(live().hatch?'checked':'')+'></label>'+
    tip('Araç boyutu 4,25 × 1,78 m. Kontrol, otomobil gövdesini yol boyunca örnekler. Gerçek sürüş veya kapasite tahmini için kullanılmamalı.')+
    sb('apply','Uygula','check','primary full'))
 }
 function simHelp(){
  openDialog('Trafik · Beta 7.3',
   '<h3>Bölge ve tüm şehir</h3>'+tip('Bölge çiz ile en az üç köşe seçip Enter ile bitir. Tüm şehir, alan sınırı olmadan aynı yol ağını kullanır. POI ekle ile başlangıç veya varış noktası ekleyebilirsin. Bölge sınırı görünürlüğü belirler. Dışarıda başlayan, içinden geçen ve dışarıda biten seyahatler de hesaplanır. Bina içindeki POI en yakın duvarı kullanır. Kampüs, durak ve iş yeri gibi yerlere giden araçlar, ilgili noktaya en yakın uygun şeritte başlar veya varır.')+
   '<h3>Otobüs ve metro araçları</h3>'+tip('Tüm şehir veya Bölge çiz modunda Başlat ile seferler başlar. Durakları ve aradaki yolları planda Otobüs hattı ile seç. Tek yönleri, şerit oklarını, dönüş yasaklarını ve durağın yolun hangi yanında olduğunu kontrol et. Geçersiz hatlar Hat araçları bölümünde gösterilir. Bir otobüse tıklarsan sıradaki durağı ve bekleme nedenini görebilirsin.')+
   tip('Otobüsler 6,05 × 2,05 m. Ara duraklarda 15 sn bekler. Metro araçları iki yönde işler. Hat istatistikleri planlanan yolculuklara dayanır. Trafik yüzünden geciken otobüsler için yolcular yeniden dağıtılmaz.')+
   '<h3>Şeritler ve yönlendirme</h3>'+tip('Otomatik öncelikte aynı yöndeki farklı DUR ve YOL VER levhaları sol ve sağ şeritlere ayrılır. Seçtiğin şerit oku diğer yönleri yasaklar. Hedefi bağlı bir yönlendirme tabelası, yasakları değiştirmeden uygun rotanın ağırlığını artırır.')+
   '<h3>Toplu taşıma</h3>'+tip('Tüm şehir ve Bölge çiz modlarında otomobil, otobüs ve metro arasında seçim yapılır. Otobüste durak sırası, metroda iki yön geçerlidir. Aynı durakta veya yürüyüş sınırındaki yakın duraklarda iki defaya kadar hat değiştirilebilir. Yürüme uzaklıkları kuş uçuşudur. Sefer aralığı, yürüme ve hattın izlediği yol tercihi etkiler. Otobüs ve metroyu seçenler araç kuyruğuna girmez.')+
   tip('Talep bölümünde toplu taşımayı açıp kapatabilirsin. Aynı tohumla aynı süredeki sonuçları karşılaştır. Hat istatistikleri bölümünde durakları, aktarmaları ve en yoğun kesimleri incele. Sefer aralığı ve kapasiteyi plandaki hat özelliklerinden ayarlayabilirsin. Tek kavşak denemesi doğrudan girdiğin araç sayılarını kullanır.')+
   tip('Bir binayı veya POI’yi ve ardından varış noktasını seç. En fazla üç farklı rotayı karşılaştırabilirsin. Sürücüler yolculuk başında süreyi ve bekleyen araçları dikkate alarak rota seçer. Sarı rota önizlemeyi gösterir. Bu seçim sürücülere rota atamaz.')+
   tip('Normal modda kesişen yönler sırayla geçer. Agresif modda araçlar aynı noktaya farklı zamanlarda ulaşacaksa birlikte ilerleyebilir. Dönüşleri farklı olan araçlar, genişletilmiş tek şeritli girişte iki gövdeye yer varsa yan yana ilerler. Mod değişikliği denemeyi aynı taleple baştan başlatır. Deneme sonuçları tahminidir.')+
   '<h3>Yol ve sürücü</h3>'+tip('Sürücüler hız, ivme ve takip aralığı bakımından farklıdır. Yaya geçidinde yavaşla açıkken bazı sürücüler geçitlerde hız düşürür. Bu seçeneği sürüş sırasında değiştirebilirsin. Kasisler her zaman etkilidir. Yolun park ayarını planda değiştir. Dar sokaklarda araçlar uygun aralıkta sağa çekilip bekler. Duruşun nedenini aracı seçerek inceleyebilirsin.')+
   '<h3>Trafik</h3>'+tip('Düşük, Orta veya Yoğun talep seç. Talep ve öncelik ile her girişin araç sayısını, hedeflerini ve geçiş kuralını belirle. Bir araca tıklarsan hareket duraklar ve bekleme nedeni görünür. +1 dk ile 600 adım ilerle. Yeni araç üret seçeneğini kapatırsan dışarıda bekleyenler dahil mevcut araçlar geçişlerini tamamlayabilir. Çıkış denemesi ile herhangi bir kolu geçici olarak kapatabilirsin.')+
   tip('DUR normal modda tam duruş gerektirir. Agresif modda çakışan trafik yoksa araç yavaşlayıp geçebilir. YOL VER için uygun boşluk beklenir. Göbek içinde ilerleyen araçlar önce geçer. Beklemelere ve işaretlenen çakışmalara Sonuçlar ve Önlenen çakışmalar üzerinden bakabilirsin. Kavşak veya ayar değişince deneme baştan başlar.')+
   '<h3>Kavşak seçimi</h3>'+tip('Haritadaki numaraya veya soldaki satıra tıkla. Denetim listesi, açık uçları ve araç gövdesinin sığmadığı bağlantıları gösterir. Açık uç bilinçli bir çıkmaz da olabilir.')+
   '<h3>Bağlantı düzenleme</h3>'+tip('G giriş, Ç çıkış. Mavi girişten yeşil çıkışa sürüklemek yeni bir bağlantıya izin verir. Alternatif olarak iki şeridi panodan seçip İzin ver veya Yasakla düğmesine bas. Hedef şeridi değiştir, eski bağlantıyı kapatıp yenisini açar. Sağ tıkla bir hareketi kapat veya aç.')+
   tip('Eğriyi düzenle ile turuncu baklavayı taşı. Fiziksel engel varsa araç çalışmaz. Otomobillere yönelik yasaklar ve zorunlu yönler geçerlidir. Seçili hareketin önündeki levhayı görmek için bağlantı paneline bak. Değişiklikleri saklamak için JSON kaydet.')+
   '<h3>Tek araç</h3>'+tip('Boşluk oynatır veya duraklatır. Sağ ok 0,1 saniye ilerler. Kırmızı kesikli dönüşe tıklayarak hangi levhanın geçişi yasakladığını görebilirsin. Sarı araca tıklayarak yolculuğu incele. F görünümü sığdırır. Esc plana döner. Hız ve süreler örnek senaryoya aittir. Trafiğe geri dönmek için Trafik sekmesini seç.'))
 }
 function enter(nodeType=''){
  if(inSim)return;
  if(drag||extend||pts.length){toast('Önce çizimi bitir veya Esc ile kapat.');return}
  const object=sel();savedView={tx,ty,z,selected};const wanted=object?.id;
  setTool('select');inSim=true;photoMode=false;prevTap=null;listMode='nodes';query='';filter='all';held=null;completed.clear();n=m=piece=warning=null;overview=true;
  main.classList.remove('showleft','showright');document.body.classList.add('simulating');
  $('simToggle').innerHTML=icon('backArrow')+'<span>Plana dön</span>';
  $('simToggle').title='Plana dön (Esc)';$('feedback').textContent='';$('floating').innerHTML='';
  backdrop();render();compile();
  const target=nodes.find(j=>j.type===nodeType)||nodes.find(j=>j.ring&&j.ring.id===wanted)||
    (wanted&&nodes.filter(j=>j.arms.some(a=>a.g.o.id===wanted)).sort((a,b)=>b.arms.length-a.arms.length)[0])||
    (nodes.length<=3&&nodes.slice().sort((a,b)=>b.arms.length-a.arms.length)[0]);
  resize();
  if(target)selectNode(target);else goMap();
  track.focus({preventScroll:true})
 }
 function exit(restore=true){
  stop();district=regionTool=fleet=null;held=null;inSim=false;
  document.body.classList.remove('simulating','livePark');main.classList.remove('showleft','showright');
  $('simToggle').innerHTML=icon('drive')+'<span>Simülasyon</span>';$('simToggle').title='Trafik simülasyonu (Shift + S)';
  left.innerHTML=right.innerHTML=player.innerHTML=$('simTop').innerHTML='';
  if(restore&&savedView){
   ({tx,ty,z}=savedView);selected=savedView.selected||0;
   if(!objActive(sel()))selected=0;
   tab=selected?'properties':'layers';redraw();camera()
  }
  compiledRoads=null;nodes=[];connections=[];pieces=[];issues=[];blocks=[];maskCache=[];completed.clear();n=m=warning=focusInput=piece=savedView=null;profile=[];
  v.focus({preventScroll:true})
 }
 function action(a,b){
  if(['undo','redo'].includes(a)){
   if(regionTool){if(a==='undo')regionCommand('undoPoint');return true}
   if(!held){
    const id=n?.id,mid=m?.id,old=district;stop();undo(a==='redo');
    if(old){compile();completed.clear();beginDistrict(!!old.zone.length,false)}else recompile(id,mid)
   }return true
  }
  if(a==='tools'||a==='props')return false;
  if(a==='help'){stop();showPlayer();simHelp();return true}
  if(a==='fit'){n?fitNode():fitMap();draw();return true}
  if(a==='sim'||a==='close'||a==='save')return false;
  if(['file','new','bg','load','restore','prior','rename','export','png','svg','setName','freshBg','home','demo','shapeDemo','splitDemo','streetDemo','rideDemo','opsDemo','lanesDemo','signedDemo','changeDemo','flareDemo','gateDemo','parkDemo','makeBlank'].includes(a)){
   stop();showPlayer();return false
  }
  return true
 }
 function key(e,k){
  if(regionTool&&['escape','backspace','delete','enter'].includes(k)){
   e.preventDefault();if(!e.repeat)regionCommand(k==='enter'?'finishRegion':k==='escape'?'cancelRegion':'undoPoint');return
  }
  if(k==='escape'&&district?.placing){district.placing=false;refresh(false);return}
  if(k==='escape'){
   if(main.classList.contains('showleft')||main.classList.contains('showright'))main.classList.remove('showleft','showright');
   else if(held||editingCurve){held=null;editingCurve=false;refresh(false)}
   else exit();
   return
  }
  if(e.ctrlKey||e.metaKey){
   const a=({s:'save',o:'load',z:e.shiftKey?'redo':'undo',y:'redo'})[k];
   if(a){e.preventDefault();act(a)}return
  }
  if(k===' '||k==='enter'){e.preventDefault();if(!e.repeat)command('play');return}
  if(k==='arrowright'){e.preventDefault();command('step')}
  if(k==='f')command('fit');if(k==='?')act('help');
  if(k==='+'||k==='-')command(k==='+'?'larger':'smaller')
 }
 function command(a,i){
  if(held||regionCommand(a,i)||fleetCommand(a,i))return;
  switch(a){
   case 'map':goMap();break;
   case 'refocus':case 'fit':n?fitNode():fitMap();draw();break;
   case 'larger':case 'smaller':zoomAt(a==='larger'?1.35:1/1.35);draw();break;
   case 'first':{const v=nodes.filter(j=>!piece||j.arms.some(a=>piece.includes(a.g)));
     const j=v.find(j=>j.arms.length>=3&&targets(j).length&&!isBad(j))||v.find(j=>targets(j).length)||v[0];
     if(j)selectNode(j);else toast('Bu bölgede bağlı kavşak yok.');break}
   case 'node':if(nodes[i])selectNode(nodes[i]);break;
   case 'nodes':case 'issues':listMode=a;filter='all';renderLeft(false);draw();break;
   case 'audit':{
    listMode='issues';filter='all';stop();refresh(false);
    toast(issues.length?issues.length+' uyarı bulundu. Listeden birini seç.':'Ağ denetlendi. Uyarı bulunamadı.');break
   }
   case 'issue':inspectIssue(i);break;
   case 'clearLost':saveChange(v=>v.rules=v.rules.filter(r=>!orphans.includes(r)));break;
   case 'edit':{
    const p=warning?.p||n?.p,atScale=z,o=warning?.g?.o||n?.ring||m?.a.g.o||n?.arms[0]?.g.o;
    exit();if(o&&objActive(o))selectId(o.id);
    if(p){z=atScale;tx=v.clientWidth/2-p[0]*z;ty=(v.clientHeight-32)/2-p[1]*z;camera()}break
   }
   case 'piece':{const g=pieces[i],same=piece===g;goMap();piece=same?null:g;fitMap();refresh(false);break}
   case 'settings':settingsDialog();break;
   case 'apply':{
    const el=$('studMeter'),value=el?.value;
    if(el&&(el.validity.badInput||value&&!(+value>=.001&&+value<=10000))){el.reportValidity();return}
    const hatch=$('crossHatch').checked;closeDialog();saveChange(o=>{if(el)o.stud=+value||0;o.hatch=hatch});break
   }
   case 'examples':stop();showPlayer();openDialog('Simülasyon örnekleri',tip('Örnekler mevcut planın yerine açılır. Planını saklamak için önce JSON olarak kaydet.')+sampleButtons());break;
   case 'opsDemoTest':if(confirmReplace()){multi=true;loadDoc(parseDoc(clone(OPS_DEMO)));enter();beginDistrict(false)}break;
   case 'lanesDemoTest':if(confirmReplace()){multi=true;loadDoc(parseDoc(clone(LANES_DEMO)));enter();if(fleet){fleet.inspect=true;refresh(false)}}break;
   case 'signedDemoTest':if(confirmReplace()){
    multi=true;loadDoc(parseDoc(clone(SIGNED_DEMO)));enter();beginDistrict(false);
    const d=district,source=d?.net.origins[0];
    if(source){chooseSpot(source,false);if(previewRoutes(d).length>1)d.variant=1;refresh(false)}
   }break;
   case 'ptDemoTest':if(confirmReplace()){multi=true;loadDoc(parseDoc(clone(CHANGE_DEMO)));enter();beginDistrict(false)}break;
   case 'flareDemoTest':if(confirmReplace()){multi=true;loadDoc(parseDoc(clone(FLARE_DEMO)));enter('tee');if(fleet){fleet.inspect=true;refresh(false)}}break;
   case 'districtTest':if(confirmReplace()){multi=true;loadDoc(neighbourhoodDemo());enter();beginDistrict(false)}break;
   case 'hoop':if(confirmReplace()){multi=true;loadDoc(hoopTest());enter('round');if(n){live().flows=[presetFlow(n,'high')];fleet=prepareFlow(n);refresh()}}break;
   case 'kurt':case 'split':case 'crossTest':case 'zipTest':case 'uTest':if(confirmReplace()){
    const next=a==='crossTest'||a==='zipTest'?trafficDemo(a==='zipTest'?'zip':'cross'):a==='split'?splitDemo():shapeDemo();
    multi=true;
    loadDoc(next);enter(({kurt:'round',split:'fork',uTest:'uturn',zipTest:'taper',crossTest:'cross'})[a])
   }break;
   case 'trip':if(n?.trips[i]){warning=null;choose(n.trips[i].best)}break;
   case 'pair':if(n?.moves[i])choose(n.moves[i]);break;
   case 'flip':if(m)changeRule(m,!(m.rule?.on??m.auto));break;
   case 'redirect':{
    stop(false);showPlayer();
    const choices=n.moves.filter(x=>x.a===m.a&&x!==m&&!x.ban).sort((a,b)=>Number(b.b.arm===m.b.arm)-Number(a.b.arm===m.b.arm));
    openDialog('Hedef şeridi değiştir',tip(m.a.key+' → '+m.b.key+' bağlantısı kapanır. Yeni hedefe geçiş mümkünse iki değişiklik birlikte kaydedilir.')+
     field('Yeni çıkış','<select id="newTarget">'+choices.map(x=>'<option value="'+x.id+'">'+x.b.key+' · '+esc(x.b.name)+(allowed(x)?' · Açık':'')+'</option>').join('')+'</select>')+
     sb('transfer','Hedefi değiştir','check','primary full'));
    break
   }
   case 'transfer':{
    const old=m,v=ensure(n.moves[+$('newTarget').value]);closeDialog();
    if(!v||v.a!==old.a||v===old)return;
    if(v.ban){toast('Geçiş kapalı · '+v.ban);break}
    if(v.bad){choose(v);toast('Bu çıkışta engel var. Eski bağlantı korundu.');return}
    m=v;saveChange(()=>{recordRule(old,{on:false});recordRule(v,{on:true})});break
   }
   case 'auto':changeRule(m,'clear');break;
   case 'curve':if(m?.banSign)break;stop();editingCurve=!editingCurve;refresh(false);break;
   case 'resetCurve':changeRule(m,'curve');break;
   case 'allTrips':runBatch();break;
   case 'resume':closeDialog();play();break;
   case 'play':play();break;
   case 'step':stop();advance();showPlayer();vehicle();break;
   case 'restart':stop();tick=0;showPlayer();vehicle();break;
   case 'rate':rate=stops[i];showPlayer();break
  }
 }
 document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-sim]');if(!inSim||!b||b.disabled)return;
  command(b.dataset.sim,+b.dataset.i)
 });
 document.addEventListener('input',e=>{
  if(!inSim)return;const t=e.target;
  if(t.id==='siteSearch'){query=t.value;renderList()}
  if(t.id==='driveTime'){
   stop();tick=+t.value;const b=player.querySelector('[data-sim=play]');b.innerHTML=icon('play')+'Başlat';updatePlayer();vehicle()
  }
 });
 function selectLane(l){
  if(!l)return;
  if(l.incoming){
   const choices=n.moves.filter(x=>x.a===l);
   const next=choices.find(x=>x.b===m?.b&&allowed(x))||choices.find(allowed)||choices.find(x=>x.auto)||choices[0];
   if(next){warning=null;choose(next);focusInput=l;draw()}else{toast('Bu girişten ulaşılabilir bir çıkış yok.');renderRight(true)}
  }else{
   const x=findPair(focusInput||m?.a,l);
   if(x){warning=null;choose(x)}
   else{toast('Bu giriş ve çıkış eşleşemez. Yönü veya refüj açıklığını kontrol et.');renderRight(true)}
  }
 }
 document.addEventListener('change',e=>{
  if(!inSim)return;const t=e.target;
  if(t.id==='issueType'){filter=t.value;renderList();draw()}
  if(t.id==='crosswalkSlow'){
   historyPush();doc.simulation??={rules:[],stud:0,hatch:false};
   live().crosswalkSlow=t.checked;changed();
   // Traffic keeps its clock, vehicles and seeded pedestrian encounters.
   // The single-car test has a precomputed time axis, so rebuild it.
   for(const c of (district||fleet)?.cars||[])c.planTick=-1;
   if(!district&&!inFlow()&&m){stop();completed.clear();buildProfile();showPlayer();vehicle()}
  }
  if(t.id==='showOther'){showOther=t.checked;draw()}
  if(t.id==='showBody'){showBody=t.checked;draw()}
  if(t.dataset.selector)selectLane((t.dataset.selector==='in'?n.ins:n.outs)[+t.value])
 });
 function closest(p,list,point,limit){
  let best=null,d=limit;
  for(const l of list){const r=dist(p,point(l));if(r<d){d=r;best=l}}
  return best
 }
 function laneHit(p,list){return closest(p,list,l=>screen(l.p),Math.max(12,...list.map(l=>laneR(l)+3)))}
 function routeHit(p){
  const q=world(p);let best=null,d=7/z;
  for(const x of n.moves){
   if(!x.mid||x!==m&&(!showOther||!visibleMovement(x)))continue;
   for(let k=1;k<x.mid.pts.length;k++){
    const a=x.mid.pts[k-1],b=x.mid.pts[k],v=delta(b,a);
    const t=clamp(dot(delta(q,a),v)/(dot(v,v)||1),0,1),gap=dist(q,along(a,v,t));
    if(gap<d){best=x;d=gap}
   }
  }
  return best
 }
 function hitCar(p){
  if(!travel()||!profile[tick])return false;
  const a=profile[tick],b=profile[tick+1]||a,s=a.s+(b.s-a.s)*(playing?clamp(carry/100,0,1):0);
  const u=pose(m.way,s,n.size.len),d=delta(p,screen(u.p));
  return Math.abs(dot(d,u.v))<=Math.max(9,n.size.len*z*.5)&&Math.abs(cross2(d,u.v))<=Math.max(8,n.size.wid*z*.5)
 }
 function inspectCar(){
  stop(false);showPlayer();vehicle();
  const row=(k,v)=>'<div class="sStat"><span>'+k+'</span><b>'+esc(v)+'</b></div>';
  const l=m.a,r=m.b,ap=profile[tick],unit=n.size.estimate?'≈ ':'';
  const status=!tick?'Başlangıçta':tick===profile.length-1?'Hedefe ulaştı':'Duraklatıldı';
  openDialog('Otomobil · '+tagId(n),row('Giriş',l.key+' · '+l.name)+row('Hedef',r.key+' · '+r.name)+
   row('Hareket',motionNames[m.turn])+row('Durum',status)+
   row('Senaryo hızı',unit+Math.round(ap.v*3.6)+' km/sa')+
   row('Kalan mesafe',unit+fnum((m.way.L-ap.s)*n.size.px)+' m')+
   tip('Bu denemede tek otomobil var. Başka araçları veya geçiş sırasını beklemez.')+
   sb('resume',tick===profile.length-1?'Tekrar dene':tick?'Devam et':'Başlat','play','full primary'))
 }
 function clickAt(p){
  if(district||regionTool)return regionClick(p);
  if(overview){
   const j=closest(p,nodes.filter(j=>!piece||j.arms.some(a=>piece.includes(a.g))),j=>screen(j.p),19);
   if(j){selectNode(j);return}
   if(listMode==='issues'){
    const q=closest(p,issues.filter(q=>q.p&&!q.node&&(filter==='all'||q.k===filter)),q=>screen(q.p),9);
    if(q)inspectIssue(issues.indexOf(q))
   }
  }else{
   if(inFlow()){
    const c=vehicleAt(p);
    if(c||fleet.chosen||fleet.focus)markTraffic(c);
    return
   }
   const l=laneHit(p,[...n.ins,...n.outs]);
   if(l)selectLane(l);
   else if(hitCar(p))inspectCar();
   else{
    const x=routeHit(p);
    if(x)choose(x)
   }
  }
 }
 track.onpointerdown=e=>{
  if(e.button===2||held)return;
  if(main.classList.contains('showleft')||main.classList.contains('showright')){main.classList.remove('showleft','showright');return}
  const p=eventXY(e);track.focus({preventScroll:true});track.setPointerCapture(e.pointerId);
  const bend=editingCurve&&m&&dist(p,bendHandle(m))<14;
  const l=n&&!inFlow()&&laneHit(p,n.ins);
  const type=e.button===1?'pan':bend?'bend':l?'lane':'pan';
  if(type!=='pan'){stop();showPlayer()}
  held={type,l,id:e.pointerId,start:p,to:p,x:tx,y:ty,moved:false};
  if(type==='bend')held.shift=m.rule?.shift||[0,0]
 };
 track.onpointermove=e=>{
  const p=eventXY(e),q=world(p);$('coords').textContent=fnum(q[0])+' , '+fnum(q[1]);
  if(!held){
   track.removeAttribute('title');
   if(regionTool){regionTool.hover=q;track.style.cursor='crosshair';draw();return}
   if(district){track.style.cursor=district.placing?'crosshair':regionCar(p)||district.showPoints&&closest(p,district.net.places,t=>screen(t.p),10)?'pointer':'grab';return}
   const hot=overview?closest(p,nodes,j=>screen(j.p),17):inFlow()?vehicleAt(p):laneHit(p,[...n.ins,...n.outs])||hitCar(p)||routeHit(p);
   if(hot?.banSign)track.title=banMessage(hot);
   track.style.cursor=editingCurve&&m&&dist(p,bendHandle(m))<14?'move':hot?'pointer':'grab';return
  }
  if(e.pointerId!==held.id)return;
  if(!held.moved&&dist(p,held.start)<(held.type==='bend'?.45:3))return;
  held.moved=true;held.to=p;
  if(held.type==='pan'){
   tx=held.x+p[0]-held.start[0];ty=held.y+p[1]-held.start[1];track.style.cursor='grabbing';camera()
  }else if(held.type==='lane'){
   const l=laneHit(p,n.outs);held.hover=l&&ensure(findPair(held.l,l));
   hint(held.hover?.banSign?banMessage(held.hover):held.hover?held.hover.bad?'Geometrik engel var. Eğriyi düzenle.':'Bıraktığında bu bağlantıya izin verilir.':'Yeşil bir çıkışa bırak.')
  }else{
   const arr=m.base.pts,t=Math.round((arr.length-1)*.5)/(arr.length-1),f=16*t*t*(1-t)*(1-t);
   const shift=along(held.shift,delta(p,held.start),1/(n.lw*z*f)).map(x=>clamp(x,-8,8));
   held.next=shift;held.temp={...m,...tryRoute(m,shift)}
  }
  draw()
 };
 track.onpointerup=e=>{
  if(!held||e.pointerId!==held.id)return;
  const d=held;held=null;track.style.cursor='grab';
  const p=eventXY(e);
  if(!d.moved){if(d.type!=='bend')clickAt(p);return}
  if(d.type==='lane'){
   const l=laneHit(p,n.outs),x=l&&ensure(findPair(d.l,l));
   if(!x){toast('Geçerli bir yeşil çıkışa bırak.');draw();updatePlayer();return}
   if(x.banSign){choose(x);toast(banMessage(x))}
   else if(x.bad){choose(x);toast('Bu bağlantı bir engele takılıyor. Eğriyi düzenleyebilirsin.')}
   else if(allowed(x))choose(x);
   else changeRule(x,true)
  }else if(d.type==='bend'&&d.next){
   const x=m;saveChange(()=>recordRule(x,{shift:d.next}));editingCurve=true;refresh(false)
  }
 };
 track.onpointercancel=()=>{held=null;draw()};
 track.oncontextmenu=e=>{
  e.preventDefault();if(regionTool&&!held){regionCommand('undoPoint');return}if(!n||held||inFlow())return;
  const x=routeHit(eventXY(e));if(x)changeRule(x,!(x.rule?.on??x.auto))
 };
 track.onwheel=e=>{e.preventDefault();if(held)return;zoomAt(Math.exp(-clamp(e.deltaY*(e.deltaMode?18:1),-330,330)*.0019),...eventXY(e));draw()};
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&inSim&&playing){stop(false);showPlayer()}});
 return {neighbourhoodDemo,polygonValid,newDistrict,tickRegion,bodyAt,overlaps,contained,regionNetwork,regionSettings,get district(){return district},readFlows,hoopTest,trafficDemo,presetFlow,prepareFlow,tickFlow,flowSummary,get fleet(){return fleet},compile,get nodes(){return nodes},get pieces(){return pieces},get issues(){return issues},get current(){return n},get move(){return m},get samples(){return profile},get tick(){return tick},get playing(){return playing},get completed(){return completed},allowed,ensure,enter,exit,resize,key,action}
})();

