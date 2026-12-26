"""A POI between two coupled junctions must wait for through traffic."""
from pathlib import Path
from harness import browser_session

with browser_session(Path(__file__).stem) as h:
    h.setup("""
      const style={f:1,b:1,lw:3.5,dir:0,median:'none',s:false};
      road([[5,75],[82,75]],style);
      road([[82,75],[98,75]],style);
      road([[98,75],[195,75]],style);
      road([[82,75],[82,135]],style);
      road([[98,75],[98,15]],style);
      for(const p of [[18,75],[90,76],[183,75],[82,124],[98,21]])make('poi',[p]);
    """)
    result=h.E("""()=>{
      doc.simulation={rules:[],driving:'aggressive'};
      sim.enter();
      const d=sim.newDistrict([],sim.regionSettings({automatic:false,rate:1700,seed:42,parkShare:100}));
      let through=0,spawn=0;
      for(let i=0;i<11500;i++){
        if(i===2700)d.arrivals=false;
        const busy=new Set();
        for(const c of d.cars)if(c.permit){
          const gates=c.r.gates,g=gates[c.idx];
          if(g)for(let k=c.idx+1;k<=g.last;k++)busy.add(gates[k].e.a)
        }
        if(busy.size)through++;
        sim.tickRegion(d);
        for(const c of d.cars)if(c.born===i&&c.r.gates[0]?.line<5.7){
          spawn++;
          if(busy.has(c.r.gates[0].e.a))throw Error('spawned inside reserved path')
        }
        if(!d.arrivals&&!d.cars.length&&!d.queued)break
      }
      return [through,spawn,d.total,d.done,d.failed,d.violations]
    }""")
    print(result)
    assert min(result[:2])>0 and result[2]==result[3]>0
    assert result[4:]==['',0] and not h.errors
