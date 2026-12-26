(opts={})=>{
 const d=sim.newDistrict([],sim.regionSettings(doc.simulation.region)),o=d.net.origins.find(o=>o.name==='Çarşı');
 if(!o)return {missing:true};
 const routes=['İstasyon','Sahil'].map(name=>o.options.find(q=>q.target.name===name));
 if(!routes.every(Boolean))return {routes:false};
 const key=routes[0].route[0].a;
 d.arrivals=false;
 d.queues.set(key,routes.map((choice,i)=>({id:i+1,origin:o,choice,created:0})));
 d.total=d.queued=2;
 let side=false,passed=false,bump=false,coords,info;
 for(let i=0;i<1100;i++){
  // Hold only the first movement at its STOP line for a deterministic queue.
  if(d.cars[0]?.id===1&&i<540){
   const c=d.cars[0];const g=c.r.gates[0];
   if(!g)return {noGate:true};
   g.mustStop=true;c.stopped=0
  }
  sim.tickRegion(d);
  const a=d.cars.find(c=>c.id===1),b=d.cars.find(c=>c.id===2);
  if(a&&b){
   const A=a.body,B=b.body;
   const g=a.r.gates[0],h=b.r.gates[0];
   if(!info)info=[g?.e.move.turn,h?.e.move.turn,g?.enter-g?.line,h?.enter-h?.line];
   if(sim.overlaps(A,B))bump=true;
   if(Math.abs(A.y-B.y)<1&&Math.abs(A.x-B.x)<4&&a.v<.1){
    coords=[A.x,A.y,B.x,B.y].map(v=>v.toFixed(1));side=true
   }
   if(b.s>h.leave&&a.s<g.enter&&i<540)passed=true
  }
 }
 return {flares:d.net.flares,info,coords,side,passed,bump,holds:d.holds,done:d.done,failed:d.failed}
}
