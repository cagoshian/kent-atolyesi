([mode,seed,rate,steps,drain,info,at])=>{
 if(!mode.includes('file')){
  if(inSim)sim.exit();
  if(!mode.includes('ada')){
    const t=sim.neighbourhoodDemo();
    if(mode.includes("clear"))for(const o of t.items)if(o.k==='road')o.curbPark='none';
    t.simulation.driving=mode.includes("slow")?"normal":"aggressive";loadDoc(t)
  }
 }
 if(!mode.includes('raw'))sim.enter();else {rebuild()}
 let d=window.d=sim.newDistrict([],sim.regionSettings({seed,rate})),peak=0,maxwait=0,hits=0,transit=0,bad=0,ungated=0,seen=new Set(),snap={},stuck=0;
 let round=n=>Math.round(n*10)/10;
 function status(c){let g=c.r.gates[c.idx],e=c.section?.e;
 return [c.id,c.blockedBy,c.reason,round(c.body.x),round(c.body.y),round(c.s),round(c.r.L),c.still,c.permit?1:0,e?.road?.o?.name||e?.move?.j?.id||'park',g&&round(g.line-c.s),c.r.rows?.filter(t=>c.s<t.end+1&&c.s>t.stop-10).map(t=>[t.key,t.d,round(t.stop-c.s),round(t.end-c.s)]),c.street?.keys,c.r.streets?.filter(t=>t.exit>c.s).slice(0,1).map(t=>[t.keys,round(t.line-c.s),round(t.exit-c.s)]),g?.e.move.j.id,e?.road?.o.id,e?.d,e?.link?.i,e?.change,round(c.body.u),round(c.body.v),c.r.sections.filter(t=>t.end>c.s-8&&t.start<c.s+9).map(t=>[t.e.road?.o.id||t.e.move?.j.id,t.e.d,t.e.link?.i,round(t.start-c.s),round(t.end-c.s)])]}
 const start=performance.now();
 for(let i=0;i<steps+drain;i++){
  if(i===steps)d.arrivals=false;
  sim.tickRegion(d);if(d.failed)throw Error(d.failed);
  peak=Math.max(peak,d.cars.length);
  const a=d.cars;
  if(i>=steps&&!a.length&&!d.queued)break;
  for(let j=0;j<a.length;j++){
   const c=a[j];maxwait=Math.max(maxwait,c.still);
   if(mode.includes("clear")&&Math.abs(c.body.x-73)<2&&Math.abs(c.body.y-95)<2){seen.add(c.id);if(!c.permit)ungated++}
   if(!mode.includes("quick"))for(let k=0;k<j;k++)if(sim.overlaps(a[k].body,c.body))hits++
  }
  if(i===steps+2399)snap.push([d.done,a.length,d.queued,a.filter(c=>c.still>=600).length]);if(i===steps-1)snap=[d.total,d.done,a.length,d.queued,a.filter(c=>c.still>=600).length];
  if(i===at)Array.isArray(snap)&&snap.push(a.filter(c=>c.still>20||[8,10,13,19,21].includes(c.id)).map(status))
 }
 let arr=d.cars.filter(c=>c.still>100).sort((a,b)=>b.still-a.still)
 return {clock:d.clock,o:d.net.origins.length,L:d.net.links.length,p:d.net.places.length,ms:Math.round(performance.now()-start),nodes:sim.nodes.length,x:d.net.crossings.size,snap,done:d.done,left:d.cars.length,q:d.queued,conf:d.conflicts,pass:d.passes,holds:d.holds,peak,hits,maxwait,seen:seen.size,ungated,stat:d.stats,details:arr.slice(0,info).map(status)}
}
