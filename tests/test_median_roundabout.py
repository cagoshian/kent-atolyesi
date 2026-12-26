from harness import browser_session, FIXTURES
import json
from pathlib import Path

with browser_session(Path(__file__).stem) as h:
 p = h.p
 E = h.E
 key = h.key
 point = h.point
 click = h.click
 drag = h.drag
 tool = h.tool
 setting = h.setting
 fresh = h.fresh
 errors = h.errors
 fresh()
 tool('circle');setting('w',40);setting('ring',8);click(100,72)
 print(E("doc.items.map(o=>[o.k,o.p,o.w,o.ring])"))
 tool('road')
 E('doc.snap=true')
 for a in [14,15.8,16,18.8,20,0]:
  print(a,E("""a=>{const c=doc.items[0].p[0],p=along(c,[1,0],a),q=snapPoint(p,{},'road');return [dist(c,q),laneGuide?.text]}""",a))
 assert E("""()=>{const p=[115.8,72]; const alt=snapPoint(p,{altKey:true},'road'); const saved=defaults.road.level;defaults.road.level=1;const high=snapPoint(p,{},'road');defaults.road.level=saved;return dist(alt,p)<.001&&dist(high,p)<.001}""")
 for pairPts in [[(25,72),(84,72)],[(116,72),(175,72)],[(100,15),(100,56)]]:
  tool('road')
  click(*pairPts[0]);p.mouse.move(*point(*pairPts[1]))
  if pairPts[1]!=(175,72):assert E("laneGuide?.lane"),E("[laneGuide?.text,tool,pts,cursor]")
  click(*pairPts[1]);key('Enter')
 print(E("roads.map(g=>g.o.p.map(p=>dist(doc.items[0].p[0],p)))"))
 assert E("roads.length===3&&roads.every(g=>g.o.p.some(p=>Math.abs(dist(doc.items[0].p[0],p)-16)<.001))")
 E("sim.enter()")
 print(E("sim.nodes.map(j=>[j.type,j.arms.length,j.moves.filter(sim.allowed).length])"))
 assert E("sim.nodes.some(j=>j.type==='round'&&j.arms.length===3&&j.moves.some(sim.allowed))")
 E('sim.exit()')
 fresh()
 tool("road");click(10,60);click(187,60);key("Enter")
 tool("median")
 for q in [(50,45),(85,45),(85,75),(50,75)]:click(*q)
 p.mouse.move(*point(50.2,45.2))
 print(E("[pts,cursor,snapped]"))
 click(50.2,45.2)
 print(E("sel()"))
 assert E("sel().filled&&sel().p.length===4&&pick([70,60]).id===sel().id")
 assert E("islandArt('loose').includes('fill=\"#8bc77e\"')")
 drag((85,45),(90,40))
 assert E('sel().filled&&sel().p[1][0]>89')
 key('Control+z')
 E("()=>selectId(doc.items.at(-1).id)")
 setting("kind","concrete");setting("radius",1.25)
 E("()=>loadDoc(parseDoc(JSON.parse(JSON.stringify(doc))))")
 print(E("doc.items.at(-1)"))
 assert E("doc.items.at(-1).filled&&doc.items.at(-1).radius===1.25")
 assert E("pick([68,60])?.filled")
 E("sim.enter()")
 assert E("()=>{const net=sim.regionNetwork([],sim.regionSettings());return !net.clear([70,60],[1,0],0)&&net.clear([20,60],[1,0],0)}")
 E("sim.exit()")
 tool('median');click(130,100);click(150,120);click(185,101);key("Enter")
 assert E("sel().k==='median'&&!sel().filled&&!!geoms.get(sel().id).isle")
 tool('median')
 for q in [(14,92),(65,130),(16,130),(60,100),(14,92)]:click(*q)
 assert E("tool==='median'&&pts.length===4")
 assert not errors,errors
 print("PASS")
