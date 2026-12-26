from harness import browser_session, FIXTURES
import json
from pathlib import Path

with browser_session(Path(__file__).stem) as h:
 E = h.E
 key = h.key
 click = h.click
 tool = h.tool
 graph = h.graph
 setup = h.setup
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
 for w in [1.5,2.25,3.0,4.0]:
  for off in [0,2.5,5.5]:
   build(ang=17,half=w,offset=off);tool('shapeEdit');assert report()[:2]==[2,4], (w,off,report())
 build(); E('()=>{selected=roads[0].o.id;splitRoad([80,75],null,false)}');tool('shapeEdit');assert report()[:2]==[2,4], (report(),graph())
 setup("road([[10,75],[190,75]]);road([[20,44],[100,69.5]],{dir:1,f:2,median:'none'})");tool("shapeEdit");assert report()[:2]==[1,2], (report(),graph())
 setup("road([[10,75],[190,75]],{medCuts:[{at:.5,len:24}]})")
 tool('road'); E("Object.assign(defaults.road,{f:2,b:2,lw:3,median:'none',dir:1,outline:true})");click(28,106);click(112,80.5);key('Enter');tool('shapeEdit');assert report()[:2]==[1,2], (report(),graph())
 assert not errors
 for dx,dy in [(12,12),(16,9),(18,11),(50,12),(20,23)]:
  setup(f"""const main=road([[10,60],[190,60]]),other=road([[10,{71+dy}],[190,{71+dy}]]);
  const r=road([[76,65.5],[{76+dx},{65.5+dy}]],{{dir:1,f:2,median:'none'}});
  pendingDock.push({{id:r.id,e:0,host:main.id,s:66,d:1,i:1}},{{id:r.id,e:1,host:other.id,s:{66+dx},d:-1,i:1}});
  bakeNetwork(new Set([r.id]));""")
  tool('shapeEdit')
  assert report()[:2]==[2,4], (dx,dy,report())
  assert E('()=>mouths.length===2 && mouths[0].faces.every((f,i)=>f.cut+mouths[1].faces[i].cut<mouths[0].g.L)')
 assert not errors
