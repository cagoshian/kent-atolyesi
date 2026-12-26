({steps=4200,rate=0,seed=42,follow=false,incident=false})=>{
 const z=doc.simulation.region.polygon;
 const f=sim.newDistrict(z,sim.regionSettings({...doc.simulation.region,rate,seed}));window.ada=f;
 const mid=[505.48926991,290.6761551],px=f.px;
 const hit=e=>e.move&&dist(e.move.j.p,mid)<.1;
 const active=f.net.edges.filter(hit),j=active[0]?.move.j;
 const stats={gated:f.net.crossings.has(j),shown:sim.nodes.includes(j),rate:f.rate,size:f.net.crossings.size,legs:active.map(e=>[e.move.j.id,e.continuous,e.level,e.control]),timer:0};
 const ids=new Set(),stuck=new Set(),ok=new Set(),reasons={},slow={},crossed=new Set(),delays=[],queue=[],vehicles=new Set(),approach=new Set();let lo=1000,peak=0,passed=0;
 const record=()=>{const ts=[];for(const c of f.cars){
   const [x,y]=c.body.p;
   if(y>323||y<262||Math.abs(x-505)>10)continue;
   if(Math.abs(x-505)<5)ts.push([c.id,Math.round(c.v*3.6),+((y-mid[1])*px).toFixed(1),c.reason,c.r.gates[c.idx]?.e.move.j.id,c.blockedBy]);
  }
  return ts.sort((a,b)=>a[2]-b[2])
 };
 let start=performance.now();
 for(let i=0;i<steps;i++){
  sim.tickRegion(f);
  if(f.failed)throw Error(f.failed);
  let occupied=0;
  for(const c of f.cars){
   const [x,y]=c.body.p;
   if(Math.abs(x-mid[0])>4||y<255||y>330)continue;
   const rel=(y-mid[1])*px,gate=c.r.gates[c.idx];
   if(c.body.v>-0.82)continue;
   if(c.s<1)continue;
   if(rel>10&&rel<18)approach.add(c.id);
   if(rel<-7&&rel>-14)crossed.add(c.id);
   if(rel>23||rel< -11)continue;
   ids.add(c.id);
   if(Math.abs(rel)<4){occupied++;lo=Math.min(lo,c.v*3.6)}
   const reason=c.reason||'-';
   if(c.v<.27&&rel>8&&rel<15){
    stuck.add(c.id);
    const k=reason+' '+(gate?.e.move.j.id??'');
    reasons[k]=(reasons[k]||0)+1;
    if(delays.length<4&&!vehicles.has(c.id)){delays.push({tick:i,veh:c.id,gate:gate?.e.move.j.id,queue:record()});vehicles.add(c.id)}
   }
   if(c.v<2&&rel>8&&rel<15)slow[reason]=(slow[reason]||0)+1;
   if(gate&&hit(gate.e)&&!c.permit&&c.reason==='Çıkış dolu')stats.timer++;
  }
  peak=Math.max(occupied,peak)
 }
 return {...stats,first:ids.size,count:approach.size,passed:crossed.size,lo,peak,stuck:stuck.size,reasons,slow,example:delays[0],demand:f.total,done:f.done,failed:f.failed,ms:Math.round(performance.now()-start)}
}
