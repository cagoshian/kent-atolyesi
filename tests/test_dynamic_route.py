"""A legal detour from the next fork, without changing an existing grant."""
from harness import APP, browser_session


with browser_session('dynamic_route') as h:
    source=APP.read_text(encoding='utf-8').replace('return {neighbourhoodDemo,',
        'return {itinerary,divertTraffic,neighbourhoodDemo,')
    h.p.route('**/detour.html',lambda r:r.fulfill(body=source,content_type='text/html'))
    h.p.goto('http://localhost/detour.html',timeout=60000)
    h.setup("""
      const lane={dir:1,f:1,b:1,lw:3.5,median:'none',s:false};
      const p=[[4,100],[42,100],[100,100],[158,100],[196,100]];
      for(let i=1;i<p.length;i++)road([p[i-1],p[i]],lane);
      road([p[1],[42,65],[51,55],[145,55],[158,66],p[3]],{...lane,s:true});
      road([[100,14],p[2]],lane);
      for(const [name,x] of [['A',12],['B',188]])make('poi',[[x,100]],{name});
    """)
    h.roundtrip()
    result=h.E("""()=>{
      function ok(value,msg){if(!value)throw Error(msg)}
      doc.simulation={driving:'normal',rules:[]};
      sim.enter();
      const d=sim.newDistrict([],sim.regionSettings({automatic:false,rate:400,parkShare:0}));
      const start=d.net.origins.find(o=>o.name==='A');
      const trip=start.options.find(t=>t.target.name==='B');
      const r=sim.itinerary(d.net,start,trip),[g,h]=r.gates;
      ok(g&&h&&g.e.a.out.length>1,'expected controlled fork and crossing');
      const c={r,id:1,idx:0,still:0,s:g.line-2,permit:false,v:0,brakeRate:3,stopped:0};
      c.body=sim.bodyAt(r,c.s);
      d.cars=[c];d.clock=200;d.flow={delay:new Map([[h.e.a,80]])};
      c.permit=true;sim.divertTraffic(d);ok(c.r===r,'granted movement');
      c.permit=false;c.bus={};sim.divertTraffic(d);ok(c.r===r,'scheduled bus');
      c.bus=null;c.v=10;sim.divertTraffic(d);ok(c.r===r,'cannot brake');
      c.v=0;sim.divertTraffic(d);
      const alt=c.r;
      ok(alt!==r&&d.stats.diverted===1,'new route');
      ok(alt.target===r.target&&alt.origin===r.origin&&alt.gates[0].e.a===g.e.a,'same trip');
      ok(!alt.gates.some(t=>t.e.a===h.e.a)&&r.gates[1]===h,'clear path and immutable original');
      ok(alt.sections.every(t=>t.e.a.out.includes(t.e)),'directed edges');
      const b=sim.bodyAt(alt,c.s);
      ok(Math.hypot(b.x-c.body.x,b.y-c.body.y)<.01,'station mismatch');
      d.flow.delay=new Map([[alt.gates[1].e.a,80]]);d.clock+=10;
      sim.divertTraffic(d);ok(c.r===alt,'review cooldown');
      return [r.gates.length,alt.gates.length]
    }""")
    print(result)
    assert not h.errors, h.errors
