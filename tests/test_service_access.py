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
