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
    result=h.E("""()=>{
      sim.enter();
      const cfg=sim.regionSettings({seed:42,rate:1500,automatic:false,walkPark:38,parkShare:100});
      const d=sim.newDistrict([],cfg);
      const active=new Set(),out=new Set();
      let peak=0,waits=0;
      for(let i=0;i<24000;i++){
        if(i===3000)d.arrivals=false;
        sim.tickRegion(d);
        const inside=new Map();
        for(const c of d.cars){
          const t=c.r.arrive?.port;
          if(t?.lot&&c.s>=c.r.parkIn){
            inside.set(t,(inside.get(t)||0)+1);
            if(inside.get(t)>peak)peak=inside.get(t);
            active.add(c.id)
          }
          if(c.r.leave?.port.lot)out.add(c.id);
          if(c.reason==='Otopark girişi'&&!c.permit&&c.r.gates[c.idx])waits++;
        }
        if(!d.arrivals&&!d.queued&&!d.cars.length)break
      }
      return [active.size,out.size,peak,waits,d.failed,d.violations,d.done,d.total,d.queued,d.cars.length]
    }""")
    print(result)
    assert result[0]>0 and result[1]>0 and result[2]>1 and result[4:6]==['',0]
    assert result[6]==result[7] and not h.errors
