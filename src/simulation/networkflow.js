// Expected visits per trip, using the same origin and destination weights
// as regionArrivals. A busy lane and the whole conflict area have separate
// budgets. Seconds here are simulator defaults, not measured road capacity.
function estimateDemand(origins,crossings){
 const lanes=new Map(),junctions=new Map();
 const sum=list=>list.reduce((a,p)=>a+p.weight,0);
 const total=sum(origins);
 let peak=0;
 function charge(map,key,seconds){
  const value=(map.get(key)||0)+seconds;
  map.set(key,value);peak=Math.max(peak,value)
 }
 for(const p of origins){
  const share=p.weight/total/sum(p.options);
  for(const trip of p.options){
   const probability=share*trip.weight;
   for(const e of trip.route)if(needsPermit(e)){
    const delay=e.control==='stop'?2:e.control==='yield'?1:0;
    charge(lanes,e.a,probability*(5.5+delay));
    charge(junctions,e.move.j,probability*(e.lights?4:2.8))
   }
  }
 }
 const size=crossings.size*145+origins.length*32;
 const rate=peak?Math.min(size,3600/peak):size;
 return clamp(Math.round(rate/50)*50,300,7000)
}

// A lane between two controls can contain several graph edges (addresses,
// parking access and uninterrupted joins). Count the usable space once.
// Discover local directed loops by finding a short return for each link.
// No vehicle, clock or permission is stored on this shared topology.
function circulationLoops(edges){
 const graph=new Map(),membership=new Map(),seen=new Set();
 for(const e of edges)if(needsPermit(e)){
  const next=graph.get(e.a)||new Map();
  graph.set(e.a,next);
  const through=new Map([[e.b,0]]);
  for(const [v,L]of through){
   if(L>155||through.size>256)break;
   for(const q of v.out){
    if(needsPermit(q)){
     const slots=Math.max(0,Math.floor((L-Math.max(v.stopBack||0,lenCar/2+.55)-lenCar/2-minSpace)/spacing)+1);
     if(!next.has(v)||slots<next.get(v))next.set(v,slots)
    }else if(!through.has(q.b)&&L+q.L<=155)through.set(q.b,L+q.L)
   }
  }
 }
 for(const [start,exits]of graph)for(const [to,slots]of exits){
  if(start===to)continue;
  const paths=new Map([[to,{keys:[to],space:slots}]]);
  for(const [v,row]of paths){
   if(row.keys.length>9||paths.size>384)break;
   const back=graph.get(v);
   if(!back)continue;
   if(back.has(start)){
    const keys=new Set([...row.keys,start]),space=row.space+back.get(start);
    const id=[...keys].map(x=>x.id).sort((a,b)=>a-b).join(',');
    if(space>=3&&space<=68&&!seen.has(id)){
     seen.add(id);
     const loop={keys,space};
     for(const key of keys){
      if(!membership.has(key))membership.set(key,[]);
      membership.get(key).push(loop)
     }
    }
    break
   }
   for(const [key,n]of back)if(!paths.has(key))paths.set(key,{keys:[...row.keys,key],space:row.space+n})
  }
 }
 return membership
}

