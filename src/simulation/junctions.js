// Distances along the manoeuvre are in metres, measured at the vehicle
// centre. Each direction of a pair has its own entry and release distance.
// A common approach is a queue, not an independent crossing stream.
// A public turn reserves one continuous range. Two long aisle paths
// can meet again after a stretch of independent travel.
function sweepConflicts(left,right,ignore=null,split=Infinity){
 const pairs=[];
 let part;
 for(const p of left)for(const t of right){
  if(!overlaps(p,t,.32)||ignore?.(p,t))continue;
  if(!part||p.s-part.a.to>split){
   part={a:{from:p.s,to:p.s},b:{from:t.s,to:t.s}};pairs.push(part)
  }
  part.a.to=p.s;
  part.b.from=Math.min(part.b.from,t.s);
  part.b.to=Math.max(part.b.to,t.s)
 }
 return pairs
}
function connectMovements(e,q){
 const [ranges]=sweepConflicts(e.sweep,q.sweep);
 if(!ranges&&q.a!==e.a&&q.b!==e.b)return;
 e.hit.add(q);q.hit.add(e);
 if(!ranges)return;
 e.zones.set(q,ranges.a);q.zones.set(e,ranges.b)
}
// Find parking-length refuges before/between physical conflicts. Each span
// already includes both vehicle bodies. Add a full sampling step at both
// ends, plus the extra overhang for a longer vehicle. No refuge at an exit.
function safeStops(spans,L,len){
 const result=[],pad=.85+(len-lenCar)*.5;
 let previous=-Infinity;
 for(const z of spans.sort((a,b)=>a.from-b.from)){
  const s=z.from-pad;
  if(s>len*.5+minSpace*.5&&s>previous&&s<L-len*.5)result.push(s);
  previous=Math.max(previous,z.to+pad)
 }
 return result
}
function movableLine(x,control,lights){
 const {j,a,b}=x;
 return !lights&&control!=='stop'&&!j.tap&&!j.ring&&!a.g.o.service&&!b.g.o.service&&
  !a.g.singleTrack&&!b.g.singleTrack&&!a.g.driveways?.length&&!b.g.driveways?.length
}
function movementRefuges(e){
 if(!movableLine(e.move,e.control,e.lights)||e.a.stopBack||e.merge||e.continuous||e.hit.has(e))return [];
 const spans=[];
 if(e.approachLimit!=null)spans.push({from:e.approachLimit,to:e.L});
 for(const other of e.hit){
  if(other.a===e.a)continue;
  // Keep the feeder's holding position out of a shared service throat.
  if(other.b===e.b&&other.move.a.g.o.service)return [];
  const z=e.zones.get(other);
  // A conflict found only by the extended approach/exit scan has no
  // proven internal waiting point. Keep the original stop line.
  if(!z)return [];
  spans.push(z)
 }
 return safeStops(spans,e.L,lenCar)
}
// Confirm the actual stop after combining constraints from all movements.
// Sampling an approach every 0.57 m and adding 0.35 m to the last hit
// can still leave the front corner in the sweep. Follow the lane upstream
// (including the feeder of a flare) only while the proposed pose is unsafe.
function refineStop(back,paths,conflicts){
 if(!back||!conflicts.length)return back;
 const end=Math.max(0,...paths.map(p=>p.end));
 let u=Math.max(back,lenCar/2+.55);
 while(u<end){
  const unsafe=paths.some(p=>{
   if(u<p.start||u>p.end)return false;
   const body=bodyAt(p.route,p.start+p.length-u);
   return conflicts.some(sweep=>sweep.some(b=>
    (!p.feeder||body.u*b.u+body.v*b.v<-.45)&&overlaps(body,b,.32)))
  });
  if(!unsafe)break;
  u=Math.min(end,u+.1)
 }
 return u>Math.max(back,lenCar/2+.55)?u:back
}
function accessGate(e,start,end,len){
 const line=Math.max(0,start-Math.max(e.a.stopBack||0,lenCar/2+.55)-(len-lenCar)*.5);
 return {e,enter:start,leave:end,line,control:e.control,mustStop:e.control==='stop'}
}
// A downstream turn pocket can begin before its nominal node. Split a
// chain only if the *actual* route fits past the upstream tail and before
// the first independent sweep, including the neighbouring approach scan.
// This is itinerary geometry. Per-driver advances stay on the driver.
function stageConnections(r){
 const gates=r.gates,tail=r.len*.5+minSpace;
 if(r.len>lenCar)return;
 for(let i=1;i<gates.length;i++){
  const prev=gates[i-1],g=gates[i],e=g.e;
  if(!prev.e.b.out.some(q=>q.b===e.a)||g.line>=prev.leave+tail||prev.e.release>2.4||prev.e.move.j===e.move.j||
     gates[i+1]?.e.move.j===prev.e.move.j||gates[i-2]?.e.move.j===e.move.j||
     !movableLine(e.move,g.control,e.lights)||e.a.stopBack||e.hit.has(e)||e.continuous)continue;
  let first=Math.min(e.L-tail,e.approachLimit??Infinity);
  for(const q of e.hit)if(q.a!==e.a)first=Math.min(first,e.zones.get(q)?.from??0);
  // Hold just far enough forward to clear the previous junction.
  // An empty pocket is not permission to queue through the whole turn.
  const last=Math.min(g.enter+first-.9,(gates[i+1]?.line??Infinity)-tail);
  const clear=Math.max(g.enter,prev.leave+tail+.1);
  const past=[...prev.e.hit].filter(q=>q.a!==prev.e.a);
  const ahead=[...e.hit].filter(q=>q.a!==e.a);
  for(let at=clear;at<=last;at=Math.min(last,at+.25)){
   const landing=bodyAt(r,at);
   const intrudes=q=>q.sweep.some(b=>overlaps(landing,b,.48));
   if(!past.some(intrudes)&&!ahead.some(intrudes)){g.stage=true;g.line=at;break}
   if(at===last)break
  }
 }
}
function groupGates(gates,length){
 for(let k=gates.length-1;k>=0;k--){
  const g=gates[k],next=gates[k+1],back=gates[k+2];
  // At the next stop the tail must be clear of this exit. Use the
  // real vehicle length, including buses. Never infer storage from a
  // proposed advanced stop, and never propagate a downstream stop sign.
  const linked=next&&next.line-g.leave<length*.5+minSpace;
  if(back&&back.e.move.j===g.e.move.j&&next.e.move.j!==g.e.move.j&&
     Math.max(next.enter-g.leave,back.enter-next.leave)<4*spacing){
   g.returnGate=next;next.returning=true
  }
  if(linked)next.linkedFrom=true;
  g.last=linked?next.last:k;
  g.refuges=[]
 }
 for(const [i,g] of gates.entries()){
  if(g.linkedFrom||g.returning||g.returnGate||length>lenCar)continue;
  if(g.stage)continue;
  g.refuges=g.e.refuges.map(s=>g.enter+s).filter(s=>s>g.line+.01);
  if(g.last!==i){
   // Only the protected prefix of the FIRST turn can be used while
   // waiting for the whole chain. Never advance into the short link.
   const boundary=Math.min(g.leave,...gates.slice(i+1,g.last+1).map(h=>h.line));
   g.refuges=g.refuges.filter(s=>s+length*.5+minSpace<=boundary&&
    [...g.e.zones].every(([q,z])=>q.a===g.e.a||s<g.enter+z.from-.68))
  }
 }
}
// A reservation ends only after the relevant swept area is clear. For
// conflict pairs found outside a manoeuvre, retain the whole reservation.
function conflictHeld(c,g,t,h,limit=Infinity,otherLimit=Infinity){
 if(c===t)return false;
 // The same incoming lane cannot be owned by a follower in front
 // of the driver already at the fork.
 if(g.e.a===h.e.a&&g.enter-c.s<h.enter-t.s-.05&&t.s<h.enter)return false;
 if(!g.e.hit.has(h.e)){
  if(!(c.bus||t.bus)||g.e===h.e)return false;
  // Only a bus can need extra clearance beyond the standard car sweep.
  // Cache per pair and vehicle size without changing the ordinary graph.
  const poses=(e,vehicle)=>vehicle.bus?(e.busSweep??=e.sweep.map(p=>
   bodyAt({way:e.way,px:vehicle.r.px,len:midiLength,wid:midiWidth},p.s))):e.sweep;
  const key=c.bus?(t.bus?'bothBuses':'firstBus'):'otherBus';
  const pairs=g.e[key]??=new Map();
  if(!pairs.has(h.e)){
   const a=poses(g.e,c),b=poses(h.e,t);
   pairs.set(h.e,a.some(p=>b.some(q=>overlaps(p,q,.32))))
  }
  return pairs.get(h.e)
 }
 const a=g.e.zones.get(h.e),b=h.e.zones.get(g.e);
 if(!a||!b||c.bus||t.bus)return true;
 if(limit<g.enter+a.from-.68||otherLimit<h.enter+b.from-.68)return false;
 if(g.e.b===h.e.b||g.e.release>2.4||h.e.release>2.4)return true;
 return t.s<=h.enter+b.to+.85&&c.s<=g.enter+a.to+.85
}

