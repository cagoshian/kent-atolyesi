// A refuge has to fit the entire vehicle, including the bends at both ends.
// Project the envelope of each row, including departures inside the row.
function streetPlan(r){
 const parts=[];
 for(const section of r.sections){
  const {e}=section;
  let {start,end}=section;
  const leaving=start===0,port=e.parking&&(leaving?r.leave:r.arrive)?.port;
  const g=e.road||port?.g;
  if(!g?.park?.pocket&&!g?.singleTrack)continue;
  // The public single track ends at the gate, not in the stall.
  // A terminal reverses the road direction on departure. Clip the
  // private route before joining consecutive intervals on that road.
  if(port?.lot){
   if(leaving)start=r.outbound.gate;
   else end=r.inbound.gate
  }
  const dir=e.d||(leaving&&port.door?.terminal?-port.d:port.d);
  const a=transitionProject(g,posAt(r.way,start/r.px)).s,b=transitionProject(g,posAt(r.way,end/r.px)).s;
  const p=last(parts);
  if(p?.g===g&&p.dir===dir&&p.end===start){p.b=b;p.end=end}
  else parts.push({g,dir,a,b,start,end})
 }
 r.streets=[];
 for(const {g,dir,a,b,start,end} of parts){
  if(g.singleTrack){
   // Take the track before entering its junction. Both directions
   // share the same key, including departures at a building.
   const idx=r.gates.findIndex(h=>Math.abs(h.leave-start)<.01);
   const gate=idx<0?null:r.gates.find(h=>h.last>=idx);
   const path=r.outbound;
   // Stop on the inside far enough from the transition back to two
   // lanes. The arriving driver needs a full car length beyond the gate.
   const wait=path&&start===path.gate?aisleStop(path,start-spacing-2.4):Math.max(0,start-3);
   const line=gate?gate.line:wait;
   const tail=r.inbound&&end===r.inbound.gate?r.len*.5+minSpace:2.4;
   r.streets.push({g,keys:[g],dir,line,exit:Math.min(r.L,end+tail),rank:1});
   continue
  }
  const rows=parkingRows(g),px=r.px;
  const post=posted(g,dir),rank=post.some(f=>f.type==='giveWay')?-2:post.some(f=>f.type==='passFirst')?2:(dir>0?g.park.right:g.park.left)?0:1;
  for(const row of dir>0?rows:rows.slice().reverse()){
   const first=dir>0?row.start:row.end,final=dir>0?row.end:row.start;
   const before=(first-a)*dir*px,after=(b-final)*dir*px;
   if((final-a)*dir*px< -10.5||(b-first)*dir*px< -10.5)continue;
   const s=t=>clamp(nearestTravel(r,at(g,t),start,end).s,start,end);
   const line=before<11.4?Math.max(0,start+before-11.4):s(first)-11.4;
   const exit=after<10.6?Math.min(r.L,end+10.6-after):s(final)+10.6;
   const prev=last(r.streets);
   if(prev&&prev.g===g&&line<prev.exit+.2){
    prev.keys.push(row.key);prev.exit=Math.max(prev.exit,exit)
   }else r.streets.push({g,keys:[row.key],dir,line:Math.max(0,line),exit:Math.min(r.L,exit),rank})
  }
 }
 for(const [i,t] of r.streets.entries()){
  const next=r.streets[i+1];
  t.end=Math.min(r.L,next?.line??Infinity,t.exit+1.15);
  t.out=bodyAt(r,t.end);
  // Two vehicles cannot share a row if the leader needs the next
  // narrow section. It may have to meet an oncoming car in the refuge.
  t.finalRow=(!next||next.g!==t.g)&&r.parkIn>t.end&&r.L>t.end+spacing;
  t.capacity=next&&next.g===t.g?1+Math.max(0,Math.floor((next.line-t.exit)/6.4)):1;
  // Hold before any intersection which has no storage before this row.
  for(let k=r.gates.length-1;k>=0;k--){
   const h=r.gates[k];
   if(h.leave<=t.line+3&&h.leave+spacing>t.line)t.line=Math.min(t.line,h.line)
  }
 }
}
function streetBlock(d,r,t,c,turn=null){
 let booked=0;
 for(const q of d.cars){
  if(q===c)continue;
  const v=q.street;
  // An arrival may have released the road but still be swinging across
  // the exit lane to reach a stall near the gate. The departing car is
  // already at its holding point. Do not grant it the track through that arc.
  const aOut=r.outbound,bIn=q.r.inbound;
  if(aOut&&bIn&&t.g.singleTrack&&t.g===aOut.port.g&&aOut.lot===bIn.lot&&
     q.s>=bIn.from&&(!c||c.s<aOut.gate)){
   const spans=aisleConflicts(r,aOut,q.r,bIn);
   if(spans.some(z=>z.a.to>=t.line&&z.b.from<=bIn.landing+spacing&&q.s<=z.b.to+.42))return q
  }
  // Also check the other end before admitting a car from the street.
  // A near stall can sweep across the inside holding line. Once a
  // departure is past the last safe point for that particular turn,
  // it must clear first, even if it has not obtained the track yet.
  const aIn=r.inbound,bOut=q.r.outbound;
  if(aIn&&bOut&&t.g.singleTrack&&t.g===aIn.port.g&&t.g===bOut.port.g&&
     aIn.lot===bOut.lot&&q.s<bOut.gate){
   const spans=aisleConflicts(r,aIn,q.r,bOut);
   if(spans.some(z=>z.a.from<=aIn.landing+.6&&q.s>aisleStop(bOut,z.b.from)+.01&&
      q.s<=z.b.to+.42))return q
  }
  // A follower must not hold an exclusive resource in front of its leader.
  if(c&&t.line>c.s+.15){
   const a=c.body,b=q.body,x=b.x-a.x,y=b.y-a.y,h=x*a.u+y*a.v;
   if(a.level===b.level&&h>0&&h<t.line-c.s+1.3&&Math.abs(x*a.v-y*a.u)<1.92&&a.u*b.u+a.v*b.v>.5)return q
  }
  if(v&&v.keys.some(k=>t.keys.includes(k))){
   // A car already ahead in the same exit lane gets to clear it first.
   // Keep the following reservation in force against oncoming traffic.
   if(c&&q.lastLeader===c.id&&q.still>5&&v.dir===t.dir&&q.section.e.road===t.g&&c.section.e.road===t.g&&
    (c.body.x-q.body.x)*q.body.u+(c.body.y-q.body.y)*q.body.v>0)continue;
   if(q.s>=v.exit-4&&q.v<.5&&v.dir!==t.dir&&c&&c.s>=t.line-.3){
    let pass=true;
    for(let s=c.s;s<=Math.min(c.r.L,c.s+15);s+=.4)if(overlaps(bodyAt(c.r,s),q.body,.22)){pass=false;break}
    if(pass)continue
   }
   // One aged departure may follow a moving leader on a long final
   // stretch. Both routes must have storage, aligned travel and no
   // intervening refuge. The follower cannot lead a third departure.
   if(turn&&t.finalRow&&v.finalRow&&!t.g.singleTrack&&t.exit-t.line>26&&
      t.dir===v.dir&&q.s>=v.line+12&&q.v>.8&&!q.retreat&&!q.bus&&
      !q.followedRow&&booked===0){
    const ahead=nearestTravel(r,q.body.p,0,t.end).s;
    const pose=bodyAt(r,ahead);
    if(ahead>14&&ahead+spacing<t.end&&pose.u*q.body.u+pose.v*q.body.v>.94&&
       Math.hypot(pose.x-q.body.x,pose.y-q.body.y)<1.2){
     turn.leader=q;turn.contested=true;
     booked++;continue
    }
   }
   if(v.dir!==t.dir||!c||v.end>=q.r.L-.1||t.end>=r.L-.1||++booked>=t.capacity||q.s<v.line+9)return q
  }
  const b=q.body,a=t.out;
  if(b.level!==a.level)continue;
  if(Math.abs(a.x-b.x)<9&&Math.abs(a.y-b.y)<9&&(
    overlaps(a,b,.25)||((a.u*b.u+a.v*b.v)>.5&&Math.hypot(a.x-b.x,a.y-b.y)<6.4)))return q
 }
 return null
}
function takeRow(d,c,t){
 c.street=t;c.since=null;
 c.followedRow=t.finalRow&&d.cars.some(q=>q!==c&&q.street?.dir===t.dir&&q.street.keys.some(k=>t.keys.includes(k)));
 if(c.followedRow)d.stats.pairs=(d.stats.pairs||0)+1
}
function originTurn(d,r,job){
 const t=r.streets[0];
 if(r.outbound||!t||t.g.singleTrack||t.line>7||d.clock-job.created<150||
    r.gates[0]?.line<t.line+spacing||t.keys.some(k=>d.dispatch.turns.has(k)))return null;
 return {t,contested:false}
}
function canStartStreet(d,r,turn=null){
 if(!r.streets)streetPlan(r);
 const t=r.streets[0];
 if(!t||t.line>7)return true;
 if(streetBlock(d,r,t,null,turn))return false;
 for(const q of d.cars){
  const v=q.r.streets?.find(h=>h.exit>q.s);
  if(q!==turn?.leader&&v&&v.keys.some(k=>t.keys.includes(k))&&v.line-q.s<10){
   // Never revoke an existing claim, push a moving car past its braking
   // limit or start into the body of a car waiting at the opposite end.
   if(!turn||q.street||q.permit||q.bus||q.retreat||q.s+q.v*q.v/(2*q.brakeRate)>v.line+.001||
      pathOccupied({r},q,0,t.end,.45))return false;
   turn.contested=true
  }
  if(Math.hypot(q.body.x-r.first.x,q.body.y-r.first.y)>22)continue;
  for(let s=0;s<Math.min(13,r.L);s+=1.4)if(overlaps(bodyAt(r,s),q.body,.45))return false
 }
 return true
}
function streetTraffic(d){
 const requests=[];
 for(const c of d.cars){
  c.waitAt=null;c.meet=false;
  for(const t of c.r.rows)if(!t.narrow&&c.s<=t.end&&c.s>=t.stop-20){
   c.meet=d.cars.some(q=>q!==c&&Math.hypot(q.body.x-c.body.x,q.body.y-c.body.y)<19&&q.r.rows.some(h=>h.key===t.key&&h.d!==t.d))
  }
  if(!c.r.streets)streetPlan(c.r);
  const t=c.r.streets.find(h=>c.s<h.exit-.001);
  if(t!==c.street)c.street=null;
  if(!t||c.street)continue;
  if(c.retreat||c.yieldUntil>d.clock||t.line-c.s>3.2){c.waitAt=t.line;c.streetWait=0;continue}
  const h=c.r.gates[c.idx];
  if(h&&t.line===h.line&&!c.permit)continue;
  c.since??=d.clock;
  requests.push({c,t,rank:(t.line<=c.s+.01&&c.s<.01?1000:0)+t.rank+Math.floor((d.clock-c.since)/80)})
 }
 requests.sort((a,b)=>b.rank-a.rank||a.c.since-b.c.since||(a.t.line-a.c.s)-(b.t.line-b.c.s)||a.c.id-b.c.id);
 for(const {c,t} of requests){
  const q=streetBlock(d,c.r,t,c);
  if(q){
   c.waitAt=t.line;c.streetWait=q.id;
   const h=c.r.gates[c.idx];
   if(h&&t.line===h.line&&c.s<=h.line+.01){c.permit=false;c.granted=0;c.blockedBy=q.id;c.reason=t.g.singleTrack?'Dar iç yol dolu':'Park boşluğunda yol ver'}
  }
  else{
   takeRow(d,c,t);
   for(const key of t.keys)d.dispatch?.turns.delete(key)
  }
 }
}
// Protect the swept merging path of a kerb departure, even against a
// new origin on the opposite side of the same street.
function departureClear(d,r){
 const out=r.leave&&!r.leave.port.lot;
 for(const c of d.cars){
  const q=c.r,leaving=q.leave&&!q.leave.port.lot&&c.s<q.parkOut+.5;
  if(!leaving&&!out||Math.abs(r.first.x-c.body.x)>19||Math.abs(r.first.y-c.body.y)>19)continue;
  const end=Math.min(r.L,out?r.parkOut+4:7);
  for(let s=0;s<=end;s+=1.25){
   const a=bodyAt(r,s);
   if(overlaps(a,c.body,.33))return false;
   if(leaving||out&&c.v>0){
    const stop=Math.min(q.L,leaving?q.parkOut+4:c.s+Math.min(15,c.v*2+2));
    for(let k=c.s+.9;k<=stop;k+=1.25)if(overlaps(a,bodyAt(q,k),.24))return false
   }
  }
 }
 return true
}
// Local broad phase. The 29 m follow test fits in the 3x3 neighbourhood.
function indexTraffic(d){
 if(d.cars.length<32){for(const c of d.cars)c.near=null;return}
 const cells=new Map();
 for(const [i,c] of d.cars.entries()){
  const key=Math.floor(c.body.x/32)*1048576+Math.floor(c.body.y/32);
  c.cell=key;c.order=i;
  if(!cells.has(key))cells.set(key,[]);
  cells.get(key).push(c)
 }
 for(const [key,cell] of cells){
  const around=[];
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   const v=cells.get(key+i*1048576+j);
   if(v)around.push(...v)
  }
  around.sort((a,b)=>a.order-b.order);
  for(const c of cell)c.near=around
 }
}
// A lane change can close the lateral gap before the follower sees the
// other car on its heading. Protect the space for the leading car's tail
// through the bend, even when only one of the two is changing lanes.
function mergingFollowLimit(c,t,u,w){
 if(!u.e.road||u.e.road!==w.e.road||u.e.d!==w.e.d)return Infinity;
 const a=c.body,b=t.body,dx=b.x-a.x,dy=b.y-a.y;
 if(dx*dx+dy*dy>100||a.u*b.u+a.v*b.v<.72)return Infinity;
 const ahead=(dx*(a.u+b.u)+dy*(a.v+b.v))*.5;
 if(ahead<0||!ahead&&c.id<t.id||ahead>c.gap+1.2)return Infinity;
 const depth=Math.min(5,u.end-c.s,w.end-t.s);
 for(let step=.3;step<=depth;step+=.45){
  if(overlaps(bodyAt(c.r,c.s+step),bodyAt(t.r,t.s+step),.3))
   return Math.max(0,ahead-c.gap)
 }
 return Infinity
}
// Order simultaneous lane swaps before the two centre lines converge.
function weaveLimit(c,t,u,w){
 if(!u.e.change||!w.e.change||u.e.road!==w.e.road||u.e.d!==w.e.d||u.e.link?.i===w.e.link?.i)return Infinity;
 const dx=t.body.x-c.body.x,dy=t.body.y-c.body.y;
 const forward=dx*c.body.u+dy*c.body.v;
 if(Math.abs(forward)>11)return Infinity;
 const h=forward-t.gap;
 const gap=(u.end-c.s)-(w.end-t.s);
 const sameEnd=Math.abs(u.e.s1-w.e.s1)<.001;
 const diff=sameEnd?gap:dx*(c.body.u+t.body.u)*.5+dy*(c.body.v+t.body.v)*.5;
 if(diff<0||diff===0&&c.id<t.id)return Infinity;
 const side=Math.abs(dx*c.body.v-dy*c.body.u);
 if(side>5.4)return Infinity;
 if(side>2.4){
  const s=Math.min(12,u.end-c.s,w.end-t.s);
  const a=bodyAt(c.r,c.s+s),b=bodyAt(t.r,t.s+s);
  if(Math.abs((b.x-a.x)*a.v-(b.y-a.y)*a.u)>side-.06)return Infinity
 }
 return Math.max(0,h)
}
// Sample the full vehicle, not just the centreline. Geometry belongs to
// the route, progress to the car. Never cache a reservation across ticks.
function parkingSweep(r){
 if(r.parkingSweep)return r.parkingSweep;
 const n=Math.max(1,Math.ceil((r.L-r.parkIn)/.25)),poses=[];
 for(let i=0;i<=n;i++){
  const s=i===n?r.L:r.parkIn+(r.L-r.parkIn)*i/n;
  poses.push({s,body:bodyAt(r,s)})
 }
 return r.parkingSweep=poses
}
// Order by physical position on the approach, even when the rear car
// reaches its own turn-in point first. Use the road axis during the turn.
function followsIntoParking(c,t){
 const slot=t.r.arrive;
 if(!slot||slot.port.lot||t.parkTicks||t.r.parkIn-t.s>10)return false;
 const {g,d}=slot.port,a=c.body,b=t.body;
 const own=c.r.arrive;
 const same=own&&!own.port.lot&&own.port.g===g&&c.r.parkIn-c.s<10;
 if(same){
  if(own.port.d!==d)return false
 }else if(c.section.e.road!==g||c.section.e.d!==d)return false;
 // Use one common axis for both comparisons on a bend. Otherwise each
 // car could see the other as ahead and both could claim priority.
 const [u,v]=same?unit([slot.u[0]+own.u[0],slot.u[1]+own.u[1]]):slot.u;
 const dx=b.x-a.x,dy=b.y-a.y;
 return dx*u+dy*v>0&&Math.abs(dx*v-dy*u)<6
}
function parkingFollowLimit(c,t){
 if(!followsIntoParking(c,t))return Infinity;
 const r=c.r,entry=r.parkIn-c.s;
 if(entry>=10&&t.s<t.r.parkIn)return Infinity;
 const other=parkingSweep(t.r);
 const hit=p=>other.some(q=>q.s>=t.s-.25&&overlaps(p,q.body,.22));
 // Two nearby parking arcs can intersect despite disjoint final slots.
 // Hold at the start of the curve until the front car clears that part.
 if(entry<10&&r.arrive&&!r.arrive.port.lot&&
    parkingSweep(r).some(q=>q.s>=c.s&&hit(q.body)))return Math.max(0,entry);
 // Through traffic can pass as soon as its path clears the rear overhang.
 if(t.s<t.r.parkIn||entry<=0)return Infinity;
 if(Math.hypot(t.body.x-c.body.x,t.body.y-c.body.y)>16)return Infinity;
 const end=Math.min(c.s+8,r.L,r.parkIn);
 for(let s=c.s;s<end;){
  s=Math.min(end,s+.35);
  if(hit(bodyAt(r,s)))return Math.max(0,s-c.s-.65)
 }
 return Infinity
}
// Protect street-side parking curves from opposing traffic. The yielding
// vehicle stops outside the swept turn, not alongside its widest point.
function kerbLimit(c,t){
 const r=t.r;
 if(!r.arrive||r.arrive.port.g.park?.pocket||r.arrive.port.lot||r.parkIn-t.s>5||t.parkTicks||t.body.u*c.body.u+t.body.v*c.body.v>-.25)return Infinity;
 const a=c.body,b=t.body,h=(b.x-a.x)*a.u+(b.y-a.y)*a.v;
 if(h<=0||h>20||Math.abs((b.x-a.x)*a.v-(b.y-a.y)*a.u)>4.8)return Infinity;
 if(c.section.e.road!==r.arrive.port.g)return Infinity;
 for(let s=c.s;s<=Math.min(c.s+h+3,c.r.L);s+=.85){
  const p=bodyAt(c.r,s);
  for(let k=Math.max(r.parkIn,t.s);k<r.L;k+=.7)if(overlaps(p,bodyAt(r,k),.24))return Math.max(0,s-c.s-1.4)
 }
 return Infinity
}
// Rebuild the wait graph from stationary, current constraints. Ignore
// downstream tails, red lights, timed bus dwells and intentional stops.
function waitCycles(d,cars=d.cars,minStill=30){
 const stopped=new Map(),links=new Map(),groups=[];
 for(const c of cars)if(c.still>=minStill&&!c.parkTicks&&!c.retreat&&!(c.pauseUntil>d.clock)&&
  c.reason!=='Kırmızı ışık'&&c.reason!=='DUR'&&(c.blockedBy||c.aisleBlock&&c.aisleLimit<=c.s+.05))stopped.set(c.id,c);
 for(const c of stopped.values()){
  const edges=[],q=stopped.get(c.blockedBy);
  if(q)edges.push(q);
  // A contact brake can mask a simultaneous priority wait. Only record
  // constraints at the current station, not reservations further ahead.
  if(c.aisleLimit<=c.s+.05&&c.aisleBlock!==q&&stopped.has(c.aisleBlock?.id))edges.push(c.aisleBlock);
  if(c.waitingFor?.includes(c.blockedBy))for(const id of c.waitingFor){
   const peer=stopped.get(id);
   if(peer&&peer!==q)edges.push(peer)
  }
  if(c.reason==='Güvenlik aralığı'){
   const ahead=bodyAt(c.r,Math.min(c.s+.17,c.r.L));
   for(const t of c.near||d.cars)if(t!==c&&t!==q&&stopped.has(t.id)&&overlaps(ahead,t.body,.06))edges.push(t)
  }
  links.set(c,edges)
 }
 let serial=0;
 const mark=new Map(),low=new Map(),pending=new Set(),stack=[];
 function visit(c){
  mark.set(c,++serial);low.set(c,serial);pending.add(c);stack.push(c);
  for(const t of links.get(c)){
   if(!mark.has(t)){visit(t);low.set(c,Math.min(low.get(c),low.get(t)))}
   else if(pending.has(t))low.set(c,Math.min(low.get(c),mark.get(t)))
  }
  if(low.get(c)!==mark.get(c))return;
  const part=[];let v;
  do{v=stack.pop();pending.delete(v);part.push(v)}while(v!==c);
  if(part.length>1)groups.push(part)
 }
 for(const c of stopped.values())if(!mark.has(c))visit(c);
 return groups
}
function parkedBody(d,slot){
 const {p,u,port}=slot;
 return {x:p[0]*d.px,y:p[1]*d.px,u:u[0],v:u[1],level:port.g.o.level}
}
function atRest(d,p){
 for(const a of d.parking.spaces)if(a.car&&overlaps(p,parkedBody(d,a.slot),.09))return false;
 return true
}
// Escape on the right shoulder only if the entire detour and rejoin fit.
// Never tunnel across a gate, a kerb, a median or occupied parking.
function tryShoulder(d,c){
 const r=c.r,g=c.section.e.road;
 if(c.reason!=='Güvenlik aralığı'||!g||c.bus||r.pass||c.section.e.change||c.s<r.parkOut||c.s+16>Math.min(r.L,r.parkIn,c.r.gates[c.idx]?.line??Infinity))return false;
 const from=c.s,to=from+16;
 if(roadSection(r,to).e.road!==g)return false;
 for(const dx of [.65,1.25,2]){
  const pts=[];
  for(let k=0;k<=40;k++){
   const a=bodyAt(r,from+k*.4);
   pts.push(along(a.p,[-a.v,a.u],dx*easeRoad(Math.min(1,k/13,(40-k)/13))/d.px))
  }
  const trial={...r,original:r,pass:{way:makePath(pts),from,to}};
  let ok=true;
  for(let k=0;k<=40;k++){
   const b=bodyAt(trial,from+k*.4);
   if(!d.net.clear(b.p,[b.u,b.v],b.level)||!atRest(d,b)||d.cars.some(t=>c!==t&&overlaps(t.body,b,.12))){ok=false;break}
  }
  if(ok){c.r=trial;c.planTick=-1;return true}
 }
 return false
}
// Try an alternate legal branch from this same lane. Keep the destination,
// parking claim and every edge up to the unentered gate unchanged.
function redirect(d,c,proactive=false){
 const r=c.r,g=r.gates[c.idx];
 if(!g||g.line<c.s-.01||c.bus||c.permit||c.street||r.pass||c.retreat||c.dynLine!=null||c.redirected||g.e.a.out.length<2)return false;
 const k=r.sections.findIndex(h=>h.e===g.e&&h.start===g.enter);
 if(k<0)return false;
 const prefix=r.sections.slice(0,k).map(h=>h.e),tail=last(r.sections).e;
 const dest=r.arrive?tail.a:tail.b,source=g.e.a;
 const costOf=e=>e.cost+(e.move&&e.a!==source?d.flow?.delay.get(e.a)||0:0);
 let limit=150+(r.L-c.s)/8;
 if(proactive){
  const old=r.sections.slice(k,r.arrive?-1:undefined).reduce((sum,h)=>sum+costOf(h.e),0);
  limit=Math.min(limit,old-Math.max(9,old*.12))
 }
 const closed=new Set(prefix.map(e=>e.a)),jam=new Set(d.cars.filter(q=>q.still>=50).map(q=>q.section.e));
 const {heap,push,pop}=lanePriorityQueue(),best=new Map([[source,0]]),prev=new Map();
 push(source,0);
 while(heap.length){
  const [v,t]=pop();
  if(v===dest)break;
  if(t>best.get(v))continue;
  for(const e of v.out){
   if(e===g.e||closed.has(e.b)||jam.has(e)||e.move?.j===g.e.move.j&&v!==source)continue;
   const cost=t+costOf(e);
   if(cost>limit||cost>=(best.get(e.b)??Infinity))continue;
   best.set(e.b,cost);prev.set(e.b,e);push(e.b,cost)
  }
 }
 if(!prev.has(dest))return false;
 const path=[];
 for(let v=dest;v!==source;){const e=prev.get(v);path.push(e);v=e.a}
 if(proactive&&path.reduce((sum,e)=>sum+e.L,0)>1.75*(r.parkIn===Infinity?r.L-g.enter:r.parkIn-g.enter)+55)return false;
 const route=prefix.concat(path.reverse(),r.arrive?[tail]:[]);
 const n=itinerary(d.net,r.origin,{route,target:r.target,leave:r.leave,arrive:r.arrive,walk:r.walk});
 const next=n.gates[c.idx];
 if(!next||next.e.move.j!==g.e.move.j||next.line<c.s-.01||dist(bodyAt(n,c.s).p,c.body.p)*d.px>.01||n.streets.some(t=>t.line<c.s-.01&&t.exit>c.s))return false;
 if(next.line-c.s+.01<c.v*c.v/(2*c.brakeRate)||n.gates.slice(0,c.idx).some((t,i)=>t.e!==r.gates[i].e))return false;
 const profile=driver(d,{id:c.id,r:n,v:0});
 Object.assign(c,{r:n,dynLine:null,servedStop:null,stopGate:null,events:profile.events,section:roadSection(n,c.s),stopped:0,ready:null,rollLine:null,redirected:!proactive,reviewAfter:d.clock+400,planTick:-1,blockedBy:0});
 d.stats.reroutes++;return true
}
// Test the previously travelled path backwards. Followers move first.
// A lot retreat is confined to the current internal lane. Never undo
// the extraction from a stall, cross a driveway or lose a slot claim.
function retreatAisle(c){
 const r=c.r;
 if(r.outbound&&c.s<r.parkOut)return r.outbound;
 if(r.inbound&&c.s>=r.parkIn)return r.inbound;
 return null
}
function backPlan(d,c,distance,plan=new Map(),lot=null){
 const target=c.s-distance,r=c.r,path=retreatAisle(c);
 if((path?.lot??null)!==lot||c.bus||c.parkTicks||c.v>.1||c.retreat||
    plan.has(c)||plan.size>=5||r.pass||c.reason==='Kırmızı ışık'||c.reverseAfter>d.clock)return false;
 const released=(r.gates[c.idx-1]?.leave??-3)+2.6;
 let floor=Math.max(r.parkOut||0,released,c.street?.line??0);
 if(path){
  if(path.out){
   if(c.s>path.gate||c.street)return false;
   floor=Math.max(r.reverse+.2,released)
  }else floor=Math.max(floor,path.gate+r.len*.5)
 }
 if(target<floor||c.s>=r.parkIn&&d.parking.spaces[r.arrive.id].hold!==c.id)return false;
 plan.set(c,target);
 for(let s=c.s;s>target;){
  s=Math.max(target,s-.2);
  const b=bodyAt(r,s);
  if(!atRest(d,b))return false;
  for(const q of c.near||d.cars){
   if(q===c||!overlaps(b,q.body,.06))continue;
   if(!plan.has(q)){
    if(q.still<20||b.u*q.body.u+b.v*q.body.v<.85||(q.body.x-b.x)*b.u+(q.body.y-b.y)*b.v>0)return false;
    if(!backPlan(d,q,s-target+.85,plan,lot))return false
   }
   if(overlaps(b,bodyAt(q.r,plan.get(q)),.06))return false
  }
 }
 return true
}
// A failed clearance only describes the surroundings of that attempt.
// Keep positions, not references to drivers or their cached routes.
function retreatTraffic(d,winner,peer){
 const traffic=new Map();
 for(const c of d.cars){
  if(c===peer||c===winner)continue;
  const b=c.body;
  for(const p of [winner.body,peer.body]){
   if(p.level!=null&&b.level!=null&&p.level!==b.level)continue;
   if(Math.hypot(b.x-p.x,b.y-p.y)>12)continue;
   traffic.set(c.id,{x:b.x,y:b.y});break
  }
 }
 return traffic
}
function sameRetreat(d,winner,peer){
 const trial=winner.failedRetreats?.get(peer.id);
 if(!trial)return false;
 if(winner.idx===trial.idx&&peer.idx===trial.peerIdx&&
    Math.abs(winner.s-trial.from)<1&&Math.abs(peer.s-trial.other)<1){
  const now=retreatTraffic(d,winner,peer);
  if(now.size===trial.traffic.size&&[...now].every(([id,b])=>{
   const p=trial.traffic.get(id);
   return p&&Math.hypot(p.x-b.x,p.y-b.y)<.6
  }))return true
 }
 winner.failedRetreats.delete(peer.id);
 return false
}
function releaseQueue(d,group){
 let best=null;
 for(const c of group){
  const winner=group.find(t=>t.blockedBy===c.id);
  if(!winner||winner.reason!=='Güvenlik aralığı'&&winner.reason!=='Çıkış dolu'||c.reverseAfter>d.clock)continue;
  // Back the follower away, never push the leader into a closing gap.
  if(c.s>=c.r.parkIn&&followsIntoParking(winner,c))continue;
  const path=retreatAisle(c),ahead=retreatAisle(winner);
  if(!path&&sameRetreat(d,winner,c))continue;
  if(path&&path.lot!==ahead?.lot)continue;
  const end=path?aisleLanding(winner,ahead,group):0;
  for(const gap of [1.2,2.5,4,5.7,8]){
   const plan=new Map();
   if(!backPlan(d,c,gap,plan,path?.lot))continue;
   if(path&&aisleObstruction(winner,ahead,end,d.cars,plan))continue;
   const back=bodyAt(c.r,plan.get(c));
   let safe=true;
   for(let s=winner.s+.2;s<=Math.min(winner.r.L,winner.s+6);s+=.25){
    const a=bodyAt(winner.r,s);
    if(overlaps(a,back,.1)){safe=false;break}
   }
   if(!safe)continue;
   const cost=plan.size*5+gap+(c.permit?3:0)+(c.street?2:0);
   if(!best||cost<best.cost)best={cost,plan,winner,end};
   break
  }
 }
 if(!best)return false;
 const {plan,winner,end}=best;
 if(end){
  grantAisle(d,winner,end,group);
  // The manoeuvre is not clear until the rear of the queue has moved.
  // Hold the winner at its original station while opening the gap.
  winner.clearAisle.queue=[...plan.keys()];
  winner.clearAisle.expires+=170
 }
 let next=null;
 for(const [c,target] of [...plan].reverse()){
  c.reverseAfter=d.clock+600;c.retreat={target,next,winner:winner.id,until:d.clock+170,origin:c.s};next=c;
  if(c.permit&&c.s<=(c.r.gates[c.idx]?.line??-1)+.01){c.permit=false;c.granted=0}
 }
 if(!end){
  const peer=group.find(c=>c.id===winner.blockedBy);
  (d.recoveries??=new Map()).set(winner.id,{idx:winner.idx,from:winner.s,peer:peer.id,
   peerIdx:peer.idx,other:peer.s,until:d.clock+200,action:peer.retreat,
   traffic:retreatTraffic(d,winner,peer)})
 }
 d.stats.backups++;return true
}
function backing(d,c){
 const p=c.retreat;
 if(!p)return false;
 if(d.clock>=p.until||p.end&&d.clock>=p.end){c.retreat=null;return false}
 let s=c.s;
 if(!p.next?.retreat||p.next.retreat.end)s=Math.max(p.target,c.s-.115);
 // A space can become occupied while the queue is making room.
 // Recheck the actual step rather than relying on the original plan.
 let body=s<c.s?bodyAt(c.r,s):c.body;
 if(s<c.s&&!atRest(d,body)){s=c.s;body=c.body}
 c.nextS=s;c.nextV=s<c.s?(c.s-s)*10:0;
 c.nextBody=body;c.blockedBy=0;c.reason=s<c.s?'Geri çekiliyor':'Geçiş alanı açıyor';
 return true
}
// Only the final pose accepted by preventContact counts. A proposed step
// may be frozen by a neighbouring car in the same simulation tick.
function confirmRetreat(c,tick){
 const p=c.retreat;
 if(!p||p.end!=null)return;
 if(c.nextS<c.s)p.moved=true;
 if(c.nextS<=p.target+.001)p.end=tick+38
}
function checkRecoveries(d){
 if(!d.recoveries?.size)return;
 for(const [id,p]of d.recoveries){
  const c=d.cars.find(t=>t.id===id);
  if(!c||c.idx>p.idx||c.s>=p.from+spacing){
   d.recoveries.delete(id);continue
  }
  if(d.clock<p.until)continue;
  // An unstarted or interrupted retreat does not disqualify another
  // attempt after the regular cooldown. Keep the parking policy separate.
  const action=p.action;
  if(action.end!=null){
   delete p.action;
   (c.failedRetreats??=new Map()).set(p.peer,p);
   d.stats.failedRetreats=(d.stats.failedRetreats||0)+1
  }else{
   const key=action.moved?'interruptedRetreats':'unstartedRetreats';
   d.stats[key]=(d.stats[key]||0)+1
  }
  d.recoveries.delete(id)
 }
}
function resolveGridlock(d){
 if(d.clock%10)return;
 checkRecoveries(d);
 const now=new Map();
 for(const a of waitCycles(d)){
  a.sort((c,t)=>c.id-t.id);
  const key=a.map(c=>c.id).join(',');
  const rec=d.cycles?.get(key)||d.resolving?.get(key)||{since:d.clock,attempt:0};
  now.set(key,rec);
  const age=d.clock-rec.since;
  if(age<30||d.clock<rec.attempt)continue;
  if(!rec.attempt)d.stats.cycles++;
  rec.attempt=d.clock+40;
  
  for(const c of a)if(c.reason==='Öndeki araç')c.closeUntil=d.clock+80;
  for(const c of a){
   const g=c.r.gates[c.idx];
   if(c.permit&&g&&c.s<=g.line+.01||c.street&&c.s<=c.street.line+.01&&c.s>0){
    if(g&&c.s<=g.line+.01){c.permit=false;c.granted=0;c.ready=null}
    if(c.street&&c.s<=c.street.line+.01)c.street=null;
    c.yieldUntil=d.clock+28;break
   }
  }
  if(age<70)continue;
  if(a.some(c=>redirect(d,c)))continue;
  if(a.some(c=>tryShoulder(d,c)))continue;
  if(!releaseQueue(d,a)&&!rec.stalled){rec.stalled=true;d.stats.stalled++}
 }
 if(d.cycles)for(const [key,rec] of d.cycles)if(rec.attempt&&!now.has(key))d.resolving.set(key,rec);
 d.resolving??=new Map();
 for(const [key,rec] of d.resolving){
  const ids=key.split(',').map(Number);
  if(now.has(key)){d.resolving.delete(key);continue}
  if(!d.cars.some(c=>ids.includes(c.id)&&(c.still>0||c.retreat))){d.stats.cleared++;d.resolving.delete(key)}
  else if(d.clock-rec.since>600)d.resolving.delete(key)
 }
 d.cycles=now
}
// Apply back pressure only to journeys feeding a saturated junction.
// Jobs stay in the original queue with their destination and parking claim.
function pressure(d){
 if(d.clock%10&&d.busy)return;
 const counts=d.backlog=new Map(),busy=new Set();
 if(d.cars.length<24){d.busy=busy;return}
 for(const c of d.cars){
  const h=c.r.gates[c.idx];
  if(!h||c.still<30||h.line-c.s>65||c.pauseUntil>d.clock||h.e.lights)continue;
  const j=h.e.move.j,n=(counts.get(j)||0)+1;
  counts.set(j,n);
  if(n>=5||c.still>=180)busy.add(j)
 }
 d.busy=busy
}
