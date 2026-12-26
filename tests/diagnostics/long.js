({lw=3.5,curbPark='both',rate=480,seed=42,seconds=350,extras=0,ped=false})=>{
const d=newDoc(270,80,'Test');d.unit='m';d.scale=1;
const add=(k,p,v={})=>{const o=item(k,p,{...clone(templates[k]),...v});d.items.push(o);return o};
const a=add('road',[[2,40],[268,40]],{lw,curbPark,parkPct:70});
if(ped){
add('cross',[[165,40]],{w:lw*2,depth:3,align:false});add('bump',[[0,0]],{rid:a.id,at:100/266,model:'rubber'})
}
for(const x of [12,253,...Array.from({length:extras},(_,i)=>45+i*170/Math.max(1,extras-1))])add('building',[[x-3,18],[x+3,18],[x+3,27],[x-3,27]],{name:'Ev '+x});
loadDoc(d);sim.enter();
const f=sim.newDistrict([[120,0],[120,80],[150,80],[150,0]],sim.regionSettings({rate,seed})),g=roads[0];
const cars=roads.flatMap(g=>g.park?.slots.map(t=>({x:t.p[0],y:t.p[1],u:Math.cos(t.angle*Math.PI/180),v:Math.sin(t.angle*Math.PI/180)}))||[]);
let hits=0,wait=0,side=0,meet=0,profiles=new Set(),bump=0,cross=0,quick=0,near=new Set(),stopped=0;
for(let i=0;i<seconds*10+10000;i++){
 if(i===seconds*10)f.arrivals=false;
 sim.tickRegion(f);
 for(const c of f.cars){
  if(cars.some(t=>sim.overlaps(c.body,t)))hits++;
  if(c.waitAt!=null&&c.v<.28){wait++;if(Math.abs(c.body.y-40)>.97)side++}
  if(c.meet&&c.v<5)meet++;
  if(c.reason==="Kasis")bump++;
  if(c.reason==="Yaya geçidi")cross++;
  if(Math.abs(c.body.x-102)<.2&&c.v>2.61)quick++;
  if(Math.abs(c.body.x-165)<.45&&c.v>5)near.add(c.id);
  if(c.parkTicks===1&&c.v===0&&Math.abs(c.body.y-40)>=1.6)stopped++;
  profiles.add(c.style)
 }
}
return {total:f.total,done:f.done,transit:f.transit,stopped,hits,wait,side,meet,bump,cross,quick,free:near.size,holds:f.holds,drivers:profiles.size,dead:f.cars.slice(0,4).map(c=>[c.id,c.reason,c.blockedBy,c.s,c.waitAt,c.body.p])}
}
