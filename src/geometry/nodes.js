const drawHints=new WeakMap();
let pickedJoint=0,hoverJoint=0;
const pinPos=(o,e)=>e?o.p.at(-1):o.p[0];
// Keep the full cross section, including when a median has been cut away.
// The lane geometry is independent of dashed paint and its clipping intervals.
function captureLane(p,k,except,vertex){
 const road=except?geoms.get(except)?.o:defaults[k];
 if(!road)return null;
 const end=vertex===0?0:vertex===road.p?.length-1?1:-1,old=road.pins?.[end]?.n;
 const prev=end>=0?road.p[end?road.p.length-2:1]:pts.at(-1);
 let best=null;
 for(const g of roads){
  const o=g.o,portal=o.level!==road.level;
  if(o.id===except||!canSee(layerFor[o.k])||portal&&(o.k!=='road'||k!=='road'||o.level*road.level!==0||vertex>=0&&end<0))continue;
  const pad=12/z+width(o)+(g.edgePad||0);
  if(g.xmin-pad>p[0]||g.xmax+pad<p[0]||g.ymin-pad>p[1]||g.ymax+pad<p[1])continue;
  const n=transitionProject(g,p);
  if(n.dist>pad)continue;
  const divided=!!separate(o),lw=o.lw||o.w;
  const cap=Math.min(g.L*.18,Math.max(8/z,divided?lw*.23:0));
  let s=n.s;
  if(s<cap)s=0;else if(g.L-s<cap)s=g.L;
  const e=endAt(g,s);
  if(portal&&(e<0||prev&&dot(endDir(g,e),unit(delta(prev,endPoint(g,e))))<.4))continue;
  if(old&&o.pins?.some(t=>t?.n===old)&&dist(p,pinPos(road,end))<Math.min(10/z,lw*.25))continue;
  let gap=divided&&g.isle?.hide.some(([a,b])=>s>=a-.001&&s<=b+.001);
  if(o.dual&&g.pairedMedian?.isle.hide.length){
   const m=g.pairedMedian,x=project(m,at(g,s)).s;
   gap=m.isle.hide.some(([a,b])=>x>=a-.001&&x<=b+.001)
  }
  const all=[];
  function put(off,d,i,kind){
   let station=s,q=at(g,s,off);
   if(gap&&kind==='lane'&&e<0&&(g.samples.length>2||g.profiles||g.isle?.knots.length)){
    // The orthogonal projection on a curved spine is not necessarily the
    // nearest point on its offset lane. Refine against that lane itself.
    const pt=u=>at(g,u,laneMid(g,d,i,u)),h=Math.min(.015*lw,.008*g.L);
    for(let j=0;j<4;j++){
     const l=Math.max(0,station-h),r=Math.min(g.L,station+h),v=delta(pt(r),pt(l));
     const u=clamp(station+(r-l)*dot(delta(p,q),v)/(dot(v,v)||1),Math.max(0,s-lw),Math.min(g.L,s+lw));
     const trial=pt(u);
     if(dist(trial,p)>=dist(q,p)-1e-7)break;
     station=u;q=trial
    }
   }
   if(q[0]<0||q[0]>doc.W||q[1]<0||q[1]>doc.H)return;
   if(all.some(t=>dist(t.p,q)<.00001))return;
   all.push({p:q,d,i,kind,s:station})
  }
  if(!divided||e>=0||gap)put(0,0,-1,'axis');
  if(!portal&&o.k==='road')for(const d of [1,-1]){
   const count=lanes(o,d);if(!count)continue;
   for(let i=0;i<count;i++)put(laneMid(g,d,i,s),d,i,'lane');
   if(divided&&count>1)put((laneEdge(g,d,0,s)+laneEdge(g,d,count,s))/2,d,-1,'dir')
  }
  for(const c of all){
   const err=dist(p,c.p)*z,axis=c.kind==='axis',lane=c.kind==='lane';
   const range=gap?Math.max(11,.52*lw*z):divided&&e>=0?Math.max(11,.32*lw*z):10;
   if(err>range||portal&&err>10)continue;
   const cost=err+(portal?1:0)+(lane&&lw*z<4?1.5:0)-(e<0?0:1.25)-(axis&&divided&&e>=0&&separate(road)?1.25:0);
   if(best&&cost>=best.cost)continue;
   const face=c.d>0?'A → B':'B → A';
   const text=portal?'Seviye geçişi · Yol ucu':lane?face+' · '+(c.i+1)+'. şerit':c.kind==='dir'?face+' · Taşıt yolu merkezi':e<0?'Yol merkezi':divided?'Bölünmüş yol · Uç merkezi':o.pins?.[e]?.n?'Ortak bağlantı':'Yol ucu';
   best={...c,g,all,cost,text,err,gap,anchor:{host:o.id,s:c.s,d:c.d,i:c.i}}
  }
 }
 // A previously separated pair also has a centre at its common end face.
 // Never make the loose divider itself a node in the vehicle graph.
 if(separate(road)&&canSee('ways'))for(const m of isles){
  if(!m.o.dual||m.o.k!=='median'||(m.o.level||0)!==road.level)continue;
  for(const e of [0,1]){
   const mid=endPoint(m,e),limit=width(road)*.55+11/z;
   if(dist(p,mid)>limit)continue;
   const sides=[],ends=[];
   for(const h of roads){
    if(h.o.dual!==m.o.dual||h.o.level!==road.level||!h.o.dir||h.o.id===except)continue;
    const tip=endPoint(h,e),w=width(h.o),D=dist(tip,mid);
    if(Math.abs(D-(m.o.w+w)*.5)>h.o.lw*.33||dot(endDir(h,e),endDir(m,e))<.88)continue;
    sides.push(along(tip,unit(delta(tip,mid)),w/2));ends.push({id:h.o.id,e})
   }
   if(sides.length!==2||dot(delta(sides[0],mid),delta(sides[1],mid))>=0)continue;
   const q=mix(...sides,.5),err=dist(q,p)*z;
   if(err<=Math.max(11,road.lw*z*.32)&&(!best||err-2.5<best.cost))best={p:q,all:[],kind:'axis',err,cost:err-2.5,text:'Bölünmüş yol · Uç merkezi',anchor:{pair:ends,mid:m.o.id,e}}
  }
 }
 return best
}
// Use the same circular stations as the routing graph. A radial pin is
// independent of junction pins on the approach and survives resize and save.
function ringSnap(p,road,best){
 if(road?.level!==0||!canSee(layerFor.circle))return best;
 for(const r of ringWays.values()){
  const {c:center,R:outer,mid}=r,d=dist(center,p);
  if(d>outer+10/z)continue;
  // A street drawn through the island must not steal the circular lane.
  if(best?.g&&!best.g.o.level&&dist(best.p,center)<outer-1e-6)best=null;
  for(const radius of [mid,outer,0]){
   const err=Math.abs(d-radius)*z;
   const range=radius===mid?Math.max(10,r.w*z*.26):radius?8:7;
   if(err>Math.min(range,outer*z*.28)||best&&(best.kind==='ring'?best.err<=err:best.err+.35<err))continue;
   const angle=r.angle(p),q=r.point(angle,radius);
   if(q[0]<0||q[1]<0||q[0]>doc.W||q[1]>doc.H)continue;
   const anchor={circle:r.o.id,orbit:radius===mid?'lane':radius?'outer':'center',angle};
   best={kind:'ring',center,radius,p:q,err,lane:radius===mid,anchor,
    text:radius===mid?'Dönel kavşak · Şerit ortası':radius?'Dönel kavşak · Dış kenar':'Dönel kavşak · Merkez'}
  }
 }
 return best
}
// Sample the left asphalt boundary in driving direction. Independent ways
// can have unequal widths, opposite digitisation and unrelated vertices.
function medianSnap(p,except){
 const reach=10/z,edges=[],level=geoms.get(except)?.o.level;
 for(const g of roads){
  const o=g.o;
  if(o.k!=='road'||!o.dir||level!=null&&o.level!==level)continue;
  const margin=reach+width(o)+(g.edgePad||0)+o.lw*2;
  if(g.xmin-margin>p[0]||g.xmax+margin<p[0]||g.ymin-margin>p[1]||g.ymax+margin<p[1])continue;
  if(!g.medianEdge){
   const f=pathFrames(g),line=offList(f,s=>outer(g,-o.dir,s));
   if(o.dir<0)line.reverse();
   g.medianEdge=line.slice(1).map((b,i)=>{
    const a=line[i],v=unit(delta(b,a));
    return {g,a,b,v}
   })
  }
  for(const e of g.medianEdge){
   const {a,b,v}=e,d=delta(p,a);
   if(dot(d,v)<-reach-o.lw||dot(delta(p,b),v)>reach+o.lw||Math.abs(cross2(v,d))>reach+2*o.lw)continue;
   edges.push(e)
  }
 }
 let best=null;
 for(let i=1;i<edges.length;i++)for(let k=0;k<i;k++){
  const a=edges[i],b=edges[k],A=a.g.o,B=b.g.o;
  if(A.id===B.id||A.level!==B.level||dot(a.v,b.v)>-.92)continue;
  // The transverse section must hit both finite edges. Never extrapolate
  // through a break in either carriageway.
  const u=unit(delta(a.v,b.v)),x=q=>dot(delta(q,p),u);
  const lo=Math.max(x(a.a),x(b.b)),hi=Math.min(x(a.b),x(b.a));
  if(hi<lo-1e-6||lo>reach||hi<-reach)continue;
  const t=clamp(0,lo,hi),cut=e=>along(e.a,e.v,(t-x(e.a))/dot(e.v,u));
  const l=cut(a),r=cut(b),gap=cross2(u,delta(l,r));
  if(gap<-.0001||gap>3*Math.min(A.lw,B.lw))continue;
  const q=mix(l,r,.5),err=dist(q,p)*z;
  if(err>10||best&&best.err<=err||q[0]<0||q[0]>doc.W||q[1]<0||q[1]>doc.H)continue;
  if(roads.some(h=>{
   if(h===a.g||h===b.g||h.o.level!==A.level||h.o.k!=='road')return false;
   const pad=width(h.o)+(h.edgePad||0);
   if(h.xmin-pad>q[0]||h.xmax+pad<q[0]||h.ymin-pad>q[1]||h.ymax+pad<q[1])return false;
   const m=project(h,q);
   return m.s>.001&&m.s<h.L-.001&&m.dist<Math.abs(outer(h,Math.sign(m.off)||1,m.s))
  }))continue;
  best={p:q,err,edges:[l,r],kind:'medianGap',text:'Refüj ortası'}
 }
 return best
}
function laneMarkers(q){
 if(q.kind==='medianGap')return line(q.edges,'#14b89a',2/z)+dotHandle(q.p,true,'#08765e',5.4);
 if(q.kind==='ring'){
  const color=q.lane?'#157ad4':'#e77817';
  return (q.lane?circle(q.center,q.radius,'none','#61c8ff',1.6/z,'stroke-dasharray="'+6/z+' '+4/z+'"'):'')+dotHandle(q.p,true,color,5.4)
 }
 let s='';
 if(q.all.length>1&&width(q.g.o)*z>18){
  const a=q.all.slice().sort((x,y)=>dot(delta(x.p,y.p),frame(q.g,q.s).n));
  s+=line([a[0].p,a.at(-1).p],'#f4fffe',1.1/z,'opacity=".85" stroke-dasharray="'+3/z+' '+2/z+'"');
  for(const c of a)if(dist(c.p,q.p)*z>=8)s+=dotHandle(c.p,false,c.kind==='lane'?'#1586de':'#08765e',3.1)
 }
 return s+dotHandle(q.p,true,q.kind==='lane'?'#157ad4':'#e77817',5.4)
}
function nearbyJoint(p){
 let hit=null,r=12/z;
 for(const j of jointTable.values()){
  const d=dist(j.p,p);
  if(d<r){hit=j;r=d}
 }
 return hit
}
function jointDrawing(){
 let s='';
 const j=jointTable.get(hoverJoint)||jointTable.get(pickedJoint);
 if(j)for(const a of j.arms){
  const p=a.g.samples;
  s+=line(p,'#21b894',4/z,'stroke-linecap="round" opacity=".85"');
  if(dist(j.p,endPoint(a.g,a.e))*z>6)s+=line([j.p,endPoint(a.g,a.e)],'#ffc658',2/z)+dotHandle(endPoint(a.g,a.e),true,'#1480db',3.6)
 }
 for(const n of jointTable.values()){
  const active=n===j,r=active?7:clamp(Math.sqrt(n.arms.length)*2.8,4,6);
  s+=circle(n.p,r/z,active?'#e47712':n.arms.length>2?'#087b64':'#2f70b7','white',1.75/z);
  if(active)s+=circle(n.p,11/z,'none','#f59925',1.7/z)
 }
 return s
}
function jointPanel(){
 const j=jointTable.get(pickedJoint);
 let s=sect(heading('Bağlantılar',badge(jointTable.size+' nokta'))+tip('Bir noktayı sürüklediğinde bağlı tüm yol uçları birlikte taşınır. Tek kolu ayırmak için Seç ve düzenle ile o yolun ucunu taşı.'));
 if(j)s+=sect(heading('Bağlı yollar',badge(String(j.arms.length)))+j.arms.map(({g,e,pin})=>btn('armSelect',esc(g.o.name||'Yol '+g.o.id)+' · '+(e?'B':'A')+(pin.host&&pin.i>=0?' · Ş'+(pin.i+1):''),'road','full mini', 'data-i="'+g.o.id+'"')).join(''));
 return s+sect(tip('Yeşil noktalar kavşakları, mavi noktalar iki yol arasındaki bağlantıları gösterir. Turuncu nokta seçilidir.')+btn('doneNodes','Bitir','check','full primary'))
}
function downJoint(e,p){
 const j=nearbyJoint(p);
 pickedJoint=hoverJoint=j?.id||0;inspector();preview();
 if(!j){startDrag(e,p,'pan');return}
 startDrag(e,p,'node');
 drag.j=j;drag.original=j.arms.map(a=>({o:a.g.o,e:a.e,p:pinPos(a.g.o,a.e).slice()}))
}
function moveJoint(d,p){
 if(!d.changed){d.before=snapshot();d.changed=true}
 let [x,y]=delta(p,d.start);
 for(const a of d.original){x=clamp(x,-a.p[0],doc.W-a.p[0]);y=clamp(y,-a.p[1],doc.H-a.p[1])}
 for(const {o,e,p:q} of d.original)o.p[e?o.p.length-1:0]=[q[0]+x,q[1]+y];
 if(!d.previewFrame)d.previewFrame=requestAnimationFrame(()=>{
  d.previewFrame=0;if(drag!==d)return;
  let s='';
  for(const {o,e} of d.original){
   const g=shape(o);s+=line(g.samples,'#063d37',width(o),'opacity=".6"')+line(g.samples,'#55f5c9',2/z)+dotHandle(pinPos(o,e),true,'#e47712',5)
  }
  $('overlay').innerHTML=s
 })
}
function finishLinkEdit(d){
 if(d.type==='node'){
  bakeNetwork(new Set(d.original.map(v=>v.o.id)));return
 }
 const o=doc.items.find(v=>v.id===d.id);
 if(!o)return;
 if(o.k==='apron'){if(d.type==='vertex')setApronTie(o,d.i,apronGuide);else if(d.type==='move')delete o.ties;return}
 if(o.k==='median'&&o.dual&&o.pins){
  if(d.type==='move')delete o.pins;
  if(d.type==='vertex'&&(d.i===0||d.i===o.p.length-1))o.pins[d.i?1:0]=null
 }
 if(!roadLike(o)||!['vertex','move'].includes(d.type))return;
 if(d.type==='vertex'){
  const e=d.i===0?0:d.i===o.p.length-1?1:-1;
  if(e!==-1){
   const old=o.pins?.[e];
   (o.pins??=[null,null])[e]=!laneGuide&&!taperGuide&&old?.n?{free:true}:null;
   if(laneGuide?.anchor)attachRoadEnd(o,e,laneGuide.anchor)
  }else if(laneGuide?.anchor?.host)dockAtVertex(o,d.i,laneGuide.anchor)
 }else delete o.pins;
 bakeNetwork(new Set([o.id]))
}
function selectJointTool(){
 if(!doc.network||roadLinks.some(u=>(u.ea===-1||u.eb===-1)&&!doc.items.some(o=>o.k==='circle'&&dist(o.p[0],at(u.a,u.s))<o.w*.5))){
  historyPush();bakeNetwork();changed();render()
 }
 pickedJoint=hoverJoint=0
}

