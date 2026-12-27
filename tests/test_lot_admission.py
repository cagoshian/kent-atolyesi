"""Do not stack arrivals in a deep aisle or across the last intersection."""
from harness import browser_session
from pathlib import Path

with browser_session(Path(__file__).stem) as h:
    h.setup("""
      const style={f:1,b:1,dir:0,lw:3.5,median:'none',s:false};
      for(const p of [[10,60],[80,10],[80,140],[195,60]])road([[80,60],p],style);
      make('lot',[[87,66],[111,66],[111,129],[87,129]],{gate:1,occupancy:30});
      for(const p of [[20,59],[80,18],[80,123],[185,60],[101,73],[108,117]])make('poi',[p]);
    """)
    h.roundtrip()
    for seed,mode in [(42,'normal'),(7,'normal'),(1,'aggressive')]:
        result=h.E("""([seed,driving])=>{
      doc.simulation={rules:[],driving};
      sim.enter();
      const cfg=sim.regionSettings({seed,rate:1500,automatic:false,walkPark:38,parkShare:100});
      const d=sim.newDistrict([],cfg);
      const active=new Set(),out=new Set(),exited=new Set();
      let peak=0,waits=0,passed=0,dual=0,exitTime=0;
      const lot=d.net.parking.lots[0].lot;
      if(!lot.aisles.junctions.length||lot.doors.length!==1)throw Error('missing internal connections');
      if(lot.slots.length!==d.parking.spaces.length)throw Error('unreachable stall');
      for(const v of lot.aisles.nodes)if(d.net.vertices.includes(v))throw Error('public shortcut');
      for(let i=0;i<12000;i++){
        if(i===3000)d.arrivals=false;
        const heads=new Map([...d.queues].map(([key,q])=>[key,q[0].id]));
        sim.tickRegion(d);
        if(d.failed)throw Error(d.failed);
        for(const a of d.parking.spaces){
          if(a.vacating&&(a.hold||a.car))throw Error('space reused during reverse');
        }
        const inside=new Map();
        for(const c of d.cars){
          const t=c.r.arrive?.port;
          const exit=c.r.outbound;
          if(exit&&c.born===i&&heads.has(exit.port)&&heads.get(exit.port)!==c.id)passed++;
          for(const q of d.cars)if(q.id<c.id&&sim.overlaps(c.body,q.body,.001))throw Error('contact');
          if(c.s>=c.r.parkIn&&d.cars.some(q=>q.r.outbound&&q.s<q.r.parkOut&&q.v>.3&&c.v>.3))dual++;
          if(t?.lot&&c.s>=c.r.parkIn){
            inside.set(t,(inside.get(t)||0)+1);
            if(inside.get(t)>peak)peak=inside.get(t);
            active.add(c.id)
          }
          if(c.r.leave?.port.lot){
            out.add(c.id);
            // Include the time waiting in the stall, not just the visible queue.
            if(c.s>=c.r.parkOut&&!exited.has(c.id)){
              exited.add(c.id);exitTime+=d.clock-c.created
            }
          }
          if(c.reason==='Otopark girişi'&&!c.permit&&c.r.gates[c.idx])waits++;
        }
        if(!d.arrivals&&!d.queued&&!d.cars.length)break
      }
      if(out.size!==exited.size)throw Error('departure left in the aisle');
      if(d.parking.held||d.parking.spaces.some(a=>a.vacating||a.leaving))throw Error('leaked booking');
      sim.exit();
      return [active.size,out.size,peak,waits,d.failed,d.violations,d.done,d.total,d.queued,d.cars.length,passed,dual,d.clock,exitTime/out.size]
    }""",[seed,mode])
        print(seed,mode,result,flush=True)
        assert result[0]>0 and result[1]>0 and result[2]>1 and result[4:6]==['',0]
        assert result[6]==result[7] and not h.errors
        assert result[11]>0
        if seed==42:
            assert result[10]>0 and result[12]<10000 and result[13]<1800
