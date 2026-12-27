"""Split terminal entry and exit beside an existing signalised junction."""
from pathlib import Path
from harness import browser_session
with browser_session(Path(__file__).stem) as h:
 h.setup("""
 const style={f:1,b:1,lw:4,dir:0,median:'none',s:false};
 road([[10,60],[80,60]],style);road([[80,60],[93,60]],style);road([[93,60],[106,60]],style);road([[106,60],[191,60]],style);
 road([[80,12],[80,60]],style);road([[80,60],[80,145]],style);
 road([[93,62],[93,67]],{...style,dir:1,service:true});
 road([[106,67],[106,62]],{...style,dir:1,service:true});
 make('lot',[[89,67],[111,67],[111,92],[89,92]],{occupancy:50});
 for(const p of [[20,59],[80,18],[80,123],[185,60],[101,73],[108,90]])make('poi',[p]);
 """)
 h.roundtrip()
 h.E("""()=>{
   sim.enter();
   const j=sim.nodes[0],cfg=sim.presetFlow(j);
   // Four original arms. The side road is new and a split replaced
   // the old outgoing arm. Three original anchors still agree.
   cfg.arms=cfg.arms.filter(t=>!geoms.get(t.id).o.service);
   cfg.arms.find(t=>geoms.get(t.id).o.p[0][0]===93).id=roads[1].o.id;
   cfg.entries=[];cfg.lights=true;
   sim.exit();doc.simulation={rules:[],flows:[cfg]}
 }""")
 h.roundtrip()
 for lights in [True,False]:
  result=h.E("""lights=>{
    if(!lights)doc.simulation.flows=[];
    sim.enter();
    const d=sim.newDistrict([],sim.regionSettings({automatic:false,rate:900,seed:42,parkShare:100}));
    const ports=d.net.parking.ports.map(t=>[t.door.terminal,t.entry.entries.length,t.exit.entries.length]);
    let simultaneous=0,staged=0;
    for(let i=0;i<15000;i++){
     if(i===3000)d.arrivals=false;
     sim.tickRegion(d);
     for(const c of d.cars){
      const g=c.r.gates[c.idx];
      if(g?.stage){
       const prev=c.r.gates[c.idx-1];
       if(!prev||g.linkedFrom||g.line-prev.leave<c.r.len/2+1.45||g.mustStop||g.e.lights)
        throw Error('unsafe stage');
       for(const [q,z] of g.e.zones)if(q.a!==g.e.a&&g.line>=g.enter+z.from)
        throw Error('holding across conflict');
       if(!c.permit&&c.still)staged++
      }
      for(const t of d.cars)if(t.id<c.id&&sim.overlaps(c.body,t.body,.001))throw Error('contact')
     }
     const inside=d.cars.filter(c=>c.s>=c.r.parkIn);
     if(inside.length>1){
      simultaneous++;
      for(const a of inside)for(const b of inside){
       if(a!==b&&sim.overlaps(a.body,b.body,.06))throw Error('aisle contact')
      }
     }
     if(!d.arrivals&&!d.cars.length&&!d.queued)break
    }
    sim.exit();
    return [ports,d.net.lightPlans.length,d.total,d.done,d.failed,d.violations,d.parking.left,d.parking.parked,simultaneous,staged]
  }""",lights)
  print(result,flush=True)
  assert result[0]==[[True,1,0],[True,0,1]] and result[1]==int(lights)
  assert result[2]==result[3]>0 and result[4:6]==['',0] and min(result[6:8])>0
  if not lights:
   assert result[8]>0 and result[9]>0
 assert not h.errors
