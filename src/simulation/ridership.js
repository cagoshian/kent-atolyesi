// The street network still defines the trip demand. One draw per person
// decides the mode before a vehicle can enter a departure queue.
const walkingLimit={bus:350,metro:600};
function passengerNetwork(px,cfg=regionSettings(),plans=null){
 const lines=[],access=new WeakMap(),pairs=new WeakMap();
 const services=doc.items.filter(isService);
 for(const o of services){
  const rail=o.k==='metro',stops=linkedStops(o),track=geoms.get(o.id);
  const plan=!rail&&plans?.find(p=>p.line===o);
  if(!rail&&plans&&!plan)continue;
  if(stops.length<2||!track?.L||!rail&&(!lineRoutes.get(o.id)?.path||stops.length!==o.via.length))continue;
  const calls=[];
  let length=0;
  for(const [i,stop] of stops.entries()){
   const p=rail?stop.p[0]:stopRoots.get(stop.id)?.edge;
   if(!p)break;
   if(rail)length=stop.at*track.L*px;
   else if(plan)length=plan.calls[i].s;
   else if(i){
    const leg=lineRoutes.get(o.id)?.legs?.[i-1];
    if(!leg)break;
    for(let j=1;j<leg.path.length;j++)length+=dist(leg.path[j-1],leg.path[j])*px
   }
   calls.push({stop,p,s:length,i})
  }
  if(calls.length!==stops.length||!(length>calls[0].s))continue;
  // A circular bus service may continue through the repeated first stop.
  const loop=!rail&&calls[0].stop.id===last(calls).stop.id;
  if(loop)calls.pop();
  if(calls.length<2)continue;
  lines.push({o,rail,loop,length,calls,limit:walkingLimit[o.k],interval:num(o.headway,1,1440,rail?5:15)})
 }
 const entrance=place=>place.wall||place.p,journeys=new WeakMap(),grid=new Map();
 const range=cfg.transferWalk??220,maxChanges=cfg.changes??2,cell=Math.max(1,range)/px;
 // Transfers are directed links between actual calls. The line sweep below
 // determines whether an onward ride exists in the scheduled direction.
 for(const [index,line] of lines.entries()){
  line.index=index;line.capacity=Math.round(num(line.o.capacity,1,5000,line.rail?750:70));
  line.speed=line.rail?10:6;line.dwell=line.rail?24:15;
  for(const c of line.calls){
   c.line=line;c.links=[];
   const x=Math.floor(c.p[0]/cell),y=Math.floor(c.p[1]/cell),key=x+','+y;
   if(maxChanges)for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++){
    const others=grid.get(i+','+j);if(!others)continue;
    for(const q of others){
     if(q.line===line)continue;
     const walk=dist(q.p,c.p)*px;
     if(walk<=range+1e-6){c.links.push({call:q,walk});q.links.push({call:c,walk})}
    }
   }
   if(!grid.has(key))grid.set(key,[]);
   grid.get(key).push(c)
  }
 }
 function nearby(place){
  if(access.has(place))return access.get(place);
  const found=new Map(),p=entrance(place);
  for(const line of lines)for(const call of line.calls){
   const walk=dist(p,call.p)*px;
   if(walk<=line.limit)found.set(call,{call,walk})
  }
  access.set(place,found);return found
 }
 // One round per boarding. Each scan keeps the best arrival on the
 // vehicle, so adding stops costs linear work per direction, not all OD pairs.
 function reachable(origin){
  if(journeys.has(origin))return journeys.get(origin);
  const arrivals=new Map(),seen=new Map();
  let boards=new Map();
  function offer(a,prior){
   const c=a.call,line=c.line;
   if(prior?.legs.some(l=>l.line===line))return;
   const cost=(prior?.cost||0)+a.walk/1.35+line.interval*30+(prior?55:0);
   if((seen.get(c)??Infinity)<=cost)return;
   seen.set(c,cost);boards.set(c,{a,prior,cost})
  }
  for(const a of nearby(origin).values())offer(a,null);
  for(let round=0;round<=maxChanges&&boards.size;round++){
   const next=new Map();
   for(const line of new Set(Array.from(boards.keys(),c=>c.line))){
    const {calls,rail,loop,speed,dwell,length}=line,n=calls.length;
    for(const dir of rail?[1,-1]:[1]){
     let on=null;
     for(let k=0;k<(loop?2*n-1:n);k++){
      const c=calls[dir>0?k%n:n-1-k];
      const s=dir>0?c.s+(k>=n?length:0):length-c.s,t=s/speed+k*dwell;
      if(on&&k-on.k<n&&s>on.s+.01&&c.stop.id!==on.a.call.stop.id){
       const {a,prior}=on,hops=k-on.k,ride=s-on.s,time=ride/speed+(hops-1)*dwell;
       const cost=on.cost+time;
       if(cost<(next.get(c)?.cost??Infinity)){
        const leg={line,a,b:{call:c},ride,dir,hops,time};
        next.set(c,{cost,ride:ride+(prior?.ride||0),walk:a.walk+(prior?.walk||0),legs:prior?[...prior.legs,leg]:[leg]})
       }
      }
      const b=k<n&&boards.get(c);
      if(b&&(!on||b.cost-t<on.score))on={...b,k,s,score:b.cost-t}
     }
    }
   }
   boards=new Map();
   for(const [c,v] of next){
    if(!arrivals.has(c))arrivals.set(c,[]);
    arrivals.get(c).push(v);
    if(round<maxChanges)for(const a of c.links)offer(a,v)
   }
  }
  journeys.set(origin,arrivals);return arrivals
 }
 function options(origin,trip){
  if(pairs.has(trip))return pairs.get(trip);
  const dest=trip.target,to=nearby(dest),from=reachable(origin),best=new Map();
  const direct=dist(entrance(origin),entrance(dest))*px;
  for(const [c,b] of to)for(const v of from.get(c)||[]){
   const {ride,legs}=v,{line,a}=legs[0],walk=v.walk+b.walk,changes=legs.length-1;
   if(walk>=direct*.88||ride>2.25*Math.max(direct,trip.L)||a.call.stop.id===c.stop.id)continue;
   const seconds=v.cost+b.walk/1.35;
   const walkCost=a.walk/line.limit+b.walk/c.line.limit+(v.walk-a.walk)/320;
   const penalty=walkCost+.9*walk/direct+Math.max(0,seconds-line.interval*30-trip.cost-75)/550+.19*changes;
   const weight=(legs.some(l=>l.line.rail)?1.35:1.1)*(.35+.65*Math.min(direct/420,1))*10/(6+line.interval)*Math.exp(-penalty);
   const key=legs.map(l=>l.line.index).join('/');
   if(weight>0&&weight>(best.get(key)?.weight||0))best.set(key,{line,a,b,legs,ride,walk,seconds,weight})
  }
  const all=Array.from(best.values()),directTime=all.reduce((t,q)=>q.legs.length===1?Math.min(t,q.seconds):t,Infinity);
  const choices=all.filter(q=>q.legs.length===1||q.seconds+30<directTime).sort((a,b)=>b.weight-a.weight).slice(0,12);
  const sum=choices.reduce((s,q)=>s+q.weight,0);
  const result={choices,sum,chance:Math.min(.85,sum/(1+sum))};
  pairs.set(trip,result);return result
 }
 return {lines,options,count:services.length}
}
function passengerState(seed){
 return {bus:0,metro:0,transfers:0,changed:0,byLine:new Map(),lines:new Map(),links:new Map(),chains:new Map(),random:randomStream(seed^0x648ea731)}
}
function ptStats(stats,line){
 if(!stats.lines.has(line))stats.lines.set(line,{line,n:0,pkm:0,peak:0,stops:line.calls.map(c=>({c,on:0,off:0,from:0,to:0})),pairs:new Map(),sections:new Map()});
 return stats.lines.get(line)
}
function ptLegs(line,from,dir,hops,fn){
 const n=line.calls.length;
 for(let h=0;h<hops;h++){
  const i=(from+dir*h+n)%n,j=(i+dir+n)%n;
  fn(i,j,h)
 }
}
function recordJourney(d,choice){
 const stats=d.riders;
 stats[choice.line.o.k]++;
 if(choice.legs.length>1){
  stats.changed++;
  const key=choice.legs.map(l=>[l.line.index,l.a.call.i,l.b.call.i].join('.')).join('/');
  if(!stats.chains.has(key))stats.chains.set(key,{legs:choice.legs,n:0});
  stats.chains.get(key).n++
 }
 let t=d.clock/10,prev=null;
 for(const leg of choice.legs){
  const {line,a,b,dir,hops,ride,time}=leg,rec=ptStats(stats,line),i=a.call.i,j=b.call.i;
  stats.byLine.set(line.o.id,++rec.n);rec.pkm+=ride/1000;
  rec.stops[i].on++;rec.stops[j].off++;
  const pair=i+'-'+j;
  if(!rec.pairs.has(pair))rec.pairs.set(pair,{i,j,n:0});
  rec.pairs.get(pair).n++;
  if(prev){
   const u=prev.b.call,v=a.call,key=[u.line.index,u.i,line.index,i].join('/');
   if(!stats.links.has(key))stats.links.set(key,{u,v,walk:a.walk,n:0});
   stats.links.get(key).n++;stats.transfers++;
   ptStats(stats,u.line).stops[u.i].to++;rec.stops[i].from++
  }
  // Project planned passengers onto evenly spaced runs, in each direction.
  // Keep run numbers across the first stop of a circular bus line.
  t+=a.walk/1.35+(prev?55:0);
  const shift=dir>0?(a.call.s-line.calls[0].s)/line.speed+i*line.dwell:
   (last(line.calls).s-a.call.s)/line.speed+(line.calls.length-1-i)*line.dwell;
  const gap=line.interval*60,run=Math.ceil((t-shift)/gap);
  t=run*gap+shift+time;
  ptLegs(line,i,dir,hops,(x,y,h)=>{
   const key=x+'-'+y;
   if(!rec.sections.has(key))rec.sections.set(key,{x,y,n:0,peak:0,runs:new Map()});
   const section=rec.sections.get(key);
   const id=line.loop&&i+h>=line.calls.length?run+Math.round((line.length/line.speed+line.calls.length*line.dwell)/gap):run;
   const count=(section.runs.get(id)||0)+1;
   section.runs.set(id,count);section.n++;
   section.peak=Math.max(section.peak,count);rec.peak=Math.max(rec.peak,count)
  });
  prev=leg
 }
}
function takesTransit(d,origin,trip){
 const service=d.net.service;
 if(!d.cfg.transit||!service.lines.length)return false;
 const {choices,sum,chance}=service.options(origin,trip),stats=d.riders;
 const draw=stats.random();
 if(draw>=chance)return false;
 let left=draw/chance*sum;
 recordJourney(d,choices.find(q=>(left-=q.weight)<=0)||last(choices));
 return true
}
