// A widened approach can store two different turn queues without adding
// a legal lane. Branch the trajectories only after we have proved both
// vehicle envelopes fit. Never mutate the designer's road or movement list.
const flareCache=new WeakMap(),noFlares=new Map();
function wideApproaches(j){
 if(!quick()||j.tap||j.passThrough||j.type==='uturn')return noFlares;
 if(flareCache.has(j))return flareCache.get(j);
 const plans=new Map(),open=targets(j);
 flareCache.set(j,plans);
 for(const entry of j.ins){
  if(entry.pocket||entry.g.o.k!=='road'||entry.g.park||count(entry.g,entry.d)!==1||entry.arm.ins.length>1||entry.g.o.bike)continue;
  const px=j.size.px,exits=open.filter(x=>x.a===entry);
  if(new Set(exits.map(x=>x.b.arm)).size<2||exits.some(x=>x.rule?.shift))continue;
  // A small link between two junctions sometimes lives entirely inside a
  // combined node. Follow its directed centre path before the last fork.
  let lane=entry,link=null,prior=null;
  if(j.cluster){
   const traces=exits.map(x=>j.paths.get(entry.arm.origin)?.get(x.b.arm.origin));
   const q=traces[0]?.[0];
   if(q&&traces.every(t=>t?.length===1&&t[0]===q)&&q.g.o.k==='road'&&
     q.g.o.dir===q.d&&count(q.g,q.d)===1&&!q.g.park&&!q.g.o.bike&&
     !posted(q.g,q.d).length&&(q.g.edgePad||lw(q.g)*px>=4.1)){
    const {g,d,from,to}=q,free=Math.abs(to-from),v=vec(at(g,from),at(g,to));
    const arm={g,s:to,step:-d,free,origin:q.next,base:at(g,to),ins:[],reach:free};
    lane={g,arm,d,v,i:0,s:from,station:from,incoming:true};
    const end=lanePoint(lane,from),h=dist(entry.p,end)*.39;
    prior=makePath(cubic(entry.p,end,entry.v,v,h,h));
    link=q
   }
  }
  const {g,arm,d}=lane;
  const reach=Math.abs(arm.s-lane.s)*px;
  // Do not consume a short block's last usable kerb access point.
  const gap=arm.free*px-(arm.near?.reach||0)*px;
  const remaining=arm.near?Math.min(arm.free*.88*px,gap-(gap-reach>3.4?3.95:.24)):gap-6.85;
  const avail=Math.max(reach,remaining);
  const range=prior?reach+prior.L*px:Math.max(reach,Math.min(avail,16));
  if(range<8.8)continue;
  const station=u=>arm.s-u*d/px;
  const start=link?link.from:station(range);
  if(roadClosed(g,d,start,arm.s))continue;
  if(g.o.pockets?.some(p=>{const t=pocketSpan(g,p);return Math.abs(t.end-arm.s)*px<range+4||Math.abs(t.full-arm.s)*px<range+4}))continue;
  const extra=doc.items.filter(o=>o.k==='apron'&&o.kind==='asphalt'&&o.level===g.o.level&&
   (inside(arm.base,o.p)||o.p.some(p=>dist(p,arm.base)*px<range+8)));
  const fillet=cornerSet.some(c=>c.record&&(c.a===g||c.b===g)&&j.arms.some(q=>q.g===(c.a===g?c.b:c.a)));
  if(lw(g)*px<4.09&&!extra.length&&!fillet&&!(g.o.edgeNodes||[]).some(e=>e.off>0&&Math.abs(e.at*g.L-arm.s)<e.span+range/px))continue;
  const mask=getMask(j),axis=s=>unit(frame(g,s).n).map(x=>x*d);
  // The other direction and marked pockets do not contribute usable width.
  // A plain crossing must not turn into a second lane just because the
  // cross street happens to be wide.
  function room(u,side){
   const s=station(u),p=lanePoint(lane,s),v=axis(s);
   const curb=(outer(g,side*d,s)-parkLane(lane,s))*side*d*px;
   let limit=side<0&&!g.o.dir?lw(g)*px/2:curb;
   if(fillet||extra.length)for(let y=limit+.08;y<4.4;y+=.08){
    if(side<0&&!g.o.dir)break;
    const q=along(p,v,y*side/px);
    if(mask.test(...q)!==1||!fillet&&!extra.some(o=>inside(q,o.p)))break;
    limit=y
   }
   return limit
  }
  const angle=x=>x.turn==='uturn'?-Math.PI:Math.atan2(cross2(lane.v,x.b.v),dot(lane.v,x.b.v));
  const sorted=exits.slice().sort((x,y)=>angle(x)-angle(y));
  let cut=-1,opening=.26;
  for(let i=1;i<sorted.length;i++){
   const gap=angle(sorted[i])-angle(sorted[i-1]);
   if(sorted[i].b.arm!==sorted[i-1].b.arm&&gap>opening){opening=gap;cut=i}
  }
  if(cut<1)continue;
  const base=link?entry:{...lane,s:start,p:lanePoint(lane,start),station:station(Math.max(Math.abs(arm.s-lane.station)*px,range))};
  const ends=j.ring?[1.5,2.7,.55,4]:[4.4,5.8,3.3,7.4,2.25,1.35];
  attempt:for(const end of ends){
   if(range-end<7.2||link&&end+4.6>reach)continue;
   let left=4.3,right=4.3;
   for(let u=end+.35;u<=end+4.75;u+=.37){
    left=Math.min(left,room(u,-1));right=Math.min(right,room(u,1))
   }
   if(left+right<4.09)continue;
   // Try a later entry at an abrupt widening, and a little more lateral
   // clearance for a very short stop area. Each variant is swept again.
   const variants=link?[[3.9,2.32],[3.4,2.46],[4.2,2.62],[4.5,2.42],[1.8,2.32],[0,2.4]]:[[0,2.48],[0,2.76],[0,2.19]];
   for(const [delay,separation] of variants){
   if(range-end-delay<7)continue;
   const sep=Math.min(separation,left+right-2.02);
   const lo=1.01-left,hi=right-1.01-sep;
   // On a short flare leave extra room for the outside front corner
   // as the car rotates. Prefer the wider shoulder over the old kerb.
   const swing=clamp((16-(range-end-delay))*.048,0,.47);
   const shift=clamp(-sep/2,lo+Math.min(swing,(hi-lo)*.5),hi-Math.min(swing,(hi-lo)*.5));
   if(shift>.15||shift+sep<-.15)continue;
   const paths=[],N=Math.max(12,Math.ceil((range-end)/.27));
   const full=end+Math.min(4.65,(range-end)*.42);
   // Smoothly peel away from the common lane, then stay parallel for the
   // entire length of a waiting vehicle, including the rear overhang.
   for(const offset of [shift,shift+sep]){
    const lead=[];
    for(let k=0;k<=N;k++){
     const u=range-(range-end)*k/N,s=station(u);
     const f=easeRoad((range-delay-u)/(range-delay-full));
     if(prior&&u>reach){
      const q=pose(prior,(range-u)/px,j.size.len);
      lead.push(along(q.p,[-q.v[1],q.v[0]],offset*f/px))
     }else lead.push(along(lanePoint(lane,s),axis(s),offset*f/px))
    }
    const way=makePath(lead),p=last(lead),v=vec(lead.at(-3),p);
    if(footprint(j,way,mask))break;
    paths.push({base,lead,way,channel:{lane:entry,g,d,length:way.L*px,side:offset>0?1:-1},tip:{...lane,p,v,s:station(end)}})
   }
   if(paths.length!==2)continue;
   const fit=(x,side)=>{
    const branch=paths[side],other=paths[1-side];
    const m={...x,a:branch.tip};
    if(link)m.turn=turnOf(j,m.a,m.b);
    const opts=curves(m).filter(q=>dist(q[0],m.a.p)*px<.02&&dist(last(q),x.b.p)*px<.02);
    if(!opts.length)opts.push(straightCurve(m,.45));
    const trial=fitTurn(m,opts,branch.lead,leg(x.b,x.b.s,x.b.station),mask);
    if(!trial||trial.bad)return null;
    // The neighbour can remain stationary even when this car is already
    // turning. Check the entire passing sweep, not just a centreline gap.
    const parked=bodyAt({way:other.way,px},other.way.L*px-2.62);
    let clear=true;
    for(let s=Math.max(0,branch.way.L*px-9);s<trial.way.L*px;s+=.21)
     if(overlaps(parked,bodyAt({way:trial.way,px},s),.105)){clear=false;break}
    if(!clear)return null;
    return {base,channel:branch.channel,lead:branch.lead,mid:trial.mid}
   };
   const pending=sorted.map((x,i)=>fit(x,i<cut?0:1));
   if(pending.some(p=>!p))continue;
   // A middle movement can depart from either side if both full
   // sweeps fit. Keep one legal movement and one destination.
   for(const [i,x] of sorted.entries()){
    const plan=pending[i];
    if(!j.ring&&x.turn!=='uturn'&&
       (x.turn==='through'||i>0&&i<sorted.length-1)){
     plan.alternate=fit(x,i<cut?1:0)
    }
    plans.set(x,plan)
   }
   break attempt
   }
  }
 }
 return plans
}
// Resolve followers independently only after the leading car reaches the
// validated parallel portion. Earlier on the approach the lane is shared.
function nextToQueue(a,b,progress){
 return a&&b&&a!==b&&a.lane===b.lane&&progress>=-.32
}
function flareMessage(total){
 return total?tip('Geniş asfalt · '+total+' girişte farklı yönlere dönen araçlar yan yana bekleyebilir.'):''
}

