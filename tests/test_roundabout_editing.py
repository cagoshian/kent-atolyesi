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
 graph = h.graph
 setup = h.setup
 roundtrip = h.roundtrip
 take = h.take
 errors = h.errors
 setup("""make("circle",[[100,75]],{w:46,ring:13});
 const set=[
 [[9,106],[83,81]],[[117,69],[187,40]],
 [[75,8],[94,58]],[[107,91.6],[130,149]]];
 for(const [i,ps] of set.entries())road(ps,{outline:true,edgeNodes:i===0?[{side:1,at:.85,off:1.2,smooth:true,span:12}]:[]});
 road([[10,75],[189,75]],{level:-1})""")
 tool('shapeEdit')
 E('()=>{z=9;tx=v.clientWidth/2-100*z;ty=385-75*z;camera()}')
 take('mixed')
 print('mixed',E('cornerSet.map(c=>[c.key.a,c.key.b,c.q.map(x=>round(x))])'))
 assert E('cornerSet.length===8&&cornerSet.every(c=>c.b.ring&&c.a.o.level===0)')
 E('()=>{for (let c of cornerSet)doc.corners.push(newCornerRecord(c));render()}')
 key('Escape')
 take('mixedR')
 setup('make("circle",[[100,75]],{w:40,ring:10});')
 for pair0 in [[[35,75],[85.1,75]],[[115,75],[183,75]],[[100,15],[100,55]]]:
  tool("road")
  click(*pair0[0]);click(*pair0[1]);key('Enter')
 print('circle snaps',E("roads.map(g=>[g.o.pins,g.o.p])"))
 assert E("roads.every(g=>g.o.pins.some(p=>p?.circle===doc.items[0].id))")
 roundtrip()
 E("()=>{selectId(doc.items[0].id)}")
 setting("w",46)
 print('resize', E('roads.map(g=>g.o.p)'))
 assert E('Math.abs(roads[0].o.p[1][0]-82)<.01&&Math.abs(roads[2].o.p[1][1]-52)<.01')
 p.keyboard.down('Alt')
 drag((100,75),(107,78));p.keyboard.up('Alt')
 print('move',E('doc.items.map(o=>o.p)'))
 assert E('Math.abs(roads[0].o.p[1][0]-89)<.01&&Math.abs(roads[2].o.p[1][1]-55)<.01')
 key('Control+z')
 assert E('Math.abs(roads[0].o.p[1][0]-82)<.01')
 E("()=>selectId(roads[0].o.id)")
 drag((82,75),(64,84))
 print('detach',E('roads[0].o.p'))
 assert E("!roads[0].o.pins?.[1]?.circle&&Math.abs(roads[0].o.p[1][0]-64)<.01")
 setup("""make('circle',[[100,75]],{w:42,ring:11});
 road([[100,7],[100,140]],{f:1,b:1,outline:false,median:'none'});
 road([[10,75],[188,75]],{f:1,b:1,outline:false,median:'none'});""")
 tool('shapeEdit')
 print('through',E('[cornerSet.length,cornerSet.map(c=>[c.key.a,c.key.b])]'))
 assert E('cornerSet.length===8&&cornerSet.every(c=>c.b.ring)')
 tool('apron')
 pt=E("cornerSet[1].q")
 click(*pt);click(135,98);click(125,104);key('Enter')
 assert E("sel().ties[0].peer===doc.items[0].id")
 roundtrip()
 assert E("dist(doc.items.at(-1).p[0],cornerSet[1].q)<.001")
 tool('road')
 E('()=>{snapPoint([100,59.5],{}, "road")}')
 assert E("laneGuide?.kind==='ring'&&laneGuide.lane")
 setup('doc.items.push(...forkCarriageways(doc.items.pop()||item("road",[[20,75],[95,75]],div)))')
 tool('road')
 E('()=>{Object.assign(defaults.road,{f:2,b:2,median:"grass",mw:2});splitDirections=true}')
 p.mouse.move(*point(95,75))
 print("paired",E('laneGuide?.text'))
 assert E("laneGuide?.kind==='axis'")
 click(95,75);click(179,94);key('Enter')
 print('split continuation',graph())
 assert E("roads.length===4&&jointTable.size===2")
 assert not errors
 print('extra PASS')
 setup("""make('circle',[[100,75]],{w:48,ring:12})""")
 tool('road')
 E('()=>{Object.assign(defaults.road,{f:2,b:2,median:"grass",mw:2});splitDirections=true}')
 click(25,75);click(82,75);key('Enter')
 assert E("doc.items.slice(1).every(g=>g.pins?.[1]?.circle===doc.items[0].id)")
 roundtrip()
 assert E("doc.items.slice(1).every(g=>g.pins?.[1]?.circle===doc.items[0].id)")
 tool('shapeEdit')
 print('paired roundabout',E("cornerSet.map(c=>c.q)"))
 assert E("cornerSet.filter(c=>c.b.ring).length===4")
 setup("""road([[15,80],[92,80],[134,128]],{medCuts:[{at:.57,len:45}],s:true})""")
 tool('road')
 print('curve',E("""()=>{z=44;const g=roads[0],out=[];for(const d of [1,-1])for(const i of [0,1]){
  const t=g.L*.55,p=at(g,t,laneMid(g,d,i,t)),q=snapPoint(p,{},'road');
  out.push([laneGuide?.i,laneGuide?.d,dist(q,p)])}return out}"""))
 assert E('laneGuide.gap&&laneGuide.kind==="lane"')
 print('curves PASS')
