// Parking is an access point on a particular directed lane. A stop has
// separate approach and departure vertices. Neither can act as a U-turn.
const parkLabels={curb:'Yol kenarı',bay:'Park cebi',lot:'Otopark'};
function parkAccessName(slot){return slot.port.name+(slot.port.door?' · K'+slot.port.door.number:'')}
function parkingGraph(links,px){
 const slots=[],ports=[],detached=[],byRoad=new Map(),lots=[];
 for(const l of links)if(!l.change){
  if(!byRoad.has(l.g))byRoad.set(l.g,[]);
  byRoad.get(l.g).push(l)
 }
 function port(g,a,kind,name='',lot=null,group=g){
  const {s,side,terminal}=a,d=terminal?side:g.o.dir||side;
  const entry={entries:[],axes:new Map()},exit={entries:[],axes:new Map()};
  const attach=(flow,out,cross=false)=>{
   if(g.o.dir&&flow!==g.o.dir||lot&&(a.use==='off'||a.use===(out?'in':'out')))return;
   const lane=cross||!terminal&&g.o.dir&&flow!==side?0:count(g,flow)-1;
   const link=byRoad.get(g)?.find(l=>l.d===flow&&l.i===lane&&
    (terminal?(out?Math.abs(l.startS-s):Math.abs(l.endS-s))*px<.35:
      (s-l.startS)*flow*px>3.1&&(l.endS-s)*flow*px>3.1));
   if(!link)return;
   if(lot&&signBlocksGate(g,flow,terminal||out,side,s,px))return;
   const N=link.pts.length-1,k=(s-link.startS)/(link.endS-link.startS)*N;
   const skip=(terminal?Math.min(3,Math.abs(link.endS-link.startS)*px*.42):lot?5.6:6.9)*N/Math.abs(link.endS-link.startS)/px;
   const i=clamp(Math.round(k+(out?1:-1)*skip),1,N-1);
   return {link,i,place:out?exit:entry,parking:true,cross}
  };
  const marks=[attach(d,false),attach(terminal?-d:d,true)];
  // A left turn across the opposing lane is possible on an undivided
  // two-lane street only. Crossings never create a lane-to-lane edge.
  if(lot&&!terminal&&!g.o.dir&&g.o.f===1&&g.o.b===1&&!separate(g.o)&&!g.park&&['dash','none'].includes(g.o.mark)){
   marks.push(attach(-d,false,true),attach(-d,true,true))
  }
  if(!marks.some(Boolean)||!lot&&(!marks.some(t=>t?.place===entry)||!marks.some(t=>t?.place===exit)))return;
  for(const m of marks)if(m)m.link.marks.push(m);
  const t={id:ports.length,g,d,s,side,kind,group:lot||group,name:name||parkLabels[kind],entry,exit,lot,door:lot?a:null,slots:[]};
  ports.push(t);return t
 }
 function add(t,a){
  if(!t)return;
  const rad=a.angle*Math.PI/180;
  const v={id:slots.length,port:t,p:a.p,via:a.via,u:[Math.cos(rad),Math.sin(rad)],initial:a.initial};
  slots.push(v);t.slots.push(v);return v
 }
 for(const g of roads){
  if(g.o.k!=='road')continue;
  for(const a of g.park?.slots||[])add(port(g,a,'curb'),a);
  for(const t of g.o.pockets)if(t.kind==='parking')for(const a of baySpaces(g,t,px))add(port(g,a,'bay','',null,t),a)
 }
 for(const o of doc.items)if(o.k==='lot'){
  const lot=geoms.get(o.id).lot;
  if(!lot?.slots.length)continue;
  lots.push({group:lot,lot,name:o.name||'Otopark '+o.id});
  const access=lot.doors.filter(r=>r.g&&r.use!=='off').map(r=>port(r.g,r,'lot',o.name,lot)).filter(Boolean);
  if(!access.length){detached.push(o.name||'Otopark '+o.id);continue}
  seedSpaces(lot.slots,o.occupancy,o.id);
  for(const a of lot.slots){
   const paths=access.map(t=>{
    const via=t.door.paths?t.door.paths.get(a):a.via;
    if(via)return {port:t,via,meters:lotRouteLength(t.door,via,px)}
   }).filter(Boolean);
   if(!paths.length)continue;
   const v=add(paths[0].port,a);v.paths=paths;
   for(const p of paths.slice(1))p.port.slots.push(v)
  }
 }
 return {slots,ports,detached,lots}
}
// Keep route diagnostics separate from physical gate directions. A gate
// can have an inbound lane but be cut off by a turn ban further upstream.
function assessParkingRoutes(parking,places){
 if(!parking.lots.length)return;
 function visit(reverse){
  const queue=places.flatMap(p=>p.entries),seen=new Set(queue);
  for(let i=0;i<queue.length;i++)for(const e of (reverse?queue[i].incoming:queue[i].out)){
   const v=reverse?e.a:e.b;
   if(!seen.has(v)){seen.add(v);queue.push(v)}
  }
  return seen
 }
 const from=visit(false),to=visit(true),byDoor=new Map(parking.ports.filter(t=>t.lot).map(t=>[t.door,t]));
 for(const lot of parking.lots){
  lot.gates=lot.lot.doors.map(r=>{
   const port=byDoor.get(r);
   const enter=port?.entry.entries.some(v=>!from.size||from.has(v)),exit=port?.exit.entries.some(v=>!to.size||to.has(v));
   const use=enter&&exit?'both':enter?'in':exit?'out':'off';
   const reason=r.error||(r.mode==='off'?'Elle kapatıldı.':!port?'Bağlanabilecek şerit yok.':use!==r.use?'Yolculuk noktalarıyla bu yönde bağlantı yok.':'');
   return {r,port,enter,exit,use,reason}
  })
 }
}
function newParking(net){
 const spaces=net.parking.slots.map(a=>({slot:a,car:a.initial?{serial:-1-a.id,paint:a.id*7+4,ready:0,place:null}:null,hold:0,leaving:0}));
 const types={};let occupied=0;
 for(const {slot,car} of spaces){
  const b=types[slot.port.kind]??={n:0,used:0};b.n++;
  if(car){b.used++;occupied++}
 }
 return {spaces,types,traffic:new Map(),occupied,initial:occupied,held:0,parked:0,left:0,reused:0,fallback:0,used:new Map(),near:new Map()}
}
function nearbySpaces(d,place){
 const p=d.parking;
 if(!p.near.has(place.id)){
  const list=[];
  for(const a of p.spaces){
   const {slot}=a,meters=dist(place.wall||place.p,slot.p)*d.px;
   if(meters>(d.cfg.walkPark??250))continue;
   list.push({a,meters})
  }
  list.sort((a,b)=>a.meters-b.meters);
  p.near.set(place.id,list)
 }
 return p.near.get(place.id)
}
function parkingTrip(d,origin,base){
 const P=d.parking;
 if(!P.spaces.length)return chooseRoute(d,origin,base);
 const {target}=base,limit=Math.min(d.cfg.walkPark??250,Math.max(26,base.L*.52));
 const from=nearbySpaces(d,origin).filter(({a,meters})=>meters<=limit&&a.car&&!a.leaving&&a.car.ready<=d.clock&&(!a.car.place||a.car.place===origin))
  .sort((x,y)=>Number(!!y.a.car.place)-Number(!!x.a.car.place)||x.meters-y.meters);
 // One parking space can reach several gates, but has just one booking.
 // Try the exits of the same parked car together. The route to the
 // destination is always searched on the directed road graph.
 const candidates=[],seen=new Set(),wait=new Map();
 for(const c of d.cars){
  const r=c.r;
  const t=r.arrive?.port;
  if(t?.lot&&(r.parkIn-c.s<25||t.lot.doors.length>1))
   wait.set(t,(wait.get(t)||0)+(r.parkIn-c.s<25?1:.5))
 }
 for(const {a} of from){
  const paths=(a.slot.paths||[{port:a.slot.port,meters:0}]).filter(k=>k.port.exit.entries.length&&!seen.has(k.port));
  if(!paths.length)continue;
  for(const k of paths)seen.add(k.port);
  candidates.push({a,paths});
  if(candidates.length>=6)break
 }
 // Yolculukların parkShare kadarı (varsayılan %25) varışta park yeri arar.
 // Diğerleri park yeri ayırmadan hedefte sağa yanaşır (approachCurb).
 // Sayaca dayalı seçim, aynı ayar ve tohumda aynı sonucu verir.
 const id=d.total+1,share=d.cfg.parkShare??25;
 const parks=Math.floor(id*share/100)>Math.floor((id-1)*share/100);
 let to=parks?nearbySpaces(d,target).filter(({a,meters})=>meters<=limit&&!a.hold&&!a.car):[];
 // Otopark ve park cebi aynı önceliktedir; ikisi de erişimde yoksa yol kenarı park yeri.
 const preferred=to.filter(({a})=>a.slot.port.kind==='lot'||a.slot.port.kind==='bay');
 if(preferred.length)to=preferred;
 let best=null,secondary=null;
 for(const candidate of [...candidates,null]){
  const start=candidate?.a;
  for(const access of candidate?.paths||[null]){
   const leave=access?.port,place=leave?{entries:leave.exit.entries,id:d.net.places.length+leave.id+1}:origin;
   const tree=laneTree(d.net.routing,place);
   const dispatch=access?access.meters*.4+7*(d.queues.get(leave)?.length||0):0;
   const routeTo=v=>{
    if(!v||!(tree.best[v.id]<Infinity)||!tree.prev[v.id])return;
    let path=[],L=0;
    for(let e=tree.prev[v.id];e;e=tree.prev[e.a.id]){
     path.push(e);L+=e.L
    }
    if(!path.length||L<3.5||L>base.L*2.6+180)return;
    return {route:path.reverse(),cost:tree.best[v.id],L}
   };
   const options=new Map();
   for(const {a,meters} of to){
    if(leave&&dist(start.slot.p,a.slot.p)*d.px<5)continue;
    for(const into of a.slot.paths||[{port:a.slot.port,meters:0}]){
     const t=into.port;
     if(leave===t||leave?.lot&&leave.lot===t.lot||!t.entry.entries.length)continue;
     let arrival=options.get(t);
     if(arrival===undefined){
      let v=null,cost=Infinity;
      for(const option of t.entry.entries){
       const k=tree.best[option.id]+(t.entry.axes.get(option).cross?5:0);
       if(k<cost&&tree.prev[option.id]){cost=k;v=option}
      }
      arrival=v?{v,cost}:null;
      options.set(t,arrival)
     }
     if(!arrival)continue;
     const {v,cost}=arrival;
     const score=meters*.7+cost+dispatch+into.meters*.4+5*(wait.get(t)||0);
     if(best&&best.score<=score)continue;
     const r=arrival.r??=routeTo(v);if(!r)continue;
     best={...r,place,start,access,dest:a,into,walk:meters,score,
      goal:{id:d.net.places.length+d.net.parking.ports.length+v.id+1,entries:[v]}}
    }
   }
   if(start&&!best){
    for(const v of target.entries){
     const r=routeTo(v);
     if(r&&(!secondary||r.cost+dispatch<secondary.score))secondary={...r,place,start,access,score:r.cost+dispatch,goal:target}
    }
   }
  }
  if(best)break
 }
 best??=secondary;
 if(!best)return chooseRoute(d,origin,base);
 const {start,dest,place,goal,walk}=best;
 const choice=chooseRoute(d,place,{target:goal,route:best.route,L:best.L,cost:best.cost},target);
 const route=choice.route.slice();
 const selected=(a,k)=>a&&(k?.via?{...a.slot,via:k.via,port:k.port}:a.slot);
 const leave=selected(start,best.access),arrive=selected(dest,best.into);
 if(start){
  start.leaving=id;
  route.unshift(parkManeuver(leave,true,d.px,route[0].a))
 }
 if(dest){
  dest.hold=id;P.held++;
  route.push(parkManeuver(arrive,false,d.px,last(route).b))
 }
 return {target,route,L:choice.L,routeCount:choice.routeCount,routeNo:choice.routeNo,leave,arrive,walk}
}
// Round the bends of the access aisle without cutting across a parking row.
function aislePath(points,px){
 const ps=makePath(points).pts,res=[ps[0]];
 for(let i=1;i+1<ps.length;i++){
  const a=ps[i-1],b=ps[i],c=ps[i+1],u=vec(a,b),v=vec(b,c);
  const r=Math.min(2.65/px,dist(a,b)*.48,dist(b,c)*.48);
  res.push(...cubic(along(b,u,-r),along(b,v,r),u,v,r*.56,r*.56,9))
 }
 res.push(last(ps));return res
}
function parkManeuver(slot,out,px,point){
 const t=slot.port,lane=point.p;
 const {u:dir,cross}=(out?t.exit:t.entry).axes.get(point);
 let pts,reverse=0;
 if(t.lot){
  const {gate,n,edge,gap}=t.door;
  const turn=mix(gate,edge,gap>.05?Math.max(0,1-2.6/gap):0);
  const len=dist(lane,turn),inside=aislePath([turn,gate,...slot.via,slot.p],px);
  if(out){
   // Back out into the driving aisle, change gear, then drive toward the gate.
   const mouth=last(slot.via),path=slot.via.slice(0,-1).reverse().concat([gate,turn]);
   const ahead=path.find(q=>dist(q,mouth)*px>.15)||lane;
   const exit=vec(mouth,ahead),back=[-exit[0],-exit[1]];
   let extra=2.6;
   while(extra>0&&!t.lot.lines.some(([a,b])=>cutLength(along(mouth,back,extra/px),a,b)*px<.05))extra-=.25;
   const tip=along(mouth,back,Math.max(0,extra)/px);
   const leg=cubic(slot.p,tip,[-slot.u[0],-slot.u[1]],back,3.5/px,Math.max(.85,extra*.62)/px,21);
   reverse=makePath(leg).L*px;
   pts=leg.concat(aislePath([tip,...path],px),cubic(turn,lane,[-n[0],-n[1]],dir,len*.42,len*.46))
  }else pts=cubic(lane,turn,dir,n,len*.46,len*.42).concat(inside)
 }else{
  const h=Math.min(3.9/px,dist(lane,slot.p)*.49);
  pts=out?cubic(slot.p,lane,slot.u,dir,h,h):cubic(lane,slot.p,dir,slot.u,h,h)
 }
 const way=makePath(pts),L=way.L*px;
 let yieldAt=L-7;
 if(out&&t.lot&&!t.door.terminal){
  const curb=t.door.edge,normal=unit(frame(t.g,t.s).n);
  // Make a single decision at the curb. Stopping again in the middle
  // of a left turn could trap the very car we are yielding to.
  for(let s=L;s>0;s-=.24){
   if(dot(delta(posAt(way,s/px),curb),normal)*t.side*px>=2.75){yieldAt=s;break}
  }
 }
 return {way,L,yieldAt:Math.max(.1,yieldAt),reverse,cross,a:out?{p:slot.p}:point,b:out?point:{p:slot.p},level:t.g.o.level,speed:t.lot?9:10,parking:true}
}
function gateCount(p,t,key){
 if(!t.lot)return;
 if(!p.traffic.has(t))p.traffic.set(t,{in:0,out:0});
 p.traffic.get(t)[key]++
}
function releaseSpace(d,job,r){
 const P=d.parking;
 if(!r.leave)return {serial:job.id,paint:job.id};
 const a=P.spaces[r.leave.id],car=a.car;
 a.leaving=0;a.car=null;P.left++;P.occupied--;P.types[r.leave.port.kind].used--;
 if(car.place)P.reused++;
 gateCount(P,r.leave.port,'out');
 return {serial:car.serial,paint:car.paint}
}
function occupySpace(d,c){
 const P=d.parking,slot=c.r.arrive;
 if(!slot){P.fallback++;return}
 const a=P.spaces[slot.id];
 if(a.car||a.hold!==c.id){d.failed='Park yeri ayırma hatası.';return}
 a.car={serial:c.serial,paint:c.paint,place:c.r.target,ready:d.clock+150+((c.id*173)%450)};
 gateCount(P,slot.port,'in');
 a.hold=0;P.held--;P.occupied++;P.parked++;P.types[slot.port.kind].used++
}

