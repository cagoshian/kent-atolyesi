"""Only the configured share of car trips reserves a parking space."""
from pathlib import Path
from harness import browser_session

run = """(share)=>{
 loadDoc(parseDoc(clone(PARK_DEMO)));sim.enter();
 const cfg=share==null?{seed:42,rate:1800}:{seed:42,rate:1800,parkShare:share};
 const d=sim.newDistrict([],sim.regionSettings(cfg)),trips=new Map();
 for(let i=0;i<6000;i++){
  sim.tickRegion(d);
  if(d.failed)throw Error(d.failed);
  for(const q of [...d.queues.values()].flat())trips.set(q.id,q.choice.arrive?.port.kind||'');
  for(const c of d.cars)if(!c.bus&&!trips.has(c.id))trips.set(c.id,c.r.arrive?.port.kind||'');
 }
 sim.exit();
 const parked=[...trips].filter(([,kind])=>kind);
 return {share:d.cfg.parkShare,trips:trips.size,parking:parked.length,
         lot:parked.filter(([,kind])=>kind==='lot').length,
         bay:parked.filter(([,kind])=>kind==='bay').length,
         curb:parked.filter(([,kind])=>kind==='curb').length,
         offQuota:parked.filter(([id])=>id%4).length};
}"""

with browser_session(Path(__file__).stem) as h:
 results={}
 for share in [None,0,100]:
  h.p.reload()
  results[share]=h.E(run,share)
  print(results[share],flush=True)
 default,none,full=results[None],results[0],results[100]
 assert default['share']==25 and default['offQuota']==0,default
 assert 0.2<=default['parking']/default['trips']<=0.25,default
 assert default['lot']+default['bay']>default['parking']/2,default
 assert none['parking']==0,none
 assert full['parking']>default['parking'],full
 assert not h.errors,h.errors
