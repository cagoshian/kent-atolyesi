"""High demand on the four-arm neighbourhood crossing without parked cars."""
from pathlib import Path
from harness import browser_session

with browser_session(Path(__file__).stem) as h:
    result=h.E("""()=>{
      const city=sim.neighbourhoodDemo();
      for(const road of city.items)if(road.k==='road')road.curbPark='none';
      city.simulation.driving='aggressive';loadDoc(city);sim.enter();
      const d=sim.newDistrict([],sim.regionSettings({...doc.simulation.region,seed:1,rate:3600,parkShare:25}));
      let passed=0,active=0;
      for(let i=0;i<18000;i++){
        if(i===9000)d.arrivals=false;
        sim.tickRegion(d);
        if(d.failed)throw Error(d.failed);
        for(const c of d.cars){
          const g=c.r.gates[c.idx];
          if(g?.e.move.j.arms.length===4&&c.permit&&c.s>=g.enter)passed++;
          if(c.dynLine!=null){
            if(c.permit||c.s>c.dynLine+.001||!g.refuges.includes(c.dynLine)||g.linkedFrom)
              throw Error('invalid partial reservation');
            if(c.s>g.line+.05)active++
          }
          for(const t of c.near||d.cars)
            if(c.id<t.id&&sim.overlaps(c.body,t.body,.001))throw Error('contact '+c.id+' / '+t.id)
        }
        if(!d.arrivals&&!d.cars.length&&!d.queued)break
      }
      return [passed,active,d.total,d.done,d.queued,d.cars.length,d.violations,d.stats.stalled]
    }""")
    print(result)
    assert result[0]>0 and result[2]==result[3]==908
    assert result[4:]==[0,0,0,0] and not h.errors