// Compare only the indoor parts of two maneuvers. Independent aisles
// may be used at the same time, even at opposite ends of the same lot.
function aisleOverlap(a,b,px){
 if(!a?.port.lot||a.port.lot!==b?.port.lot)return false;
 if(a.port===b.port)return true;
 const check=a.conflicts??=new WeakMap();
 if(check.has(b))return check.get(b);
 const path=q=>[q.port.door.gate,...q.via,q.p],A=path(a),B=path(b);
 let hit=false;
 for(let i=1;!hit&&i<A.length;i++)for(let j=1;j<B.length;j++){
  const p=A[i-1],q=A[i],r=B[j-1],s=B[j],u=delta(q,p),v=delta(s,r),d=cross2(u,v);
  if(Math.abs(d)>1e-9){
   const x=cross2(delta(r,p),v)/d,y=cross2(delta(r,p),u)/d;
   if(x>=0&&x<=1&&y>=0&&y<=1){hit=true;break}
  }
  if(Math.min(cutLength(p,r,s),cutLength(q,r,s),cutLength(r,p,q),cutLength(s,p,q))*px<4.95){hit=true;break}
 }
 check.set(b,hit);return hit
}
// A waiting departure may have left the lot before it can enter a nearby
// junction. Release its internal route as soon as its rear clears the gate.
function inLotExit(c,px){
 const t=c.r.leave?.port;
 if(!t?.lot||c.s>=c.r.parkOut+1)return false;
 return dot(delta(c.body.p,t.door.gate),t.door.n)*px> -2.45
}
// Reserve a short approach from the last stop line, even when a
// large junction puts that line more than 18 metres from the door.
function shortLotApproach(r){
 const end=last(r.gates);
 return end&&r.parkIn-end.leave<spacing+3.2?end:null
}
function nearLotEntry(c){
 if(!c.r.arrive?.port.lot)return false;
 if(c.s>=c.r.parkIn-18)return true;
 const end=shortLotApproach(c.r),g=c.r.gates[c.idx];
 return end&&g&&c.r.gates[g.last]===end&&c.permit
}
function canPullOut(d,r){
 if(!r.leave)return true;
 const t=r.leave.port;
 if(t.lot){
  const multi=t.lot.doors.length>1;
  // Do not start a new backing maneuver across a committed entering car.
  // Keep short exit spurs clear of queues which could block both doors.
  if(d.cars.some(c=>(nearLotEntry(c)||c.reason==='Otopark girişi'&&!t.door.terminal)&&aisleOverlap(r.leave,c.r.arrive,d.px)||
    inLotExit(c,d.px)&&c.r.leave.port!==t&&aisleOverlap(r.leave,c.r.leave,d.px)))return false;
  for(const c of d.cars)if(c.r.leave?.port===t&&c.s<c.r.parkOut+1){
   if(multi&&t.door.terminal&&t.g.L*d.px<20)return false;
   if(c.s<10||c.r.parkOut-c.s>r.parkOut-11)return false;
   // Keep the reversing envelope clear even when the other car will
   // turn the other way at the street and its path length differs.
   const ahead=nearestTravel(c.r,last(r.leave.via),0,c.r.parkOut);
   if(ahead.gap<6&&c.s<ahead.s+8)return false;
   for(let u=0;u<r.reverse+4;u+=1.5){
    const at=nearestTravel(c.r,posAt(r.way,u/d.px),c.s,c.r.parkOut);
    if(at.gap<5)return false
   }
  }
 }
 if(!t.lot){
  const a=bodyAt(r,r.parkOut);
  for(const c of d.cars){
   const b=c.body;
   if(b.level!==a.level)continue;
   const back=(a.x-b.x)*a.u+(a.y-b.y)*a.v;
   if(back> -5.5&&back<14+c.v*1.85&&Math.abs((a.x-b.x)*a.v-(a.y-b.y)*a.u)<2.1)return false
  }
 }
 return true
}
// Hold at the gate only while the car ahead is still clearing the gate throat.
// Once inside, cars circulate and park concurrently using in-lot car-following
// and preventContact instead of locking the entire shared aisle at the entrance.
function lotEntryConflict(r,front){
 const other=front.r;
 if(r.arrive.port.lot!==other.arrive.port.lot)return false;
 if(front.s<other.parkIn+spacing)return aisleOverlap(r.arrive,other.arrive,r.px);
 // A shared direction only needs following distance. Hold a crossing
 // or counter-flow arrival until the front car clears the shared aisle.
 const limits=r.aisleLimits??=new WeakMap();
 if(!limits.has(other)){
  let until=-Infinity;
  const path=parkingSweep(r),ahead=parkingSweep(other);
  for(let k=ahead.length-1;k>=0;k--){
   const {body:b,s}=ahead[k];
   if(path.some(({body:a})=>a.u*b.u+a.v*b.v<.45&&overlaps(a,b,.32))){
    until=s+.35;break
   }
  }
  limits.set(other,until)
 }
 return front.s<=limits.get(other)
}
function parkingAccess(d){
 const locks=d.parking.used;locks.clear();
 d.parking.merging=[];
 for(const c of d.cars){
  const r=c.r;
  // A continuous queue can otherwise refill a driveway on every green.
  // After a wait, let the queue drain past the mouth and hold its tail.
  if(r.leave&&!r.leave.port.door?.terminal&&c.s<r.parkOut+.8&&(!r.leave.port.lot||
     c.s>r.sections[0].e.yieldAt+.001||c.still>=60&&c.s>=r.sections[0].e.yieldAt-.05)){
   r.mergePose??=bodyAt(r,r.parkOut);d.parking.merging.push(c)
  }
  if(r.leave?.port.lot&&c.s<r.parkOut+1)locks.set(r.leave.port,c);
  // All lots arbitrate active parking paths separately below so multiple
  // vehicles can circulate and park concurrently when paths clear.
  if(!nearLotEntry(c)||c.s>=r.parkIn)continue;
  const t=r.arrive.port,owner=locks.get(t);
  if(!owner||owner.r.leave?.port!==t&&owner.r.parkIn-owner.s>r.parkIn-c.s)locks.set(t,c)
 }
 const active=[],blocked=d.parking.blocked??=new Map();
 blocked.clear();
 for(const c of d.cars){
  if(inLotExit(c,d.px)&&!(c.r.leave.port.door?.terminal&&c.v<.25&&c.s>=c.r.parkOut-8))active.push({path:c.r.leave,c});
  if(c.r.arrive?.port.lot&&c.s>=c.r.parkIn)active.push({path:c.r.arrive,c,inside:true})
 }
 const requests=[...locks.entries()].filter(([t,c])=>c.r.arrive?.port===t&&c.s<c.r.parkIn);
 requests.sort((a,b)=>a[1].r.parkIn-a[1].s-(b[1].r.parkIn-b[1].s)||a[1].id-b[1].id);
 for(const [t,c] of requests){
  const other=active.find(q=>q.inside?lotEntryConflict(c.r,q.c):q.path.port!==t&&aisleOverlap(c.r.arrive,q.path,d.px));
  if(other){locks.delete(t);blocked.set(t,other.c)}
  else active.push({path:c.r.arrive,c})
 }
}
// Do not hold a junction while waiting for a nearby garage. A car
// exiting across traffic can need the very arm this queue would block.
function lotApproachBlocked(d,c,end){
 const t=c.r.arrive?.port;
 if(!t?.lot||shortLotApproach(c.r)!==end)return false;
 const owner=d.parking.used.get(t);
 if(owner===c)return false;
 let other=d.parking.blocked.get(t);
 if(!owner&&!other&&c.s<c.r.parkIn-18){
  // A different door can still be using this aisle.
  other=d.cars.find(q=>q!==c&&(
   inLotExit(q,d.px)&&aisleOverlap(c.r.arrive,q.r.leave,d.px)||
   nearLotEntry(q)&&lotEntryConflict(c.r,q)));
  if(!other)return false
 }
 c.reason='Otopark girişi';c.blockedBy=(owner||other)?.id||0;
 return true
}
function parkingRoom(d,c,room){
 const {r,s}=c;
 // Reserve the whole turning envelope, including the rear overhang
 // while the car straightens. A following vehicle must not fill the gap.
 for(const t of d.parking.merging){
  if(t===c||t.body.level!==c.body.level)continue;
  const a=t.r.mergePose,b=c.body;
  const dx=a.x-b.x,dy=a.y-b.y;
  if(Math.abs(dx)>32||Math.abs(dy)>32)continue;
  const along=dx*a.u+dy*a.v,side=Math.abs(dx*a.v-dy*a.u);
  if(along<2.1||side>2.05||a.u*b.u+a.v*b.v<.52)continue;
  const rear=(a.x-t.body.x)*a.u+(a.y-t.body.y)*a.v;
  if(along<rear+.6||r.leave?.port===t.r.leave.port&&s<r.parkOut+.8)continue;
  const waiting=t.r.leave.port.lot&&t.s<=t.r.sections[0].e.yieldAt+.001;
  if(waiting&&(along<13||c.permit||r.arrive?.port===t.r.leave.port))continue;
  const space=Math.max(0,along-(waiting?14:Math.max(0,rear)+6.45));
  if(space<room){room=space;c.reason='Parktan çıkana yol veriyor';c.blockedBy=t.id}
 }
 // Cars turning across traffic yield before crossing the opposing lane.
 for(const side of [true,false]){
  const part=side?r.sections[0]:last(r.sections);
  if(!part.e.cross)continue;
  const t=(side?r.leave:r.arrive).port;
  const line=side?part.e.yieldAt:r.parkIn-1;
  if(s>line+.02||s<line-14)continue;
  const a=at(t.g,t.s,laneMid(t.g,t.d,0,t.s)),n=unit(frame(t.g,t.s).n),u=[n[1]*t.d,-n[0]*t.d];
  for(const q of d.cars){
   if(q===c||q.body.level!==t.g.o.level||q.r.arrive?.port===t||q.r.leave?.port===t)continue;
   const v=delta(a,q.body.p),back=dot(v,u)*d.px;
   if(back> -4.8&&back<6+q.v*2.8&&Math.abs(dot(v,n)*d.px)<1.95&&line-s<room){
    c.reason='Karşı şeride yol veriyor';c.blockedBy=q.id;room=Math.max(0,line-s);break
   }
  }
 }
 if(r.leave&&s<r.parkOut){
  c.reason||=s<r.sections[0].e.reverse?'Geri çıkıyor':'Parktan çıkıyor';
  // A terminal continues its own directed lane. The junction ahead
  // grants priority. Only a side driveway has to find a gap here.
  if(r.leave.port.lot&&!r.leave.port.door.terminal){
   const gap=r.sections[0].e.yieldAt-s;
   if(gap<18&&gap>=-.001){
    if(d.parking.merging.some(t=>t!==c&&t.r.leave.port===r.leave.port))room=Math.min(room,Math.max(0,gap));
    const a=r.mergePose??=bodyAt(r,r.parkOut);
    for(const b of d.cars)if(b!==c&&a.level===b.body.level){
     const dx=a.x-b.body.x,dy=a.y-b.body.y,back=dx*a.u+dy*a.v;
     if(back> -4.8&&back<12.4+b.v*(r.sections[0].e.cross?2.9:2.1)&&Math.abs(dx*a.v-dy*a.u)<2.02&&b.r.arrive?.port!==r.leave.port){
      if(gap<room){c.reason='Yola katılmayı bekliyor';c.blockedBy=b.id;room=Math.max(0,gap)}
     }
    }
   }
  }
 }
 if(r.arrive&&s>r.parkIn-18){
  const t=r.arrive.port;
  if(t.lot&&d.parking.used.get(t)!==c&&s<r.parkIn){
   const gap=Math.max(0,r.parkIn-s-3.2);
   if(gap<room){c.reason='Otopark girişi';c.blockedBy=(d.parking.used.get(t)||d.parking.blocked.get(t))?.id||0;room=gap}
  }else if(s>=r.parkIn&&!c.blockedBy)c.reason='Park ediyor'
 }
 return room
}
function parkingPanelLive(d){
 const P=d.parking;
 let s='';
 if(P.spaces.length){
  const row=(key,caption)=>metric(caption,'<span id="park-'+key+'"></span>');
  s=heading('Park yerleri',badge(P.spaces.length+' yer'))+
    '<div class="parkBar"><i id="parkOccupied"></i><i id="parkReserved"></i></div>'+
    Object.keys(P.types).map(k=>row(k,parkLabels[k])).join('')+row('hold','Ayrılan yer')+
    row('trips','Park etti / çıktı')+row('no','Yer bulamadan vardı')
 }
 if(d.net.parking.detached.length)s+=note(d.net.parking.detached.length+' otoparkın kullanılabilir yol bağlantısı yok.');
 return s?sect(s):''
}
function parkingStats(d,txt){
 const P=d.parking,n=P.spaces.length;
 updateDetail(d);if(!n)return;
 for(const [k,t] of Object.entries(P.types))txt('park-'+k,t.used+' / '+t.n);
 txt('park-hold',P.held);txt('park-trips',P.parked+' / '+P.left);txt('park-no',P.fallback);
 if($('parkOccupied')){
  $('parkOccupied').style.width=P.occupied/n*100+'%';
  $('parkReserved').style.width=P.held/n*100+'%'
 }
}
function paintSpaces(d){
 const L=z*d.net.size.len;
 if(d.inspection)drawParkingDetail(d);
 if(L<.9)return;
 const w=car.canvas.clientWidth||innerWidth,h=car.canvas.clientHeight||innerHeight;
 for(const a of d.parking.spaces){
  if(!a.car)continue;
  const s=a.slot,q=screen(s.p);
  if(q[0]<-L||q[0]>w+L||q[1]<-L||q[1]>h+L)continue;
  const color=swatches[a.car.paint%swatches.length];
  if(L>=9)paintCar(s.p,s.u,color,false);
  else {
   car.save();car.translate(...q);car.rotate(Math.atan2(s.u[1],s.u[0]));car.fillStyle=color;
   car.fillRect(-L*.47,-L*.2,L*.94,L*.4);car.restore()
  }
 }
}

