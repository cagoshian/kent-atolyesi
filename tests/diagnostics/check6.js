(ticks=800)=>{
 let d=sim.district,trace=[],seen=new Map(),min=999,max=-1,actualPass=0,hold=0,bump=0,bay=0,peek;
 for(let i=0;i<ticks;i++){
  sim.tickRegion(d);
  if(d.failed)break;
  if(i===0)peek=d.ops.runs.map(v=>[v.r.L,v.calls.map(t=>t.s)]);
  const bus=d.cars.find(t=>t.bus);
  if(i%55===0)trace.push([d.clock,d.cars.length,bus&&[+bus.s.toFixed(1),bus.call,bus.reason,Math.round(bus.v*3.6),bus.lap],d.done,d.ops.passed,d.ops.trains.length]);
  if(bus&&bus.call===1&&bus.pauseUntil){
   bay=bus.body.y;
   for(const c of d.cars)if(!c.bus){
    if(c.body.x<bus.body.x-4)seen.set(c.id,true);
    if(c.body.x>bus.body.x+4&&seen.get(c.id)){actualPass++;seen.delete(c.id)}
    if(c.v<.1&&c.body.x<bus.body.x&&c.body.x>bus.body.x-10)hold++
   }
  }
  for(let i=0;i<d.cars.length;i++)for(let j=0;j<i;j++)if(sim.overlaps(d.cars[i].body,d.cars[j].body))bump++
 }
 return {peek,warning:d.net.ops.warnings,bump,trace,actualPass,hold,bay,done:d.done,failed:d.failed,ops:[d.ops.finished,d.ops.visits,d.ops.passed,d.ops.merged,d.ops.trainStops]}
}
