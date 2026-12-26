from harness import browser_session, FIXTURES
import json
from pathlib import Path

with browser_session(Path(__file__).stem) as h:
 E = h.E
 tool = h.tool
 errors = h.errors
 E('d=>loadDoc(parseDoc(d))',json.loads((FIXTURES/'legacy-city.json').read_text()))
 tool('shapeEdit')
 before=E("doc.corners")
 assert len(before)==21
 for _ in range(2):
  assert E("doc.corners")==before
  assert E("cornerSet.filter(c=>c.record).length")==16
  hidden=E("doc.corners.filter(r=>!cornerSet.some(c=>c.record===r)).map(r=>[r.a,r.b])")
  assert sorted(hidden)==[[2,361],[7,364],[113,117],[115,123],[118,122]]
  assert E("cornerSet.every(c=>c.b.ring||c.a.o.level||[...ringWays.values()].every(r=>dist(c.q,r.c)>=r.outer))")
  h.roundtrip()
  tool('shapeEdit')
 E('sim.enter()')
 assert sorted(E("sim.nodes.filter(j=>j.ring).map(j=>[j.ring.id,j.arms.length,j.moves.length,j.moves.filter(sim.allowed).length])"))==[[51,2,4,2],[111,8,16,16],[114,5,33,10]]
 print('Legacy project: 21 corner records and 3 roundabouts preserved')
 assert not errors
