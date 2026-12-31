// The selected polygon is a viewport on a single city simulation.
function visibleCar(d,c){return !d.zone.length||inside(c.body.p,d.zone)}
function trackZone(d,c){
 if(!d.zone.length)return;
 const here=visibleCar(d,c),before=c.inArea??inside(c.previous.p,d.zone);
 if(here&&!before){d.inCount++;c.entered=true}
 if(!here&&before){
  d.outCount++;
  if(!c.counted&&c.entered&&!inside(c.r.first.p,d.zone)&&!inside(last(c.r.way.pts),d.zone)){
   c.counted=true;d.transit++
  }
 }
 c.inArea=here
}
function approachCurb(ps,sections,px){
 const tail=last(sections),g=tail.e.road,d=tail.e.d;
 if(!g||g.singleTrack||g.o.k!=='road'||ps.length<4)return;
 let start=tail.start;
 for(let k=sections.length-2;k>=0&&sections[k].e.road===g;k--)start=sections[k].start;
 const q=transitionProject(g,last(ps)),a=g.park;
 // Fit the entire pull-over in free kerb space. A last-moment lateral
 // jump next to a parked car can swing the rear into opposing traffic.
 const free=a?Math.abs(a.centers[nearestRow(a,q.s)]-q.s)*px-4.6:Infinity;
 let run=Math.min(13,tail.end-start-.35,free);
 if(run<2.5)return;
 const copy=ps.slice();
 const target=Math.max(0,(outer(g,d,q.s)-dot(delta(last(ps),at(g,q.s)),unit(frame(g,q.s).n)))*d*px-1.08);
 // Inside a tight corner successive normals can cross. Keep only the
 // usable approach after that corner and ease in again from zero.
 const shifts=[];
 for(let s=0,i=ps.length-1;i>0&&s<run;i--){
  const u=vec(copy[i-1],copy[i]),n=[-u[1],u[0]];
  const t=transitionProject(g,copy[i]).s;
  const room=(outer(g,d,t)-dot(delta(copy[i],at(g,t)),unit(frame(g,t).n)))*d*px-1.04;
  shifts.push({i,s,n,room:Math.max(0,room)});
  s+=dist(copy[i],copy[i-1])*px
 }
 for(;;){
  const offset=Math.min(target,1.6,run*.113);
  for(const h of shifts)ps[h.i]=run<2.5||h.s>=run?copy[h.i]:
    along(copy[h.i],h.n,Math.min(h.room,offset)*easeRoad(1-h.s/run)/px);
  if(run<2.5)return;
  let limit=run;
  for(const {i,s} of shifts){
   const step=delta(copy[i],copy[i-1]);
   if(dot(delta(ps[i],ps[i-1]),step)<.25*dot(step,step)){limit=s;break}
  }
  if(limit>=run)return;
  run=limit
 }
}
function roadRank(g){
 const o=g.o;
 if(o.service)return -4;
 if(o.k==='dirt')return -5;
 const title=o.name?.toLocaleLowerCase('tr')||'';
 return (separate(o)?1.2:0)+(Math.max(count(g,1),count(g,-1))-1)*1.25+
  (/bulvar|otoyol|çevre yolu|ana ?yol|d[- ]?100/.test(title)?2:/cadde|\bcd\.?$/.test(title)?1.15:0)+clamp(lw(g)/median(widths)-1,-.5,.5)
}
function roadSpeed(g){return g.o.service?15:g.o.k==='dirt'?21:roadRank(g)>=1?50:36}
function posted(g,d){
 g.plates??=new Map();
 if(!g.plates.has(d)){
  const list=[];
  for(const o of g.signs||[])if(facesFlow(g,o,d)){
   for(const face of trafficFaces(o))list.push({type:face.type,speed:face.speed,s:o.at*g.L,id:o.id,side:o.mount==='median'?-1:(o.side||1)*d})
  }
  g.plates.set(d,list.sort((a,b)=>d*(a.s-b.s)))
 }
 return g.plates.get(d)
}
const entryBans=['entry','closed','pedZone'];
function roadClosed(g,d,start,end){
 return posted(g,d).some(f=>entryBans.includes(f.type)&&(f.s-start)*d>=-lw(g)*.08&&(end-f.s)*d>=-lw(g)*.08)
}
function continuousJoint(j){
 return j&&['seam','taper'].includes(j.type)&&j.arms.length===2&&dot(j.arms[0].dir,j.arms[1].dir)<-.8
}
// At a simple two-arm connection keep cars in the same longitudinal
// queue. Preserve explicit controls, turn pockets and crossing paths.
function ordinaryJoin(x,control){
 const {j,a,b}=x;
 return j.arms.length===2&&(j.type==='seam'||j.type==='taper')&&a.arm!==b.arm&&
  !a.pocket&&!b.pocket&&control!=='stop'&&control!=='yield'
}
// roadIntersections has already excluded flyovers. Different levels
// can connect only at a pair of touching, aligned road ends.
function plainContinuation(j){
 if(j.type!=='seam'||!continuousJoint(j)||issues.some(q=>q.node===j))return false;
 if(j.moves.some(x=>x.rule||x.ban)||(live().flows||[]).some(f=>matchFlow(f,j)))return false;
 const lanes=targets(j);
 if(!lanes.length||lanes.length!==j.ins.length||lanes.length!==j.outs.length)return false;
 const seenIn=new Set(),seenOut=new Set(),sweeps=[];
 for(const x of lanes){
  if(x.turn!=='through'||x.a.i!==x.b.i||seenIn.has(x.a)||seenOut.has(x.b)||
     !ordinaryJoin(x,localSigns(x.a.arm).rule))return false;
  const line=laneSweep(x.mid,j.size.px);
  if(sweeps.some(other=>line.some(p=>other.some(q=>overlaps(p,q,.32)))))return false;
  sweeps.push(line);seenIn.add(x.a);seenOut.add(x.b)
 }
 return true
}
function approachSigns(a){
 const chain=[],seen=new Set();
 let base=0;
 while(a&&!seen.has(a)&&base<=lw(a.g)*28){
  seen.add(a);
  const d=-a.step;
  for(const f of posted(a.g,d)){
   const gap=(a.s-f.s)*d;
   if(gap>=-.12*lw(a.g)&&gap<=a.free+.001)chain.push({...f,gap:base+gap})
  }
  if(!continuousJoint(a.near?.j))break;
  base+=a.free;
  a=a.near.j.arms.find(t=>t!==a.near&&count(t.g,-t.step))
 }
 return chain.sort((a,b)=>b.gap-a.gap)
}
function localSigns(a){
 if(a.hints)return a.hints;
 const g=a.g,d=-a.step,all=[],rules=[],limits=[],sides=new Map();
 for(const f of approachSigns(a)){
  const gap=f.gap;
  if(continuousJoint(a.j)&&['stop','yield','turnR','turnL','both','leftNow','rightNow','upR','upL','ahead'].includes(f.type))continue;
  if(f.type==='endBan'){all.length=limits.length=0;continue}
  if(f.type==='endLimit'){limits.length=0;continue}
  if(f.type==='priorityEnd'){rules.length=0;sides.clear();rules.push('equal');continue}
  if(['zone','limit'].includes(f.type))limits.push(f.speed);
  if(gap>lw(g)*25&&!['priority','priorityEnd','closed','entry','pedZone'].includes(f.type))continue;
  const type=({giveWay:'yield',passFirst:'priority',crossWarn:'equal',sideL:'priority',sideR:'priority',sideLR:'priority',sideRL:'priority',priorityCross:'priority',mergeR:'priority',mergeL:'priority'})[f.type]||f.type;
  if(['yield','stop','priority','equal'].includes(type)){rules.push(type);if(['yield','stop','priority','passFirst'].includes(f.type)||f.type==='giveWay')sides.set(f.side,type)}
  all.push(f.type)
 }
 const split=a.ins.length>1&&sides.has(-1)&&sides.has(1)&&sides.get(-1)!==sides.get(1);
 const conflict=!split&&new Set(rules).size>1;
 return a.hints={all,split,sides,rule:rules.includes('stop')?'stop':last(rules),limit:last(limits),warning:conflict?'Öncelik levhaları çelişiyor':''}
}
function mainArms(j){
 if(j.major)return j.major;
 let best=[],score=-Infinity,next=-Infinity;
 for(let k=0;k<j.arms.length;k++)for(const b of j.arms.slice(k+1)){
  const a=j.arms[k],alignment=-dot(a.dir,b.dir);
  if(alignment<.05&&j.arms.length>2)continue;
  const same=a.g===b.g,signed=[a,b].reduce((v,u)=>v+({priority:5,stop:-5,yield:-4}[localSigns(u).rule]||0),0);
  const value=alignment*2+(same?1.4:a.g.o.name&&a.g.o.name===b.g.o.name?1.8:0)+signed+
   (roadRank(a.g)+roadRank(b.g))*.86+Math.min(a.free/lw(a.g),b.free/lw(b.g),12)*.035;
  if(value>score){next=score;score=value;best=[a,b]}else next=Math.max(next,value)
 }
 if(j.arms.length>=4&&score-next<.38&&!j.ring&&best.length&&roadRank(best[0].g)<.8)best=[];
 return j.major=best
}
function autoControl(j,a,cfg,sign){
 if(sign.rule)return sign.rule;
 if(j.ring&&cfg.mode==='ring')return 'yield';
 if(j.arms.length===2&&!j.ring)return 'priority';
 const pair=mainArms(j);
 if(pair.length)return pair.includes(a)?'priority':'yield';
 if(roadRank(a.g)<-2&&j.arms.some(t=>roadRank(t.g)>0))return 'yield';
 return 'equal'
}
function turnBan(x){
 const bySign=type=>{x.banSign=type;return signs[type]};
 const {a,b,j}=x,ang=Math.atan2(cross2(a.v,b.v),dot(a.v,b.v)),u=x.turn==='uturn'||Math.abs(ang)>2.31;
 const kind=u?'uturn':Math.abs(ang)<.62?'through':ang>0?'right':'left';
 const required={both:['left','right'],upL:['through','left'],upR:['through','right'],turnL:['left'],leftNow:['left'],turnR:['right'],rightNow:['right'],ahead:['through']};
 const out=posted(b.g,b.d).find(f=>entryBans.includes(f.type)&&(f.s-b.arm.s)*b.d>=-.12*lw(b.g)&&(f.s-b.arm.s)*b.d<=Math.min(b.arm.free,b.arm.reach+lw(b.g)*1.45));
 if(out)return bySign(out.type);
 const path=j.cluster&&j.paths.get(a.arm.origin)?.get(b.arm.origin);
 if(j.cluster&&!path)return 'Tek yönlü iç bağlantı';
 const list=localSigns(a.arm).all.slice();
 if(path)for(const leg of path)list.push(...posted(leg.g,leg.d).filter(f=>(f.s-leg.from)*leg.d>=0&&(leg.to-f.s)*leg.d>=0).map(f=>f.type));
 for(const t of list){
  if(entryBans.includes(t)||required[t]&&!required[t].includes(kind)||t==='noU'&&u||t==='banR'&&kind==='right'||t==='banL'&&kind==='left')return bySign(t);
  if(['forkBan','left','right'].includes(t)&&!j.ring){
   const sides=j.outs.filter(q=>q.arm!==a.arm&&dot(a.v,q.v)>.32).map(q=>cross2(a.v,delta(q.p,a.p)));
   const side=cross2(a.v,delta(b.p,a.p));
   if(sides.length>=2&&Math.max(...sides)-Math.min(...sides)>j.lw*.62&&
      (t==='left'?side>Math.min(...sides)+j.lw*.55:side<Math.max(...sides)-j.lw*.55))return bySign(t)
  }
 }
 return ''
}


