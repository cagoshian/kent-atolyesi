()=>{
 const j=sim.nodes[0],f=sim.prepareFlow(j),d=sim.newDistrict([],sim.regionSettings(doc.simulation.region));
 const routes=f.routes.filter(r=>r.a.g.o.name==='Çarşı Yolu'),r=routes.find(r=>r.x.turn==='right'),l=routes.find(r=>r.x.turn==='left');
 if(!r||!l)return 'no route';
 const q=f.lines.find(q=>q.l===r.a);
 f.arrivals=false;
 q.queue.push({id:1,r,created:0},{id:2,r:l,created:0});q.source.external=f.outside=f.total=2;
 f.closed.add(r.b.arm.idx);
 let passed=false,together=false,overlap=false,coord;
 for(let i=0;i<440;i++){
  sim.tickFlow(f);
  const [a,b]=f.cars;
  if(a&&b){
   const A=a.body,B=b.body;
   if(sim.overlaps(A,B))overlap=true;
   if(Math.abs((r.enter-a.s)-(l.enter-b.s))<.6&&a.v<.1){
     together=true;coord=[A.x,A.y,B.x,B.y].map(v=>+v.toFixed(1))
   }
  }
  if(f.done===1&&a?.id===1)passed=true;
 }
 const moves=d.net.edges.filter(e=>e.move&&e.channel);
 const out={flare:routes.filter(r=>r.channel).length,reg:moves.map(e=>[e.move.turn,e.a.stopBack||0]),coord,passed,together,overlap,holds:f.holds,fail:f.failed};
 f.closed.clear();
 for(let k=0;k<400;k++)sim.tickFlow(f);
 out.drain=f.done;
 return out
}
