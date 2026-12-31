// Browser test observer. No calls to the planner, signal controller, collision
// solver, arbitration, or the simulation's own wait-cycle detector.
function trafficAudit(){
 const failures=[],checks={},counts={},finished=new Set(),stops=new WeakMap();
 let cycles=new Map(),longest=0,peakWait=0,clock=0;
 const check=k=>{checks[k]=(checks[k]||0)+1};
 function fail(rule,...ids){
  counts[rule]=(counts[rule]||0)+1;
  if(failures.length<12)failures.push({tick:clock,rule,ids})
 }
 // Project the two oriented rectangles onto all four face normals.
 function contact(a,b){
  if(a.level!=null&&b.level!=null&&a.level!==b.level)return false;
  const x=b.x-a.x,y=b.y-a.y;
  const half=(p,u,v)=>((p.len||4.25)*Math.abs(u*p.u+v*p.v)+(p.wid||1.78)*Math.abs(u*p.v-v*p.u))*.5;
  const clear=(u,v)=>Math.abs(x*u+y*v)>=half(a,u,v)+half(b,u,v)-1e-6;
  return !clear(a.u,a.v)&&!clear(-a.v,a.u)&&!clear(b.u,b.v)&&!clear(-b.v,b.u)
 }
 const options={straight:['through'],left:['left'],right:['right'],bothR:['through','right'],
  bothL:['through','left'],sides:['left','right'],all:['left','through','right'],uturn:['uturn']};
 function movement(c,m){
  const id=m.j.id;
  if(m.rule?.on===false||m.ban||m.bad)fail('forbidden',c.id,id);
  for(const lane of [m.a,m.b])direction(c,lane.g?.o,lane.d);
  if(!m.mark)return;
  check('arrows');
  let turn=m.turn;
  if(turn==='merge')turn='through';
  if(turn==='fork'){
   const a=m.a,b=m.b;
   const side=(x,y)=>a.v[0]*y-a.v[1]*x;
   const angle=side(...b.v),offset=side(b.p[0]-a.p[0],b.p[1]-a.p[1]);
   turn=Math.abs(angle)>.14?(angle>0?'right':'left'):
     Math.abs(offset)<m.j.lw*.35?'through':offset>0?'right':'left'
  }
  if(!options[m.mark.type]?.includes(turn))fail('arrow',c.id,id,m.mark.type,turn)
 }
 function direction(c,road,dir){
  if(!road?.dir)return;
  check('oneWay');
  if(dir!==road.dir)fail('oneWay',c.id,road.id)
 }
 function crossing(d,c,g){
  if(c.s>g.line+.001||c.nextS<=g.line+.001)return;
  const m=g.e.move,j=m.j.id,plan=g.e.lights;
  check('crossings');
  if(plan){
   check('lights');
   const slot=Math.floor(clock/170)%plan.length;
   if(clock%170>=150||plan[slot]!==m.a.arm)fail('red',c.id,j)
  }
  if(!d.fast&&g.e.control==='stop'){
   check('stops');
   if(!stops.get(c)?.has(g))fail('stop',c.id,j)
  }
 }
 function parking(d){
  let cars=0,holds=0;
  const slots=new Set(),allocated=new Set(),serials=new Set();
  for(const space of d.parking.spaces){
   check('slots');
   const id=space.slot.id;
   if(slots.has(id)||space.hold&&(space.car||allocated.has(space.hold))||
      space.car&&serials.has(space.car.serial))fail('parking',id);
   slots.add(id);
   if(space.car){cars++;serials.add(space.car.serial)}
   if(space.hold){holds++;allocated.add(space.hold)}
  }
  if(cars!==d.parking.occupied||holds!==d.parking.held||cars+holds>slots.size)fail('capacity')
 }
 function census(d){
  const ids=new Set(),reservations=new Map();
  const add=(id,arrival)=>{
   if(ids.has(id)||finished.has(id)||id<1||id>d.total)fail('identity',id);
   ids.add(id);
   if(arrival){
    if(reservations.has(arrival.id)||d.parking.spaces[arrival.id]?.hold!==id)fail('slotOwner',id,arrival.id);
    reservations.set(arrival.id,id)
   }
  };
  let queued=0;
  for(const q of d.queues.values())for(const job of q){queued++;add(job.id,job.choice.arrive)}
  for(const c of d.cars)if(!c.bus)add(c.id,c.r.arrive);
  if(d.queued!==queued||finished.size!==d.done||ids.size+d.done!==d.total)fail('accounting');
  if(reservations.size!==d.parking.held)fail('unassigned');
  check('census')
 }
 // One edge per stopped driver, sampled every second. Ended cycles
 // are telemetry. A closed loop still present at cutoff needs review.
 function waits(d){
  const edges=new Map(),seen=new Set(),next=new Map();
  for(const c of d.cars)if(c.still>=10&&c.blockedBy)edges.set(c.id,c.blockedBy);
  for(const id of edges.keys()){
   let u=id;const path=new Map();
   while(edges.has(u)&&!seen.has(u)){
    seen.add(u);path.set(u,path.size);u=edges.get(u)
   }
   if(!path.has(u))continue;
   const key=[...path.keys()].slice(path.get(u)).sort((a,b)=>a-b).join(',');
   const since=cycles.get(key)??clock;next.set(key,since);
   longest=Math.max(longest,clock-since+10)
  }
  cycles=next
 }
 function step(d){
  clock=d.clock;
  const cells=new Map(),claims=new Map();
  census(d);parking(d);
  if(clock%10===0)waits(d);
  for(const c of d.cars){
   const body=c.nextBody;
   const x=Math.floor(body.x/12),y=Math.floor(body.y/12),key=x*1e7+y;
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const row=cells.get(key+i*1e7+j);if(!row)continue;
    for(const t of row){
     if(Math.abs(body.x-t.nextBody.x)>9||Math.abs(body.y-t.nextBody.y)>9)continue;
     check('bodyPairs');
     if(contact(body,t.nextBody))fail('contact',c.id,t.id)
    }
   }
   if(!cells.has(key))cells.set(key,[]);
   cells.get(key).push(c);
   // A manoeuvre can begin on a monitored but continuous link too.
   const e=c.section?.e;
   if(e?.road)direction(c,e.road.o,e.d);
   if(e?.move&&c.nextS>c.s)movement(c,e.move);
   for(let k=c.idx;k<c.r.gates.length;k++){
    const g=c.r.gates[k];if(g.line>c.nextS+.2&&g.line>c.s+.2)continue;
    if(g.e.control==='stop'&&Math.abs(g.line-c.s)<.2&&c.v<.2){
     if(!stops.has(c))stops.set(c,new Set());
     stops.get(c).add(g)
    }
    crossing(d,c,g)
   }
   // Crossing paths may legally have disjoint time windows. An exclusive
   // merge cannot have two live owners from different incoming lanes.
   if(c.permit){
    for(let k=c.idx;k<=c.r.gates[c.idx].last;k++){
     const g=c.r.gates[k],t=claims.get(g.e.b);
     check('claims');
     if(t&&t.c!==c&&t.g.e.a!==g.e.a&&t.g.e.move.j===g.e.move.j)fail('sharedExit',c.id,t.c.id);
     claims.set(g.e.b,{c,g})
    }
   }
   if(!c.bus)peakWait=Math.max(peakWait,c.born-c.created)
  }
 }
 function finish(c){
  if(finished.has(c.id)||c.nextS<c.r.L-1e-5)fail('finish',c.id);
  finished.add(c.id);check('finishes')
 }
 function report(d){
  census(d);parking(d);waits(d);
  return {checks,counts,failures,longest,cycles:[...cycles.keys()],peakWait}
 }
 return {step,finish,report,contact,crossing,direction,movement,parking}
}
