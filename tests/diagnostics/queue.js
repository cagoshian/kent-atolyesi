({split=true,dir=0,fast=false,roadOpts=[],width=3.5,zone=false,points=[1,90,160,220,299],bend=0,real=false,stop=false,seed=42,debug=false,rate=2650,brake=true,steps=1000})=>{
 const d=newDoc(300,155);d.unit='m';d.scale=1;
 const add=(k,p,v={})=>{const o=item(k,p,{...clone(templates[k]),...v});d.items.push(o);return o};
 const pos=x=>[x,60+(bend&&x>160?bend*(x-160):0)];
 const R=[];
 if(!split)points=[1,299];
 for(let i=1;i<points.length;i++)R.push(add('road',[pos(points[i-1]),pos(points[i])],{lw:width,dir,...roadOpts[i-1]}));
 if(real)add('road',[pos(260),[260,140]],{lw:3.25});
 if(stop)add('sign',[[0,0]],{rid:R[R.length-1].id,at:.23,side:1,face:'ab',stack:[faceData({type:'stop'})]});
 for(const x of [10,289])add('poi',[[x,pos(x)[1]+9]],{name:x===10?'A':'B'});
 d.simulation={driving:fast?'aggressive':'normal',rules:[],stud:0,hatch:false};
 loadDoc(d);sim.enter();
 const f=sim.newDistrict(zone?[[90,20],[245,20],[245,130],[90,130]]:[],sim.regionSettings({rate,seed}));
 const net=f.net;
 const info=net.edges.filter(e=>e.move).map(e=>[e.move.j.type,e.move.a.i,e.move.b.i,Math.round(e.move.j.p[0]),+e.L.toFixed(2),e.control,e.hit?.size,!!e.continuous]);
 const names=net.origins.map(p=>p.name);
 net.origins=net.origins.filter(p=>p.name==='A');
 if(!net.origins.length)return {info,names,issues:sim.issues.map(i=>i.text)};
 sim.tickRegion(f);const lead=f.cars[0];const accel=lead.accel;
 let halted=false,countStop=0,paused=0,overlaps=0,holds=0;
 const step=()=>{
  sim.tickRegion(f);
  if(f.failed)throw Error(f.failed);
  for(let i=0;i<f.cars.length;i++){
   const c=f.cars[i];
   if(c.reason==='DUR')countStop++;
   if(c.reason==='Çıkış dolu'&&c.v<.1)paused++;
   for(let k=i+1;k<f.cars.length;k++){
    const b=f.cars[k];
    if(Math.abs(c.body.x-b.body.x)<6&&sim.overlaps(c.body,b.body,0))overlaps++
   }
  }
 };
 for(let i=1;i<steps;i++){
  if(brake&&!halted&&lead.body.x>=(real?278:254)){lead.accel=lead.v=0;halted=true}
  step()
 }
 const cars=f.cars.slice().sort((a,b)=>b.body.x-a.body.x);
 const gaps=cars.slice(1).map((c,i)=>+(Math.hypot(cars[i].body.x-c.body.x,cars[i].body.y-c.body.y)-4.25).toFixed(2));
 const stops=cars.filter(c=>c.reason!=='Öndeki araç').map(c=>[+c.body.x.toFixed(2),c.reason,+c.v.toFixed(2)]);
 const stats={fast:f.fast,n:cars.length,gates:lead.r.gates.map(q=>[q.e.move.j.type,Math.round(q.line),q.control]),junctions:f.net.crossings.size,paused,max:Math.max(...gaps),min:Math.min(...gaps),big:gaps.filter(g=>g>3),stops,done:f.done};
 if(debug)Object.assign(stats,{gaps,info,profile:cars.map(c=>[+c.body.x.toFixed(2),c.reason,+c.gap.toFixed(3),+c.v.toFixed(2)])});
 lead.accel=accel;f.arrivals=false;
 for(let i=0;i<4800&&(f.queued||f.cars.length);i++)step();
 return {...stats,overlaps,countStop,violations:f.violations,holds:f.holds,drain:f.done+'/'+f.total}
}
