from harness import browser_session, FIXTURES
import json
from pathlib import Path

with browser_session(Path(__file__).stem) as h:
 p = h.p
 E = h.E
 key = h.key
 point = h.point
 click = h.click
 tool = h.tool
 graph = h.graph
 setup = h.setup
 roundtrip = h.roundtrip
 take = h.take
 errors = h.errors
 setup("road([[10,70],[190,70]],{medCuts:[{at:.5,len:30}]})")
 tool('road')
 E('()=>{z=18;tx=v.clientWidth/2-100*z;ty=400-70*z;camera()}')
 for y in [-5.5,-2.5,2.5,5.5,6.3]:
  p.mouse.move(*point(100,70+y)); a=E("[laneGuide?.kind,laneGuide?.i,laneGuide?.d,laneGuide?.gap,cursor]")
  print('gap',y,a); assert a[:4]==['lane',int(abs(y)>4),1 if y>0 else -1,True]
 assert E("()=>{snapPoint([100,70],{},'road');return laneGuide.kind==='axis'}")
 E('()=>fit()')
 click(72,113);click(100,75.5);key('Enter')
 print('After docking',graph(),E('roads.map(g=>[g.o.pins,g.isle?.runs])'))
 assert E('roads.length===3&&roads.some(g=>g.o.pins?.some(pin=>pin?.d===1&&pin.i===1))')
 assert E('roads.filter(g=>g.isle).every(g=>g.isle.runs.length===1&&Math.abs(g.isle.runs[0][1]-g.isle.runs[0][0]-75)<.001)')
 setup("road([[100,15],[100,53]]);road([[100,96],[100,142]])")
 tool('road')
 E("Object.assign(defaults.road,{f:2,b:2,lw:3,mw:2,median:'grass',outline:true,level:0})")
 for y in [53,96]:
  p.mouse.move(*point(100.35,y+.15));assert E("laneGuide?.kind==='axis'"),E("laneGuide?.text")
  click(100.35,y+.15)
 key('Enter')
 print('end centres',graph(),E('roads.map(g=>g.o.p)'))
 assert E("roads.length===3&&jointTable.size===2&&roads[2].isle.ends.every(Boolean)&&roads[2].o.p.every(p=>p[0]===100)")
 setup("road([[15,70],[100,70]],{level:-1});road([[110,18],[110,136]],{level:-1})")
 tool('road')
 E("Object.assign(defaults.road,{f:2,b:2,lw:3,mw:2,median:'grass',outline:true,level:0})")
 assert E("()=>{snapPoint([110,48],{},'road');return !laneGuide}")
 click(100.2,70.2);click(180,70);key('Enter')
 print('portal',graph(),E("roads.map(g=>[g.isle.ends.map(t=>t?.peer.o.id),g.o.p])"))
 assert E("roads.length===3&&roads[0].isle.ends[1]?.peer===roads[2]&&!roads[1].isle.ends.some(Boolean)")
 roundtrip()
 assert E("roads[2].isle.ends[0]?.peer===roads[0]")
 E('()=>{roads[2].o.medCuts=[{at:0,len:20}];render()}')
 assert E('roads[2].isle.runs[0][0]===10&&roads[0].isle.runs[0][1]===75')
 assert not errors
 print('3 PASS')
 setup("""make('circle',[[100,75]],{w:42,ring:11});
 for(const a of [0,.5*Math.PI,Math.PI,1.5*Math.PI]){
   const off=d=>[100+d*Math.cos(a),75+d*Math.sin(a)];
   road([off(a===0?21:15.5),off(61)],{f:1,b:1,median:'none',outline:true})
 }""")
 tool('shapeEdit')
 E('()=>{z=9;tx=v.clientWidth/2-100*z;ty=385-75*z;camera()}')
 print('corners',E('cornerSet.map(c=>[c.q.map(x=>round(x)),c.key.da,c.key.db,round(armLength(c.armB)),round(c.limit),!!fitCorner(c,4)])'))
 take('before')
 assert E("cornerSet.length===8&&cornerSet.every(c=>c.b.ring&&Math.abs(dist(c.q,c.b.ring.c)-c.b.ring.outer)<1e-5)")
 for i in range(8):
  pt=E("i=>cornerSet[i].q",i)
  click(*pt)
  assert E("i=>!!cornerSet[i].record?.reachA",i)
 key('Escape')
 take('after')
 assert E("doc.corners.length===8")
 roundtrip()
 assert E("cornerSet.length===8&&cornerSet.every(c=>c.record?.reachB)")
 E('sim.enter()')
 print('sim',E("sim.nodes.map(j=>[j.type,j.arms.length,j.moves.filter(sim.allowed).length])"))
 assert E("sim.nodes.some(j=>j.type==='round'&&j.arms.length===4&&j.moves.filter(sim.allowed).length===12)")
 E("sim.exit()")
 assert not errors
 print('4 PASS')