function chooseParking(d,p){
 if(d.zone.length&&!inside(p,d.zone))return false;
 let area=d.net.parking.lots.find(t=>inside(p,t.lot.boundary));
 const a=closest(screen(p),d.parking.spaces,s=>screen(s.slot.p),Math.max(5,d.net.size.len*z*.54));
 if(!area&&!a)return false;
 const t=area||d.net.parking.lots.find(q=>q.lot===a?.slot.port.lot)||a.slot.port;
 const group=d.parking.spaces.filter(x=>x.slot.port.group===t.group);
 stop();d.chosen=0;d.preview=d.focus=null;
 d.inspection={t,group,space:a?.slot.port.group===t.group?a:null};
 refresh(false);return true
}
function parkingDetail(d){
 const {t}=d.inspection;
 return sect(heading(t.name,si('clearPick','close','Seçimi kaldır'))+
  '<div class="rgTrip">'+esc(t.lot?t.gates.map(({r})=>'K'+r.number+' · '+(r.g?.o.name||'Yol '+(r.g?.o.id??r.ref?.rid))).join(' / ')||'Kapı yok':t.g.o.name||'Yol '+t.g.o.id)+'</div>'+
  '<div id="lotDetails"></div>'+(d.inspection.group.length?tip('Yeşil yerler boş. Turuncu yerler yoldaki araçlara ayrıldı. Bir park yeri seçerek son yolculuğunu görebilirsin.'):note('Erişilebilir bağlantı yok. Plan görünümünde otoparkı seçip kapıları kontrol et.')))
}
function updateDetail(d){
 const el=$('lotDetails');if(!el||!d.inspection)return;
 const {t,group,space}=d.inspection;
 let used=0,hold=0;
 for(const a of group){if(a.car)used++;if(a.hold)hold++}
 let h=metric('Boş yer',group.length-used-hold+' / '+group.length)+metric('Park halinde',used)+metric('Ayrılan',hold);
 if(t.lot){
  if(!group.length)h=metric('Fiziksel kapasite',t.lot.slots.length);
  for(const {r,port,enter,exit,use,reason} of t.gates){
   const u=d.parking.traffic.get(port)||{in:0,out:0};
   h+=metric('K'+r.number+' · '+gateNames[use],[enter||u.in?u.in+' giriş':'',exit||u.out?u.out+' çıkış':''].filter(Boolean).join(' · '));
   if(reason)h+=tip(esc(reason))
  }
 }
 if(space){
  h+=metric('Yer '+(group.indexOf(space)+1),space.leaving?'Çıkış bekliyor':space.car?'Dolu':space.hold?'Ayrıldı':'Boş');
  if(space.car?.place)h+=metric('Son hedef',esc(space.car.place.name));
  if(space.hold)h+=metric('Gelecek araç','#'+space.hold)
 }
 if(h!==el.dataset.rendered){el.innerHTML=h;el.dataset.rendered=h}
}
function drawParkingDetail(d){
 const {group,space}=d.inspection,L=z*d.net.size.len;
 for(const a of group){
  const q=screen(a.slot.p);
  car.save();car.translate(...q);car.rotate(Math.atan2(a.slot.u[1],a.slot.u[0]));
  car.beginPath();car.roundRect(-L*.57,-L*.265,L*1.14,L*.53,L*.09);
  car.fillStyle=a.car?'#11304f55':a.hold?'#ffad35cc':'#21cca088';car.fill();
  if(a===space){car.strokeStyle='#fff58b';car.lineWidth=2;car.stroke()}
  car.restore()
 }
}
