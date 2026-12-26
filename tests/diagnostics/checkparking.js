(n)=>{
 const d=sim.district,P=d.parking;
 const counts={},ids=new Set(),mixed=new Set(),max=Object.fromEntries(['curb','lot','bay'].map(k=>[k,0]));
 const start=performance.now();
 for(let i=0;i<n;i++){
  sim.tickRegion(d);
  if(d.failed)throw Error(d.failed);
  if(i%10)continue;
  const cars=new Set();
  for(const c of d.cars){
   const a=c.r.leave?.port.kind,b=c.r.arrive?.port.kind;
   if(!ids.has(c.id)){counts[a+'>'+b]=(counts[a+'>'+b]||0)+1;ids.add(c.id)}
   if(a&&b)mixed.add(a+'>'+b);
   if(cars.has(c.serial))throw Error('dupe'+c.id);
   cars.add(c.serial)
  }
  for(const a of P.spaces)if(a.car){
   if(cars.has(a.car.serial))throw Error('dupe'+a.car.serial);
   cars.add(a.car.serial)
  }
  for(const k in max)max[k]=Math.max(max[k],P.types[k]?.used||0);
  const holds=P.spaces.filter(a=>a.hold);
  if(holds.length!==P.held||P.spaces.some(a=>a.hold&&a.car))throw Error('hold');
  if(P.occupied!==P.spaces.filter(a=>a.car).length)throw Error('occupied');
 }
 return {counts,max,ms:Math.round(performance.now()-start),occ:P.occupied,parked:P.parked,left:P.left,held:P.held,reused:P.reused,fallback:P.fallback,types:P.types,total:d.total,done:d.done,queue:d.queued,stuck:d.cars.filter(c=>c.still>500).slice(0,6).map(c=>[c.id,c.reason,c.blockedBy,c.r.leave?.id,c.r.arrive?.id,c.s.toFixed(1),c.r.L.toFixed(1),c.body.p.map(Math.round)])}
}
