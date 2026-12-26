function lanePriorityQueue(){
  const heap=[];
  const push=(u,c)=>{
   let i=heap.length;
   while(i>0){let p=(i-1)>>1;if(heap[p][1]<=c)break;heap[i]=heap[p];i=p}
   heap[i]=[u,c]
  };
  const pop=()=>{
   const root=heap[0],last=heap.pop();
   if(heap.length){
    let i=0;
    while(2*i+1<heap.length){
     let j=2*i+1;if(j+1<heap.length&&heap[j+1][1]<heap[j][1])j++;
     if(heap[j][1]>=last[1])break;heap[i]=heap[j];i=j
    }
    heap[i]=last
   }
   return root
  };
  return {heap,push,pop}
}
// Route on the actual road geometry. Stops split the directed graph at their
// road positions, junctions connect the arms, intermediate vertices keep bends.
let busGraph=null,transitById=new Map(),lineRoutes=new Map(),stopRoots=new Map();
function roadAnchor(g,s,side){
 const y=g.o.k==='road'?outer(g,side,s)+side*rimAt(g,s,'bike'):side*width(g.o)/2;
 return at(g,s,y)
}
function stopPosition(o,g){
 const s=g.L*o.at,edge=roadAnchor(g,s,o.side);
 const n=unit(frame(g,s).n);
 return {edge,p:along(edge,n,o.side*o.w*.61),root:at(g,s)}
}
function proposeStop(p,o){
 let best=null;
 for(let g of roads){
  const n=transitionProject(g,p),d=Math.abs(n.off)<.001?(g.o.dir||1):Math.sign(n.off);
  const rim=roadAnchor(g,n.s,d),r=dist(rim,at(g,n.s));
  const lw=g.o.lw||width(g.o),w=clamp(lw*.91,7,42);
  if(n.dist>r+w+14/z)continue;
  let score=dist(p,rim)+Math.max(0,n.dist-r)*.15;
  if(best&&best.score<score)continue;
  let placed={...o,rid:g.o.id,at:n.s/g.L,side:d,w};
  const {edge,p:q,root}=stopPosition(placed,g);
  best={score,g,edge,root,o:{...placed,p:[q]}}
 }
 return best
}
function trackStation(o,p,force=0){
 let best=null;
 for(let g of geoms.values()){
  if(g.o.k!=='metro'||force&&g.o.id!==force)continue;
  const q=project(g,p);
  if((force||q.dist<=Math.max(9/z,g.o.w*.8))&&(!best||q.dist<best.dist))best={...q,g}
 }
 if(best){o.p=[best.p];o.track=best.g.o.id;o.at=best.s/best.g.L;o.tone=best.g.o.tone}
 else{o.p=[p];o.track=0}
 return o
}
function rebuildTransit(){
 transitById=new Map(doc.items.map(o=>[o.id,o]));lineRoutes.clear();stopRoots.clear();busGraph=null;
 for(const o of doc.items){
  if(o.k==='stop'&&o.track){
   const g=geoms.get(o.track);if(g?.o.k==='metro'){o.p=[at(g,g.L*o.at)];o.tone=g.o.tone}
  }else if(o.k==='busStop'){
   const g=geoms.get(o.rid);
   if(roadLike(g?.o)){const q=stopPosition(o,g);o.p=[q.p];stopRoots.set(o.id,q)}
  }
 }
 if(tool==='bus'||doc.items.some(o=>o.k==='bus'))busGraph=makeBusGraph();
 for(const o of doc.items)if(o.k==='bus'){
  const r=busRoute(busSequence(o),o.strict);lineRoutes.set(o.id,r);
  if(!r.error){
   // The via list and road shapes are authoritative. Keep only the
   // endpoints in the project, never a second copy of the road samples.
   o.p=[r.path[0],r.path.at(-1)];o.w=r.w;
   const g=shape({...o,p:r.path});g.o=o;geoms.set(o.id,g)
  }
 }
}
function makeBusGraph(){
 const rows=new Map(),nodes=[],byStop=new Map(),rings=[],memo=new Map();
 function node(p){
  const v={id:nodes.length,p,out:[]};nodes.push(v);return v
 }
 function onRoad(g,s){
  s=clamp(s,0,g.L);let row=rows.get(g.o.id);
  const id=Math.round(s*10000);
  if(!row.has(id))row.set(id,{s,node:node(forkBusPoint(g,frame(g,s)))});
  return row.get(id).node
 }
 function connect(a,b,pts=[a.p,b.p],both=true,weight=1,lw=Infinity,tags={}){
  if(a===b)return;
  let l=0;for(let i=1;i<pts.length;i++)l+=dist(pts[i],pts[i-1]);
  let cost=Math.max(.00001,l*weight);
  a.out.push({to:b,cost,pts,lw,...tags});
  if(both)b.out.push({to:a,cost,pts:pts.slice().reverse(),lw,...(tags.road?{road:tags.road,d:-tags.d,s0:tags.s1,s1:tags.s0}:{})})
 }
 for(let g of roads){rows.set(g.o.id,new Map());onRoad(g,0);onRoad(g,g.L)}
 for(let o of doc.items)if(o.k==='busStop'&&stopRoots.has(o.id)){
  const g=geoms.get(o.rid);byStop.set(o.id,onRoad(g,o.at*g.L))
 }
 // Traffic uses the circulating carriageway, never a chord across the island.
 for(const o of doc.items)if(o.k==='circle'&&o.ring>0){
  const way=ringWays.get(o.id),{c,R,point}=way,ports=[];
  rings.push({c,R});
  const used=new Set();
  for(const g of roads)for(const {s,angle:a,lane} of ringContacts(way,g)){
   const v=onRoad(g,s);if(used.has(v.id))continue;used.add(v.id);
   const u=node(lane);
   connect(v,u);ports.push({a,u})
  }
  ports.sort((x,y)=>y.a-x.a);
  if(ports.length>1)for(let i=0;i<ports.length;i++){
   let {a,u}=ports[i],next=ports[(i+1)%ports.length],sweep=a-next.a+(i===ports.length-1?2*Math.PI:0);
   let arc=[],count=Math.max(1,Math.ceil(sweep*12));
   for(let k=0;k<=count;k++)arc.push(point(a-sweep*k/count));
   connect(u,next.u,arc,false,1,o.ring)
  }
 }
 const inRing=(g,p)=>g.o.level===0&&rings.some(i=>dist(i.c,p)<i.R-.0005);
 for(const {a,b,s,t} of roadLinks){
  let u=onRoad(a,s),v=onRoad(b,t);
  if(!inRing(a,u.p)&&!inRing(b,v.p))connect(u,v)
 }
 for(let g of roads){
  const entries=[...rows.get(g.o.id).values()].sort((a,b)=>a.s-b.s);
  for(let i=1;i<entries.length;i++){
   let a=entries[i-1],b=entries[i];
   if(inRing(g,at(g,(a.s+b.s)/2)))continue;
   const pts=pathFrames(g,a.s,b.s).map(f=>forkBusPoint(g,f));
   if(pts.length<2)continue;
   const dir=g.o.dir,rev=dir===-1;
   connect(rev?b.node:a.node,rev?a.node:b.node,rev?pts.reverse():pts,!dir,g.o.k==='dirt'?1.45:1,g.o.lw||g.o.w,{road:g,d:rev?-1:1,s0:(rev?b.s:a.s)/g.L,s1:(rev?a.s:b.s)/g.L})
  }
 }
 function route(from,to,marks=[],strict=false){
  const start=byStop.get(from),end=byStop.get(to);
  const key=JSON.stringify([from,to,marks,strict]);
  if(memo.has(key))return memo.get(key);
  const edges=orderedPath(start,end,marks,strict,transitById.get(from),transitById.get(to),true);
  if(!edges){memo.set(key,null);return null}
  const path=[];let lw=Infinity;
  for(const e of edges){
   lw=Math.min(lw,e.lw);
   for(const p of e.pts)if(!path.length||dist(path.at(-1),p)>.00001)path.push(p)
  }
  const result=path.length>1?{path,lw}:null;
  memo.set(key,result);return result
 }
 return {route}
}
function busRoute(seq,strict=false){
 if(onlyCalls(seq).length<2)return {error:'En az iki durak seç.'};
 if(isBusMark(seq[0])||isBusMark(seq.at(-1)))return {error:'Güzergâh bir durakla başlamalı ve bitmeli.'};
 const path=[],legs=[];let lw=Infinity;
 for(const [i,part] of lineLegs(seq).entries()){
  const r=busGraph?.route(part.from,part.to,part.marks,strict);
  if(!r)return {error:(i+1)+'. ve '+(i+2)+'. durak arasında bağlantı yok. Yol sırasını, durak tarafını ve tek yönleri kontrol et.',path,legs};
  legs.push(r);lw=Math.min(lw,r.lw);
  for(const p of r.path)if(!path.length||dist(path.at(-1),p)>.00001)path.push(p)
 }
 return {path,legs,w:clamp(lw*.47,1.65,7)}
}
// A line stores stop IDs interleaved with compulsory positions on road pieces.
// The same ordered shortest path search is used for the editor and lane graph.
const busSequence=o=>o.order?.length?o.order:o.via;
const isBusMark=t=>t&&typeof t==='object'&&Number.isInteger(t.rid);
const busMarks=d=>d.items.filter(o=>o.k==='bus').flatMap(o=>(o.order||[]).filter(isBusMark));
const onlyCalls=seq=>seq.filter(Number.isSafeInteger);
function lineLegs(seq){
 const legs=[];let from=null,marks=[];
 for(const t of seq){
  if(isBusMark(t)){marks.push(t);continue}
  if(from!=null)legs.push({from,to:t,marks});
  from=t;marks=[]
 }
 return legs
}
function orderedPath(start,end,marks,strict,first,lastStop,editor=false){
 if(!start||!end||start===end&&!marks.length)return null;
 if(marks.some(q=>!roadLike(geoms.get(q.rid)?.o)))return null;
 const permitted=new Set([first.rid,lastStop.rid,...marks.map(t=>t.rid)]);
 const {heap,push,pop}=lanePriorityQueue(),best=new Map();
 const state=(v,k)=>v.id+'@'+k;
 const source={v:start,k:0};
 best.set(state(start,0),0);push(source,0);
 let finish=null;
 while(heap.length){
  const [cur,cost]=pop(),{v,k}=cur;
  if(cost>best.get(state(v,k)))continue;
  if(v===end&&k===marks.length){finish=cur;break}
  for(const e of v.out){
   const g=e.road,u=editor?e.to:e.b;
   if(g){
    if(strict&&!permitted.has(g.o.id))continue;
    if(editor){
     if(cur===source&&e.d!==(g.o.dir||first.side)||u===end&&e.d!==(g.o.dir||lastStop.side))continue;
     if(cur.e?.road===g&&cur.e.d!==e.d)continue
    }
   }
   let i=k;
   if(g&&marks[i]?.rid===g.o.id){
    const tol=editor?.0001:Math.min(.13,(g.o.lw||3)*2.4/g.L);
    while(i<marks.length&&marks[i].rid===g.o.id&&marks[i].at>=Math.min(e.s0,e.s1)-tol&&marks[i].at<=Math.max(e.s0,e.s1)+tol)i++
   }
   if(e.move){
    // Short connector pieces can be wholly inside a composite junction.
    const x=e.move;
    if(x.j.cluster){
     const legs=x.j.paths.get(x.a.arm.origin)?.get(x.b.arm.origin)||[];
     if(strict&&legs.some(h=>!permitted.has(h.g.o.id)))continue;
     for(const h of legs)if(marks[i]?.rid===h.g.o.id)i++
    }
   }
   const id=state(u,i),next=cost+e.cost;
   if(next>=(best.get(id)??Infinity))continue;
   best.set(id,next);push({v:u,k:i,e,prev:cur},next)
  }
 }
 if(!finish)return null;
 const route=[];
 for(let c=finish;c.prev;c=c.prev)route.push(c.e);
 return route.reverse()
}
