"""Neighbourhood replay. Also restore the two observed Beta 6.5 jams to test recovery."""
from pathlib import Path
from harness import browser_session

run = """({mode,seed,rate,pair,restore,limit})=>{
 const city=sim.neighbourhoodDemo();
 city.simulation.driving=mode;
 loadDoc(city);sim.enter();
 const d=sim.newDistrict([],sim.regionSettings({rate,seed,parkShare:100}));
 const [front,rear]=pair, parked=[],reversed=[],slots=new Map();
 let yielded=false,restored=false;
 const check=(ok,why)=>{if(!ok)throw Error(mode+' tick '+d.clock+' '+why)};
 for(let i=0;i<limit;i++){
  if(restore&&d.clock===restore.tick){
   // Reproduce measured poses on real routes, retaining claims and the live queue.
   pair.forEach((id,k)=>{
    const c=d.cars.find(t=>t.id===id),[remaining,x,y,u,v]=restore.poses[k];
    const body={...c.body,x,y,u,v,p:[x/d.px,y/d.px]};
    Object.assign(c,{body,previous:body,s:c.r.L-remaining,v:0,still:0,
                     reason:'Güvenlik aralığı',blockedBy:pair[1-k]});
   });
   restored=true;
  }
  sim.tickRegion(d);
  check(!d.failed,d.failed);
  for(const c of d.cars){
   if(c.retreat){
    if(c.s<c.retreat.origin&&!reversed.includes(c.id))reversed.push(c.id);
    for(const {slot,car} of d.parking.spaces)if(car){
     const {p,u,port}=slot;
     check(!sim.overlaps(c.body,{x:p[0]*d.px,y:p[1]*d.px,u:u[0],v:u[1],level:port.g.o.level},.09),
           'backed into parked car '+c.id);
    }
   }
   if(!pair.includes(c.id)&&!c.retreat)continue;
   for(const t of d.cars)if(t!==c)check(!sim.overlaps(c.body,t.body,.06),'contact '+c.id+' / '+t.id);
   if(!pair.includes(c.id))continue;
   check(c.r.arrive?.port.kind==='curb','expected kerb slot');
   if(!slots.has(c.id))slots.set(c.id,c.r.arrive.id);
   check(slots.get(c.id)===c.r.arrive.id,'changed slot');
   if(c.id===rear&&c.blockedBy===front&&c.reason==='Park manevrasına yol ver'&&c.s<=c.r.parkIn+.001)yielded=true;
  }
  for(const event of d.recent)if(pair.includes(event.id)&&!parked.includes(event.id)){
   const space=d.parking.spaces[slots.get(event.id)];
   check(event.park&&space.car&&!space.hold,'lost parking claim');
   parked.push(event.id);
  }
  if(parked.length===2&&(!restore||d.stats.cleared))break;
 }
 check(parked.join()===pair.join(),'parking order '+parked);
 check(slots.get(front)!==slots.get(rear),'duplicate parking slot');
 check(!d.stats.stalled,'stalled cycle');
 if(restore){
  check(restored&&reversed.join()===restore.order.join()&&d.stats.cleared,'recovery '+reversed);
 }else check(yielded&&!reversed.includes(rear)&&!reversed.includes(front),'expected preventive yield');
 sim.exit();
 return {mode,restored,parked,reversed,tick:d.clock};
}"""

cases = [
 dict(mode='normal',seed=1,rate=7200,pair=[32,43],limit=3600,
      restore=dict(tick=3117,order=[264,43],poses=[
       [5.0155518053,73.4760094873,50.0959347790,.3671194617,-.9301738014],
       [.6504829347,75.1035794864,52.5386616558,.0857592654,-.9963158879]])),
 dict(mode='aggressive',seed=1337,rate=1450,pair=[29,38],limit=1700,
      restore=dict(tick=1200,order=[38],poses=[
       [5.6313172374,73.2622466771,44.2265011513,.2426311668,-.9701186097],
       [.4114372982,75.1197147133,45.8557303643,.0695960917,-.9975752523]]))
]

with browser_session(Path(__file__).stem) as h:
 for case in cases:
  for restore in [None,case['restore']]:
   # Reset generated map IDs as well as the simulation seed for each replay.
   h.p.reload()
   print(h.E(run,{**case,'restore':restore}),flush=True)
 assert not h.errors,h.errors