// Narrow parking rows alternate with passing spaces. Keep a continuous
// lateral path even through vacant individual parking spaces.
function parkLane(l,s){
 const {g,i,d}=l,normal=laneMid(g,d,i,s),a=g.park;
 if(!a)return normal;
 const N=count(g,d),px=a.px;
 const k=nearestRow(a,s);
 const gap=Math.abs(a.centers[k]-s)*px;
 const amount=easeRoad((11.1-gap)/6.8);
 if(!amount)return normal;
 const left=a.left?2:0,right=a.right?2:0,mid=(left-right)*.5;
 let off=mid;
 if(g.o.dir)off+=d*a.clear*((i+.5)/N-.5);
 else if(separate(g.o)){
  const space=N*lw(g)*px-(d>0?right:left);
  off=medianPos(g,s)*px+d*(medianSize(g,s)*px*.5+space*(i+.5)/N)
 }else if(!a.pocket){
  const total=count(g,1)+count(g,-1);
  off=-a.w*.5+left+a.clear*(count(g,-1)+d*(i+.5))/total
 }
 return normal*(1-amount)+amount*off/px
}
function nearestRow(a,s){
 let i=0,j=a.centers.length-1;
 while(i+1<j){const k=(i+j)>>1;if(a.centers[k]<s)i=k;else j=k}
 return Math.abs(a.centers[i]-s)<=Math.abs(a.centers[j]-s)?i:j
}
function parkingRows(g){
 if(g.park.groups)return g.park.groups;
 const a=g.park,groups=[];
 for(const t of a.centers){
  const row=last(groups);
  if(!row||(t-row.end)*a.px>19)groups.push({start:t,end:t,key:g.o.id+'/'+groups.length});
  else row.end=t
 }
 return a.groups=groups
}
function managePassing(f){
 if(f.net?.crossings)return streetTraffic(f);
 const groups=new Map();
 for(const c of f.cars){
  c.waitAt=null;c.meet=false;
  for(const seg of c.r.rows){
   if(seg.end<c.s||seg.start-c.s>Math.max(34,c.v*c.v/5+12))continue;
   if(!groups.has(seg.key))groups.set(seg.key,[]);
   groups.get(seg.key).push({seg,c,dist:seg.stop-c.s,inside:c.s>seg.stop+.035,rank:seg.rank});
   if(seg.narrow&&seg.end-c.s>16)break
  }
 }
 for(const row of groups.values()){
  if(row.length<2&&!row[0].seg.narrow)continue;
  row.sort((a,b)=>Number(b.inside)-Number(a.inside)||b.rank-a.rank||a.dist-b.dist||a.c.id-b.c.id);
  for(const t of row)if(t.seg.narrow&&!t.inside){
   const out=t.seg.out??=bodyAt(t.c.r,t.seg.end);
   t.tail=f.cars.find(q=>q!==t.c&&(
    (out.u*q.body.u+out.v*q.body.v>.5&&Math.hypot(q.body.x-out.x,q.body.y-out.y)<10.8)||
    q.r.rows.some(h=>h.key===t.seg.key&&h.d===t.seg.d&&q.s>h.end&&q.s<h.end+10.8)))
  }
  const lead=row.find(t=>!t.tail);
  for(const t of row){
   if(!t.seg.narrow){
    t.c.meet=row.some(q=>q.seg.d!==t.seg.d&&Math.hypot(q.c.body.x-t.c.body.x,q.c.body.y-t.c.body.y)<19);
    continue
   }
   if(t.inside)continue;
   // A waiting bay has space for one vehicle per direction. A convoy
   // must leave the next refuge free before a follower takes the row.
   const blocker=t.tail||(t!==lead?lead?.c:null);
   if(!blocker)continue;
   if(t.c.waitAt==null||t.seg.stop<t.c.waitAt){t.c.waitAt=t.seg.stop;t.c.blockedBy=blocker.id}
  }
 }
}
// Features are projected onto the actual driven curve once per itinerary.
// Curve distance and all timings below are in metres and seconds.
function nearestTravel(r,p,lo=0,hi=r.L){
 const {pts,lens}=r.way;
 // Many aisle nodes are projected onto a small slice of a long trip.
 // Skip the prefix, then reject segments outside the best bounding box.
 let best=Infinity,s=lo,first=1,lastIndex=pts.length;
 while(first<lastIndex){
  const k=(first+lastIndex)>>1;
  if(lens[k]*r.px<lo)first=k+1;else lastIndex=k
 }
 const x=p[0],y=p[1];
 for(let i=first;i<pts.length;i++){
  if(lens[i-1]*r.px>hi)break;
  const a=pts[i-1],b=pts[i];
  if(x<Math.min(a[0],b[0])-best||x>Math.max(a[0],b[0])+best||
     y<Math.min(a[1],b[1])-best||y>Math.max(a[1],b[1])+best)continue;
  const u=b[0]-a[0],v=b[1]-a[1];
  const t=clamp(((x-a[0])*u+(y-a[1])*v)/(u*u+v*v||1),0,1);
  const g=Math.hypot(x-(a[0]+u*t),y-(a[1]+v*t));
  if(g<best){best=g;s=(lens[i-1]+t*(lens[i]-lens[i-1]))*r.px}
 }
 return {s,gap:best*r.px}
}
function prepareRoadEffects(r){
 r.effects=[];r.rows=[];r.posted=[];
 const roadsUsed=[];
 const add=(g,d,lo,hi)=>{
  if(!g)return;
  const prev=last(roadsUsed);
  if(prev?.g===g&&prev.d===d&&Math.abs(prev.hi-lo)<.04){prev.hi=hi;return}
  roadsUsed.push({g,d,lo,hi})
 };
 if(r.sections){
  for(const {e,start,end} of r.sections){
   if(e.road)add(e.road,e.d,start,end);
   else if(e.move){add(e.move.a.g,e.move.a.d,start,(start+end)/2);add(e.move.b.g,e.move.b.d,(start+end)/2,end)}
  }
 }else{add(r.a.g,r.a.d,0,(r.enter+r.leave)/2);add(r.b.g,r.b.d,(r.enter+r.leave)/2,r.L)}
 const ids=new Set();
 const effect=(p,id,span,depth,kind,speed,lo=0,hi=r.L)=>{
  const {s,gap}=nearestTravel(r,p,lo,hi);
  if(gap>span*r.px*.5+.26||ids.has(id))return;
  r.effects.push({id,s,kind,speed:Math.max(1.65,Math.min(speed,roadSpeed(roadsUsed.find(t=>s>=t.lo&&s<=t.hi)?.g||roadsUsed[0].g)*.68))/3.6,dist:2.1+depth*r.px*.5});
  ids.add(id)
 };
 for(const o of doc.items){
  if(o.k==='cross'&&o.kind==='cross'){
   const q=nearestTravel(r,o.p[0]),b=bodyAt(r,q.s),angle=o.angle*Math.PI/180;
   if(Math.abs(b.u*Math.cos(angle)+b.v*Math.sin(angle))>.45)effect(o.p[0],o.id,o.w,o.depth,'Yaya geçidi',10)
  }
 }
 for(const {g,d,lo,hi} of roadsUsed){
  if(lo>=hi)continue;
  const start=transitionProject(g,posAt(r.way,lo/r.px)).s,end=transitionProject(g,posAt(r.way,hi/r.px)).s;
  const where=s=>nearestTravel(r,at(g,s),lo,hi).s;
  let signCap=Infinity,from=lo;
  for(const f of posted(g,d)){
   if((f.s-end)*d>0)break;
   const gap=(f.s-start)*d;
   if(['limit','zone','endLimit','endBan'].includes(f.type)){
    const u=gap>0?where(f.s):lo;
    if(u>from&&isFinite(signCap))r.posted.push({from,to:u,cap:signCap});
    signCap=['limit','zone'].includes(f.type)?f.speed/3.6:Infinity;from=u
   }
   if(gap>=0&&/^(school|crossing)/.test(f.type)){
    if(!r.effects.some(t=>t.kind==='Yaya geçidi'&&Math.abs(t.s-where(f.s))<9))effect(at(g,f.s),f.id,width(g.o),2/r.px,'Yaya geçidi',10,lo,hi)
   }
  }
  if(isFinite(signCap))r.posted.push({from,to:hi,cap:signCap});
  for(const o of doc.items)if(o.k==='bump'&&o.rid===g.o.id){
   const s=o.at*g.L;
   if((s-start)*d<-lw(g)*.4||(end-s)*d<-lw(g)*.4)continue;
   for(const [off,w] of bumpRanges(g,s,o))effect(at(g,s,off),o.id,w,o.depth,'Kasis',({rubber:9,metal:8,zebra:13,striped:11})[o.model]||11,lo,hi)
  }
  const a=g.park;
  if(!a||g.o.dir||a.clear>5.18||separate(g.o))continue;
  const rank=posted(g,d).some(f=>f.type==='giveWay')?-2:posted(g,d).some(f=>f.type==='passFirst')?2:(d>0?a.right:a.left)?0:1;
  for(const row of parkingRows(g)){
   const first=d>0?row.start:row.end,final=d>0?row.end:row.start;
   if((first-end)*d>0||(final-start)*d<0)continue;
   const entry=where(first),exit=where(final);
   const stop=clamp(entry-11.4,lo,hi);
   r.rows.push({key:row.key,d,start:entry,end:Math.min(hi,exit+9.5),stop,narrow:a.pocket,rank})
  }
 }
 r.rows.sort((a,b)=>a.start-b.start);
 for(const t of r.posted){
  for(let i=Math.max(0,Math.floor(t.from/r.ds));i<=Math.min(r.limits.length-1,Math.ceil(t.to/r.ds));i++)r.limits[i]=Math.min(t.cap,r.limits[i])
 }
 for(let i=r.limits.length-2;i>=0;i--)r.limits[i]=Math.min(r.limits[i],Math.sqrt(r.limits[i+1]**2+5.2*r.ds))
}
function driver(f,c){
 const rnd=randomStream((f.cfg.seed^Math.imul(c.id,721069))>>>0);
 const h=rnd(),a=clamp(h+(f.fast?.18:0),0,1.15);
 c.style=a<.25?'Sakin':a<.65?'Dengeli':a<.91?'Atak':'Çok agresif';
 c.factor=.81+a*.26;c.accel=.148+a*.152;c.brakeRate=2.78+a*1.13;
 c.gap=6.03-a*.96;c.headway=1.25-a*.38;
 c.events=c.r.effects.filter(t=>t.kind!=='Yaya geçidi'||rnd()<.34);
 if(c.r.sections)c.v=Math.min(c.v,1.2);
 return c
}
function requestRange(c,control){
 const speed=c.v;
 return Math.max(control==='priority'?5:2.5,speed*.94,speed**2/(2*c.brakeRate)+speed*(control==='priority'?.55:.26)+1.2)
}
function desiredV(c,s=c.s,v=c.v,step=1,predict=false){
 const r=c.r;
 let speed=Math.min(v+c.accel*step,r.limits[Math.min(r.limits.length-1,Math.floor(s/r.ds))]*c.factor);
 let reason='';
 if(r.pass&&s>=r.pass.from-5&&s<=r.pass.to){speed=Math.min(speed,7.8);reason='Otobüsü geçiyor'}
 if(c.rollLine!=null&&s<c.rollLine+1.1){
  const cap=Math.sqrt(3.55**2+4.8*Math.max(0,c.rollLine-s));
  if(speed>cap){speed=cap;reason='DUR · yaklaşım boş'}
 }
 for(const t of r.posted)if(s>=t.from&&s<=t.to)speed=Math.min(speed,t.cap);
 for(const t of c.events){
  if(t.kind==='Yaya geçidi'&&live().crosswalkSlow===false)continue;
  const gap=t.s-s;if(gap< -t.dist||gap>60)continue;
  const cap=Math.sqrt(t.speed**2+4.9*Math.max(0,gap-t.dist));
  if(speed>cap-.001){speed=Math.min(speed,cap);reason=t.kind}
 }
 for(const t of r.rows)if(t.end>=s){
  // The reservation covers this row only. Reduce speed again before
  // the refuge, the parking manoeuvre or a different row.
  const held=c.street;
  const clear=t.narrow&&held&&!held.g.singleTrack&&!c.bus&&!c.meet&&
   held.keys.includes(t.key)&&held.exit-s>spacing&&s>=r.parkOut&&s+spacing<r.parkIn;
  const max=t.narrow?(clear?4.95:3.7):c.meet?4.95:Infinity;
  const cap=Math.sqrt(max*max+4.7*Math.max(0,t.start-s-7));
  if(speed>cap){speed=cap;reason=t.narrow?'Dar yol':'Karşılıklı geçiş'}
 }
 if(r.sections){
  const left=Math.max(0,r.L-s);
  if(r.reverse&&s<r.reverse)speed=Math.min(speed,1.6,Math.sqrt(3.1*(r.reverse-s)));
  const stop=Math.sqrt(4.25*left);
  if(stop<speed||left<2){speed=Math.min(stop,speed);reason=r.arrive?'Park ediyor':'Sağa yanaşıyor'}
 }
 if(!predict&&reason&&!c.reason)c.reason=reason;
 return speed
}


