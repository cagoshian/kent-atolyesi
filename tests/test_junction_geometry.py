"""Surface visibility, two independent carriageways and bounded internal turns."""
from pathlib import Path
from harness import browser_session

with browser_session(Path(__file__).stem) as h:
    E = h.E
    # Reproduce a saved road fillet before inserting a roundabout above it.
    h.setup("""
    road([[18,75],[183,75]]);
    road([[100,12],[100,140]]);
    """)
    h.tool('shapeEdit')
    assert E("cornerSet.length") == 4
    E("""()=>{
      doc.corners.push(newCornerRecord(cornerSet[0]));
      doc.items.push(item('circle',[[100,75]],{...clone(templates.circle),w:48,ring:12}));
      render()
    }""")
    for _ in range(2):
        assert E("cornerSet.length===8&&cornerSet.every(c=>c.b.ring&&!c.record)")
        assert E("doc.corners.length===1")
        h.roundtrip()
        h.tool('shapeEdit')
    E("()=>{doc.corners.push(newCornerRecord(cornerSet[2]));render()}")
    h.roundtrip()
    h.tool('shapeEdit')
    assert E("cornerSet.length===8&&cornerSet.filter(c=>c.record&&c.b.ring).length===1")
    E("()=>{doc.items.pop();render()}")
    assert E("cornerSet.length===4&&cornerSet.some(c=>c.record===doc.corners[0])")
    E("""()=>{
      const [x,y]=cornerSet[0].q;
      const ps=[[x-3,y-3],[x+3,y-3],[x+3,y+3],[x-3,y+3]];
      doc.items.push(item('apron',ps,{...clone(templates.apron),kind:'asphalt',level:1}));render()
    }""")
    assert E("cornerSet.length===4")
    E("()=>{doc.items.at(-1).level=0;render()}")
    assert E("cornerSet.length===3&&cornerSet.every(c=>!c.record)")

    # Edges at y=72 and y=76, despite different road widths and point order.
    h.setup("""
    road([[24,79],[170,79]],{dir:1});
    road([[170,70],[24,70]],{dir:1,lw:2});
    """)
    h.tool('median')
    assert E("()=>{z=10;return dist(snapPoint([50,74.6],{},'median'),[50,74])<1e-6&&laneGuide.kind==='medianGap'}")
    assert E("()=>dist(snapPoint([23.7,74.2],{},'median'),[24,74])<1e-6")
    assert E("()=>dist(snapPoint([50,74.6],{altKey:true},'median'),[50,74.6])<1e-6&&!snapped")
    E("()=>{fit()}")
    h.click(40,74.25)
    h.click(154,73.75)
    h.key('Enter')
    assert E("sel().k==='median'&&sel().p.every(p=>Math.abs(p[1]-74)<.001)")
    h.roundtrip()
    assert E("doc.items[2].p.every(p=>Math.abs(p[1]-74)<.001)&&roadLinks.length===0")
    E("()=>{doc.items.pop();doc.items[1].level=1;render()}")
    assert E("medianSnap([54,74])===null")
    E("()=>{doc.items[1].level=0;doc.items[1].dir=-1;render()}")
    assert E("medianSnap([54,74])===null")
    h.setup("""
    road([[24,79],[170,79]],{dir:1,edgeNodes:[{side:-1,at:.5,off:1,span:12,smooth:true}]});
    road([[24,70],[170,70]],{dir:-1,lw:2});
    """)
    assert E("dist(medianSnap([97,73.5]).p,[97,73.5])<.03")

    # A stale pin binds the two separate ends. Splitting must leave the
    # other face intact, and the guard must still reject real branches.
    h.setup("""
    const shared={dual:500,pins:[{n:501},null]};
    road([[100,71],[25,71]],{...shared,dir:1});
    road([[100,79],[25,79]],{...shared,dir:-1});
    road([[100,79],[165,79]],{dir:1,pins:[{n:501},null]});
    road([[100,13],[100,71]],{dir:1,f:1,pins:[null,{n:501}]});
    """)
    h.roundtrip()
    assert E("jointTable.size===2&&roadLinks.length===2")
    assert E("""()=>{
      const plan=planRoadJoin(joinOptions(roads[1].o)[0]);
      if(plan.error)return false;
      writeRoadJoin(doc,plan);render();
      return roads.length===3&&jointTable.size===1&&roadLinks.length===1
    }""")
    h.roundtrip()
    assert E("roads.length===3&&roadLinks.length===1")
    h.setup("""
    road([[15,75],[90,75]],{pins:[null,{n:702}]});
    road([[90,75],[177,75]],{pins:[{n:702},null]});
    road([[90,75],[90,140]],{pins:[{n:702},null]});
    """)
    assert E("planRoadJoin(joinOptions(roads[0].o)[0]).error.includes('başka bir yol')")

    h.setup("""
    const a={n:750},b={n:751};
    road([[180,71],[101,71]],{dir:1,dual:752,pins:[null,a]});
    road([[101,71],[100,71]],{dir:1,dual:752,pins:[a,a]});
    road([[100,71],[10,71]],{dir:1,dual:752,pins:[a,null]});
    road([[180,79],[101,79]],{dir:-1,dual:752,pins:[null,b]});
    road([[101,79],[100,79]],{dir:-1,dual:752,pins:[b,b]});
    road([[100,79],[10,79]],{dir:-1,dual:752,pins:[b,null]});
    road([[100,71],[100,12]],{dir:1,f:1,pins:[a,null]});
    road([[100,79],[100,144]],{f:1,b:1,median:'none',pins:[b,null]});
    """)
    E("sim.compile()")
    assert E("sim.nodes.length===2")
    E("""()=>{
      doc.items.push(item('road',[[100,71],[100,79]],{...clone(templates.road),f:1,b:1,dir:0,lw:4,median:'none',pins:[{n:750},{n:751}]}));
      render();sim.compile()
    }""")
    assert E("sim.nodes.length===1&&sim.nodes[0].ins.length===5&&sim.nodes[0].outs.length===6")
    assert E("roads[1].interiorOnly&&roads[4].interiorOnly&&roads[8].interiorOnly")
    assert E("sim.nodes[0].moves.filter(x=>x.turn==='uturn'&&sim.allowed(x)).length===2")
    assert E("""()=>{
      const net=sim.regionNetwork([],sim.regionSettings({}));
      return !net.edges.some(e=>e.road?.interiorOnly)&&net.edges.some(e=>e.move?.a.g===roads[7]&&e.move.b.g===roads[6])
    }""")
    E("()=>{roads[8].o.dir=1;render();sim.compile()}")
    assert E("!sim.nodes[0].moves.some(x=>x.a.g===roads[7]&&x.b.g===roads[6]&&sim.allowed(x))")
    # Keep the curved approaches when crossing a median offset from the
    # first junction. Closing only the break must prevent this movement.
    h.setup("""
    doc.scale=0;const n={n:800},m={n:801};
    road([[100,15],[100,73]],{pins:[null,n],lw:2.2,mw:1});
    road([[100,73],[100,77]],{pins:[n,m],lw:2.2,mw:1});
    road([[100,77],[100,142]],{pins:[m,null],lw:2.2,mw:1,medCuts:[{at:0,len:4.2}]});
    const branch={dir:1,f:1,lw:2,s:true,median:'none'};
    road([[96.2,73],[93,76],[92.5,80],[92,100],[85,110]],{...branch,pins:[n,null]});
    road([[107,104],[110,90],[110,81],[109,78],[107,77],[103.8,77]],{...branch,pins:[null,m]});
    """)
    E("sim.compile()")
    turn = "sim.nodes[0].moves.find(x=>x.a.g===roads[4]&&x.b.g===roads[3])"
    assert E(f"sim.allowed({turn})")
    assert E("sim.regionNetwork([],sim.regionSettings({})).edges.some(e=>e.move?.a.g===roads[4]&&e.move.b.g===roads[3])")
    E("()=>{roads[2].o.medCuts=[];render();sim.compile()}")
    assert E(f"!sim.allowed({turn})&&{turn}.bad.kind==='median'")
    assert not h.errors
