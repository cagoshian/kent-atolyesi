// Distances along the manoeuvre are in metres, measured at the vehicle
// centre. Each direction of a pair has its own entry and release distance.
// A common approach is a queue, not an independent crossing stream.
function conflictSpan(a,b){
 let first=Infinity,last=-Infinity,otherFirst=Infinity,otherLast=-Infinity;
 for(const p of a)for(const q of b){
  if(!overlaps(p,q,.32))continue;
  first=Math.min(first,p.s);last=Math.max(last,p.s);
  otherFirst=Math.min(otherFirst,q.s);otherLast=Math.max(otherLast,q.s)
 }
 return first===Infinity?null:[[first,last],[otherFirst,otherLast]]
}
function connectMovements(e,q){
 const ranges=conflictSpan(e.sweep,q.sweep);
 if(!ranges&&q.a!==e.a&&q.b!==e.b)return;
 e.hit.add(q);q.hit.add(e);
 if(!ranges)return;
 const [[from,to],[start,end]]=ranges;
 e.zones.set(q,{from,to});q.zones.set(e,{from:start,to:end})
}
// Find parking-length refuges before/between physical conflicts. Each span
// already includes both vehicle bodies. Add a full sampling step at both
// ends, plus the extra overhang for a longer vehicle. No refuge at an exit.
function safeStops(spans,L,len){
 const result=[],pad=.85+(len-lenCar)*.5;
 let previous=-Infinity;
 for(const z of spans.sort((a,b)=>a.from-b.from)){
  const s=z.from-pad;
  if(s>len*.5+minSpace*.5&&s-previous>len+minSpace&&s<L-len*.5)result.push(s);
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
  const z=e.zones.get(other);
  // A conflict found only by the extended approach/exit scan has no
  // proven internal waiting point. Keep the original stop line.
  if(!z)return [];
  spans.push(z)
 }
 return safeStops(spans,e.L,lenCar)
}
function accessGate(e,start,end,len){
 const line=Math.max(0,start-Math.max(e.a.stopBack||0,lenCar/2+.55)-(len-lenCar)*.5);
 return {e,enter:start,leave:end,line,control:e.control,mustStop:e.control==='stop'}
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
  g.refuges=g.e.refuges.map(s=>g.enter+s);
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
 const links=new Set(),out=[];
 for(const c of d.cars)if(c.permit){
  const gates=c.r.gates,g=gates[c.idx];
  if(!g)continue;
  for(let i=c.idx+1;i<=g.last;i++)links.add(gates[i].e.a);
  const tail=gates[g.last];
  const s=Math.min(c.r.L,tail.leave+c.r.len*.5+minSpace);
  out.push(tail.landing??=bodyAt(c.r,s))
 }
 d.landings={links,out}
}
function spawnReserved(d,r){
 const first=r.gates[0];
 return first&&first.line<spacing&&d.landings.links.has(first.e.a)||
  d.landings.out.some(p=>overlaps(p,r.first,.45))
}
// A car following a queue may slow down inside a junction. In that
// case a free-running forecast would promise the crossing too early.
function regionalGap(d,a,g,b,h){
 if(b.wasFollowing&&b.v<2||a.still>=3&&b.v<1)return false;
 if(!freeWindow(a,b,d.clock,Math.min(a.r.L,g.leave+g.e.release+3),Math.min(b.r.L,h.leave+h.e.release+3)))return false;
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
  needed+=t.c.r.len+minSpace;owner=t.c
 }
 const next=c.r.gates[g.last+1];
 if(owner&&Math.min(remaining,(next?.line??Infinity)-g.leave)<needed)return owner;
 const span=Math.min(remaining,needed+1.2);
 const pos=bodyAt(c.r,g.leave+Math.min(2.45,remaining));
 const probes=[pos];
 for(let x=4.5;x<span;x+=2.4)probes.push(bodyAt(c.r,g.leave+x));
 probes.push(bodyAt(c.r,g.leave+span));
 for(const t of d.cars){
  if(t===c||Math.abs(pos.x-t.body.x)>span+7||Math.abs(pos.y-t.body.y)>span+7)continue;
  if(t.v>3.1&&!t.wasFollowing&&t.body.u*pos.u+t.body.v*pos.v>.6)continue;
  if(probes.some(b=>overlaps(b,t.body,.45)))return t
 }
 return null
}
function regionalPermits(d){
 const events=new Map(),front=new Map(),reserved=new Map(),book={waiting:new Map()};
 const group=j=>{if(!events.has(j))events.set(j,{active:[],requests:[],approaching:[]});return events.get(j)};
 const claim=(c,g)=>{if(g.returnGate)reserved.set(g.returnGate.e.b,c)};
 for(const c of d.cars){
  const g=c.r.gates[c.idx];
  if(c.still&&c.blockedBy)book.waiting.set(c.id,c.waitingFor?.includes(c.blockedBy)?c.waitingFor:[c.blockedBy]);
  c.waitingFor=null;
  if(g&&c.permit&&c.s<g.line-.02&&redSignal(g.e.lights,g.e.move.a.arm,d.clock)&&!g.linkedFrom)releaseJunction(c);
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
   for(let i=c.idx;i<=g.last;i++){const next=c.r.gates[i];group(next.e.move.j).active.push({c,g:next})}
   continue
  }
  if(c.dynLine!=null)list.active.push({c,g,limit:c.dynLine});
  const leader=front.get(g.e.a)?.c;
  if(leader!==c){
   if(leader&&g.line-c.s<spacing){c.reason='Öndeki araç';c.blockedBy=leader.id}
   continue
  }
  if(c.retreat||c.yieldUntil>d.clock)continue;
  const room=holdPoint(c,g)-c.s;
  if(c.bus&&c.bus.calls[c.call]?.s<=g.line&&c.bus.calls[c.call].s>=c.s-.02)continue;
  if(room>requestRange(c,g.control))continue;
  let red=false;
  for(let k=c.idx;k<=g.last;k++){
   const h=c.r.gates[k];
   if(redSignal(h.e.lights,h.e.move.a.arm,d.clock)){red=true;break}
  }
  if(red){c.reason='Kırmızı ışık';continue}
  const roll=g.mustStop&&mayRoll(d,c,g);
  c.rollLine=roll?g.line:null;
  if(roll&&room>2.5)continue;
  if(g.mustStop&&!roll&&c.stopped<(d.fast?6:10)){
   if(room<.19&&c.v<.2)c.stopped++;
   c.reason='DUR';continue
  }
  c.ready??=d.clock;
  const rank=({priority:3,equal:2,yield:1,stop:1})[g.control]||1;
  list.requests.push({c,g,rank:rank+Math.floor((d.clock-c.ready)/240)})
 }
 for(const [j,list] of events){
  const {requests}=list;
  requests.sort((a,b)=>b.rank-a.rank||a.c.ready-b.c.ready||a.c.id-b.c.id);
  for(const {c,g} of requests){
   const end=c.r.gates[g.last];
   if(lotApproachBlocked(d,c,end))continue;
   const street=c.r.streets?.find(t=>t.line>=g.line-.02&&t.line<=end.leave+2);
   if(street&&c.street!==street){const other=streetBlock(d,c.r,street,c);if(other){c.blockedBy=other.id;c.reason="Dar yol dolu";continue}}
   let blocked=null,pass=false;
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
     if(part.e.merge&&t.g.e.merge&&t.g.e.b===part.e.b&&
        part.leave-part.line-(t.g.leave-t.c.s)>=c.gap+.25)continue;
     if(d.fast&&!c.bus&&!t.c.bus&&t.limit==null&&!part.mustStop&&!t.g.mustStop&&!part.e.merge&&!part.e.move.j.tap&&regionalGap(d,c,part,t.c,t.g)){pass=true;continue}
     (c.waitingFor??=[]).push(t.c.id);blocked??=t.c
    }
    if(!blocked&&part.e.move.a.g.o.service&&!part.e.move.b.g.o.service){
     const main=group(part.e.move.j).approaching.find(t=>t.c!==c&&part.e.hit.has(t.g.e));
     if(main)blocked=main.c
    }
   }
   if(!blocked&&!end.e.merge){
    blocked=regionalExit(d,c,end,group(end.e.move.j).active);
    if(blocked)c.reason='Çıkış dolu'
   }
   if(!blocked&&book.waiting.size){
    blocked=wouldBlock(d,book,c,g);
    if(blocked){d.stats.avoided++;c.reason='Geçiş alanı dolu'}
   }
   if(blocked){
    if(!c.reason)reserveRefuge(d,c,g,list);
    c.reason||=j.ring?'Göbekte araç var':g.control==='yield'?'Yol ver':'Kavşak sırası';c.blockedBy=blocked.id;
    if(c.lastDeny!==blocked.id){d.conflicts++;c.lastDeny=blocked.id}
   }else{
    d.stats.grants++;c.permit=true;c.granted=d.clock;c.dynLine=null;
    if(g.mustStop)c.servedStop=g;
    if(c.r.arrive?.port.lot&&shortLotApproach(c.r)===end)d.parking.used.set(c.r.arrive.port,c);
    for(let i=c.idx;i<=g.last;i++){
     const part=c.r.gates[i];claim(c,part);group(part.e.move.j).active.push({c,g:part})
    }
    if(pass)d.passes++
   }
  }
 }
}