// Consolidate physically connected, overlapping junction envelopes. A short
// connector is internal to the junction, but its permitted direction remains.
function groupNodes(){
 const groups=new Map(),owners=new Map(),near=[];
 for(const g of roads){g.interiorOnly=false;g.innerEnds=new Set()}
 // Both ends of a short subdivision can be seated on the same pin.
 // It has pavement, but no outward lane, spawn point or route endpoint.
 const stubs=new Set();
 for(const g of roads){
  const [a,b]=g.o.pins||[];
  if(a?.n&&a.n===b?.n&&g.L<=lw(g)*.85)stubs.add(g)
 }
 for(const j of nodes){
  if(!j.ring&&!j.fork&&j.arms.some(a=>stubs.has(a.g))){
   j.internal=new Set(j.arms.filter(a=>stubs.has(a.g)).map(a=>a.g));
   j.arms=j.arms.filter(a=>!stubs.has(a.g));
   j.type=j.arms.length===3?'tee':j.arms.length===2?'seam':'cross'
  }
  groups.set(j,[j]);
  if(j.ring||j.type==='uturn'||j.arms.length<2)continue;
  for(const a of j.arms){
   if(!owners.has(a.g))owners.set(a.g,new Map());
   owners.get(a.g).set(j,a.s)
  }
 }
 const links=[];
 for(const [g,set] of owners){
  const sorted=[...set].sort((a,b)=>a[1]-b[1]);
  for(let i=1;i<sorted.length;i++){
   const [a,s]=sorted[i-1],[b,t]=sorted[i];
   if(a.arms.concat(b.arms).some(u=>u.g.o.level!==g.o.level))continue;
   const W=j=>Math.max(lw(g)*.7,...j.arms.filter(u=>u.g!==g).map(u=>width(u.g.o)*.5));
   const limit=Math.max(lw(g)*2.92,W(a)+W(b)+lw(g)*1.35);
   const score=(t-s)/limit;
   if(score<=1.001||dist(a.p,b.p)<lw(g)*.5)near.push({a,b,g,score,limit});
   links.push({a,b,g,s,t})
  }
 }
 for(const {a,b,limit} of near.sort((a,b)=>a.score-b.score)){
  const A=groups.get(a),B=groups.get(b);if(A===B)continue;
  const union=A.concat(B);
  if(union.length>9||A.some(x=>B.some(y=>dist(x.p,y.p)>limit*1.72)))continue;
  for(const j of union)groups.set(j,union)
 }
 const pool=[];
 for(const all of new Set(groups.values())){
  if(all.length===1){pool.push(all[0]);continue}
  const border=all.flatMap(j=>j.arms),kept=new Set(border),graph=new Map(all.map(j=>[j,[]]));
  const internal=new Set(all.flatMap(n=>[...n.internal||[]]));
  for(const {a,b,g,s,t} of links){
   if(!graph.has(a)||!graph.has(b))continue;
   internal.add(g);
   for(const arm of border)if(arm.g===g&&(arm.j===a&&arm.step===1||arm.j===b&&arm.step===-1))kept.delete(arm);
   if(count(g,1)&&!roadClosed(g,1,s,t))graph.get(a).push({next:b,g,d:1,from:s,to:t});
   if(count(g,-1)&&!roadClosed(g,-1,t,s))graph.get(b).push({next:a,g,d:-1,from:t,to:s})
  }
  const arms=[...kept];
  if(arms.length<2||arms.length>14){pool.push(...all);continue}
  const p=[0,1].map(i=>all.reduce((x,j)=>x+j.p[i],0)/all.length);
  const j={p,arms,type:arms.length===3?'tee':arms.length===2?'seam':'cross',ins:[],outs:[],moves:[],cluster:all.length,paths:new Map(),internal};
  for(const a of border)if(!kept.has(a)&&endAt(a.g,a.s)!==-1)a.g.innerEnds.add(endAt(a.g,a.s));
  for(const g of internal)if(!arms.some(a=>a.g===g)&&owners.get(g)?.size===all.filter(n=>n.arms.some(a=>a.g===g)).length)g.interiorOnly=true;
  for(const a of arms){a.origin=a.j;a.j=j}
  for(const root of all){
   const paths=new Map([[root,[]]]);
   for(const [u,path] of paths)for(const leg of graph.get(u))if(!paths.has(leg.next))paths.set(leg.next,[...path,leg]);
   j.paths.set(root,paths)
  }
  pool.push(j)
 }
 for(const g of stubs)if(!pool.some(j=>j.arms.some(a=>a.g===g))){
  g.interiorOnly=true;g.innerEnds=new Set([0,1])
 }
 nodes=pool
}
function viaConnector(x,part){
 const {j,a,b}=x,route=j.paths.get(a.arm.origin)?.get(b.arm.origin);
 if(!route?.length)return null;
 const knots=[{p:a.p,v:a.v}];
 for(const {g,d,from,to} of route){
  const s=(from+to)/2,i=Math.min(count(g,d)-1,Math.max(a.i,0)),p=at(g,s,laneMid(g,d,i,s)),v=vec(at(g,from),at(g,to));
  if(dist(last(knots).p,p)>j.lw*.48&&dist(p,b.p)>j.lw*.48)knots.push({p,v})
 }
 knots.push({p:b.p,v:b.v});
 const ps=[];
 for(let i=1;i<knots.length;i++){
  const t=knots[i-1],q=knots[i],h=part*dist(t.p,q.p);
  ps.push(...cubic(t.p,q.p,t.v,q.v,h,h,20))
 }
 return ps
}