function apronAnchor(p,level){
 let best=null,r=10/z;
 const put=(q,m,text)=>{const d=dist(q,p);if(d<=r){best={p:q,m,text};r=d}};
 for(const c of cornerSet)if(c.a.o.level===level){
  let q=c.q;
  const f=c.face?.fit||(c.record&&(c.record.reachA?cornerForm(c,c.record):fitCorner(c,c.record.r)));
  if(f){
   q=f.center||along(f.C,unit([f.na[0]+f.nb[0],f.na[1]+f.nb[1]]),-f.R);
   for(const a of [f.p,f.end])put(a,{id:c.a.o.id,at:c.key.u,side:c.key.da,peer:c.b.o.id,peerAt:c.key.v,peerSide:c.key.db,part:a===f.p?1:2},'Kavis ucu')
  }
  put(q,{id:c.a.o.id,at:c.key.u,side:c.key.da,peer:c.b.o.id,peerAt:c.key.v,peerSide:c.key.db},'Kavşak köşesi')
 }
 for(const g of roads)if(g.o.k==='road'&&g.o.level===level)for(const e of [0,1])for(const side of [-1,1]){
  if(g.mouths?.[e]||!mouthVisible(g,side,endS(g,e)))continue;
  put(shapeEdgePoint(g,side,endS(g,e)),{id:g.o.id,at:e,side},'Asfalt ucu')
 }
 if(!best&&level===0&&canSee(layerFor.circle))for(const way of ringWays.values()){
  const angle=way.angle(p);
  put(way.point(angle,way.outer),{id:way.o.id,at:ringPhase(angle)/ringTurn,side:1},'Dönel kavşak · Asfalt kenarı')
 }
 if(!best){
  const t=shapeEdgeNear(p,8/z,level);
  if(t)best={p:t.p,m:{id:t.g.o.id,at:t.s/t.g.L,side:t.side},text:'Yol kenarı'}
 }
 return best
}
function setApronTie(o,i,a){
 if(!a&&!o.ties)return;
 o.ties??=o.p.map(()=>null);
 o.ties[i]=a?.m?clone(a.m):null
}
function followAprons(){
 for(const o of doc.items)if(o.k==='apron'&&o.ties){
  for(const [i,m] of o.ties.entries()){
   const ring=ringWays.get(m?.id);
   if(ring&&o.p[i]&&!o.level){o.p[i]=ring.point(m.at*ringTurn,ring.outer);continue}
   const g=geoms.get(m?.id);
   if(!m||!o.p[i]||g?.o.k!=='road'||g.o.level!==o.level)continue;
   let q=shapeEdgePoint(g,m.side,m.at*g.L);
   if(m.peer){
    const c=cornerSet.filter(c=>c.a===g&&c.b.o.id===m.peer&&c.key.da===m.side&&c.key.db===m.peerSide).sort((a,b)=>Math.abs(a.key.u-m.at)-Math.abs(b.key.u-m.at))[0];
    if(!c)continue;
    m.at=c.key.u;m.peerAt=c.key.v;
    const f=c.face?.fit||(c.record&&(c.record.reachA?cornerForm(c,c.record):fitCorner(c,c.record.r)));
    q=!f?c.q:m.part===1?f.p:m.part===2?f.end:f.center||along(f.C,unit([f.na[0]+f.nb[0],f.na[1]+f.nb[1]]),-f.R)
   }
   o.p[i]=q.slice()
  }
  geoms.set(o.id,shape(o))
 }
}
function readApron(o,q){
 if(o.k!=='apron'||!Array.isArray(q.ties))return;
 o.ties=o.p.map((p,i)=>{
  const m=q.ties[i];
  if(!Number.isSafeInteger(m?.id))return null;
  return {id:m.id,at:num(m.at,0,1),side:m.side===1?1:-1,...(Number.isSafeInteger(m.peer)?{peer:m.peer,peerAt:num(m.peerAt,0,1,.5),peerSide:m.peerSide===1?1:-1,part:one(m.part,[0,1,2])}:{})}
 })
}
