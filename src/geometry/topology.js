// Endpoints reference a shared node. Coordinates stay on their own carriageway
// or on the selected lane, so offset contacts do not warp the trunk road.
let jointTable=new Map(),pendingDock=[],laneGuide=null,apronGuide=null;
const axisOf=o=>o.axis||o.id;
function readTopology(o,q){
 const key=n=>Number.isSafeInteger(n)&&n>0&&n<1e10?n:0;
 if(o.k==='median'||roadLike(o)){
  if(key(q.dual))o.dual=key(q.dual);
  if(o.k==='median'&&o.dual)o.level=one(q.level,[0,1,-1])
 }
 if(!roadLike(o)&&!(o.k==='median'&&o.dual))return;
 if(key(q.axis))o.axis=key(q.axis);
 if(Array.isArray(q.pins))o.pins=[0,1].map(e=>{
  const a=q.pins[e];if(a?.free)return {free:true};
  if(key(a?.circle))return {circle:a.circle,orbit:one(a.orbit,['lane','outer','center']),angle:num(a.angle,-Math.PI,Math.PI,0)};
  if(!roadLike(o)||!key(a?.n))return null;
  const v={n:key(a.n)};
  if(key(a.host))Object.assign(v,{host:key(a.host),d:one(a.d,[1,-1]),i:Math.round(num(a.i,-1,5,-1))});
  return v
 })
}
function stripLinks(o){delete o.pins;delete o.axis;delete o.dual;delete o.ties}
// Older splits can leave both offset ends of a dual carriageway with one
// pin number. Split only unambiguous groups: two separated parallel faces,
// with every remaining arm physically seated on exactly one of the two.
function separateDualPins(items){
 const groups=new Map();
 for(const o of items)if(roadLike(o))for(const e of [0,1]){
  const pin=o.pins?.[e];if(!pin?.n)continue;
  if(!groups.has(pin.n))groups.set(pin.n,[]);
  groups.get(pin.n).push({o,e,pin,p:pinPos(o,e)})
 }
 for(const group of groups.values()){
  const pair=group.filter(a=>a.o.dual&&a.o.dir);
  if(pair.length!==2)continue;
  const [a,b]=pair;
  if(a.o.dual!==b.o.dual||a.o.dir===b.o.dir||a.e!==b.e||a.o.level!==b.o.level)continue;
  const sep=dist(a.p,b.p);
  if(sep<(width(a.o)+width(b.o))*.47)continue;
  const dir=t=>unit(delta(t.p,t.o.p[t.e?t.o.p.length-2:1]));
  if(dot(dir(a),dir(b))<.9||Math.abs(dot(dir(a),delta(a.p,b.p)))>sep*.3)continue;
  const closest=group.map(t=>dist(t.p,a.p)<dist(t.p,b.p)?a:b);
  if(group.some((t,i)=>t.o.level!==a.o.level||dist(t.p,closest[i].p)>Math.min(.44*sep,width(closest[i].o)*.5+.025)))continue;
  const id=++uid;
  group.forEach((t,i)=>{
   const side=closest[i];
   if(side===b)t.pin.n=id;
   if(t.pin.host===axisOf(a.o)||t.pin.host===axisOf(b.o))t.pin.host=axisOf(side.o)
  })
 }
}
function indexJoints(list){
 jointTable=new Map();
 for(const g of list)for(const e of [0,1]){
  const pin=g.o.pins?.[e];if(!pin?.n)continue;
  const n=pin.n;
  if(!jointTable.has(n))jointTable.set(n,{id:n,arms:[]});
  jointTable.get(n).arms.push({g,e,pin})
 }
 for(const [n,j] of jointTable){
  if(j.arms.length<2){jointTable.delete(n);continue}
  const axis=j.arms.find(v=>!v.pin.host)||j.arms[0];
  j.p=endPoint(axis.g,axis.e)
 }
}
function existingContacts(a,b){
 const pairs=[];
 for(const ea of [0,1])for(const eb of [0,1]){
  const n=a.o.pins?.[ea]?.n;
  if(n&&b.o.pins?.[eb]?.n===n)pairs.push([endS(a,ea),endS(b,eb)])
 }
 for(const r of pendingDock){
  if(r.id===a.o.id&&r.host===b.o.id)pairs.push([r.u??endS(a,r.e),clamp(r.s,0,b.L)]);
  if(r.id===b.o.id&&r.host===a.o.id)pairs.push([clamp(r.s,0,a.L),r.u??endS(b,r.e)])
 }
 return pairs
}
function blockedEnd(g,s){
 for(const e of [0,1])if(g.o.pins?.[e]?.free&&Math.abs(s-endS(g,e))<Math.max(.03,width(g.o)*.72))return true;
 return false
}
function freeToMatch(g,e,h,f){
 const a=g.o.pins?.[e],b=h.o.pins?.[f];
 return !(a?.free||b?.free||a?.n&&b?.n&&a.n!==b.n)
}
// Recognise a narrow one-way branch landing at a lane on a wider end face.
// Direction, longitudinal gap and lateral fit are all required.
function meetsLane(g,e,h,f){
 if(!g.o.dir||g.o.k!=='road'||h.o.k!=='road'||g.o.level!==h.o.level||
     width(g.o)>=width(h.o)||dot(endDir(g,e),endDir(h,f))>-.65)return false;
 const s=endS(h,f),dir=(e?1:-1)*g.o.dir*(f?-1:1),t=Math.min(g.o.lw,h.o.lw);
 const p=endPoint(g,e),v=endDir(h,f);
 for(let i=0;i<lanes(h.o,dir);i++){
  const dp=delta(p,at(h,s,laneMid(h,dir,i,s)));
  if(Math.abs(dot(dp,v))<=t*.46&&Math.abs(cross2(dp,v))<=t*.43)return true
 }
 return false
}
function slicePoints(g,lo,hi){
 const o=g.o,index=s=>g.segments[indexAt(g,s)].owner+1;
 const from=lo<.00001?0:index(lo),to=hi>g.L-.00001?o.p.length-1:index(Math.max(0,hi-1e-7));
 const start=frameBase(g,lo).p,end=frameBase(g,hi).p;
 // Where a cut lands in a smoothed bend preserve that bend's sampled shape.
 const curved=s=>s>.00001&&s<g.L-.00001&&o.s&&g.samples.length>o.p.length&&
  Math.abs(cross2(unit(delta(o.p[index(s)],o.p[index(s)-1])),delta(frameBase(g,s).p,o.p[index(s)])))>.0001;
 const frozen=curved(lo)||curved(hi);
 const ps=[start],push=p=>{if(dist(ps.at(-1),p)>1e-5)ps.push(p.slice())};
 if(frozen)g.samples.forEach((p,i)=>{if(g.lens[i]>lo&&g.lens[i]<hi)push(p)});
 else for(let i=Math.max(1,from);i<=Math.min(o.p.length-2,to-1);i++)push(o.p[i]);
 push(end);
 return {ps,frozen}
}
// Apron vertices attached to a corner follow *both* road segments.
function remapAprons(d,locate){
 for(const t of d.items)if(t.ties)for(const m of t.ties)if(m){
  for(const [id,at,side] of [['id','at','side'],['peer','peerAt','peerSide']]){
   if(!m[id])continue;
   const q=locate(m[id],m[at]);
   if(q){m[id]=q[0];m[at]=q[1];if(q[2]===-1)m[side]*=-1}
  }
 }
}
function assignSections(g,marks){
 const o=g.o,source=g.L;
 const ends=[{s:0,pin:o.pins?.[0]||null},...marks,{s:source,pin:o.pins?.[1]||null}];
 const sections=[];
 for(let k=1;k<ends.length;k++){
  const left=ends[k-1],right=ends[k],lo=left.s,hi=right.s,len=hi-lo;
  const r=clone(o);r.id=k===1?o.id:++uid;r.axis=axisOf(o);r.pins=[left.pin,right.pin];
  const {ps,frozen}=slicePoints(g,lo,hi);
  r.p=ps;
  if(frozen)r.s=false;
  if(o.junctionVertices)r.junctionVertices=ps.map((p,i)=>i&&i<ps.length-1&&o.junctionVertices.some(t=>dist(o.p[t],p)<.0001)?i:0).filter(Boolean);
  const rel=s=>clamp((s-lo)/len,0,1);
  for(const key of ['manualArrows','edgeNodes','medNodes','medCuts'])if(o[key]){
   r[key]=o[key].filter(t=>t.at*source>=lo-1e-7&&(t.at*source<hi-1e-7||hi===source)).map(t=>({...t,at:rel(t.at*source)}))
  }
  if(o.k==='road'){
   r.forkMed=[!lo&&!!o.forkMed?.[0],hi===source&&!!o.forkMed?.[1]];
   for(const s of [lo,hi]){
    if(s===0||s===source)continue;
    for(const side of [-1,1]){
     const off=edgeShift(g,side,s);
     if(Math.abs(off)<.00001||r.edgeNodes.some(m=>m.side===side&&Math.abs(m.at-rel(s))<1e-6))continue;
     const near=o.edgeNodes.filter(m=>m.side===side).sort((a,b)=>Math.abs(a.at*source-s)-Math.abs(b.at*source-s))[0];
     r.edgeNodes.push({at:rel(s),side,off,smooth:near?.smooth!==false,span:near?.span||o.lw*3})
    }
    if(o.medNodes?.length&&!r.medNodes.some(m=>Math.abs(m.at-rel(s))<1e-6)){
     const state=medProfile(g,s);r.medNodes.push({at:rel(s),w:state.w,off:state.off-medBase(g,s).off})
    }
   }
   r.pockets=[];
   for(const t of o.pockets){
    const {begin,end}=pocketSpan(g,t);
    const u=Math.max(lo,Math.min(begin,end)),v=Math.min(hi,Math.max(begin,end));
    if(v-u<.009)continue;
    const q={...t,at:rel(isBay(t)?(u+v)*.5:t.flow>0?v:u),len:v-u,taper:Math.min(t.taper,v-u)};
    if(isBay(t)&&q.count)q.count=Math.max(1,Math.round(q.count*(v-u)/t.len));
    if(q.manualArrows)q.manualArrows=q.manualArrows.filter(a=>a.at*source>=lo&&a.at*source<hi).map(a=>({...a,at:rel(a.at*source)}));
    r.pockets.push(q)
   }
  }
  sections.push({r,lo,hi,rel})
 }
 const locate=(at,step=1)=>{
  const s=clamp(at,0,1)*source;
  const piece=sections.find(t=>s<t.hi-1e-6||step<0&&s<t.hi+1e-6)||sections.at(-1);
  return [piece.r.id,piece.rel(s)]
 };
 for(const t of [...doc.items,...busMarks(doc)]){
  if((onRoadObject(t)||isBusMark(t))&&t.rid===o.id)[t.rid,t.at]=locate(t.at);
 }
 remapAprons(doc,(id,at)=>id===o.id&&locate(at));
 for(const c of doc.corners)for(const [k,u] of [['a','u'],['b','v']])if(c[k]===o.id)[c[k],c[u]]=locate(c[u]);
 for(const t of doc.tapers)for(const k of ['a','b'])if(t[k]===o.id&&t['e'+k]===1)t[k]=sections.at(-1).r.id;
 remapRoadTest(doc,v=>{if(v.id===o.id)[v.id,v.at]=locate(v.at,v.step)});
 return sections.map(t=>t.r)
}

