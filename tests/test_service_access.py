"""A narrow access can carry one car at a time, with real routes both ways."""
from harness import browser_session
from pathlib import Path

with browser_session(Path(__file__).stem) as h:
    h.setup("""
      const style={f:1,b:1,dir:0,lw:3.5,median:'none',s:false};
      road([[5,80],[100,80]],style);
      road([[100,80],[195,80]],style);
      road([[100,80],[100,64]],{...style,mark:'none',lw:1.59,service:true});
      make('building',[[98,63],[118,63],[118,52],[98,52]]);
      make('poi',[[25,85]]);
      make('poi',[[175,85]]);
    """)
    h.roundtrip()
    report = h.E("""()=>{
      sim.enter();
      const cfg=sim.regionSettings({automatic:false,seed:42,rate:1300,parkShare:100});
      const d=sim.newDistrict([],cfg),p=d.net.places.find(q=>q.house);
      const g=roads.find(g=>g.o.service);
      let both=0,visits=0;
      for(let i=0;i<3500;i++){
       if(i===2000)d.arrivals=false;
       sim.tickRegion(d);
       const on=d.cars.filter(c=>c.street?.g===g);
       if(on.length)visits++;
       if(new Set(on.map(c=>c.street.dir)).size>1)both++
      }
      return [p.road===g.o.id,p.options.length,d.net.origins.filter(q=>q.options.some(t=>t.target===p)).length,
              visits,both,d.failed,d.violations,d.done,d.cars.length,d.queued]
    }""")
    print(report)
    assert report[:3]==[True,2,2] and report[3]>0
    assert report[4:7]==[0,'',0] and report[7]>10 and report[8:]==[0,0]
    assert not h.errors

# Use a fresh project so generated road IDs and routes are reproducible.
with browser_session(Path(__file__).stem+'_lot') as h:
    # A single-track terminal leads to a two-way internal aisle. Cars
    # backing out of remote stalls must not reserve the public street.
    h.setup("""
      const style={f:1,b:1,dir:0,lw:3.5,median:'none',s:false};
      road([[5,80],[100,80]],style);
      road([[100,80],[195,80]],style);
      road([[100,80],[100,64]],{...style,mark:'none',lw:1.59,service:true});
      make('lot',[[88,8],[112,8],[112,64],[88,64]],{occupancy:40});
      for(const p of [[25,85],[175,85],[111,49],[92,25]])make('poi',[p]);
    """)
    h.roundtrip()
    # In aggressive mode the near-stall turn of an entering car crosses
    # a departure waiting just inside the gate. Neither may pin the other.
    for mode in ['normal','aggressive']:
        report=h.E("""driving=>{
          doc.simulation={rules:[],driving};sim.enter();
          const cfg=sim.regionSettings({automatic:false,seed:42,rate:900,parkShare:100,walkPark:60});
          const d=sim.newDistrict([],cfg),g=roads.find(g=>g.o.service);
          const dirs=new Set(),inside=new Set(),left=new Set();
          let both=0,overshoot=0,unused=0;
          for(let i=0;i<15000;i++){
            if(i===2200)d.arrivals=false;
            sim.tickRegion(d);
            if(d.failed)throw Error(d.failed);
            const on=d.cars.filter(c=>c.street?.g===g);
            if(new Set(on.map(c=>c.street.dir)).size>1)both++;
            for(const c of on)dirs.add(c.street.dir);
            for(const c of d.cars){
              if(c.r.inbound&&c.s>c.r.inbound.gate+4){
                inside.add(c.id);
                if(c.street?.g===g)overshoot++
              }
              if(c.r.outbound&&c.r.outbound.gate>30&&c.s<5){
                left.add(c.id);
                if(c.street?.g===g)unused++
              }
              for(const t of d.cars)if(t.id<c.id&&sim.overlaps(c.body,t.body,.001))throw Error('contact')
            }
            if(!d.arrivals&&!d.cars.length&&!d.queued)break
          }
          sim.exit();
          return [g.singleTrack,d.net.parking.ports[0]?.door.terminal,dirs.size,inside.size,left.size,both,overshoot,unused,d.violations,d.total,d.done,d.clock]
        }""",mode)
        print(mode,report,flush=True)
        assert report[:3]==[True,True,2] and min(report[3:5])>0
        assert report[5:9]==[0,0,0,0] and report[9]==report[10] and not h.errors
