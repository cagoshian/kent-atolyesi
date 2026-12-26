// A roundabout has one closed, directed centreline. Its angular station is
// measured from the east. Cars and buses circulate in decreasing SVG angles.
const ringWays=new Map(),ringTurn=2*Math.PI;
const ringPhase=t=>((t%ringTurn)+ringTurn)%ringTurn;
function ringWay(o){
 const c=o.p[0],R=o.w*.5,w=Math.min(o.ring,.95*R),mid=R-w*.5;
 const angle=p=>Math.atan2(p[1]-c[1],p[0]-c[0]);
 const point=(t,r=mid)=>[c[0]+r*Math.cos(t),c[1]+r*Math.sin(t)];
 return {o,c,R,w,mid,angle,point,L:ringTurn*mid,outer:R,ports:new Map()}
}
function prepareRingWays(){
 ringWays.clear();
 for(const o of doc.items)if(o.k==='circle'&&o.ring>0)ringWays.set(o.id,ringWay(o));
 for(const o of doc.items)if(o.pins&&!o.level)for(const e of [0,1]){
  const pin=o.pins[e],r=ringWays.get(pin?.circle);
  if(!r)continue;
  const q=r.point(pin.angle,pin.orbit==='outer'?r.R:pin.orbit==='center'?0:r.mid);
  if(q[0]>=0&&q[1]>=0&&q[0]<=doc.W&&q[1]<=doc.H)o.p[e?o.p.length-1:0]=q
 }
}
// Analytic segment/circle intersections. Ignore tangencies (zero open width).
function ringCrossings(c,r,p,v){
 const q=delta(p,c),a=dot(v,v),b=dot(v,q),D=b*b-a*(dot(q,q)-r*r);
 if(a<1e-14||D<=1e-12*a*r*r)return [];
 const h=Math.sqrt(D);
 return [(-b-h)/a,(-b+h)/a].filter(u=>u>=-1e-7&&u<=1.0000001).map(u=>clamp(u,0,1))
}
function ringContacts(r,g){
 if(g.o.level)return [];
 if(r.ports.has(g))return r.ports.get(g);
 const {c,R}=r,pad=R*1.055+.01;
 if(c[0]+pad<g.xmin||c[0]-pad>g.xmax||c[1]+pad<g.ymin||c[1]-pad>g.ymax)return [];
 const ports=[],fr=pathFrames(g);
 const put=(s,step)=>{
  if((step>0?g.L-s:s)<1e-5||ports.some(v=>Math.abs(v.s-s)<1e-5&&v.step===step))return;
  const p=at(g,s),angle=r.angle(p);
  ports.push({s,step,angle,lane:r.point(angle)})
 };
 for(let i=1;i<fr.length;i++){
  const a=fr[i-1],b=fr[i],v=delta(b.p,a.p);
  for(const u of ringCrossings(c,R,a.p,v)){
   const radial=delta(along(a.p,v,u),c);
   put(a.s+u*(b.s-a.s),dot(v,radial)>0?1:-1)
  }
 }
 for(const e of [0,1]){
  const s=endS(g,e),p=at(g,s),D=dist(c,p);
  if(D>=R-1e-6&&D<R*1.045+.01&&dot(unit(delta(p,c)),outward(g,e))>.1)put(s,e?-1:1)
 }
 r.ports.set(g,ports);return ports
}
// Only the intervals actually inside the ring may hide a median. Clamping
// the closest point to a short approach and applying a full chord overcuts it.
function clipRingMedian(g,r){
 const {c,R}=r;
 if(c[0]+R<g.xmin-width(g.o)||c[0]-R>g.xmax+width(g.o)||c[1]+R<g.ymin-width(g.o)||c[1]-R>g.ymax+width(g.o))return;
 const steps=[0,...g.lens,...g.extra,...g.isle.knots.map(t=>t.s),g.L].filter(s=>s>=0&&s<=g.L).sort((a,b)=>a-b);
 let s=0,p=medSample(g,0).p;
 for(const t of steps){
  if(t-s<1e-6)continue;
  const q=medSample(g,t).p,v=delta(q,p),cuts=[0,...ringCrossings(c,R,p,v),1];
  for(let j=1;j<cuts.length;j++){
   const lo=cuts[j-1],hi=cuts[j];
   if(hi-lo>1e-7&&dist(c,along(p,v,(lo+hi)/2))<R)g.isle.hide.push([s+lo*(t-s),s+hi*(t-s)])
  }
  p=q;s=t
 }
}
// Find exposed junction mouths on the actual asphalt perimeter. The straight
// arm follows the edited road edge. The other arm traces the circular edge
// up to the next entrance, wrapping across the 0/2π seam when necessary.
function addRingCorners(candidates,asphalt){
 for(const r of ringWays.values()){
  if(!canSee(layerFor.circle))continue;
  const {c,outer:R}=r,roots=[];
  const near=asphalt.filter(a=>{
   const pad=R+width(a.o)+(a.edgePad||0);
   return !a.o.level&&c[0]+pad>=a.xmin&&c[0]-pad<=a.xmax&&c[1]+pad>=a.ymin&&c[1]-pad<=a.ymax
  });
  for(const a of near)for(const da of [-1,1])for(const e of a.edges[da>0?1:0]){
   for(const u of ringCrossings(c,R,e.a,e.v)){
    const q=along(e.a,e.v,u),rad=unit(delta(q,c)),sa=dot(rad,e.v)>0?1:-1;
    const A=unit(e.v).map(x=>x*sa),db=sa*da,B=normal(rad).map(x=>x*db);
    const angle=Math.acos(clamp(dot(A,B),-1,1)),bis=unit([A[0]+B[0],A[1]+B[1]]);
    const s=e.from+u*(e.to-e.from),theta=r.angle(q);
    if(angle<.1||angle>Math.PI-.1||(sa>0?a.L-s:s)<.01)continue;
    const probe=along(q,bis,Math.min(.01*R,a.o.lw*.02));
    if(near.some(g=>g!==a&&inside(probe,g.outsideHull)))continue;
    if(roots.some(k=>dist(k.q,q)<.0001))continue;
    const armA=cornerArm(a,e,sa,da,q);
    if(armLength(armA)<.02)continue;
    roots.push({a,da,db,q,theta,s,A,B,bis,angle,armA,rad})
   }
  }
  for(const h of roots){
   const {a,da,db,q,theta,s,A,B,bis,angle,armA,rad}=h;
   let sweep=Math.PI*.44;
   for(const k of roots)if(k!==h)sweep=Math.min(sweep,ringPhase((k.theta-theta)*db)*.495);
   if(sweep*R<.025)continue;
   const pts=[q],normals=[rad],steps=Math.max(5,Math.ceil(sweep*68));
   for(let j=1;j<=steps;j++){
    const p=r.point(theta+db*sweep*j/steps,R);
    pts.push(p);normals.push(unit(delta(p,c)))
   }
   const lw=Math.min(a.o.lw,r.w),armB={pts,normals,v:B,n:rad,lw};
   const b={o:{id:r.o.id,k:'circle',level:0,w:r.w,lw,bike:0,walk:r.o.walk,line:false,ringMargin:2*(r.R-R)},L:r.L,ring:r};
   const key={a:a.o.id,b:r.o.id,da,db,u:clamp(s/a.L,0,1),v:ringPhase(theta)/ringTurn};
   const limit=Math.min(2000,Math.min(armLength(armA),armLength(armB))*.96*Math.tan(angle/2));
   candidates.push({a,b,A,B,bis,angle,key,q,limit,armA,armB,record:null})
  }
 }
}
