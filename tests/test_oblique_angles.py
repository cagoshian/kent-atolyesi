from harness import browser_session, FIXTURES
import json
from pathlib import Path

with browser_session(Path(__file__).stem) as h:
 E = h.E
 click = h.click
 drag = h.drag
 tool = h.tool
 setup = h.setup
 roundtrip = h.roundtrip
 take = h.take
 errors = h.errors
 def build(rev=0,ang=17,half=3,offset=5.5,walk=0):
  setup("""const opts={lw:3,outline:true,walk:"""+str(walk)+""",line:true,arrows:false};
  const main=road([[10,75],[190,75]],{...opts,medCuts:[{at:.5,len:24}]});
  const bits=[];
  const rev="""+str(rev)+""",half="""+str(half)+""",theta="""+str(ang)+"""*Math.PI/180;
  for(const d of [-1,1]){
   const x=100+12*d,y=75+d*"""+str(offset)+""";
   const tip=[x,y],tail=along(tip,[-Math.cos(theta),d*Math.sin(theta)],69);
   const flip=!!(rev^(d>0)),o=road(flip?[tail,tip]:[tip,tail],{...opts,dir:flip?d:-d,lw:half,f:2,b:2,median:'none',laneLines:false});
   bits.push(o);pendingDock.push({id:o.id,e:flip?1:0,host:main.id,s:x-10,d,i:1})
  }
  bakeNetwork(new Set(bits.map(o=>o.id)));""")
 def zoom():
  E("()=>{z=11.5;tx=v.clientWidth/2-100*z;ty=370-75*z;camera()}")
 def metrics():
  print(E('''()=>({items:roads.map(g=>[g.o.id,g.o.dir,g.o.p.map(p=>p.map(x=>round(x))),g.o.pins]),joints:[...jointTable.values()].map(j=>[j.id,j.arms.length]),corners:cornerSet.map(c=>[c.a.o.id,c.b.o.id,c.q.map(x=>round(x)),round(c.angle*180/Math.PI),c.key.da,c.key.db])})'''))
 def report():
  return E("""()=>[mouths.length,cornerSet.length,mouths.map(m=>m.faces.map(f=>[f.d,round(f.c.angle*180/Math.PI),round(f.cut),round(f.end)])),doc.corners.length]""")
 for rev in [0,1]:
  for a in [5,8,12,15,17,18,25,30,40,50,65,77,90,105,140,157,165,172]:
   build(rev=rev,ang=a,walk=1)
   tool("shapeEdit");zoom()
   out=report()
   assert out[:2]==[2,4], (rev,a,out)
   if rev==0 and a in [5,12,17,30,65,90,165]:
    take('a'+str(a))
   assert E("roads.every(g=>g.all.every((f,i,F)=>!i||F[i-1].s<=f.s))")
   assert not E("document.querySelector('#scene').innerHTML.includes('NaN')")
   assert E("""()=>mouths.every(m=>m.faces.every(f=>{const p=f.trace(0,0);const start=unit(delta(p[1],p[0])),end=unit(delta(p.at(-1),p.at(-2)));return dot(start,unit(delta(f.a.pts[0],f.a.pts[1])))>.87&&dot(end,f.b.v)>.87}))"""),(a,out)
 print('angles done')
 build();tool('shapeEdit');zoom()
 for i in range(4):
  q=E('i=>cornerLocation(cornerSet[i])',i)
  click(*q)
  assert E("i=>!!cornerSet[i].record",i),report()
 print('selected',report())
 q=E("cornerLocation(shapeCorner())")
 drag(q,[q[0]+.7,q[1]-.6])
 print('drag',report())
 take('edit65')
 saved=E('doc.corners')
 roundtrip()
 assert saved==E('doc.corners') and E('cornerSet.filter(c=>c.record).length===4')
 E('sim.enter()')
 print('sim',E("sim.nodes.map(j=>[j.type,j.arms.length,j.moves.length,j.moves.filter(sim.allowed).length])"))
 assert not errors
