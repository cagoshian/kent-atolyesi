// Scheduled service. Distances are metres, times are tenths of a second.
const midiLength=6.05,midiWidth=2.05;
function stopVertices(links,px){
 const result=new Map(),used=new Set(doc.items.filter(o=>o.k==='bus').flatMap(o=>o.via));
 for(const stop of doc.items){
  if(stop.k!=='busStop'||!used.has(stop.id))continue;
  const g=geoms.get(stop.rid);if(!roadLike(g?.o))continue;
  const d=g.o.dir||stop.side,idx=d===stop.side?count(g,d)-1:0;
  let bay=null,s=g.L*stop.at,atStop=s;
  for(const t of g.o.pockets||[])if(t.kind==='minibus'&&t.side===stop.side){
   const span=baySpan(g,t);
   if(s<span.begin||s>span.end||t.w*px<midiWidth+.08||(span.exit-span.full)*px<midiLength+.25)continue;
   const h=(midiLength*.5+.1)/px;
   atStop=clamp(s,span.full+h,span.exit-h);
   bay=t;break
  }
  let score=Infinity,best=null;
  for(const l of links){
   if(l.g!==g||l.d!==d||l.change||l.i!==idx)continue;
   const steps=l.pts.length-1,total=l.way.L*px;
   if(total<midiLength+.25)continue;
   const pad=Math.ceil(steps*3.18/total);
   const endPad=Math.ceil(steps*Math.max(3.65,(l.b.stopBack||0)+.98)/total);
   if(pad+endPad>steps)continue;
   const i=clamp(Math.round((atStop-l.startS)/(l.endS-l.startS)*steps),pad,steps-endPad);
   const spot=l.startS+(l.endS-l.startS)*i/steps;
   const error=Math.abs(spot-atStop)*px;
   if(error>Math.max(10,2.5*lw(g)*px)||error>=score)continue;
   score=error;best={stop,g,d,spot,l,i,bay:error<.7?bay:null,entries:[]}
  }
  if(!best)continue;
  result.set(stop.id,best);
  best.l.marks.push({i:best.i,place:best,service:true})
 }
 return result
}
function compileBuses(net,stops){
 const plans=[],warnings=[];
 for(const line of doc.items)if(line.k==='bus'){
  const check=lineRoutes.get(line.id);
  if(!check||check.error){warnings.push(line.code+' · '+(check?.error||'Güzergâh eksik'));continue}
  const calls=[],route=[];
  let error='';
  for(const leg of lineLegs(busSequence(line))){
   const a=stops.get(leg.from),b=stops.get(leg.to);
   if(!a||!b){error=(transitById.get(!a?leg.from:leg.to)?.name||'Durak')+' · Yanaşılabilir şerit bulunamadı.';break}
   const edges=orderedPath(a.entries[0],b.entries[0],leg.marks,line.strict,a.stop,b.stop);
   if(!edges?.length){error=a.stop.name+' → '+b.stop.name+' · Şerit, levha, durak tarafı veya seçilen yollar geçişe izin vermiyor.';break}
   if(!calls.length)calls.push({...a,after:0});
   route.push(...edges);calls.push({...b,after:route.length})
  }
  if(!route.length||error){warnings.push(line.code+' · '+(error||'İki durak gerekli.'));continue}
  const loop=line.via[0]===last(line.via);
  const local=route.slice(),px=net.px;
  // Move only this bus's path into the bay. Preserve shared road edges,
  // intersection identity and the trajectories used by other services.
  for(const c of calls)if(c.bay){
   const span=baySpan(c.g,c.bay);
   // The kerb can continue through a junction. A bus still has to
   // ease onto the selected movement before leaving this road link.
   if(span.openA){
    span.begin=Math.min(c.l.startS,c.l.endS);
    span.full=Math.min(c.spot,span.begin+Math.max(span.tap,4/px))
   }
   if(span.openB){
    span.end=Math.max(c.l.startS,c.l.endS);
    span.exit=Math.max(c.spot,span.end-Math.max(span.tap,4/px))
   }
   c.dockSpan=span;
   const shift=k=>{
    const e=local[k];
    if(!e||e.road!==c.g||e.d!==c.d||!e.link)return false;
    const s=e.s0*c.g.L,t=e.s1*c.g.L;
    if(Math.min(s,t)>span.end||Math.max(s,t)<span.begin)return false;
    const pts=e.way.pts.map((p,i)=>{
     const u=s+(t-s)*i/(e.way.pts.length-1);
     if(u<=span.begin||u>=span.end)return p;
     const f=easeRoad(Math.min((u-span.begin)/Math.max(.01,span.full-span.begin),(span.end-u)/Math.max(.01,span.end-span.exit),1));
     const mid=bayEdge(c.g,c.bay,u,0)+c.bay.side*c.bay.w*.5;
     return mix(p,at(c.g,u,mid),f)
    });
    const way=makePath(pts);
    local[k]={...e,way,L:way.L*px};return true
   };
   for(let k=c.after-1;k>=0&&shift(k);k--){}
   for(let k=c.after;k<local.length&&shift(k);k++){}
  }
  const a=calls[0],b=last(calls);
  const r=itinerary(net,{name:a.stop.name},{bus:true,route:local,target:{name:b.stop.name}});
  for(const [i,c] of calls.entries()){
   c.s=c.after?r.sections[c.after-1].end:0;
   if(!c.bay||i===calls.length-1)continue;
   // Locate the actual taper on the kerb lane, including long bays and reverse travel.
   const span=c.dockSpan,sign=c.d;
   const end=sign===1?span.end:span.begin,merge=end-sign*(sign===1?span.end-span.exit:span.full-span.begin)*.72;
   const lane=u=>at(c.g,u,laneMid(c.g,sign,c.l.i,u));
   const p=lane(merge),v=vec(lane(clamp(merge-sign*.18/px,0,c.g.L)),lane(clamp(merge+sign*.18/px,0,c.g.L)));
   const until=Math.min(r.L,c.s+span.len*px+8);
   const exit=nearestTravel(r,lane(end),c.s,until).s;
   c.merge={x:p[0]*px,y:p[1]*px,u:v[0],v:v[1],level:c.g.o.level,len:midiLength,wid:midiWidth,
     clear:Math.min(r.L,exit+1.2),time:Math.sqrt(Math.max(0,exit-c.s)/.73)}
  }
  if(loop&&calls[0].merge)last(calls).merge=calls[0].merge;
  if(r.L<1||calls.some((c,i)=>i&&c.s-calls[i-1].s<.8)){warnings.push(line.code+' · Duraklar birbirine çok yakın.');continue}
  const period=line.headway*600;
  const circuit=Math.max(1,Math.ceil((r.L/6+(calls.length-1)*15)*10/period));
  plans.push({line,calls,r,loop,period,circuit})
 }
 return {plans,warnings}
}
function createOperations(net){
 const runs=net.ops.plans.map(p=>({...p,due:0,active:0,started:0,laps:0,visits:0})),rail=[];
 for(const line of net.service.lines)if(line.rail){
  const g=geoms.get(line.o.id);
  for(const d of [1,-1]){
   const calls=d===1?line.calls.slice():line.calls.slice().reverse();
   const timetable=[];let t=0;
   for(const [i,c] of calls.entries()){
    const next=calls[i+1];
    const length=next?Math.abs(next.s-c.s):0;
    // Trapezoidal run with acceleration and braking at the platforms.
    const v=Math.min(12,Math.sqrt(length*1.2)),ramp=v/1.2,travel=v?length/v+ramp:0;
    const dwell=i===0?5:next?24:6;
    timetable.push({at:t,start:t+dwell,end:t+dwell+travel,v,ramp,length,c,next});
    t+=dwell+travel
   }
   rail.push({line,g,d,timetable,due:0,duration:t,period:line.interval*600})
  }
 }
 return {runs,rail,trains:[],serial:0,finished:0,passed:0,visits:0,merged:0,trainStops:0}
}
function regionReady(d){
 return !!(d.net.origins.length||d.cfg.fleetOn&&(d.ops.runs.length||d.ops.rail.length))
}
// Waiting services request a gap only at departure. A car too near to
// stop comfortably clears the point first. Traffic passes a parked bus freely.
function reserveMerge(d,at,bus=null){
 d.ops.slots.push({at,bus})
}
function serviceRoom(d,c,room){
 if(!d.ops.slots.length)return room;
 const b=c.body;
 for(const {at,bus} of d.ops.slots){
  if(bus===c||b.level!==at.level||b.u*at.u+b.v*at.v<.78)continue;
  const x=at.x-b.x,y=at.y-b.y,ahead=x*b.u+y*b.v;
  if(ahead<0||ahead>65||Math.abs(x*b.v-y*b.u)>2.12)continue;
  const left=ahead-(c.bus?8.2:7.15);
  if(left<-.002||left>=room||left+.38<c.v*c.v/(2*c.brakeRate))continue;
  room=Math.max(0,left)
 }
 return room
}
function launchServices(d){
 d.ops.slots=[];
 for(const c of d.cars)if(c.bus){
  const stop=c.bus.calls[c.call];
  if(c.merge&&c.s>=c.merge.clear)c.merge=null;
  if(c.merge)reserveMerge(d,c.merge,c);
  else if(stop?.merge&&c.pauseUntil!=null&&d.clock>=c.pauseUntil+40)reserveMerge(d,stop.merge,c)
 }
 const {runs,rail,trains}=d.ops;
 if(d.arrivals&&d.cfg.fleetOn){
  for(const run of runs){
   if(d.clock<run.due||run.loop&&run.active>=run.circuit)continue;
   const r=run.r,a=r.first;
   if(spawnReserved(d,r)||!canStartStreet(d,r)||d.cars.some(c=>{
    if(overlaps(c.body,a,.9))return true;
    if(c.body.level!==a.level||c.v<.5)return false;
    const x=a.x-c.body.x,y=a.y-c.body.y,front=x*c.body.u+y*c.body.v;
    // Do not materialise a departing bus inside another driver's stopping distance.
    return front>0&&front<6.3+c.v*.3+c.v*c.v/(2*c.brakeRate)&&Math.abs(x*c.body.v-y*c.body.u)<2.25
   })){
    if(!run.calls[0].bay&&d.clock-run.due>=25)reserveMerge(d,a);
    continue
   }
   const id=-(++d.ops.serial);
   const c=driver(d,{id,paint:0,r,created:d.clock,born:d.clock,body:a,previous:a,s:0,v:0,idx:0,permit:false,still:0,stopped:0,reason:'',blockedBy:0,bus:run,call:0,lap:0});
   Object.assign(c,{style:'Midibüs · '+run.line.code,factor:.91,accel:.148,brakeRate:2.95,headway:1.24,gap:6.25});
   d.cars.push(c);run.started++;run.active++;run.due=d.clock+run.period;
  }
  for(const plan of rail)if(d.clock>=plan.due){
   trains.push({plan,born:d.clock,idx:-1});plan.due=d.clock+plan.period
  }
 }
 d.ops.trains=trains.filter(t=>{
  const plan=t.plan,sec=(d.clock-t.born)/10;
  if(sec>=plan.duration)return false;
  while(t.idx<plan.timetable.length-1&&(t.idx<0||sec>=plan.timetable[t.idx].end)){t.idx++;d.ops.trainStops++}
  const f=plan.timetable[t.idx],x=Math.max(0,sec-f.start),remain=f.end-sec;
  const offset=sec<=f.start||!f.length?0:x<f.ramp?.6*x*x:remain<f.ramp?f.length-.6*remain**2:f.v*(x-f.ramp/2);
  t.waiting=sec<f.start;t.station=f.c;t.next=f.next;t.s=(f.c.s+plan.d*offset)/d.px;
  t.p=at(plan.g,t.s);return true
 })
}
function stopBus(d,c){
 const q=c.bus.calls[c.call];
 if(!q)return false;
 if(q.s-c.s>.015)return false;
 if(c.pauseUntil==null){
  c.pauseUntil=d.clock+(c.call===0?55:c.call===c.bus.calls.length-1&&!c.bus.loop?60:150);
  d.ops.visits++;c.bus.visits++
 }
 if(d.clock>=c.pauseUntil){
  if(q.merge){
   const probe=q.merge;
   const busy=d.cars.find(t=>{
    if(t===c||t.body.level!==probe.level||t.body.u*probe.u+t.body.v*probe.v<.6)return false;
    const x=t.body.x-probe.x,y=t.body.y-probe.y,ahead=x*probe.u+y*probe.v;
    const clearance=t.bus?7.9:6.9;
    return Math.abs(x*probe.v-y*probe.u)<2.08&&ahead<clearance+1.4&&ahead>-(clearance+t.v*(probe.time+.55))
   });
   if(busy){c.reason='Cepten çıkış · yol ver';c.blockedBy=busy.id;return true}
   c.merge=probe;reserveMerge(d,probe,c);
   d.ops.merged++
  }
  c.call++;c.pauseUntil=null;c.still=0;return false
 }
 c.reason=(q.bay?'Durak cebinde':'Durakta')+' · '+q.stop.name;
 return true
}
function finishBusTrip(d,c){
 const run=c.bus;
 if(c.call<run.calls.length)return false;
 if(run.loop&&d.arrivals){
  c.lap++;run.laps++;c.fullStop=false;c.merge=run.calls[0].merge||null;
  Object.assign(c,{s:0,v:0,idx:0,permit:false,dynLine:null,servedStop:null,stopGate:null,stopped:0,ready:null,still:0,rollLine:null,granted:0,body:c.r.first,previous:c.r.first,call:1,reason:'Ring devam ediyor',planTick:-1});
  return false
 }
 run.active--;d.ops.finished++;return true
}

