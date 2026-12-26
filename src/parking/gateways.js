// A gate is anchored to an edge of the facility and to a real approach.
// An endpoint's outward tangent depends on the drawing order, not traffic.
const gateLimit=16,gateNames={both:'Giriş ve çıkış',in:'Giriş',out:'Çıkış',off:'Kapalı'};
function readLotGates(rows,n){
 return rows.slice(0,gateLimit).filter(q=>q&&Number.isInteger(q.i)&&q.i>=0&&q.i<n&&Number.isFinite(q.at)).map(q=>({
  i:q.i,at:clamp(q.at,0,1),rid:Number.isSafeInteger(q.rid)?q.rid:0,axis:Number.isSafeInteger(q.axis)?q.axis:0,
  end:one(q.end,[-1,0,1]),mode:one(q.mode,['auto','in','out','off'])
 }))
}
function lotFaces(o,px){
 const sign=Math.sign(o.p.reduce((s,p,i)=>s+cross2(p,o.p[(i+1)%o.p.length]),0));
 return o.p.map((p,i)=>{
  const q=o.p[(i+1)%o.p.length],len=dist(p,q)*px,u=unit(delta(q,p)),n=[-u[1]*sign,u[0]*sign];
  return {p,q,len,u,n,i}
 })
}
function gateFoot(f,p,px){
 const k=2.2/Math.max(4.4,f.len);
 return clamp(dot(delta(p,f.p),f.u)*px/f.len,k,1-k)
}
function gateSpec(d){
 return {i:d.i,at:d.at,rid:d.g?.o.id??d.ref?.rid??0,axis:d.g?axisOf(d.g.o):d.ref?.axis||0,end:d.end,mode:d.mode||'auto'}
}
function gateOpenEnd(g,e,px){
 const s=endS(g,e);
 if(g.o.pins?.[e]?.n&&jointTable.get(g.o.pins[e].n)?.arms.length>1)return false;
 return !roadLinks.some(v=>(v.a===g&&Math.abs(v.s-s)*px<.45)||(v.b===g&&Math.abs(v.t-s)*px<.45))
}
function gateHidden(g,q,p,edge,px,obstacles){
 const gap=dist(p,edge)*px,N=clamp(Math.ceil(gap/.9),3,40);
 for(const o of obstacles){
  if(o.k==='median'&&!o.filled){
   if(o.level)continue;
   const shape=geoms.get(o.id);
   if(shape)for(let i=1;i<N;i++)if(project(shape,mix(edge,p,i/N)).dist*px<o.w*px*.5+.95)return true
  }else if(o.k==='cross'||o.k==='bump'||o.k==='busStop'||o.k==='circle'){
   if(dist(o.p[0],q)*px<Math.max(3.2,(o.w||0)*px*.53)||o.k==='circle'&&gateOnLine(o.p[0],edge,p).d<o.w*.5)return true
  }else{
   for(let i=1;i<N;i++)if(inside(mix(edge,p,i/N),o.p))return true
  }
 }
 // Never construct a driveway across an intervening carriageway.
 for(const h of roads){
  if(h===g||h.o.level||h.o.k!=='road')continue;
  const pad=width(h.o)*.55;
  if(Math.max(p[0],edge[0])+pad<h.xmin||Math.min(p[0],edge[0])-pad>h.xmax||Math.max(p[1],edge[1])+pad<h.ymin||Math.min(p[1],edge[1])-pad>h.ymax)continue;
  for(let j=1;j<N;j++){
   const w=transitionProject(h,mix(edge,p,j/N));
   if(w.dist<width(h.o)*.46)return true
  }
 }
 return false
}
function gateOnLine(p,a,b){
 const v=delta(b,a),t=clamp(dot(delta(p,a),v)/(dot(v,v)||1),0,1),q=mix(a,b,t);
 return {p:q,d:dist(p,q),t}
}
function signBlocksGate(g,flow,terminal,side,s,px){
 const turns=side===flow?['banR','turnL','leftNow','upL','ahead']:['banL','turnR','rightNow','upR','ahead'];
 return (g.signs||[]).some(o=>{
  if(!facesFlow(g,o,flow))return false;
  const gap=(s-o.at*g.L)*flow*px;
  return trafficFaces(o).some(f=>['entry','closed','pedZone'].includes(f.type)||
   !terminal&&gap>=0&&gap<17&&turns.includes(f.type))
 })
}
function gateUses(r,px){
 const {g,s,terminal,side,mode}=r;
 if(!g||r.error)return 'off';
 const oneway=g.o.dir,flow=oneway||side;
 const opposite=!terminal&&!oneway&&g.o.f===1&&g.o.b===1&&!separate(g.o)&&['dash','none'].includes(g.o.mark)&&g.o.curbPark==='none';
 const enter=(!terminal||!oneway||oneway===side)&&mode!=='out'&&mode!=='off';
 const leave=(!terminal||!oneway||oneway===-side)&&mode!=='in'&&mode!=='off';
 const open=(dir,turn)=>!signBlocksGate(g,dir,!turn,side,s,px);
 const canIn=enter&&(open(flow,!terminal)||opposite&&open(-flow,true));
 const canOut=leave&&(open(terminal?-side:flow,false)||opposite&&open(-flow,false));
 if(!canIn&&!canOut&&(enter||leave))r.error='Trafik levhası bu yönde geçişi yasaklıyor.';
 return canIn&&canOut?'both':canIn?'in':canOut?'out':'off'
}
function gateWidth(r,px){
 if(r.terminal&&r.g?.o.dir)return clamp(width(r.g.o)*px,2.5,3.55);
 return r.use==='both'||r.use==='off'&&!r.g?.o.dir?4.4:3.55
}
function gatesOverlap(a,b,px){
 if(a.terminal&&b.terminal&&a.g===b.g&&a.end===b.end)return true;
 const paired=a.terminal&&b.terminal&&a.g?.o.dir&&b.g?.o.dir;
 const clearance=paired?Math.max(2.4,(gateWidth(a,px)+gateWidth(b,px))*.5-.2):3.35;
 if(dist(a.gate,b.gate)*px<clearance)return true;
 // Two driveways must not criss-cross between road and parking aisle.
 if(!a.edge||!b.edge)return false;
 const u=delta(a.gate,a.edge),v=delta(b.gate,b.edge),h=cross2(u,v);
 if(Math.abs(h)<1e-9)return false;
 const p=delta(b.edge,a.edge),i=cross2(p,v)/h,j=cross2(p,u)/h;
 return i>0&&i<1&&j>0&&j<1
}
function gateLink(g,f,at,px,obstacles,end=-1,mode='auto'){
 if(!g||g.o.k!=='road'||g.o.level||f.len<4.4||g.L*px<2.55)return null;
 const p=mix(f.p,f.q,at),n=f.n,terminal=end!==-1;
 let side,s,edge,score,q;
 if(terminal){
  if(!gateOpenEnd(g,end,px)||separate(g.o))return null;
  s=endS(g,end);side=end?1:-1;
  q=edge=frame(g,s).p;
  const dir=endDir(g,end),v=delta(p,edge),d=dist(edge,p)*px;
  if(dot(dir,n)<.38||dot(v,n)*px< -1.35||dot(v,dir)*px< -1.45||d>30)return null;
  if(d>1.7&&(dot(unit(v),dir)<.48||dot(unit(v),n)<.35))return null;
  score=d+Math.abs(cross2(v,dir))*px*1.1;
 }else{
  const a=transitionProject(g,p);if(!a.p)return null;
  q=a.p;s=a.s;side=a.off<0?-1:1;
  if(Math.min(s,g.L-s)*px<4||dot(n,unit(delta(p,q)))<.34||dot(n,unit(frame(g,s).n))*side<.28)return null;
  edge=atRoadLip(g,s,side);
  if(dot(delta(p,edge),n)*px< -1.2||dist(edge,p)*px>30)return null;
  score=dist(edge,p)*px+5*(1-dot(n,unit(delta(p,q))))+Math.max(0,12-Math.min(s,g.L-s)*px);
 }
 if(g.o.pockets.some(t=>pocketRatio(g,t,s)>.005)||gateHidden(g,q,p,edge,px,obstacles))return null;
 const r={g,s,side,edge,gap:dist(edge,p)*px,score,terminal,end,i:f.i,gate:p,n,at,mode};
 r.use=gateUses(r,px);
 if(!r.error&&r.use==='off'&&mode!=='off')r.error='Seçilen yön tek yön kuralıyla uyuşmuyor.';
 return r
}
function atRoadLip(g,s,side){return at(g,s,outer(g,side,s))}
function tipGate(g,e,f,px,obs){
 if(f.len<4.4||g.o.k!=='road'||g.o.level)return null;
 const start=frame(g,endS(g,e)).p,dir=endDir(g,e),gain=dot(dir,f.n);
 if(gain<.38)return null;
 const run=dot(delta(f.p,start),f.n)/gain;
 if(run*px< -1.35||run*px>30)return null;
 const aim=along(start,dir,run),k=gateFoot(f,aim,px);
 if(dist(aim,mix(f.p,f.q,k))*px>2.5)return null;
 return gateLink(g,f,k,px,obs,e)
}
function gateObstacles(){return doc.items.filter(a=>['building','circle','cross','bump','busStop','lot','median'].includes(a.k)||
 a.k==='apron'&&!a.level&&a.kind!=='asphalt'&&!(a.kind==='hatch'&&doc.simulation?.hatch))}
