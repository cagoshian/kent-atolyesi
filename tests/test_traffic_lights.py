from harness import browser_session, FIXTURES
import json
from pathlib import Path

with browser_session(Path(__file__).stem) as h:
 p = h.p
 E = h.E
 act = h.act
 snap = h.snap
 sa = h.sa
 errors = h.errors
 E("()=>{loadDoc(parseDoc(clone(LANES_DEMO)));sim.enter()}")
 p.locator('#fxLights').check()
 print('enabled',E("sim.fleet.lights.map(a=>a.label)"),flush=True)
 snap('signal')
 sa('preset',2)
 assert E('sim.fleet.lights.length===3')
 E("()=>{sim.exit();loadDoc(parseDoc(JSON.parse(JSON.stringify(doc))));sim.enter()}")
 assert p.locator('#fxLights').is_checked()
 for fast in [False, True]:
  if fast:sa('driveMode',1)
  q=E("""()=>{const f=sim.fleet,seen=new Set(),fail=[];let prev=0;
    for(let i=0;i<1300;i++){sim.tickFlow(f);for(const c of f.cars)if(c.granted===f.clock&&c.permit){
     let k=Math.floor(f.clock/170)%f.lights.length;seen.add(c.r.a.arm.label);
     if(f.clock%170>=150||c.r.a.arm!==f.lights[k])fail.push([c.id,i])}}
    return [f.failed,fail.length,f.done,[...seen]]}""")
  print(fast,q,flush=True);assert not q[0] and not q[1] and len(q[3])==3
 sa('step');sa("city")
 print(E("sim.district.net.lightPlans.length"))
 q=E("""()=>{let d=sim.district,fail=0,seen=new Set(),red=0;for(let i=0;i<1800;i++){
   sim.tickRegion(d);for(const c of d.cars){
    if(c.reason==='Kırmızı ışık')red++;
    const g=c.r.gates[c.idx],t=d.clock-1;
    if(c.permit&&g&&c.granted===t&&g.e.lights){seen.add(g.e.move.a.arm.label);if(t%170>=150||g.e.move.a.arm!==g.e.lights[Math.floor(t/170)%g.e.lights.length])fail++}
   }
  }return [d.failed,fail,d.done,[...seen],red]}""")
 print("city",q,flush=True)
 assert not q[0] and not q[1] and q[2]>0 and q[4]>0
 sa('step')
 act("sim");act("sim")
 p.locator('#fxLights').uncheck()
 assert E('!sim.fleet.lights && sim.fleet.lines.some(q=>q.control==="stop")')
 print('off',errors)
 assert not errors
