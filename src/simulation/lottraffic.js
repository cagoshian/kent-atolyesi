// Internal routes never enter the public lane graph. Packed rows are
// 5.6 m wide and their spine is at least 4.4 m. Stay right in each
// direction. Keep single-lane connectors centred and reserve them.
function aisleLanes(port,throat,via,out,px){
 const door=port.door,points=makePath([throat,door.gate,...via]).pts;
 const offsets=[];
 for(let i=1;i<points.length;i++){
  const dir=vec(points[i-1],points[i]);
  const connector=dist(points[i-1],door.gate)*px<.01&&door.join||i===1&&dist(throat,door.gate)*px>.01;
  const width=connector?gateWidth(door,px):4.4;
  const offset=width>=2*wCar+.65?1.09:0;
  offsets.push([-dir[1]*offset,dir[0]*offset])
 }
 return points.map((p,i)=>{
  const a=offsets[i-1]||offsets[i],b=offsets[i]||a;
  const m=1+dot(a,b)/(1.09**2);
  // Limit the mitre on acute connectors and on the very short leg
  // between the asphalt edge and the gate.
  const u=[a[0]+b[0],a[1]+b[1]];
  const k=Math.max(m,Math.hypot(...u)/1.56,.01);
  const factor=i===0&&gateWidth(door,px)<4.3?0:1;
  return along(p,u,(out?-1:1)*factor/(px*k))
 })
}
// Compile a sequence of no-wait areas on the curved path. Neighbouring
// areas stay linked until there is room for the entire vehicle. Distances
// are centre positions and include tail clearance in each direction.
function aisleTrip(r,slot,out){
 const port=slot.port,lot=port.lot,from=out?0:r.parkIn,to=out?r.parkOut:r.L;
 const gate=nearestTravel(r,port.door.gate,from,to).s;
 const zones=[],pad=r.len*.5+1.28;
 for(const node of lot.aisles?.junctions||[]){
  const at=nearestTravel(r,node.p,from,to);
  if(at.gap<2.85)zones.push({from:at.s-pad,to:at.s+pad,node})
 }
 const line=out?r.sections[0].e.yieldAt:Math.max(0,from-3.2);
 // The driveway and the reverse arc are indivisible. Keep an upstream
 // car outside if it cannot finish turning clear of the public road.
 if(out)zones.push({from:0,to:r.reverse+1});
 else zones.push({from:line,to:gate+pad});
 zones.sort((a,b)=>a.from-b.from);
 const blocks=[];
 for(const z of zones){
  const b=last(blocks);
  if(b&&z.from<=b.to+.4)b.to=Math.max(b.to,z.to);
  else blocks.push({from:Math.max(0,z.from),to:z.to})
 }
 const landing=Math.min(to,blocks[0].to+.25);
 return {port,lot,out,from,to,gate,line,landing,blocks,zones,pairs:new WeakMap()}
}
function aisleStop(path,from){
 let s=from-.85;
 for(let i=path.blocks.length-1;i>=0;i--){
  const zone=path.blocks[i];
  if(s>zone.to)break;
  if(s>=zone.from)s=zone.from-.1
 }
 return Math.max(path.out?0:path.line,s)
}
// Sample both bodies with the same oriented footprint as the junction
// engine. Cache geometry per route pair, never car progress or ownership.
// Opposing traffic, crossing a row, and reversing require a reservation.
// Cars travelling together in a lane use the regular following model.
function aisleSweep(r,path){
 if(path.sweep)return path.sweep;
 const poses=[],n=Math.ceil((path.to-path.from)/.38)||1;
 for(let k=0;k<=n;k++){
  const s=path.from+(path.to-path.from)*k/n;
  poses.push({...bodyAt(r,s),s})
 }
 return path.sweep=poses
}
function aisleConflicts(r,a,q,b){
 if(a.pairs.has(b))return a.pairs.get(b);
 const left=aisleSweep(r,a),right=aisleSweep(q,b);
 // Two samples on a common bend may have very different headings
 // when compared several metres apart. Match their local tangents at
 // the same station before treating them as separate streams.
 const shared=new Map();
 for(const p of left)for(const t of right){
  if(!p.backing&&!t.backing&&Math.abs(p.x-t.x)<.4&&Math.abs(p.y-t.y)<.4&&p.u*t.u+p.v*t.v>.94){
   shared.set(p,t.s);shared.set(t,p.s)
  }
 }
 // On a folded route both bodies can belong to the shared path but
 // be on opposite legs of its hairpin. Compare local station as well.
 const following=(p,t)=>Math.abs(shared.get(p)-t.s)<spacing&&Math.abs(shared.get(t)-p.s)<spacing||
  !p.backing&&!t.backing&&p.u*t.u+p.v*t.v>.94;
 const pairs=sweepConflicts(left,right,following,1.2);
 // Keep crossings together when either trajectory lacks a safe landing.
 const groups=[];
 for(const pair of pairs){
  const prev=last(groups);
  if(prev&&(aisleStop(a,pair.a.from)<=prev.a.to+.4||
     aisleStop(b,pair.b.from)<=prev.b.to+.4&&aisleStop(b,prev.b.from)<=pair.b.to+.4)){
   prev.a.to=pair.a.to;
   prev.b.from=Math.min(prev.b.from,pair.b.from);
   prev.b.to=Math.max(prev.b.to,pair.b.to)
  }else groups.push(pair)
 }
 a.pairs.set(b,groups);
 b.pairs.set(a,groups.map(({a,b})=>({a:b,b:a})));
 return groups
}
function shortLotApproach(r){
 const end=last(r.gates);
 return end&&r.inbound&&r.inbound.line-end.leave<r.len*.5+minSpace?end:null
}
function activeAisle(c){
 const r=c.r;
 if(r.outbound&&c.s<r.parkOut)return r.outbound;
 if(!r.inbound)return null;
 if(c.street?.g===r.inbound.port.g&&c.street.g.singleTrack)return r.inbound;
 const g=r.gates[c.idx];
 if(g)return c.permit&&r.gates[g.last]===shortLotApproach(r)?r.inbound:null;
 const distance=r.inbound.line-c.s;
 if(distance<=Math.max(4,requestRange(c,'yield'))||distance<=18&&earliestArrival(c,r.inbound.line)<2.5)return r.inbound;
 return null
}
// No vehicle should materialise halfway into someone else's turn. Only
// the reversing envelope through the first safe landing has to be clear.
function canLeaveSlot(d,r,job){
 const a=r.outbound;
 // On a short return to this lot, let only the cars that can queue
 // beyond the door plus one approaching driver leave their stalls.
 // Count commitments through the tail of the merge, not just cars
 // still inside the lot. Independent exits retain their own capacity.
 if(a.port.shortReturn){
  const storage=Math.max(0,(r.gates[0]?.line??r.parkOut)-a.gate);
  const limit=1+Math.floor((storage+minSpace)/spacing);
  let used=0;
  for(const c of d.cars)if(c.r.outbound?.port===a.port&&c.s<c.r.parkOut+spacing&&++used>=limit)return false
 }
 for(const t of d.cars){
  // A ready driver held at the last upstream node also ages, even
  // though it has no physical claim on the door yet.
  if(t.r.inbound?.port===a.port&&t.reason==='Otopark girişi'&&t.still>=60&&
     d.clock-job.created<120&&aisleConflicts(r,a,t.r,t.r.inbound).some(z=>
       aisleStop(t.r.inbound,z.b.from)<=t.r.inbound.line))return false;
  const b=activeAisle(t);
  if(b?.lot!==a.lot)continue;
  if(pathOccupied({r},t,0,a.landing,.4))return false;
  for(const z of aisleConflicts(r,a,t.r,b)){
   if(t.s>z.b.to+.42)continue;
   // Do not launch into a single-file return leg if a committed
   // vehicle must pass this stall before there is room to queue.
   if(z.a.from>a.landing+.6){
    if(aisleStop(a,z.a.from)<a.landing+spacing&&t.s>aisleStop(b,z.b.from)&&
       z.b.to-t.s>spacing&&z.a.to-z.a.from>spacing)return false;
    continue
   }
   if(t.s>aisleStop(b,z.b.from)-1||earliestArrival(t,z.b.from)<4.5||
      t.s>=b.from&&d.clock-job.created<60||t.permit&&aisleStop(b,z.b.from)<=b.line)return false
  }
 }
 return true
}
function aisleRequest(d,c,path){
 const since=c.aisleSince??d.clock,rank=Math.floor((d.clock-since)/80);
 return {c,path,since,rank}
}
function stopForAisle(c,t,limit){
 if(limit>=c.aisleLimit)return;
 c.aisleLimit=Math.max(c.s,limit);c.aisleBlock=t
}
// Signed progress along a shared lane. A follower may head for a
// different exit, but it cannot be first at the fork ahead of its leader.
function aisleQueue(c,t){
 const a=c.body,b=t.body,dx=b.x-a.x,dy=b.y-a.y;
 if(a.backing||b.backing||a.u*b.u+a.v*b.v<.62||Math.abs(dx*a.v-dy*a.u)>1.95)return 0;
 const gap=dx*a.u+dy*a.v;
 if(Math.abs(gap)>19||Math.abs(gap)<1)return 0;
 const front=gap>0?t:c,back=gap>0?c:t;
 return pathOccupied(back,front,back.s,Math.min(back.s+Math.abs(gap)+1,back.r.L),.22)?Math.sign(gap):0
}
// An occupied far end can block a linked crossing even
// while yielding to a third driver. The priority list alone misses it.
function blockedLanding(c,a,z,t){
 const sweep=aisleSweep(c.r,a);
 const first=Math.max(c.s,z.from);
 const start=Math.max(0,Math.floor((first-a.from)*(sweep.length-1)/(a.to-a.from||1)));
 for(let i=start;i<sweep.length&&sweep[i].s<=z.to+.38;i++){
  if(overlaps(sweep[i],t.body,.22))return true
 }
 return false
}
function assignAisle(d,x,y,trial=false){
 const c=x.c,t=y.c,a=x.path,b=y.path;
 if(c===t)return;
 for(const z of aisleConflicts(c.r,a,t.r,b)){
  if(c.s>z.a.to+.42||t.s>z.b.to+.42)continue;
  const left=aisleStop(a,z.a.from),right=aisleStop(b,z.b.from);
  if(!trial){
   if(t.s>=z.b.from-.4&&left-c.s<spacing&&c.s<z.a.from+.4&&
      blockedLanding(c,a,z.a,t))stopForAisle(c,t,left);
   if(c.s>=z.a.from-.4&&right-t.s<spacing&&t.s<z.b.from+.4&&
      blockedLanding(t,b,z.b,c))stopForAisle(t,c,right)
  }
  if(c.aisleLimit<=left||t.aisleLimit<=right)continue;
  const committed=(c,h,line)=>c.s>line+.01||(h.out?line===0:
   (c.permit||c.street?.g===h.port.g)&&line<=h.line);
  const own=committed(c,a,left),other=committed(t,b,right);
  // Reserve the next contested part only. A car may approach a distant
  // intersection while an earlier manoeuvre is clearing it.
  if(!other&&!own&&Math.min(left-c.s,right-t.s)>8)continue;
  if(!trial&&a.out===b.out&&(!other&&c.v>=1&&c.s>z.a.from&&clearsBefore(d,c,z.a.to+.42,t,z.b.from)||
     !own&&t.v>=1&&t.s>z.b.from&&clearsBefore(d,t,z.b.to+.42,c,z.a.from)))continue;
  if(trial){
   if((!b.out||b.port.door.terminal&&t.permit)&&t.s>=b.from&&clearsBefore(d,t,z.b.to+.42,c,z.a.from))continue;
   if(left<=a.line&&(other||right-t.s<requestRange(t,'yield')||!b.out&&t.s<b.from&&t.r.gates[t.idx]))
    stopForAisle(c,t,left);
   continue
  }
  // After clearing the doorway an outbound leader cannot be asked
  // to wait for someone behind it to take the same exit.
  if(a.out&&b.out&&a.port===b.port&&(c.s>=a.gate||t.s>=b.gate))continue;
  if(c.clearAisle?.peers.has(t.id)&&c.clearAisle.until>=left&&!other){stopForAisle(t,c,right);continue}
  if(t.clearAisle?.peers.has(c.id)&&t.clearAisle.until>=right&&!own){stopForAisle(c,t,left);continue}
  const order=aisleQueue(c,t);
  if(order){
   // Keep following through curved shared sections. The leading car
   // must remain free to finish the diverging turn.
   if(order>0&&!own)stopForAisle(c,t,left);
   if(order<0&&!other)stopForAisle(t,c,right);
   continue
  }
  const inside=c.s>=a.from,insideOther=t.s>=b.from;
  const first=own!==other?own:inside!==insideOther?inside:requestOrder(x,y)<0;
  if(first&&!other)stopForAisle(t,c,right);
  if(!first&&!own)stopForAisle(c,t,left)
 }
}
function lotList(d,lot){
 const flows=d.parking.flows;
 if(!flows.has(lot))flows.set(lot,[]);
 return flows.get(lot)
}
// Distance on a shared path alone cannot account for a tail swinging
// back over the following car. Reserve only the upcoming bend, including
// the transition past the gate. Cache poses on the route, never on cars.
function turnPose(r,path,i){
 const poses=path.turnPoses??=new Map();
 if(!poses.has(i))poses.set(i,bodyAt(r,Math.min(r.L,i/8)));
 return poses.get(i)
}
function turnLimit(c,t,path,peer){
 const end=Math.min(t.r.L,peer.to+t.r.len*.5,t.s+t.r.len+minSpace);
 const start=Math.floor(t.s*8),last=Math.ceil(end*8);
 const stop=Math.ceil(Math.min(path.to,c.s+2,c.aisleLimit+.32)*8);
 for(let j=Math.floor(c.s*8);j<=stop;j++){
  const a=turnPose(c.r,path,j);
  for(let i=start;i<=last;i++){
   const b=turnPose(t.r,peer,i);
   if(i>start&&b.u*t.body.u+b.v*t.body.v>.995)continue;
   if(overlaps(a,b,.28)){stopForAisle(c,t,j/8-.32);return}
  }
 }
}
// In a bend the leader may already point across the follower. Measure
// the remaining distance to its body on the follower's own curve.
function aisleFollow(c,t,path,peer){
 if(c.s<path.from||t.body.backing||c.body.backing)return;
 if(path.out&&peer.out&&path.port===peer.port){
  // Measure the final approach along the bend, not a tangent.
  const gap=path.gate-c.s-(peer.gate-t.s);
  if(gap>0&&gap<spacing+3&&peer.gate-t.s<5&&path.gate-c.s<11){
   stopForAisle(c,t,c.s+gap-spacing);
   if(gap<spacing+2&&c.aisleLimit>c.s)turnLimit(c,t,path,peer)
  }
 }
 const a=c.body,b=t.body,dx=b.x-a.x,dy=b.y-a.y;
 if(dx*dx+dy*dy>100||dx*a.u+dy*a.v<1.5||dx*b.u+dy*b.v<.3)return;
 for(let s=c.s+.25;s<Math.min(path.to,c.s+6);s+=.4){
  const pose=bodyAt(c.r,s);
  if(overlaps(pose,b,.5)&&pose.u*b.u+pose.v*b.v>.45){
   stopForAisle(c,t,s-.55);return
  }
 }
}
// A free mouth alone is not a landing. A follower needs space beyond
// the gate for its tail even when the leader is pointing the same way.
function landingBlock(d,c,a,list){
 const eta=earliestArrival(c,a.from);
 const first=aisleSweep(c.r,a);

 for(const y of list){
  const t=y.c,b=y.path;
  if(t===c)continue;
  if(!b.out&&a.port===b.port&&t.s<b.from){
   if(t.permit||b.line-t.s<a.line-c.s||b.line-t.s===a.line-c.s&&t.id<c.id)return t;
   continue
  }
  if(t.s<b.from)continue;
  // A queue already on the approach needs a free landing now. For a
  // distant junction, compare the time the leader's tail clears each
  // sample with the earliest arrival of the applicant's front there.
  for(const p of first){
   if(p.s>a.landing+.38)break;
   if(!overlaps(p,t.body,.38))continue;
   if(eta<1||t.v<.8||t.wasFollowing||t.aisleBlock||c.s>a.line-spacing||
      (b.out?!b.port.door.terminal||!t.permit:t.s<b.gate))return t;
   const sweep=aisleSweep(t.r,b);
   let end=t.s;
   for(let i=sweep.length-1;i>=0&&sweep[i].s>=t.s;i--){
    if(overlaps(p,sweep[i],.38)){end=sweep[i].s;break}
   }
   if(!clearsBefore(d,t,end+.42,c,p.s))return t
  }
 }
 return null
}
// The next safe holding station must clear the whole connected set of
// conflicts. One car length can still end *inside* a long crossing.
function aisleLanding(c,path,loop){
 let end=Math.min(path.to,c.s+spacing);
 const spans=path.blocks.slice();
 for(const t of loop){
  if(c===t)continue;
  const peer=activeAisle(t);
  if(peer?.lot!==path.lot)continue;
  for(const z of aisleConflicts(c.r,path,t.r,peer)){
   if(t.s>z.b.to+.42||c.s>z.a.to+.42)continue;
   spans.push({from:aisleStop(path,z.a.from),to:z.a.to+.42})
  }
 }
 for(const z of spans.sort((a,b)=>a.from-b.from)){
  if(z.from>end)break;
  end=Math.min(path.to,Math.max(end,z.to+.35))
 }
 return end
}
// Never promote a driver on the strength of a clear first few metres.
// At the end of a driveway include the trailing half of the vehicle.
function aisleObstruction(c,path,until,others,targets){
 const end=until===path.to?Math.min(c.r.L,until+c.r.len*.5):until;
 for(const t of others){
  if(c===t)continue;
  const b=targets?.has(t)?bodyAt(t.r,targets.get(t)):t.body;
  if(Math.abs(c.body.x-b.x)>end-c.s+8||Math.abs(c.body.y-b.y)>end-c.s+8)continue;
  for(let s=c.s;s<end;){
   s=Math.min(s+.12,end);
   if(overlaps(bodyAt(c.r,s),b,.12))return t
  }
 }
 return null
}
function grantAisle(d,c,until,loop){
 c.clearAisle={until,peers:new Set(loop.map(t=>t.id)),expires:d.clock+Math.ceil(100+(until-c.s)*10)};
 c.aisleBlock=null;c.aisleLimit=until;
 for(const t of loop)if(t!==c)stopForAisle(t,c,t.s)
}
function clearAisleCycle(d,list){
 const members=new Set(list.map(x=>x.c));
 for(const loop of waitCycles(d,list.map(x=>x.c),10)){
  if(!loop.every(c=>members.has(c)&&!c.retreat&&!c.clearAisle))continue;
  for(const {c,path} of list){
   if(!loop.includes(c)||c.s<path.from||!c.aisleBlock||!loop.includes(c.aisleBlock))continue;
   const until=aisleLanding(c,path,loop);
   if(aisleObstruction(c,path,until,d.cars))continue;
   grantAisle(d,c,until,loop);
   break
  }
 }
}
function parkingAccess(d){
 const P=d.parking;
 P.flows.clear();P.merging=[];
 for(const c of d.cars){
  const r=c.r;
  // A through queue should open a gap for a driver actually at the curb,
  // never for a departure still deep inside the facility.
  if(r.leave&&!r.leave.port.door?.terminal&&c.s<r.parkOut+.8&&(!r.leave.port.lot||
     c.s>r.sections[0].e.yieldAt+.001||c.still>=60&&c.s>=r.sections[0].e.yieldAt-.05)){
   r.mergePose??=bodyAt(r,r.parkOut);P.merging.push(c)
  }
  c.aisleLimit=Infinity;c.aisleBlock=null;
  const path=activeAisle(c);
  if(c.clearAisle&&(!path||c.s>=c.clearAisle.until-.05||d.clock>=c.clearAisle.expires))c.clearAisle=null;
  if(!path){c.aisleSince=null;continue}
  c.aisleSince??=d.clock;
  lotList(d,path.lot).push(aisleRequest(d,c,path))
 }
 for(const list of P.flows.values()){
  for(const {c,path} of list)if(!path.out&&!c.permit&&c.s<=path.line+.01){
   const t=landingBlock(d,c,path,list);
   if(t)stopForAisle(c,t,path.line)
  }
  for(const x of list)for(const y of list)if(x!==y)aisleFollow(x.c,y.c,x.path,y.path);
  list.sort(requestOrder);
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++)assignAisle(d,list[i],list[j]);
  for(const {c} of list)if(c.clearAisle){
   const {until,peers,queue}=c.clearAisle;
   const moving=queue?.find(t=>t.s>(t.retreat?.target??Infinity)+.001);
   if(moving){stopForAisle(c,moving,c.s);continue}
   if(peers.has(c.aisleBlock?.id)){c.aisleLimit=until;c.aisleBlock=null}
   for(const {c:t} of list)if(c!==t&&peers.has(t.id))stopForAisle(t,c,t.s)
  }
  if(d.clock%10===0&&list.length>1)clearAisleCycle(d,list)
 }
}
function lotApproachBlocked(d,c,end){
 const a=c.r.inbound;
 if(!a||shortLotApproach(c.r)!==end)return false;
 const request=aisleRequest(d,c,a),list=lotList(d,a.lot);
 const ahead=landingBlock(d,c,a,list);
 if(ahead)stopForAisle(c,ahead,a.line);
 for(const y of list)assignAisle(d,request,y,true);
 if(!c.aisleBlock)return false;
 c.reason='Otopark girişi';c.blockedBy=c.aisleBlock.id;
 return true
}
function commitEntrance(d,c){
 const a=c.r.inbound;
 lotList(d,a.lot).push(aisleRequest(d,c,a))
}