// Collect all stations before splitting anything. The entire edit, including
// bound stops, signposts and manoeuvres, is one undoable transaction.
function bakeNetwork(scope=null,legacy=false){
 rebuild();
 const groups=new Map(),byRoad=new Map(),roots=new Map();
 function root(t){while(t.parent){t.parent=t.parent.parent||t.parent;t=t.parent}return t}
 function link(a,b){
  a=root(a);b=root(b);
  if(a!==b){if(!a.n&&b.n)[a,b]=[b,a];b.parent=a}
 }
 function station(g,x){
  const tol=Math.min(g.L*.09,Math.max(.021,(g.o.lw||g.o.w)*.055));
  // Legacy tip overshoots shorter than half a lane form unusable
  // dead ends in the middle of a crossing. Keep the tip as the joint.
  const tip=legacy?Math.max(tol,Math.min(g.L*.09,(g.o.lw||g.o.w)*.4)):tol;
  const e=x<tip?0:x>g.L-tip?1:-1,s=e<0?x:endS(g,e);
  if(!byRoad.has(g))byRoad.set(g,[]);
  const list=byRoad.get(g),hit=list.find(m=>Math.abs(m.s-s)<tol);
  if(hit)return hit;
  const pin=g.o.pins?.[e],t={g,e,s,n:pin?.n||0};
  list.push(t);
  if(t.n){if(roots.has(t.n))link(roots.get(t.n),t);else roots.set(t.n,t)}
  return t
 }
 for(const u of roadLinks){
  if(scope&&!scope.has(u.a.o.id)&&!scope.has(u.b.o.id))continue;
  if(u.a.o.level!==u.b.o.level)continue;
  // A circle has its own perimeter ports. Its hidden centre is not a junction.
  if(!u.a.o.level&&doc.items.some(o=>o.k==='circle'&&o.ring>0&&Math.min(dist(o.p[0],at(u.a,u.s)),dist(o.p[0],at(u.b,u.t)))<=o.w*.5+.00001))continue;
  link(station(u.a,u.s),station(u.b,u.t))
 }
 for(const [g,list] of byRoad)for(const t of list){
  const key=root(t);key.n||=++uid;
  if(t.n&&key.n!==t.n)groups.set(t.n,key.n);
  const dock=pendingDock.find(v=>v.id===g.o.id&&v.e===t.e&&(t.e>=0||Math.abs(v.u-t.s)<.001));
  const a=t.e<0?null:g.o.pins?.[t.e];
  t.pin={...(a?.host||a?.circle?a:{}),n:key.n};
  if(dock?.d)Object.assign(t.pin,{host:axisOf(geoms.get(dock.host).o),d:dock.d,i:dock.i});
  if(t.e>=0)(g.o.pins??=[null,null])[t.e]=t.pin
 }
 pendingDock=[];
 if(groups.size)for(const o of doc.items)for(const p of o.pins||[])if(p&&groups.has(p.n))p.n=groups.get(p.n);
 let count=0;
 const changes=new Map();
 for(const [g,list] of byRoad){
  // Skewed arms can meet a trunk at slightly different stations of
  // the very same node. A cut at each station makes a false self-loop.
  const marks=[],span=(g.o.lw||g.o.w)*.85;
  const caps=list.filter(t=>t.e>=0);
  // A scoped edit may not visit the existing pin on the neighbouring
  // segment. Avoid cutting a short piece from that pin back to itself.
  for(const e of [0,1]){
   const pin=g.o.pins?.[e];
   if(pin?.n)caps.push({s:endS(g,e),pin})
  }
  for(const t of list.filter(t=>t.e<0).sort((a,b)=>a.s-b.s)){
   const same=m=>m.pin.n===t.pin.n&&Math.abs(m.s-t.s)<span;
   if(caps.some(same))continue;
   const prev=marks.at(-1);
   if(prev&&same(prev)){
    if(!prev.pin.host){prev.s=t.pin.host?t.s:(prev.s+t.s)*.5;prev.pin=t.pin}
   }else marks.push(t)
  }
  if(!marks.length)continue;
  changes.set(g.o,assignSections(g,marks));count+=marks.length
 }
 if(count)doc.items=doc.items.flatMap(o=>changes.get(o)||[o]);
 separateDualPins(doc.items);
 doc.network=1;
 return count
}
function forkCarriageways(o){
 // Digitising direction is kept on both roads. B → A remains directed
 // towards A. Both centre lines can subsequently be edited independently.
 const shape0=shape(o),dual=++uid;
 const offsetLine=dy=>{
  const p=shape0.samples.map((q,i)=>along(q,shape0.normals[i],dy));
  return p.filter((q,i)=>i===0||dist(q,p[i-1])>.00001)
 };
 const bundle=[];
 for(const d of [1,-1]){
  const r=clone(o);
  if(d<0)r.id=++uid;
  stripLinks(r);r.dual=dual;r.dir=d;r.median='none';r.s=false;
  r.walkSide=0;if(r.walk){if(r.walk&&o.walkSide&&o.walkSide!==d)r.walk=0;else r.walkSide=d}
  r.p=offsetLine(centerOf(o)+d*(o.mw+o.lw*lanes(o,d))*.5);
  r.edgeNodes=r.edgeNodes.filter(m=>m.side===d);
  r.pockets=r.pockets.filter(t=>isBay(t)?t.side===d:t.flow===d);
  r.manualArrows=r.manualArrows.filter(t=>t.flow===d);
  r.curbPark=['both',d===1?'right':'left'].includes(o.curbPark)?d===1?'right':'left':'none';
  delete r.medNodes;delete r.medCuts;delete r.forkMed;delete r.junctionVertices;
  bundle.push(r)
 }
 const m=item('median',offsetLine(centerOf(o)),{kind:o.median,level:o.level,w:o.mw,s:false,dual,name:'',medNodes:clone(o.medNodes||[]),medCuts:clone(o.medCuts||[])});
 bundle.push(m);
 for(const e of [0,1])if(o.pins?.[e]?.circle)attachPairEnd(bundle,e,o.pins[e]);
 return bundle
}
function unpackDivider(o){
 const [f,b,m]=forkCarriageways(o);
 doc.items.splice(doc.items.indexOf(o),1,f,b,m);
 for(const v of doc.items)if(onRoadObject(v)&&v.rid===o.id){
  if(v.mount==='median')v.rid=m.id;
  else if(v.side<0)v.rid=b.id
 }
 for(const c of doc.corners){
  if(c.a===o.id&&c.da===-1)c.a=b.id;
  if(c.b===o.id&&c.db===-1)c.b=b.id
 }
 for(const move of doc.simulation?.rules||[]){
  if(move.a.id===o.id&&move.a.step>0)move.a.id=b.id;
  if(move.b.id===o.id&&move.b.step<0)move.b.id=b.id
 }
 doc.tapers=doc.tapers.filter(t=>t.a!==o.id&&t.b!==o.id);
 return [f,b]
}
// Old maps were digitised to the median of a two-way road. When the
// centreline splits, keep side roads on the carriageway they approached.
function alignLegacyEnds(old,f,b){
 const g=geoms.get(old.id),W=width(old),sides=[shape(f),shape(b)];
 if(!g)return;
 for(const road of doc.items){
  if(!roadLike(road)||road.dual||separate(road)||road.level!==old.level)continue;
  const h=geoms.get(road.id);if(!h)continue;
  for(const e of [0,1]){
   if(road.pins?.[e])continue;
   const p=pinPos(road,e);
   if(p[0]<g.xmin-W||p[0]>g.xmax+W||p[1]<g.ymin-W||p[1]>g.ymax+W)continue;
   const q=project(g,p);
   if(q.s<W||g.L-q.s<W||q.dist>W*.5)continue;
   const sample=frameBase(h,endS(h,e,Math.min(1.6*W,h.L))).p;
   const off=project(g,sample).off-centerOf(old),d=off>0?1:-1;
   const reach=(old.mw+old.lw*lanes(old,d))*.5;
   const lateral=d*(q.off-centerOf(old));
   if(lateral< -old.mw*.5||lateral>=reach||Math.abs(off)<reach+.05)continue;
   const side=sides[d>0?0:1],dock=project(side,p);
   if(dock.dist>reach+old.mw*.5||dist(dock.p,road.p[e?road.p.length-2:1])<.02)continue;
   road.p[e?road.p.length-1:0]=dock.p
  }
 }
}
function importNetwork(){
 // Retain hand-cut legacy median passages and tapers until the user
 // explicitly chooses to turn them into independent carriageways.
 const configured=new Set();
 remapRoadTest(doc,ref=>configured.add(ref.id));
 const projects=doc.items.filter(o=>separate(o)&&!configured.has(o.id)&&!o.medNodes?.length&&!o.medCuts?.length&&!o.pockets?.some(t=>t.uturn)&&
   !doc.tapers.some(t=>t.a===o.id||t.b===o.id)&&!o.pins?.some(t=>t?.n));
 for(const o of projects){const [f,b]=unpackDivider(o);alignLegacyEnds(o,f,b)}
 bakeNetwork(null,true)
}
function releasePair(o){
 if(!separate(o))return;
 historyPush();
 const [f,b]=unpackDivider(o);
 bakeNetwork(new Set([f.id,b.id]));changed();render();selectId(f.id);
 toast('İki yön ve orta refüj ayrı ayrı düzenlenebilir.')
}
// A through street genuinely crossing a paired divider opens a passage.
// Merely touching a carriageway leaves its median intact.
function dividerOpenings(g){
 const r=g.o;if(!r.dual||r.k!=='median')return;
 for(const road of roads){
  if(road.o.dual===r.dual||road.o.level!==(r.level||0))continue;
  const pad=width(road.o);
  if(road.xmax+pad<g.xmin||road.xmin-pad>g.xmax||road.ymax+pad<g.ymin||road.ymin-pad>g.ymax)continue;
  for(const a of g.segments)for(const b of road.segments){
   const det=cross2(a.v,b.v),sin=Math.abs(det)/(a.l*b.l);
   if(sin<.13)continue;
   const v=delta(b.p,a.p),u=cross2(v,b.v)/det,t=cross2(v,a.v)/det;
   if(u<0||u>1||t<0||t>1)continue;
   const s=a.s+u*a.l,at=b.s+t*b.l;
   if(Math.min(at,road.L-at)<r.w*.25)continue;
   for(const d of [-1,1])revealAsphalt(g,s,(pad*.54+r.w*.48)/sin,d)
  }
 }
}
function dockAtVertex(o,i,anchor){
 if(!anchor||i<1||i>=o.p.length-1)return;
 o.junctionVertices=[...new Set([...(o.junctionVertices||[]),i])];
 const g=shape(o),contact=g.segments.find(v=>v.owner===i);
 if(contact)pendingDock.push({id:o.id,e:-1,u:contact.s,...anchor})
}
function attachRoadEnd(o,e,anchor){
 if(anchor.circle)(o.pins??=[null,null])[e]=clone(anchor);
 else if(anchor.host)pendingDock.push({id:o.id,e,...anchor})
}
// Snap the two independent faces to their matching ends, even when the
// extension changes heading. Each carriageway retains its own graph node.
function attachPairEnd(pieces,e,anchor){
 const [a,b,m]=pieces;
 if(anchor.circle){
  const way=ringWays.get(anchor.circle);if(!way)return;
  for(const part of pieces){
   const p=pinPos(part,e),orbit=anchor.orbit==='center'&&part!==m?'lane':anchor.orbit;
   const angle=anchor.orbit==='center'&&part!==m?way.angle(pinPos(part,1-e)):way.angle(p);
   attachRoadEnd(part,e,{circle:anchor.circle,orbit,angle})
  }
 }else if(anchor.pair){
  const host=geoms.get(anchor.mid);
  if(!host||dot(endDir(host,anchor.e),endDir(shape(m),e))>-.5)return;
  const ends=anchor.pair.map(t=>geoms.get(t.id));
  if(ends.some(g=>!g))return;
  for(const part of [a,b]){
   const h=ends.find(g=>g.o.dir===(e===anchor.e?-part.dir:part.dir));
   if(!h||dist(pinPos(part,e),endPoint(h,anchor.e))>Math.max(width(part),width(h.o)))return
  }
  for(const part of [a,b,m]){
   const h=part===m?host:ends.find(g=>g.o.dir===(e===anchor.e?-part.dir:part.dir));
   part.p[e?part.p.length-1:0]=endPoint(h,anchor.e).slice()
  }
 }
}
let splitDirections=false;
function finishNetworkRoad(o,points){
 const split=splitDirections&&separate(o),pieces=split?forkCarriageways(o):[o];
 const ids=new Set(pieces.filter(roadLike).map(t=>t.id));
 if(split){
  for(const e of [0,1]){
   const anchor=drawHints.get(e?points.at(-1):points[0]);
   if(anchor)attachPairEnd(pieces,e,anchor)
  }
 }else{
  for(const [e,p] of [[0,points[0]],[1,points.at(-1)]]){
   const anchor=drawHints.get(p);
   if(anchor)attachRoadEnd(o,e,anchor)
  }
  const v=points.map((p,i)=>drawHints.get(p)?.host&&i&&i<points.length-1?i:0).filter(Boolean);
  if(v.length){o.junctionVertices=v;for(const i of v)dockAtVertex(o,i,drawHints.get(points[i]))}
 }
 doc.items.push(...pieces);
 const count=bakeNetwork(ids);
 if(split||count)toast((split?'İki tek yönlü yol ve refüj oluştu. ':'')+(count?count+' noktada yol bölündü.':''))
}
function pinSplit(o,l,r){
 const n=++uid;
 l.axis=r.axis=axisOf(o);l.pins=[o.pins?.[0]||null,{n}];r.pins=[{n},o.pins?.[1]||null]
}

