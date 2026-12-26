from harness import browser_session, FIXTURES
import json
from pathlib import Path

with browser_session(Path(__file__).stem) as h:
 E = h.E
 tool = h.tool
 errors = h.errors
 E('d=>loadDoc(parseDoc(d))',json.loads((FIXTURES/'legacy-city.json').read_text()))
 tool('shapeEdit')
 assert E('doc.corners.length===21&&cornerSet.filter(c=>c.record).length===21')
 E('sim.enter()')
 assert sorted(E("sim.nodes.filter(j=>j.ring).map(j=>[j.ring.id,j.arms.length,j.moves.length,j.moves.filter(sim.allowed).length])"))==[[51,2,4,2],[111,8,16,16],[114,5,33,10]]
 print('Legacy project: 21 corner records and 3 roundabouts preserved')
 assert not errors
