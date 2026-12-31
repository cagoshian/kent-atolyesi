const hypot=Math.hypot,dist=(p,q)=>hypot(p[0]-q[0],p[1]-q[1]),mix=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t],delta=(p,q)=>[p[0]-q[0],p[1]-q[1]],unit=v=>{let l=hypot(...v)||1;return [v[0]/l,v[1]/l]},dot=(p,q)=>p[0]*q[0]+p[1]*q[1],cross2=(p,q)=>p[0]*q[1]-p[1]*q[0],ang=(p,q)=>Math.atan2(q[1]-p[1],q[0]-p[0])*180/Math.PI;
const pair=p=>round(p[0],3)+' '+round(p[1],3),dpath=p=>p.length?'M'+p.map(pair).join('L'):'',polygon=p=>dpath(p)+'Z';
function shape(o){
 const junctionVertices=o.junctionVertices?.length?new Set(o.junctionVertices):null;
 const points=o.p;let samples=[],owners=[],lens=[],L=0;
 function add(p,owner){let l=samples.length?dist(samples.at(-1),p):0;if(samples.length&&l<1e-5)return;L+=l;samples.push(p);owners.push(owner);lens.push(L)}
 add(points[0],0);
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],c=points[i+1];
  if(!o.s||!c||junctionVertices?.has(i)||Math.min(dist(a,b),dist(b,c))<.001){add(b,i-1);continue}
  const r=Math.min(width(o)*(o.k==='metro'?10:2.3),dist(a,b)*.45,dist(b,c)*.45),u=mix(b,a,r/dist(a,b)),v=mix(b,c,r/dist(c,b));
  add(u,i-1);
  const steps=clamp(Math.ceil(Math.sqrt(r)*2),4,18);
  for(let j=1;j<=steps;j++){let t=j/steps;add(mix(mix(u,b,t),mix(b,v,t),t),t<=.5?i-1:i)}
 }
 if(closedArea(o.k)||o.filled)add(points[0],points.length-1);
 if(!L)add([points[0][0]+.001,points[0][1]],0);
 let normals=[],segments=[],xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
 for(let i=0;i<samples.length;i++){
  let p=samples[i],q=samples[i+1],a=samples[i-1];
  xmin=Math.min(xmin,p[0]);xmax=Math.max(xmax,p[0]);ymin=Math.min(ymin,p[1]);ymax=Math.max(ymax,p[1]);
  const next=unit(q?delta(q,p):delta(p,a)),prev=a?unit(delta(p,a)):next;
  let t=unit([next[0]+prev[0],next[1]+prev[1]]);
  if(!t[0]&&!t[1])t=next;
  let f=1/Math.max(.62,dot(t,next));normals.push([-t[1]*f,t[0]*f]);
  if(q)segments.push({p,q,v:delta(q,p),dx:q[0]-p[0],dy:q[1]-p[1],s:lens[i],l:lens[i+1]-lens[i],i,owner:owners[i+1]})
 }
 return {o,L,samples,lens,segments,normals,xmin,xmax,ymin,ymax,gaps:[],extra:[]}
}
function indexAt(g,s){let lo=0,hi=g.lens.length-1;while(hi-lo>1){let mid=(lo+hi)>>1;if(g.lens[mid]<=s)lo=mid;else hi=mid}return lo}
function frameBase(g,s){
 s=clamp(s,0,g.L);const i=indexAt(g,s),seg=g.segments[i],t=clamp((s-seg.s)/seg.l,0,1),p=mix(seg.p,seg.q,t),n=mix(g.normals[i],g.normals[i+1],t);
 return {p,n,s}
}
function frame(g,s){
 const f=frameBase(g,s);
 const base=g.joins?taperFrame(g,f.p,f.n,f.s):f;
 const arm=forkAt(g,f.s);
 return arm?forkFrame(arm,base):base
}
const offset=(fr,w)=>[fr.p[0]+fr.n[0]*w,fr.p[1]+fr.n[1]*w],at=(g,s,w=0)=>offset(frame(g,s),w);
function pathFrames(g,start=0,end=g.L){
 let a=clamp(start,0,g.L),b=clamp(end,0,g.L);
 if(b<=a+1e-6)return [];
 if(a===0&&b===g.L&&g.all)return g.all;
 let list=[a];for(let i=indexAt(g,a)+1;g.lens[i]<b-.0001;i++)list.push(g.lens[i]);
 for(let s of g.extra)if(s>a&&s<b)list.push(s);
 list.push(b);if(g.extra.length)list.sort((a,b)=>a-b);
 let out=list.map(s=>frame(g,s));if(a===0&&b===g.L)g.all=out;return out
}
const offList=(frames,w)=>frames.map(fr=>offset(fr,typeof w==='function'?w(fr.s):w));
function project(g,p){
 let best={dist:Infinity};
 for(const e of g.segments){
  let t=clamp(dot(delta(p,e.p),e.v)/(e.l*e.l),0,1),q=mix(e.p,e.q,t),d=dist(p,q);
  if(d<best.dist)best={dist:d,p:q,s:e.s+e.l*t,owner:e.owner,angle:ang(e.p,e.q),off:cross2(e.v,delta(p,e.p))/e.l}
 }
 return best
}
function inside(p,poly){let f=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){
 const [x,y]=poly[i],[u,v]=poly[j];if((y>p[1])!==(v>p[1])&&p[0]<(u-x)*(p[1]-y)/(v-y)+x)f=!f
}return f}
function area(p){return Math.abs(p.reduce((t,v,i)=>t+cross2(v,p[(i+1)%p.length]),0)/2)}
function pocketSpan(g,t){
 if(isBay(t))return baySpan(g,t);
 const end=t.at*g.L,available=t.flow===1?end:g.L-end,len=Math.min(t.len,available),tap=Math.min(len*.85,t.taper);
 return {end,len,tap,begin:end-len*t.flow,full:end-(len-tap)*t.flow}
}
function pocketRatio(g,t,s){
 if(isBay(t))return bayRatio(g,t,s);
 let {end,len,tap}=pocketSpan(g,t),d=(end-s)*t.flow;
 if(t.uturn&&d<0)return 1-easeRoad(-d/(t.gap||g.o.lw*2.5));
 if(d<-.00001||d>len+.00001||len<=0)return 0;
 let q=tap?clamp((len-d)/tap,0,1):1;return q*q*(3-2*q)
}
function extraSide(o,t){return isBay(t)?t.side:o.dir?t.flow*t.side:t.flow}
function pocketSum(g,sign,s,leftOnly=false){
 let n=0;
 for(const t of g.o.pockets){
  if(extraSide(g.o,t)!==sign||(leftOnly&&(isBay(t)||t.side!==-1)))continue;
  n+=(isBay(t)?t.w:g.o.lw)*pocketRatio(g,t,s)
 }
 return n
}
function centerOf(o){return o.dir?0:(lanes(o,-1)-lanes(o,1))*o.lw/2}
function laneOrigin(g,dir,s){
 const o=g.o;
 return o.dir?-dir*width(o)/2:centerOf(o)+dir*(separate(o)/2+pocketSum(g,dir,s,true))
}
function outer(g,dir,s){return dir*(roadW(g,s)/2+pocketSum(g,dir,s)+edgeShift(g,dir,s))}
function pocketCenter(g,t,s){
 if(isBay(t))return bayEdge(g,t,s,.5);
 const o=g.o;
 if(t.side===1)return t.flow*(roadW(g,s)/2+o.lw*.5*pocketRatio(g,t,s));
 return o.dir?-t.flow*(roadW(g,s)/2+o.lw*.5*pocketRatio(g,t,s)):medianPos(g,s)+t.flow*(medianSize(g,s)/2+o.lw*.5*pocketRatio(g,t,s))
}
function initRoad(g){
 if(g.o.k!=='road')return;
 initEdges(g);
 for(const t of g.o.pockets){
  if(isBay(t)){g.extra.push(...baySamples(g,t));continue}
  let {begin,full,end}=pocketSpan(g,t);
  for(let i=0;i<=10;i++)g.extra.push(begin+(full-begin)*i/10);
  if(t.uturn)for(let i=1;i<=20;i++)g.extra.push(end+t.flow*(t.gap||g.o.lw*2.5)*i/20);
  g.extra.push(begin-.005*t.flow,end,end+.005*t.flow)
 }
}
let geoms=new Map(),visible=[],roads=[];
function rebuild(){
 prepareRingWays();geoms.clear();visible=doc.items.filter(o=>canSee(layerFor[o.k])&&(o.k!=='bus'||doc.showBusLines));
 for(let o of doc.items)if(!pointTool(o.k)&&o.k!=='bus'){let g=shape(o);geoms.set(o.id,g);initRoad(g)}
 roads=doc.items.filter(roadLike).map(o=>geoms.get(o.id)).sort((a,b)=>a.o.level-b.o.level);
 prepareTapers();roadIntersections(roads);prepareBayJoins();prepareForkArt();prepareIslands();connectSplitters();syncOldStations();rebuildTransit();rebuildStreet();indexRoadSigns();prepareLots();setupParking();prepareShortLinks();
 if(!canSee('ways')){roads=[];taperSet=[];junctions=[]}
 prepareMouths();
 cornerSet=(doc.corners.length||tool==='corner'||tool==='shapeEdit'||tool==='apron'||doc.items.some(t=>t.k==='apron'&&t.ties?.some(m=>m?.peer)))?getCorners():mouths.flatMap(m=>m.faces.map(f=>f.c));
 resolveMouths();followAprons();cornerSet=exposedCorners(cornerSet)
}
function nearest(p,test,maxD=Infinity,exclude=0){
 let best=null;
 for(let g of geoms.values()){
  if(!canSee(layerFor[g.o.k])||!test(g.o)||g.o.id===exclude||p[0]<g.xmin-maxD||p[0]>g.xmax+maxD||p[1]<g.ymin-maxD||p[1]>g.ymax+maxD)continue;
  let n=project(g,p);if(n.dist<=maxD){best={...n,g,o:g.o};maxD=n.dist}
 }return best
}
function pick(p){
 if(doc.labels)for(let i=rideBoxes.length-1;i>=0;i--){
  const b=rideBoxes[i],o=transitById.get(b.id);
  if(objActive(o)&&Math.abs(p[0]-b.p[0])<=b.w/2&&Math.abs(p[1]-b.p[1])<=b.size*.83)return o
 }
 function rank(o){return ({lot:.8,building:1,poi:13,apron:3.5,grass:0,busStop:12,bus:4,dirt:2,road:2,median:5,circle:6,metro:7,stop:8,cross:9,text:10,sign:15,guide:14,bump:9.5})[o.k]+(o.level||0)*.5}
 const ordered=visible.filter(objActive).slice().reverse().sort((a,b)=>rank(b)-rank(a));
 let hit=null,score=Infinity;
 for(let o of ordered){
  let d=dist(p,o.p[0]),g=geoms.get(o.id);
  if(o.k==='median'&&g?.isle){
   const r=medProject(g,p);
   if(r&&r.dist<=medSample(g,r.s).w/2+(o.dual?Math.min(.12*o.w,1.5/z):4/z))return o;continue
  }
  if(streetItem(o.k)){if(inFixture(o,p))return o;continue}
  if(o.k==='text'||o.k==='cross'){
   let a=o.angle*Math.PI/180,[dx,dy]=delta(p,o.p[0]),x=dx*Math.cos(a)+dy*Math.sin(a),y=-dx*Math.sin(a)+dy*Math.cos(a);
   if(Math.abs(x)<(o.k==='text'?o.name.length*o.w*.34:o.depth*.55)+4/z&&Math.abs(y)<(o.k==='text'?o.w*.65:o.w*.5)+4/z)return o;continue
  }
  if(pointTool(o.k)){if(d<symbolWidth(o)/2+4/z)return o;continue}
  if(o.filled||o.k==='lot'||o.k==='apron'||o.k==='building'){if(inside(p,o.p)||g&&project(g,p).dist<5/z)return o;continue}
  if(o.k==='grass'){if(!hit&&inside(p,o.p))return o;continue}
  if(!g)continue;let q=transitionProject(g,p);
  const margin=o.k==='road'?Math.abs(outer(g,q.off>0?1:-1,q.s))+o.bike+walkWidth(o,q.off>0?1:-1):width(o)/2;
  if(q.dist<margin+5/z){
   if(!roadLike(o)||q.dist<=margin)return o;
   if(q.dist<score){score=q.dist;hit=o}
  }
 }return hit
}