// Pick the free side only before the trajectories separate. At that
// point both versions have exactly the same position and heading.
// A queue for the same exit is never a reason to overtake its leader.
function freeSide(f,c,channel,move,alt,local){
 let leader=null;
 for(const t of c.near||f.cars){
  if(t===c)continue;
  const h=local?t.r:t.r.gates[t.idx],other=local?h:h?.e;
  if(other?.channel?.lane!==channel.lane)continue;
  const gap=h.line-t.s;
  const fork=h.enter-other.channel.length;
  if(gap<-.35||t.s<fork)continue;
  if(other.channel===alt.channel)return false;
  const x=local?other.x:other.move;
  if(t.permit||t.bus||gap>2.4||t.v>2.2||x.b.arm===move.b.arm)return false;
  // Don't cut across a vehicle turning further toward the free side.
  const dir=channel.lane.v;
  const angle=b=>Math.atan2(cross2(dir,b.v),dot(dir,b.v));
  if((angle(move.b)-angle(x.b))*alt.channel.side<=.08)return false;
  leader=t
 }
 return !!leader
}
function approachChoice(d,c){
 if(c.bus||c.permit||c.street||c.retreat||c.r.pass||c.dynLine!=null)return;
 const r=c.r,g=r.gates[c.idx],alt=g?.e.alternate;
 if(!alt||g.linkedFrom||g.stage||g.line<c.s||c.s<r.parkOut)return;
 const start=g.enter-g.e.a.branch.L;
 if(start-c.s>5||start<c.s||!freeSide(d,c,g.e.channel,g.e.move,alt,false))return;
 const i=r.sections.findIndex(s=>s.e===g.e&&s.start===g.enter);
 if(i<1||r.sections[i-1].e!==g.e.a.branch)return;
 const route=r.sections.map(s=>s.e);
 route[i-1]=alt.a.branch;route[i]=alt;
 const n=itinerary(d.net,r.origin,{route,target:r.target,leave:r.leave,arrive:r.arrive,
   walk:r.walk,routeNo:r.routeNo,routeCount:r.routeCount});
 const next=n.gates[c.idx];
 if(next?.e!==alt||next.stage||next.linkedFrom||next.line<c.s||n.streets.some(t=>t.line<c.s&&t.exit>c.s))return;
 const pose=bodyAt(n,c.s);
 if(dist(pose.p,c.body.p)*d.px>.005||pose.u*c.body.u+pose.v*c.body.v<.9999)return;
 for(const t of c.near||d.cars)if(t!==c&&pathOccupied({r:n},t,c.s,next.line,.12))return;
 const profile=driver(d,{id:c.id,r:n,v:c.v});
 c.r=n;c.events=profile.events;c.planTick=-1;c.section=roadSection(n,c.s);
 d.stats.switches++
}
function flowChoice(f,c){
 const r=c.r,alt=r.alternate;
 if(!alt||c.permit||c.dynLine!=null||c.s>r.fork||r.fork-c.s>5||
    !freeSide(f,c,r.channel,r.x,alt,true))return;
 const pose=bodyAt(alt,c.s);
 if(dist(pose.p,c.body.p)*r.px>.005||pose.u*c.body.u+pose.v*c.body.v<.9999)return;
 if(f.cars.some(t=>t!==c&&pathOccupied({r:alt},t,c.s,alt.line,.12)))return;
 c.r=alt;c.events=driver(f,{id:c.id,r:alt,v:c.v}).events;c.planTick=-1;
 f.switches++
}