function lotContext(o,px,obstacles){
 const box=geoms.get(o.id),faces=lotFaces(o,px);
 const nearby=roads.filter(g=>{
  if(g.o.k!=='road'||g.o.level)return false;
  const pad=32/px+width(g.o);
  return g.xmax+pad>=box.xmin&&g.xmin-pad<=box.xmax&&g.ymax+pad>=box.ymin&&g.ymin-pad<=box.ymax
 });
 const obs=obstacles.filter(a=>a!==o);
 return {o,px,faces,nearby,obs}
}
function findLotGates(c){
 const {o,px,faces,nearby,obs}=c;
 if(Array.isArray(o.gates)){
  const found=[];
  for(const ref of o.gates){
   const f=faces[ref.i];
   if(!f)continue;
   const gate=mix(f.p,f.q,ref.at);
   const choices=nearby.filter(g=>g.o.id===ref.rid||axisOf(g.o)===ref.axis).map(g=>gateLink(g,f,ref.at,px,obs,ref.end,ref.mode)).filter(Boolean);
   choices.sort((a,b)=>a.score-b.score);
   const t=choices[0]||{...ref,ref,gate,n:f.n,error:'Yol bulunamadı veya geçit kapalı. Yolu yeniden seç.',use:'off'};
   if(t.g&&found.some(a=>a.g&&!a.overlap&&gatesOverlap(a,t,px))){
    t.overlap=true;
    t.error='Kapılar çakışıyor. Konumu değiştir.';t.use='off'
   }
   found.push(t)
  }
  return found
 }
 // Dedicated spurs outrank the arbitrary roadside location of older plans.
 const tips=[];
 for(const g of nearby)for(const e of [0,1]){
  let best=null;
  for(const f of faces){
   if(o.gate&&o.gate<=faces.length&&f.i+1!==o.gate)continue;
   const t=tipGate(g,e,f,px,obs);
   if(t&&(!best||t.score<best.score))best=t
  }
  if(best)tips.push(best)
 }
 const v=[];
 for(const t of tips.sort((a,b)=>a.score-b.score)){
  if(!v.some(r=>gatesOverlap(r,t,px)))v.push(t);
  if(v.length===gateLimit)break
 }
 return v.sort((a,b)=>a.i-b.i||a.at-b.at)
}
function closestSideGate(c,i,x){
 const f=c.faces[i];
 let best=null;
 for(const g of c.nearby){
  const r=gateLink(g,f,x/f.len,c.px,c.obs);
  if(r&&(!best||r.score<best.score))best=r
 }
 return best
}
// Preserve manually placed gates when an edge is subdivided or one of its
// ends is deleted. Reproject its previous position on the new perimeter.
function remapLotEdges(o,old){
 if(o.k!=='lot'||!o.gates)return;
 for(const g of o.gates){
  const p=mix(old[g.i],old[(g.i+1)%old.length],g.at);
  let best={d:Infinity};
  for(let i=0;i<o.p.length;i++){
   const q=gateOnLine(p,o.p[i],o.p[(i+1)%o.p.length]);
   if(q.d<best.d)best={...q,i}
  }
  g.i=best.i;g.at=best.t
 }
}
