({n=140,zone=false,wide=false,stop=false})=>{
 const d=sim.district,net=d.net;
 net.origins=net.origins.filter(p=>p.id===0);
 if(!net.origins.length)return {error:'No route'};
 const o=net.origins[0],counts={},done=new Set(),assigned=new Map(),samples={},observed=new Set();
 let overlaps=0,broken=0,close=0;
 for(let i=0;i<22500&&(d.total<n||d.cars.length||d.queued);i++){
  if(d.total>=n)d.arrivals=false;
  sim.tickRegion(d);
  if(d.failed)throw Error(d.failed);
  for(let x=0;x<d.cars.length;x++){
   const c=d.cars[x],r=c.r;
   if(!done.has(c.id)){
    done.add(c.id);const itinerary=r.sections.map(t=>t.e.road?.o.name).filter(Boolean).join('/');
    const k=r.routeNo+': '+itinerary;
    counts[k]=(counts[k]||0)+1;assigned.set(c.id,r.routeNo);
    for(const q of r.sections)if(q.e.move&&!sim.allowed(q.e.move))broken++;
   }
   if(c.body.x>161&&c.body.x<170&&!observed.has(c.id)){
    observed.add(c.id);const via=c.body.y<85?'north':c.body.y>155?'south':'middle';
    samples[via]=(samples[via]||0)+1
   }
   for(let k=0;k<x;k++)if(sim.overlaps(d.cars[k].body,c.body))overlaps++;
  }
 }
 const p=o.options[0];
 return {counts,samples,total:d.total,done:d.done,blocked:d.cars.length,wait:d.queued,overlaps,broken,summary:[p,...p.alternatives].map(v=>[v.routeNo,Math.round(v.L),Math.round(v.cost*10)/10,v.gates]),sequence:Array.from(assigned).sort((a,b)=>a[0]-b[0]).map(x=>x[1]).join('')}
}