// An arrival forecast cannot guarantee that a leader will keep moving
// through a common outlet. The active claim includes rear clearance.
function sharedOutlet(e,q){return e.b===q.b&&e.a!==q.a}

// Claims are rebuilt before admitting anyone each tick. The per-car limit
// must never be stored on a shared, cached itinerary.
function releaseJunction(c){
 c.permit=false;c.granted=0;c.ready=null;c.dynLine=null;c.stopGate=null;c.stopCount=0
}
function holdPoint(c,g){return c.dynLine??g.line}
function lineShift(c,g){return (c.dynLine-g.line).toFixed(1).replace('.',',')+' m ileride'}
function reserveRefuge(d,c,g,list){
 if(!g.refuges.length||c.r.arrive?.port.lot&&shortLotApproach(c.r)===g)return;
 for(let k=g.refuges.length-1;k>=0;k--){
  const limit=g.refuges[k];
  if(limit<=holdPoint(c,g)+.01)break;
  if(list.active.some(t=>conflictHeld(c,g,t.c,t.g,limit,t.limit)))continue;
  const landing=bodyAt(c.r,limit);
  if(d.cars.some(t=>t!==c&&overlaps(landing,t.body,.4)))continue;
  // An occupied set of successive conflicts is indivisible until a
  // refuge which can hold a complete vehicle. Never stop between them.
  const claim=list.active.find(t=>t.c===c&&t.g===g);
  if(claim)claim.limit=limit;else list.active.push({c,g,limit});
  c.dynLine=limit;d.stats.advances++;return
 }
}
// The second control belongs to its own line, even when both movements
// were admitted at the first gate. The line may precede the first exit.
function controlLimit(d,c,g){
 if(!g)return Infinity;
 if(!c.permit)return holdPoint(c,g);
 for(let i=c.idx;i<=g.last;i++){
  const h=c.r.gates[i];
  if(h.line<c.s-.02)continue;
  if(redSignal(h.e.lights,h.e.move.a.arm,d.clock)){
   c.reason='Kırmızı ışık';return h.line
  }
  if(!h.mustStop||h===c.servedStop)continue;
  if(c.stopGate!==h){c.stopGate=h;c.stopCount=0}
  if(h.line-c.s<.19&&c.v<.2)c.stopCount++;
  if(c.stopCount>=(d.fast?6:10)){c.servedStop=h;c.stopGate=null;continue}
  if(h.line-c.s<requestRange(c,'stop'))c.reason='DUR';
  return h.line
 }
 return Infinity
}
// Keep the previous, complete wait graph for the duration of arbitration.
// Detect when a driver left waiting by this grant already blocks its path.
function waitsOn(book,t,c){
 const pending=[t.id],seen=new Set();
 while(pending.length){
  const id=pending.pop();
  if(id===c.id)return true;
  if(seen.has(id))continue;
  seen.add(id);
  const edges=book.waiting.get(id);
  if(edges)for(const other of edges)pending.push(other)
 }
 return false
}
function pathOccupied(c,t,from,to,pad=.2){
 const r=c.r;
 for(let s=from;s<to;s+=.55)if(overlaps(bodyAt(r,s),t.body,pad))return true;
 return overlaps(bodyAt(r,to),t.body,pad)
}
function wouldBlock(d,book,c,g){
 // A stationary head might be sitting inside a swept exit, including
 // the previous junction's tail. Never reserve a path through its body.
 const end=c.r.gates[g.last];
 for(const t of c.near||d.cars){
  if(t===c||t.v>=.35||!t.still||!book.waiting.has(t.id))continue;
  const h=t.r.gates[t.idx];
  // The first grant would make a stopped conflicting approach wait for
  // this car, even if that dependency did not exist in the previous tick.
  let holds=false;
  if(h&&!t.permit&&t.s>=h.line-.25)for(let k=c.idx;k<=g.last;k++){
   const e=c.r.gates[k].e;
   if(e.a!==h.e.a&&e.hit.has(h.e)){holds=true;break}
  }
  if(!holds&&!waitsOn(book,t,c))continue;
  if(h?.e.a===g.e.a&&h.enter-t.s>g.enter-c.s&&book.waiting.get(t.id)?.includes(c.id))continue;
  if(pathOccupied(c,t,c.s,Math.min(c.r.L,end.leave+2.5)))return t
 }
 return null
}
// When the exiting path bends, a waiting vehicle in a different queue can
// project ahead of the driver while its body stays clear of the entire turn.
function separateQueue(c,t){
 if(!c.permit||t.permit||t.v>.35)return false;
 const a=c.r.gates[c.idx],b=t.r.gates[t.idx];
 if(!a||!b||t.s<b.line-.25)return false;
 for(let i=c.idx;i<=a.last;i++){
  const part=c.r.gates[i];
  if(part.e.move.j!==b.e.move.j||part.e.a===b.e.a)continue;
  return !pathOccupied(c,t,c.s,Math.min(c.r.L,c.s+12,part.leave+2.5),.15)
 }
 return false
}