function neighbourhoodDemo(){
 const d=newDoc(300,194,'Mahalle · Atölye Caddesi');
 d.unit='m';d.scale=1;d.snap=true;
 const add=(k,p,v={})=>{const o=item(k,p,{...clone(templates[k]),...v});d.items.push(o);return o};
 const box=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
 add('grass',box(0,0,300,194),{tone:'#dae5ce',fill:'custom'});
 add('grass',box(86,28,124,48),{tone:'#e7e3d6',fill:'custom'});
 add('grass',box(86,112,124,52),{tone:'#ebe6da',fill:'custom'});
 const street=(name,p,v={})=>add('road',p,{name,lw:3.45,walk:1.5,arrows:false,...v});
 const h=street('Atölye Caddesi',[[9,95],[291,95]],{lw:3.65});
 const g=street('Çınar Sokak',[[73,10],[73,184]],{lw:3.18,curbPark:'left',parkPct:75});
 const a=street('Okul Sokak',[[225,10],[225,184]],{lw:3.15,curbPark:'both',parkPct:60});
 street('Pazar Sokak',[[73,20],[225,20]],{lw:3.05,curbPark:'both',parkPct:70});
 street('Bahçe Sokak',[[73,174],[225,174]],{lw:3.25,curbPark:'right'});
 street('Garaj yolu',[[156,95],[156,146]],{service:true,lw:2.55,mark:'none',line:false,walk:0});
 const house=(x,y,w,b,name,use='home',tone='#d3ba9b')=>add('building',box(x,y,w,b),{name,use,tone,weight:use==='home'?6:9});
 house(12,63,30,17,'Batı evleri');house(17,108,27,21,'Fırın','shop','#e9b892');
 house(43,15,20,25,'Apartman 1');house(37,147,27,21,'Apartman 2');
 house(93,34,33,20,'Bahçe evleri');house(163,31,37,30,'Kütüphane','public','#b4c5d1');
 house(93,120,46,34,'İş merkezi','work','#b4c5d1');house(167,120,32,28,'Atölye','work','#c6bfd9');
 house(239,25,44,35,'İlkokul','school','#efc29f');house(249,113,34,24,'Market','shop','#e9b892');
 house(239,150,28,21,'Doğu evleri');house(249,67,30,16,'Sağlık ocağı','public','#b4c5d1');
 add('poi',[[135,129]],{name:'Garaj',use:'work',weight:7,w:3.6});
 add('poi',[[275,102]],{name:'Durak',use:'hub',weight:5,w:3.6});
 add('bump',[[0,0]],{rid:a.id,at:.31,model:'rubber'});
 add('bump',[[0,0]],{rid:g.id,at:.75,model:'striped'});
 add('cross',[[200,95]],{w:7.3,depth:3,align:false});
 add('cross',[[73,109]],{w:6.4,angle:90,depth:2.8,align:false});
 const pole=(g,at,side,type)=>add('sign',[[0,0]],{rid:g.id,at,side,face:side>0?'ab':'ba',mount:'outside',w:5.6,gap:1,stack:[faceData({type})]});
 pole(a,.425,1,'yield');pole(g,.58,-1,'stop');pole(h,.202,1,'priority');
 d.simulation={driving:'aggressive',rules:[],stud:0,hatch:false,region:regionSettings({rate:900,polygon:box(52,67,197,50)})};
 return d
}