// Project committed movements onto the first lane in which they may
// actually stop. A linked crossing cannot provide intermediate storage.
function receivingLane(c){
 const gates=c.r.gates,g=gates[c.idx];
 return c.permit&&g?gates[g.last+1]?.e.a:g?.e.a
}
function networkPressure(d){
 const loads=new Map(),delay=new Map(),guard=new Map();
 d.flow={loads,delay,guard};
 if(!d.net.loops)return;
 for(const c of d.cars){
  const key=receivingLane(c);
  if(!key||c.parkTicks||c.pauseUntil>d.clock)continue;
  const a=loads.get(key)||{count:0,slow:0,age:0};
  a.count+=c.bus?2:1;
  if(!c.permit&&c.still>=20&&c.r.gates[c.idx].line-c.s<80){
   a.slow++;a.age=Math.max(a.age,c.still);
   if(!a.tail||c.r.gates[c.idx].line-c.s>a.distance){
    a.tail=c;a.distance=c.r.gates[c.idx].line-c.s
   }
  }
  loads.set(key,a)
 }
 const checked=new Set();
 for(const [key,a]of loads){
  if(!a.slow)continue;
  if(a.slow>=2||a.age>=70)delay.set(key,Math.min(85,3*a.slow+a.age*.08));
  for(const loop of d.net.loops.get(key)||[]){
   if(checked.has(loop))continue;
   checked.add(loop);
   let occupied=0,rows=0;
   for(const v of loop.keys){
    const q=loads.get(v);
    if(!q)continue;
    occupied+=q.count;if(q.slow)rows++
   }
   if(rows<2||occupied<Math.max(2,Math.floor(loop.space*.78)))continue;
   for(const v of loop.keys){
    if(!guard.has(v))guard.set(v,[]);
    guard.get(v).push(loop);
    delay.set(v,Math.max(delay.get(v)||0,45))
   }
  }
 }
}
// Only meter outside feeders. Never prevent a resident from freeing a
// slot, withhold a committed movement, or close a signal's green window.
function loopBlock(d,c,g,book){
 const lane=c.r.gates[g.last+1]?.e.a;
 const loops=d.flow?.guard.get(lane);
 if(!loops||g.e.lights||g.e.monitored||c.dynLine!=null||c.bus)return;
 for(const loop of loops){
  if(loop.keys.has(g.e.a))continue;
  const tail=d.flow.loads.get(lane)?.tail;
  if(!tail||tail===c||!tail.still||waitsOn(book,tail,c))continue;
  if(c.ready!=null&&d.clock-c.ready>160)continue;
  return tail
 }
}

// A service exit needs an empty receiving lane before it can request the
// street itself. Give one old head first refusal on that particular lane.
// No grant, red light, committed vehicle or continuous stream is displaced.
function serviceOffers(d,requests){
 const offers=new Map();
 for(const {c,g}of requests){
  const e=g.e;
  if(!e.move.a.g.o.service||e.move.b.g.o.service||e.lights||e.monitored||e.merge||
     c.still<180||d.clock-c.ready<180||holdPoint(c,g)-c.s>.3||
     shortLotApproach(c.r)===c.r.gates[g.last])continue;
  // Give back a short window if a different constraint persists.
  if((d.clock-c.ready-180)%300>=250)continue;
  const other=offers.get(e.b);
  if(!other||other.ready>c.ready)offers.set(e.b,c)
 }
 return offers
}
function serviceHold(offers,c,g,book){
 if(!offers.size||c.dynLine!=null||g.stage||c.s>g.line+.01)return;
 const e=g.e,owner=offers.get(e.b);
 if(!owner||owner===c||owner.permit||e.monitored||e.lights||e.merge||
    e.move.a.g.o.service||waitsOn(book,owner,c))return;
 return owner
}

// Reconsider a turn only before its stop line. No reroll of trip demand,
// parking or driver profile. A changed route must save real waiting time.
function divertTraffic(d){
 if(!d.flow?.delay.size)return;
 for(const c of d.cars){
  if(c.bus||c.permit||c.dynLine!=null||c.street||c.retreat||c.redirected||
     c.r.pass||c.pauseUntil>d.clock||c.parkTicks||d.clock<c.reviewAfter)continue;
  const g=c.r.gates[c.idx];
  if(!g||g.e.a.out.length<2||g.e.monitored||g.e.channel||g.e.move.a.g.o.service||
     g.line<c.s-.01||g.line-c.s>42||g.line-c.s<c.v*c.v/(2*c.brakeRate))continue;
  const ahead=c.r.gates.slice(c.idx+1,c.idx+5);
  if(!ahead.some(t=>d.flow.delay.get(t.e.a)>=18))continue;
  c.reviewAfter=d.clock+100;
  if(redirect(d,c,true))d.stats.diverted=(d.stats.diverted||0)+1
 }
}

// A driveway inside a short one-way circuit can consume the last space
// without ever passing an entry signal. Recheck at spawn time, including
// other starts on this tick. Traffic already on the circuit can still exit.
function fillsCircuit(d,r){
 const first=r.gates[0],key=first?.e.a;
 if(!first||first.line>65||!d.net.loops?.has(key))return false;
 for(const loop of d.net.loops.get(key)){
  if(loop.space>12)continue;
  let used=0;
  for(const t of d.cars){
   if(t.parkTicks||!loop.keys.has(receivingLane(t)))continue;
   used+=t.bus?2:1;
   if(used>=loop.space-1)return true
  }
 }
 return false
}