// Cars and scheduled buses use the same snapshot before any spawns.
// Keep short connectors and the receiving lane free of new departures.
function indexLandings(d){
 const links=new Set(),out=[],approaches=new Map();
 for(const c of d.cars)if(c.permit){
  const gates=c.r.gates,g=gates[c.idx];
  if(!g)continue;
  // A mid-block start can be between a grant holder and the same
  // incoming lane even though the bodies do not yet touch. The new
  // driver would then wait for an exit reserved by its own follower.
  const remaining=g.enter-c.s;
  if(remaining>0)approaches.set(g.e.a,Math.max(remaining,approaches.get(g.e.a)||0));
  for(let i=c.idx+1;i<=g.last;i++)links.add(gates[i].e.a);
  const tail=gates[g.last];
  const s=Math.min(c.r.L,tail.leave+c.r.len*.5+minSpace);
  out.push(tail.landing??=bodyAt(c.r,s))
 }
 d.landings={links,out,approaches}
}
function spawnReserved(d,r){
 const first=r.gates[0];
 return first&&(first.enter<d.landings.approaches?.get(first.e.a)||
    first.line<spacing&&d.landings.links.has(first.e.a))||
  d.landings.out.some(p=>overlaps(p,r.first,.45))
}
// Earliest possible arrival under maximum acceleration. Never rely on
// a delayed arrival (a driver may accelerate as soon as a queue clears).
function earliestArrival(c,at){
 const gap=Math.max(0,at-c.s),accel=c.accel*10;
 return (Math.sqrt(c.v*c.v+2*accel*gap)-c.v)/accel
}
// Use one waiting clock for contenders from different nodes or aisles.
// A committed movement always precedes this ordering.
function requestOrder(a,b){
 return b.rank-a.rank||a.since-b.since||a.c.id-b.c.id
}
function clearsBefore(d,c,until,t,from,proposal=null){
 if(c.s>until)return true;
 if((!proposal&&(c.still||c.v<.8))||c.wasFollowing||c.retreat||c.s<c.r.reverse||until>c.r.L||
    c.aisleLimit<until||c.waitAt!=null&&c.waitAt<until)return false;
 const eta=earliestArrival(t,from);
 if(eta<.9)return false;
 for(let i=c.idx;i<c.r.gates.length;i++){
  const g=c.r.gates[i];
  if(g.line>until)break;
  if(g.line<c.s-.02)continue;
  if(g.e.lights||g.mustStop&&c.servedStop!==g&&g!==proposal)return false;
  if(proposal?i>proposal.last:!c.permit||i>c.r.gates[c.idx].last)return false
 }
 // A new request may start from rest. Existing grants must already be
 // in motion. Allow for sampling and variation in acceleration.
 const path=forecast(c,d.clock,until);
 return path.at(-1).s>=until&&.2*(path.length-1)+.85<eta
}
// A sweep cut at its first sample can extend upstream of the manoeuvre.
// Cache geometry by itinerary and gate, never the answer to a grant request.
// For each approach sample keep the LAST peer station touching its body.
// After that station the owner has cleared this part of the approach.
const entrySweeps=new WeakMap();
function entrySweep(r,g,until){
 // One gate can act as either approach or peer with different ends.
 // A temporary bus pass changes bodyAt even if the gate is unchanged.
 let ends;
 if(!r.pass){
  let gates=entrySweeps.get(r);
  if(!gates)entrySweeps.set(r,gates=new WeakMap());
  ends=gates.get(g);
  if(!ends)gates.set(g,ends=new Map());
  if(ends.has(until))return ends.get(until)
 }
 const poses=[];
 for(let s=g.line;s<until;s+=.5)poses.push({s,body:bodyAt(r,s)});
 poses.push({s:until,body:bodyAt(r,until)});
 const table={poses,pairs:new WeakMap()};
 ends?.set(until,table);
 return table
}
function sharedStart(c,g,t,h,a,b){
 const from=g.enter+a.from-.68,until=h.enter+b.to+.85;
 if(a.from>=.05||Math.max(c.s,g.line)>=from||t.s>until)return from;
 const approach=entrySweep(c.r,g,from),peer=entrySweep(t.r,h,until);
 let spans=approach.pairs.get(peer);
 if(!spans){
  spans=[];
  for(const p of approach.poses){
   for(let j=peer.poses.length-1;j>=0;j--){
    const q=peer.poses[j];
    if(!overlaps(p.body,q.body,.32))continue;
    spans.push({s:p.s,last:q.s});
    break
   }
  }
  approach.pairs.set(peer,spans)
 }
 // Include the half-metre sample containing each car's current station.
 for(const z of spans)if(z.s+.5>=c.s&&z.last+.5>=t.s)return Math.max(c.s,z.s);
 return from
}
function differentWindows(d,c,g,t,h){
 const a=g.e.zones.get(h.e),b=h.e.zones.get(g.e);
 if(!a||!b||g.e.b===h.e.b||g.e.release>2.4||h.e.release>2.4||g.e.lights||h.e.lights)return false;
 return clearsBefore(d,t,h.enter+b.to+.85,c,sharedStart(c,g,t,h,a,b))
}
// Evaluate a *particular* shared patch of two connected routes. The
// committed driver retains priority. Its earliest possible arrival, even
// without braking for a later stop, bounds a new crossing ahead of it.
// Never borrow the space of a merge, an occupied exit or a partial grant.
function linkedWindow(d,c,g,t,h){
 const first=c.r.gates[c.idx],other=t.r.gates[t.idx];
 if(!other||!t.permit||(!g.linkedFrom&&!h.linkedFrom)||c.bus||t.bus||g.e.lights||h.e.lights||
    g.e.merge||h.e.merge||g.e.release>2.4||h.e.release>2.4||g.e.a===h.e.a||
    g.e.move.j.tap||g.e.move.j.ring||c.retreat||t.retreat)return false;
 const a=g.e.zones.get(h.e),b=h.e.zones.get(g.e);
 if(!a||!b)return false;
 // A stopped leader cannot promise a clearance time. A new driver
 // may still finish a crossing before that leader can reach it.
 const safe=(x,part,span,y,peer,band,proposal)=>{
  const until=part.enter+span.to+.85,from=sharedStart(y,peer,x,part,band,span);
  if(from<=y.s||until<=x.s||until-x.s>36||until>x.r.parkIn||
     !clearsBefore(d,x,until,y,from,proposal))return false;
  for(const u of d.cars){
   if(u===x||u===y||Math.abs(u.body.x-x.body.x)>until-x.s+6||
      Math.abs(u.body.y-x.body.y)>until-x.s+6)continue;
   if(pathOccupied(x,u,x.s,until,.48))return false
  }
  return true
 };
 if(safe(t,h,b,c,g,a,null))return true;
 return h!==other&&g.e.b!==h.e.b&&!c.street&&safe(c,g,a,t,h,b,first)
}
// Protect an old, serviceable queue head against a succession of new
// conflicting claims. Rebuild the list every tick, never revoke a grant.
// The queue must actually have reached the stop line. Time spent
// braking, at a signal, or far behind a leader cannot win a claim.
function turnDue(d,c,g){
 // A linked request needs a gap at several successive crossings.
 // An independent node gets longer to resolve by its normal priorities.
 const wait=g.last>c.idx?100:180;
 return c.still>=wait&&d.clock-c.ready>=wait&&holdPoint(c,g)-c.s<=.3&&
    !g.e.lights&&!g.e.monitored&&!g.e.merge&&!g.e.move.a.g.o.service
}
function protectTurn(d,book,c,g,blocked){
 if(c.reason||!turnDue(d,c,g)||waitsOn(book,blocked,c))return;
 if(blocked.still>15||blocked.v<.3&&!blocked.permit)return;
 // A stopped exit or a wait for a parking aisle must not take
 // precedence over a driver who could actually cross now.
 if(shortLotApproach(c.r)===c.r.gates[g.last])return;
 for(let i=c.idx;i<=g.last;i++){
  const part=c.r.gates[i];
  if(!part.e.lights)book.turns.push({c,part,blocked})
 }
}
function protectedTurn(book,c,g){
 for(const owner of book.turns){
  const h=owner.part;
  for(let i=c.idx;i<=g.last;i++){
   const part=c.r.gates[i];
   if(h.e.move.j!==part.e.move.j||h.e.a===part.e.a||part.e.lights||
      !h.e.hit.has(part.e)&&h.e.b!==part.e.b)continue;
   // Never make a driver already blocking the claimant wait for it.
   if(owner.blocked===c||waitsOn(book,owner.blocked,c))break;
   return owner.c
  }
 }
 return null
}
// A car following a queue may slow down inside a junction. In that
// case a free-running forecast would promise the crossing too early.
function regionalGap(d,a,g,b,h){
 if(b.wasFollowing&&b.v<2||a.still>=3&&b.v<1)return false;
 const separated=differentWindows(d,a,g,b,h);
 if(!separated&&(!d.fast||!freeWindow(a,b,d.clock,Math.min(a.r.L,g.leave+g.e.release+3),Math.min(b.r.L,h.leave+h.e.release+3))))return false;
 const obstructed=(c,part)=>{
  const end=Math.min(c.r.L,part.leave+spacing,c.s+19);
  for(const u of d.cars){
   if(u===a||u===b||Math.abs(u.body.x-c.body.x)>25||Math.abs(u.body.y-c.body.y)>25)continue;
   if(!u.wasFollowing&&u.v>4.6&&u.v>=c.v-.7)continue;
   for(let s=c.s+2.6;s<end;s+=2.2)if(overlaps(bodyAt(c.r,s),u.body,.48))return true
  }
  return false
 };
 return !obstructed(a,g)&&!obstructed(b,h)
}
// Do not enter a blocked box. Count cars already committed to this
// same exit as well as the visible queue beyond the junction.
function regionalExit(d,c,g,active){
 const outlet=g.e.b,remaining=c.r.L-g.leave;
 if(remaining<.05)return null;
 let needed=c.r.len*.5+minSpace,owner=null;
 for(const t of active){
  if(t.c===c||t.limit!=null||t.g.e.b!==outlet||t.c.s>=t.g.leave+t.c.r.len*.5+minSpace)continue;
  // A driver admitted to the driveway can still have to stop at its
  // mouth. Reserve the tail of that stop before sending a follower
  // through the same outlet, even while the leader is accelerating.
  const a=t.c.r.inbound;
  if(a&&a.line-t.g.leave<needed+t.c.r.len+minSpace&&t.c.s<=a.line+.01)return t.c;
  needed+=t.c.r.len+minSpace;owner=t.c
 }
 const next=c.r.gates[g.last+1];
 if(owner&&Math.min(remaining,(next?.line??Infinity)-g.leave)<needed)return owner;
 const span=Math.min(remaining,needed+1.2,(next?.line??Infinity)-g.leave);
 // A car may still be moving when it commits to the only refuge
 // between a junction and an opposing single-file parking row.
 // In that case check its body even before its first braking tick.
 const narrow=c.r.streets?.some(t=>t.g===g.e.move.b.g&&t.line>=g.leave&&t.line<g.leave+needed+spacing);
 const pos=bodyAt(c.r,g.leave+Math.min(2.45,remaining));
 const probes=owner?[]:(g.receiving??=[]);
 if(!probes.length){
  for(let x=0;x<span;x+=.56)probes.push(bodyAt(c.r,g.leave+x));
  probes.push(bodyAt(c.r,g.leave+span))
 }
 for(const t of d.cars){
  if(t===c||Math.abs(pos.x-t.body.x)>span+7||Math.abs(pos.y-t.body.y)>span+7)continue;
  const entrance=t.r.inbound;
  if(!narrow&&t.v>3.1&&!t.wasFollowing&&t.body.u*pos.u+t.body.v*pos.v>.6&&
     (!entrance||t.s>entrance.line+.01||entrance.line-t.s>span+spacing))continue;
  if(probes.some(b=>overlaps(b,t.body,.45)))return t
 }
 return null
}
// A linked approach cannot store a vehicle at the second signal.
// Enter only if there is still time to cross that line on this green.
// Check the remaining phase, including intervening mandatory stops.
function signalHold(d,c,i){
 const h=c.r.gates[i];
 if(!h.e.lights)return '';
 if(redSignal(h.e.lights,h.e.move.a.arm,d.clock))return 'Kırmızı ışık';
 if(i===c.idx||c.s>h.line+.02)return '';
 const rem=greenTicks-d.clock%slotTicks;
 const forecastEnd=h.line+.03;
 const path=forecast(c,d.clock,forecastEnd);
 let ticks=2*(path.length-1)+3;
 for(let k=c.idx+1;k<i;k++)if(c.r.gates[k].mustStop)ticks+=d.fast?6:10;
 // A very long group may need the entire phase. Allow its head to
 // leave on a fresh green and keep the physical red-line check below.
 return ticks>=rem&&rem<greenTicks-2?'Sonraki yeşili bekliyor':''
}
function regionalPermits(d){
 const requests=[],events=new Map(),front=new Map(),reserved=new Map(),book={waiting:new Map(),turns:[]};
 const group=j=>{if(!events.has(j))events.set(j,{active:[],approaching:[]});return events.get(j)};
 const stage=(c,g)=>{
  const h=c.r.gates[g.last+1];
  if(h?.stage)group(h.e.move.j).active.push({c,g:h,limit:h.line})
 };
 const claim=(c,g)=>{if(g.returnGate)reserved.set(g.returnGate.e.b,c)};
 for(const c of d.cars){
  const g=c.r.gates[c.idx];
  if(c.still&&c.blockedBy)book.waiting.set(c.id,c.waitingFor?.includes(c.blockedBy)?c.waitingFor:[c.blockedBy]);
  c.waitingFor=null;
  if(g&&c.permit&&c.s<=g.line+.001&&redSignal(g.e.lights,g.e.move.a.arm,d.clock)&&!g.linkedFrom)releaseJunction(c);
  if(g?.e.monitored&&!c.permit&&g.enter-c.s<Math.max(18,c.v*3.2)&&c.v>=.35)
   group(g.e.move.j).approaching.push({c,g});
  if(g?.returning)reserved.set(g.e.b,c);
  if(c.permit&&g)for(let i=c.idx;i<=g.last;i++)claim(c,c.r.gates[i]);
  if(g&&!c.permit){const v=g.e.a;const cur=front.get(v);if(!cur||cur.room>g.enter-c.s)front.set(v,{room:g.enter-c.s,c})}}

 for(const c of d.cars){
  const g=c.r.gates[c.idx];
  c.section=roadSection(c.r,c.s);
  c.wasFollowing=c.reason==='Öndeki araç'||c.reason==='Güvenlik aralığı'||c.reason==='Çıkış dolu';
  c.lastLeader=c.reason==='Öndeki araç'?c.blockedBy:0;c.blockedBy=0;c.reason='';
  // Retain the previous conflict until the rear bumper leaves the exit.
  for(let i=c.idx-1;i>=0;i--){
   const prev=c.r.gates[i];
   if(c.s>=prev.leave+46)break;
   const keep=prev.e.release+(c.r.len-lenCar)*.5;
   if(c.s<prev.leave+keep)group(prev.e.move.j).active.push({c,g:prev})
  }
  if(!g)continue;
  const list=group(g.e.move.j);
  if(c.permit){
   stage(c,g);
   for(let i=c.idx;i<=g.last;i++){const next=c.r.gates[i];group(next.e.move.j).active.push({c,g:next})}
   continue
  }
  if(g.stage||c.dynLine!=null)list.active.push({c,g,limit:holdPoint(c,g)});
  const leader=front.get(g.e.a)?.c;
  if(leader!==c){
   if(leader&&g.line-c.s<spacing){c.reason='Öndeki araç';c.blockedBy=leader.id}
   continue
  }
  if(c.retreat||c.yieldUntil>d.clock)continue;
  const room=holdPoint(c,g)-c.s;
  if(c.bus&&c.bus.calls[c.call]?.s<=g.line&&c.bus.calls[c.call].s>=c.s-.02)continue;
  if(room>requestRange(c,g.control))continue;
  let signal='';
  for(let k=c.idx;k<=g.last&&!signal;k++)signal=signalHold(d,c,k);
  if(signal){c.reason=signal;continue}
  const roll=g.mustStop&&mayRoll(d,c,g);
  c.rollLine=roll?g.line:null;
  if(roll&&room>2.5)continue;
  if(g.mustStop&&!roll&&c.stopped<(d.fast?6:10)){
   if(room<.19&&c.v<.2)c.stopped++;
   c.reason='DUR';continue
  }
  c.ready??=d.clock;
  const rank=({priority:3,equal:2,yield:1,stop:1})[g.control]||1;
  const age=d.clock-c.ready;
  const overdue=g.last>c.idx&&turnDue(d,c,g);
  requests.push({c,g,list,since:c.ready,rank:overdue?8:rank+Math.floor(age/140)})
 }
 // A request may span more than one junction. Sorting each node in
 // isolation lets map / insertion order decide priority downstream.
 requests.sort(requestOrder);
 const offers=serviceOffers(d,requests);
 for(const {c,g,list} of requests){
  const j=g.e.move.j;
  const offer=serviceHold(offers,c,g,book);
  if(offer){c.reason='Servis çıkışına yol ver';c.blockedBy=offer.id;d.stats.yields++;continue}
  const wait=loopBlock(d,c,g,book);
  if(wait){c.reason='Kavşak zinciri dolu';c.blockedBy=wait.id;d.stats.loopHolds=(d.stats.loopHolds||0)+1;continue}
  const end=c.r.gates[g.last];
  const street=c.r.streets?.find(t=>t.line>=g.line-.02&&t.line<=end.leave+2);
  if(street&&c.street!==street){const other=streetBlock(d,c.r,street,c);if(other){c.blockedBy=other.id;c.reason="Dar yol dolu";continue}}
  let blocked=null,pass=false,timed=false;
  for(let i=c.idx;i<=g.last&&!blocked;i++){
   const part=c.r.gates[i],next=part.returnGate;
   const ahead=i>c.idx&&front.get(part.e.a);
   if(ahead&&ahead.c!==c&&ahead.room<spacing){blocked=ahead.c;c.reason='Çıkış dolu';break}
   const owner=reserved.get(part.e.b);
   if(owner&&owner!==c){blocked=owner;c.reason='Dönüş için ayrılan çıkış';break}
   if(next){
    blocked=reserved.get(next.e.b)||regionalExit(d,c,next,group(next.e.move.j).active);
    if(blocked){c.reason='Dönüş çıkışı dolu';break}
   }
   for(const t of group(part.e.move.j).active){
    if(!conflictHeld(c,part,t.c,t.g,Infinity,t.limit))continue;
    if(sharedOutlet(part.e,t.g.e)){
     (c.waitingFor??=[]).push(t.c.id);blocked??=t.c;continue
    }
    if(part.e.merge&&t.g.e.merge&&t.g.e.b===part.e.b&&
       part.leave-part.line-(t.g.leave-t.c.s)>=c.gap+.25)continue;
    if(!c.bus&&!t.c.bus&&t.limit==null&&!part.mustStop&&!t.g.mustStop&&!part.e.merge&&!part.e.move.j.tap&&regionalGap(d,c,part,t.c,t.g)){pass=true;continue}
    if(t.limit==null&&linkedWindow(d,c,part,t.c,t.g)){pass=true;timed=true;continue}
    (c.waitingFor??=[]).push(t.c.id);blocked??=t.c
   }
   if(!blocked&&part.e.move.a.g.o.service&&!part.e.move.b.g.o.service){
    const main=group(part.e.move.j).approaching.find(t=>t.c!==c&&part.e.hit.has(t.g.e));
    if(main)blocked=main.c
   }
  }
  const landing=c.r.gates[g.last+1];
  if(!blocked&&landing?.stage){
   const conflict=group(landing.e.move.j).active.find(t=>t.c!==c&&
    (t.g.e.a===landing.e.a&&t.limit!=null||conflictHeld(c,landing,t.c,t.g,landing.line,t.limit)));
   if(conflict){blocked=conflict.c;c.reason='Çıkış dolu'}
  }
  if(!blocked&&!end.e.merge){
   blocked=regionalExit(d,c,end,group(end.e.move.j).active);
   if(blocked)c.reason='Çıkış dolu'
  }
  if(!blocked&&book.waiting.size){
   blocked=wouldBlock(d,book,c,g);
   if(blocked){d.stats.avoided++;c.reason='Geçiş alanı dolu'}
  }
  if(!blocked&&book.turns.length){
   const owner=protectedTurn(book,c,g);
   if(owner){c.reason='Bekleyen kola yol ver';c.blockedBy=owner.id;d.stats.yields++;continue}
  }
  if(!blocked&&lotApproachBlocked(d,c,end)){reserveRefuge(d,c,g,list);continue}
  if(blocked){
   protectTurn(d,book,c,g,blocked);
   if(!c.reason||c.reason==='Çıkış dolu')reserveRefuge(d,c,g,list);
   c.reason||=j.ring?'Göbekte araç var':g.control==='yield'?'Yol ver':'Kavşak sırası';c.blockedBy=blocked.id;
   if(c.lastDeny!==blocked.id){d.conflicts++;c.lastDeny=blocked.id}
  }else{
   d.stats.grants++;c.permit=true;c.granted=d.clock;c.dynLine=null;
   if(g.mustStop)c.servedStop=g;
   if(c.r.inbound&&shortLotApproach(c.r)===end)commitEntrance(d,c);
   for(let i=c.idx;i<=g.last;i++){
    const part=c.r.gates[i];claim(c,part);group(part.e.move.j).active.push({c,g:part})
   }
   stage(c,g);
   if(timed)d.stats.windows++;
   if(pass)d.passes++
  }
 }
}