// A passing car temporarily follows a private subpath. Its remaining
// itinerary, permissions and any shared cached path stay unchanged.
function busPassPose(r,s){
 const len=r.len||lenCar;
 const p=r.pass;
 if(!p||s<=p.from||s>=p.to)return pose(r.way,s/r.px,len/r.px);
 const f=(s-p.from)/(p.to-p.from);
 return pose(p.way,p.way.L*f,len/r.px)
}
function planBusPasses(d){
 const waiting=[];
 for(const c of d.cars){
  if(c.bus){
   const call=c.bus.calls[c.call];
   if(call&&!call.bay&&(c.pauseUntil!=null?c.pauseUntil>d.clock+30:call.s-c.s<12&&c.v<8.5))waiting.push(c)
  }
  if(c.r.pass&&c.s>=c.r.pass.to){if(c.r.pass.bus!=null)d.ops.passed++;c.r=c.r.original;c.planTick=-1}
 }
 if(!waiting.length)return;
 for(const c of d.cars){
  if(c.bus||c.r.pass||c.r.reverse&&c.s<=c.r.reverse)continue;
  const e=c.section.e,g=e.road;
  if(!g||g.o.k!=='road'||g.park||!e.link||e.change||count(g,e.d)<2)continue;
  for(const t of waiting){
   const call=t.bus.calls[t.call];
   if(call?.g!==g||e.d!==call.d||call.l.i!==e.link.i)continue;
   const a=c.body,b=bodyAt(t.r,call.s),dx=b.x-a.x,dy=b.y-a.y;
   if((t.body.x-a.x)*a.u+(t.body.y-a.y)*a.v<6.3||dx*a.u+dy*a.v<9||Math.hypot(dx,dy)>37||a.u*b.u+a.v*b.v<.82)continue;
   const r=c.r,near=nearestTravel(r,b.p,c.s,c.s+42);
   if(near.gap>1.5||near.s-c.s<12.5||near.s-c.s>33||r.L-near.s<23)continue;
   const from=Math.max(c.s,near.s-20),to=near.s+20;
   const neighbor=e.link.i>0?e.link.i-1:e.link.i+1;
   const pts=[];let good=true;
   const N=Math.ceil((to-from)*2);
   for(let i=0;i<=N;i++){
    const s=from+(to-from)*i/N,part=roadSection(r,s).e;
    if(part.road!==g||part.d!==e.d||part.change||part.link?.i!==e.link.i){good=false;break}
    const u=posAt(r.way,s/d.px),q=transitionProject(g,u);
    const ratio=easeRoad(Math.min((s-from)/(near.s-4.5-from),(to-s)/(to-near.s-5)));
    const h=laneMid(g,e.d,neighbor,q.s);
    pts.push(mix(u,at(g,q.s,h),ratio))
   }
   if(!good)continue;
   const way=makePath(pts),probe={way,px:d.px};
   for(let i=0;i<=N;i+=2){
    const s=way.L*d.px*i/N,bod=bodyAt(probe,s);
    bod.level=e.level;
    if(!d.net.clear(bod.p,[bod.u,bod.v],e.level)||overlaps(b,bod,.42)||
      d.cars.some(other=>other!==c&&other!==t&&overlaps(other.body,bod,.48))){good=false;break}
   }
   if(!good)continue;
   // Protect the adjacent lane from a closing vehicle behind.
   if(d.cars.some(other=>{
    if(other===c||other===t||other.body.level!==a.level)return false;
    const w=other.body,x=w.x-a.x,y=w.y-a.y,back=-(x*a.u+y*a.v);
    const side=y*a.u-x*a.v;return back>=0&&back<=Math.max(7,other.v*1.8)&&Math.abs(side-(neighbor-e.link.i)*lw(g)*d.px)<2&&a.u*w.u+a.v*w.v>.75
   }))continue;
   c.r={...r,original:r,pass:{way,from,to,bus:t.id}};c.planTick=-1;break
  }
 }
}
function operationsPanel(d){
 const n=d.net.service.count;
 if(!n)return '';
 return sect(heading('Hat araçları',badge(d.cfg.fleetOn?(d.ops.runs.length+d.ops.rail.length?'Etkin':'Hatları kontrol et'):'Kapalı'))+
  (d.cfg.fleetOn?'<div class="fxCounts modeCounts"><div><b id="busLive">0</b>Otobüs</div><div><b id="railLive">0</b>Metro</div><div><b id="busVisits">0</b>Durak ziyareti</div></div>'+
   '<div id="fleetRows"></div>'+(!d.net.origins.length?tip('Araçlar tarifeye göre çalışır. Otomobil talebi için birbirine ulaşabilen iki hedef ekle.'):''):
   tip('Talep ayarlarından seferleri açabilirsin.'))+
  d.net.ops.warnings.map(w=>note(esc(w))).join(''))
}
function operationsStats(d,txt){
 const el=$('fleetRows');if(!el)return;
 const buses=d.cars.filter(t=>t.bus&&visibleCar(d,t)),trains=d.ops.trains.filter(t=>!d.zone.length||inside(t.p,d.zone));
 txt('busLive',buses.length);txt('railLive',trains.length);txt('busVisits',d.ops.visits);
 const row=(col,code,status)=>'<div class="liveLine"><b style="background:'+col+'">'+esc(code)+'</b><span>'+esc(status)+'</span></div>';
 let html=buses.slice(0,6).map(c=>row(c.bus.line.tone,c.bus.line.code,(c.pauseUntil!=null?'Durakta · ':'→ ')+(c.bus.calls[c.call]?.stop.name||'Son durak'))).join('');
 html+=trains.slice(0,4).map(t=>row(t.plan.line.o.tone,t.plan.line.o.code,(t.waiting?'İstasyonda · ':'→ ')+(t.waiting?t.station:t.next)?.stop.name)).join('');
 const hidden=buses.length+trains.length-Math.min(buses.length,6)-Math.min(trains.length,4);
 if(hidden>0)html+=tip('+'+hidden+' araç');
 if(html!==el._lines){el.innerHTML=html;el._lines=html}
}
function busInfo(c){
 const q=c.bus.calls[c.call];
 return metric('Hız',Math.round(c.v*3.6)+' km/sa')+
 metric('Sefer',c.bus.loop?'Ring · '+(c.lap+1)+'. tur':'Tek yön')+
 (q?metric(c.pauseUntil!=null?'Durak':'Sıradaki durak',esc(q.stop.name))+metric('Yanaşma',q.bay?'Durak cebi':'Taşıt şeridi'):'')+
 metric('Durum',esc(c.reason||'İlerliyor'))+metric('Kapasite',c.bus.line.capacity+' kişi')
}
function paintMidi(c,pos,v,selected){
 const scale=Math.max(1.85,z/district.px),L=midiLength*scale,W=midiWidth*scale;
 const [x,y]=screen(pos),tone=c.bus.line.tone;
 car.save();car.translate(x,y);car.rotate(Math.atan2(v[1],v[0]));
 const rect=(u,q,l,h,f,r=.3)=>{
  car.beginPath();car.roundRect(u*L,q*W,l*L,h*W,Math.min(W*r,Math.min(l*L,h*W)*.48));car.fillStyle=f;car.fill()
 };
 rect(-.5,-.5,1,1,tone,.17);car.lineWidth=selected?2:1;car.strokeStyle=selected?'#ffdc47':'#fff';car.stroke();
 if(L>15){
  rect(-.395,-.41,.735,.82,'#e4ebed',.09);rect(.34,-.395,.1,.79,'#173749',.09);
  rect(-.29,-.25,.16,.5,'#a5b7c0',.09);rect(.075,-.22,.13,.44,'#6a8597',.1);
  for(const u of [-.42,.23])rect(-.49,u,.05,.19,c.brake?'#ff3724':'#a32c25',.05)
 }
 car.restore();serviceBadge(x,y-W*.6,c.bus.line.code,tone,c.pauseUntil!=null)
}
function serviceBadge(x,y,code,tone,waiting){
 car.save();car.font='bold 10px Inter,sans-serif';car.textAlign='center';car.textBaseline='middle';
 const w=car.measureText(code).width+11;
 car.beginPath();car.roundRect(x-w/2,y-17,w,15,4);car.fillStyle=tone;car.fill();car.strokeStyle=waiting?'#ffda70':'white';car.lineWidth=waiting?2:1;car.stroke();
 car.fillStyle='#fff';car.fillText(code,x,y-9);car.restore()
}
function paintTrains(d){
 for(const t of d.ops.trains){
  const {line,g,d:dir}=t.plan,q=screen(t.p);
  if(d.zone.length&&!inside(t.p,d.zone))continue;
  const meter=z/d.px,offset=Math.max(2.9,1.72*meter),len=clamp(13.8*meter,8,150),wid=clamp(2.92*meter,4,37);
  const n=Math.max(1,Math.min(4,Math.floor((g.L*z)/(len+1))));
  const center=clamp(t.s,(n/2-.5)*len/z,g.L-(n/2-.5)*len/z);
  let X=q[0],Y=q[1];
  for(let i=0;i<n;i++){
   const s=clamp(center+dir*((n-1)/2-i)*(len+1)/z,0,g.L),pose=frame(g,s);
   const normal=unit(pose.n),p=screen(at(g,s)),x=p[0]+normal[0]*offset*dir,y=p[1]+normal[1]*offset*dir;
   if(i===Math.floor(n/2)){X=x;Y=y}
   car.save();car.translate(x,y);car.rotate(Math.atan2(-normal[0]*dir,normal[1]*dir));car.fillStyle=line.o.tone;
   car.beginPath();car.roundRect(-len/2,-wid/2,len,wid,Math.min(3,wid/3));car.fill();car.lineWidth=.9;car.strokeStyle='white';car.stroke();
   if(len>12){
    car.fillStyle='#e9edef';car.fillRect(-len*.35,-wid*.28,len*.64,wid*.56);
    car.fillStyle='#23455d';car.fillRect(len*.32,-wid*.29,len*.09,wid*.58)
   }
   car.restore()
  }
  serviceBadge(X,Y-wid*.62,line.o.code,line.o.tone,t.waiting)
 }
}
