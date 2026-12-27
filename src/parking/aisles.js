// A facility has one set of spaces. Each additional entrance is connected
// to the nearest usable point on its aisle network. Remove the spaces that
// would otherwise occupy the new driveway, before assigning space numbers.
function gateApproach(r,lot){
 const p=r.gate,px=lot.px,bounds=lot.boundary;
 function insideOrEdge(u){
  return inside(u,bounds)||bounds.some((a,i)=>gateOnLine(u,a,bounds[(i+1)%bounds.length]).d*px<.03)
 }
 function viable(q){
  const d=dist(p,q)*px;
  if(d<.05)return true;
  const dir=unit(delta(q,p)),side=[dir[1],-dir[0]],k=clamp(Math.ceil(d/.85),2,500);
  if(dot(dir,r.n)<.36&&d>2)return false;
  for(let j=1;j<k;j++){
   const x=mix(p,q,j/k);
   if(!insideOrEdge(x))return false;
   const radius=Math.min(1.78,d*j/k*.73,d*(1-j/k)+.7)/px;
   for(const a of [-1,1])if(!insideOrEdge(along(x,side,a*radius)))return false
  }
  return true
 }
 const near=[];
 for(const [a,b] of lot.tracks){
  const u=delta(b,a),dv=cross2(r.n,u);
  if(Math.abs(dv)>1e-6){
   const t=cross2(delta(a,p),u)/dv,k=cross2(delta(a,p),r.n)/dv;
   if(t>0&&k>=0&&k<=1)near.push({q:mix(a,b,k),score:t})
  }
  const v=gateOnLine(p,a,b),q=v.p;
  if(dot(r.n,delta(q,p))>=-.001)near.push({q,score:v.d*(2-dot(r.n,unit(delta(q,p))))})
 }
 for(const {q} of near.sort((a,b)=>a.score-b.score))if(viable(q))return q;
 return null
}
function touchesAisle(a,p,q,px){
 if(gateOnLine(a.p,p,q).d*px>5.3)return false;
 const u=unit(delta(a.p,a.via.at(-1))),v=[-u[1],u[0]];
 // Intersect a connector with an expanded, oriented rectangle.
 let start=0,end=1;
 for(const [axis,w] of [[u,4.36],[v,3.12]]){
  const x=dot(delta(p,a.p),axis)*px,d=dot(delta(q,p),axis)*px;
  if(Math.abs(d)<1e-8){if(Math.abs(x)>w)return false;continue}
  const s=(-w-x)/d,t=(w-x)/d;
  start=Math.max(start,Math.min(s,t));end=Math.min(end,Math.max(s,t));
  if(start>end)return false
 }
 return true
}
function linkAisles(lot,doors){
 const px=lot.px,root=lot.gate;
 if(!root||!lot.slots.length)return;
 const extras=[];
 for(const r of doors){
  if(!r.g||r.overlap||r===lot.door)continue;
  const q=gateApproach(r,lot);
  if(!q){r.error='İç koridora erişilemiyor. Başka bir konum seç.';r.use='off';continue}
  const keep=lot.slots.filter(t=>!touchesAisle(t,r.gate,q,px));
  if(!keep.length){r.error='Bu geçide yer açıldığında park yeri kalmıyor.';r.use='off';continue}
  lot.slots=keep;r.join=q;extras.push(r)
 }

 const ax=[lot.n[1],-lot.n[0]],ay=lot.n;
 const nodes=new Map(),runs=[new Map(),new Map()];
 const key=x=>Math.round(x*px*10000);
 function vertex(p){
  const v=delta(p,root),x=dot(v,ax),y=dot(v,ay),id=key(x)+'/'+key(y);
  if(!nodes.has(id))nodes.set(id,{id,p,uv:[x,y],out:[]});
  return nodes.get(id)
 }
 // Split each aisle at all parking mouths and access junctions. Grouping
 // collinear intervals avoids quadratic growth on long rows.
 for(const [a,b] of lot.tracks){
  const l=vertex(a),r=vertex(b);
  if(l===r)continue;
  const k=Math.abs(l.uv[0]-r.uv[0])<Math.abs(l.uv[1]-r.uv[1])?1:0;
  const map=runs[k],id=key(l.uv[1-k]);
  if(!map.has(id))map.set(id,{segments:[],points:[]});
  map.get(id).segments.push([Math.min(l.uv[k],r.uv[k]),Math.max(l.uv[k],r.uv[k])])
 }
 for(const a of lot.slots)vertex(a.via.at(-1));
 for(const r of extras)vertex(r.join);
 for(const [k,map] of runs.entries()){
  for(const v of nodes.values())map.get(key(v.uv[1-k]))?.points.push(v);
  for(const {segments,points} of map.values()){
   points.sort((a,b)=>a.uv[k]-b.uv[k]);segments.sort((a,b)=>a[0]-b[0]);
   let i=0,end=-Infinity;
   for(let j=1;j<points.length;j++){
    const a=points[j-1],b=points[j];
    while(i<segments.length&&segments[i][0]<=a.uv[k]+.0002/px)end=Math.max(end,segments[i++][1]);
    if(end+.0002/px<b.uv[k])continue;
    const L=dist(a.p,b.p)*px;
    a.out.push([b,L]);b.out.push([a,L])
   }
  }
 }
 // The primary gate and every secondary gate share one private road
 // graph. Slot mouths split edges for routing but are not intersections.
 // Keep the graph separate from the public lane tree (no through trips).
 const primary=lot.door?[lot.door]:[];
 const entrances=new Set(extras.map(r=>vertex(r.join)));
 lot.aisles={nodes:[...nodes.values()],junctions:[...nodes.values()].filter(v=>v.out.length>2||entrances.has(v))};
 for(const r of [...primary,...extras]){
  const v=vertex(r.join||root),queue=lanePriorityQueue(),prev=new Map(),cost=new Map([[v,0]]);
  queue.push(v,0);
  while(queue.heap.length){
   const [a,d]=queue.pop();if(d!==cost.get(a))continue;
   for(const [b,l] of a.out)if(!cost.has(b)||d+l<cost.get(b)){
    cost.set(b,d+l);prev.set(b,a);queue.push(b,d+l)
   }
  }
  const paths=r.paths=new Map();
  for(const a of lot.slots){
   let k=vertex(a.via.at(-1));if(!cost.has(k))continue;
   const ps=[k.p];let toward=k.p;
   while(prev.has(k)){
    const b=prev.get(k);
    if(Math.abs(cross2(unit(delta(k.p,toward)),unit(delta(b.p,k.p))))>.001)ps.push(k.p);
    toward=k.p;k=b
   }
   if(dist(ps.at(-1),v.p)*px>.001)ps.push(v.p);
   paths.set(a,ps.reverse())
  }
  if(!paths.size){r.use='off';r.error='Bu kapıdan park sıralarına ulaşılamıyor.'}
  else if(r.join)lot.lines.push([r.gate,r.join])
 }
}
function lotRouteLength(door,via,px){
 let L=door.gap,p=door.gate;
 for(const v of via){L+=dist(p,v)*px;p=v}
 return L
}
