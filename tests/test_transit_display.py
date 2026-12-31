"""Map styling must not change road anchors, route paths or actual bus runs."""
from harness import browser_session

with browser_session('transit_display') as h:
    p = h.p
    h.E("""()=>{
      loadDoc(parseDoc(clone(OPS_DEMO)));
      window.stopsInPlan=()=>doc.items.filter(o=>o.k==='busStop');
      window.busInPlan=()=>doc.items.find(o=>o.k==='bus');
      window.geometryOfRoute=()=>JSON.stringify([stopsInPlan().map(o=>[o.p,o.rid,o.at,o.w]),
        lineRoutes.get(busInPlan().id).path]);
      window.styleState=()=>{
        const layers=new Map(drawingLayers());
        return [!!layers.get('Otobüs hatları'),!!layers.get('Otobüs durakları'),
          !!layers.get('Raylı sistem'),rideBoxes.some(b=>b.id===busInPlan().id)]
      };
    }""")
    geometry = h.E('geometryOfRoute()')
    hidden, shown = [False, True, True, False], [True]*4
    assert h.E('styleState()') == hidden
    assert h.E('!visible.includes(busInPlan()) && geoms.has(busInPlan().id)')
    h.E('()=>selectId(0)')
    toggle = p.locator('[data-prop="doc.showBusLines"]')
    toggle.click()
    assert h.E('styleState()') == shown
    assert h.E('parseDoc(JSON.parse(JSON.stringify(doc))).showBusLines')
    h.E('()=>undo()')
    assert h.E('styleState()') == hidden
    h.E('()=>undo(true)')
    assert h.E('styleState()') == shown
    h.E("()=>setTool('lines')")
    toggle.click()
    assert h.E('styleState()') == hidden

    def resize(prop, value):
        field = p.locator('[data-prop="'+prop+'"]')
        field.fill(str(value))
        field.blur()

    resize('doc.busStopPct', 60)
    assert h.E('stopsInPlan().every(o=>stopScale(o)===.6)')
    h.E('()=>selectId(stopsInPlan()[0].id)')
    resize('iconPct', 35)
    assert h.E('stopsInPlan().map(stopScale)') == [.35,.6,.6]
    assert h.E('geometryOfRoute()') == geometry
    h.E('()=>loadDoc(parseDoc(JSON.parse(JSON.stringify(doc))))')
    assert h.E('stopsInPlan().map(stopScale)') == [.35,.6,.6]
    assert h.E('geometryOfRoute()') == geometry
    h.E('()=>selectId(stopsInPlan()[0].id)')
    p.locator('[data-key="iconPct"]').click()
    assert h.E('stopsInPlan().every(o=>stopScale(o)===.6)')
    assert h.E("""()=>{
      const stop=stopsInPlan()[0];
      updateProp('iconPct',45);
      const moved=proposeStop(stop.p[0],stop);
      openService(busInPlan().id);rerouteBus();
      return stopScale(moved.o)===.45 && !!transitPreview().h && !doc.showBusLines
    }""")
    visits = h.E("""()=>{
      selectId(0);sim.enter();
      const d=sim.newDistrict([],sim.regionSettings({rate:180,seed:95}));
      for(let i=0;i<3000&&!d.ops.visits;i++)sim.tickRegion(d);
      if(d.failed)throw Error(d.failed);
      return d.ops.visits
    }""")
    assert visits and not h.errors, (visits,h.errors)
