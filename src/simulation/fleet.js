// Local intersection traffic. Distances in the engine are metres. Only
// user choices are serialized. The world-space paths remain derived data.
const controls={auto:'Otomatik',priority:'Ana yol',equal:'Eşit',yield:'Yol ver',stop:'DUR'};
const volumeNames={low:'Düşük',normal:'Orta',high:'Yoğun'};
const lenCar=4.25,wCar=1.78,minSpace=1.45,stopSpeed=1/3.6,spacing=lenCar+minSpace;
let fleet=null,multi=true;
const inFlow=()=>!!(multi&&n&&!overview&&fleet);
function readFlows(rows){
 const pin=p=>({id:p.id,step:p.step===-1?-1:1,at:num(p.at,0,1,.5)});
 const idOK=p=>Number.isSafeInteger(p?.id)&&p.id>0;
 const valid=[];
 if(Array.isArray(rows))for(const obj of rows.slice(0,3000)){
  if(!Array.isArray(obj?.arms)||!obj.arms.length||obj.arms.length>64||!obj.arms.every(idOK))continue;
  const arms=obj.arms.map(pin);
  const entries=[];
  if(!Array.isArray(obj.entries))continue;
  for(const e of obj.entries.slice(0,64)){
   if(!Number.isInteger(e?.i)||!arms[e.i]||!Array.isArray(e.shares)||e.shares.length!==arms.length)continue;
   const shares=e.shares.map(q=>Math.round(num(q,0,100,0)));
   if(shares.reduce((a,b)=>a+b,0)!==100&&e.rate>0)continue;
   entries.push({i:e.i,rate:Math.round(num(e.rate,0,6000,0)),shares,control:Object.hasOwn(controls,e.control)?e.control:'auto',limit:Math.round(num(e.limit,5,90,30))})
  }
  const preset=Object.hasOwn(volumeNames,obj.preset)?obj.preset:'custom';
  valid.push({arms,entries,lights:obj.lights===true,ring:Number.isSafeInteger(obj.ring)?obj.ring:0,seed:Math.round(num(obj.seed,1,99999999,42)),preset,mode:obj.mode==='main'?'main':'ring'})
 }
 return valid
}
function armTag(a){return {id:a.g.o.id,at:a.s/a.g.L,step:a.step}}
function flowArmIndices(cfg,j){
 return cfg.arms.map(p=>j.arms.findIndex(a=>a.g.o.id===p.id&&a.step===p.step&&Math.abs(a.s/a.g.L-p.at)<Math.min(.09,Math.max(.003,lw(a.g)*.75/a.g.L))))
}
function matchFlow(cfg,j){
 if(cfg.arms.length!==j.arms.length||cfg.ring!==(j.ring?.id||0))return null;
 const ix=flowArmIndices(cfg,j);
 return ix.includes(-1)||new Set(ix).size!==ix.length?null:ix
}
// Splitting a road for a driveway may replace a junction arm. Keep
// the signal when a strict majority of the original arms still match.
// Turn shares and controls depend on the exact layout and stay local.
function retainedLights(cfg,j){
 if(!cfg.lights||cfg.ring||j.ring||j.arms.length<3)return false;
 const matches=new Set(flowArmIndices(cfg,j).filter(i=>i>=0)).size;
 return matches>=3&&matches*2>cfg.arms.length&&matches*2>j.arms.length
}
function presetFlow(j,preset='normal'){
 const cfg={arms:j.arms.map(armTag),entries:[],seed:j.type==='uturn'?2080:42,ring:j.ring?.id||0,mode:'ring',preset};
 const factor={low:.4,normal:1,high:3}[preset];
 const primary=mainArms(j);
 for(const a of j.arms)if(a.ins.length){
  const options=j.trips.filter(t=>t.a===a&&t.list.some(allowed));
  const straight=options.find(t=>t.list.some(x=>x.turn==='through'&&allowed(x)));
  const shares=j.arms.map(()=>0);
  let left=100;
  if(straight&&options.length>1){
   const target=options.length===2?(j.type==='uturn'?70:80):60;
   shares[straight.b.idx]=target;left-=target
  }
  const rest=options.filter(t=>!shares[t.b.idx]);
  rest.forEach((t,i)=>{const v=Math.round(left/(rest.length-i));shares[t.b.idx]=v;left-=v});
  let base=j.arms.length===2?660:primary.includes(a)?450:300;
  if(a.ins.length>1&&j.arms.length===2&&a.ins.every(l=>!l.pocket))base=j.type==='uturn'?540:1080;
  const hint=localSigns(a);
  cfg.entries.push({i:a.idx,rate:options.length?Math.min(6000,Math.round(base*factor)):0,control:'auto',shares,limit:clamp(hint.limit||roadSpeed(a.g),5,90)})
 }
 return cfg
}
function localConfig(j){
 const base=presetFlow(j);
 for(const saved of live().flows||[]){
  const ix=matchFlow(saved,j);if(!ix)continue;
  for(const e of saved.entries){
   const row=base.entries.find(p=>p.i===ix[e.i]);if(!row)continue;
   row.rate=e.rate;row.control=e.control;row.limit=e.limit;
   e.shares.forEach((v,k)=>row.shares[ix[k]]=v)
  }
  return {...base,lights:!!saved.lights,seed:saved.seed,preset:saved.preset,mode:saved.mode}
 }
 if(live().flows?.some(f=>retainedLights(f,j)))base.lights=true;
 return base
}
// One service window per legal incoming arm. Clocks count tenths of seconds.
const greenTicks=150,slotTicks=greenTicks+20;
function signalArms(j){
 return j.arms.filter(a=>j.moves.some(x=>x.a.arm===a&&allowed(x))).sort((a,b)=>ord(a.dir)-ord(b.dir))
}
function signalPlan(j,cfg){
 if(!cfg.lights)return null;
 const arms=signalArms(j);
 return arms.length>1?arms:null
}
function litArm(plan,time){
 return time%slotTicks<greenTicks?plan[Math.floor(time/slotTicks)%plan.length]:null
}
function redSignal(plan,arm,time){
 return plan&&litArm(plan,time)!==arm
}
function storeFlow(cfg){
 const j=n;
 saveChange(data=>{
  data.flows=(data.flows||[]).filter(v=>!matchFlow(v,j)&&!retainedLights(v,j));data.flows.push(cfg)
 })
}
function trafficDemo(kind){
 const d=newDoc(980,660,kind==='zip'?'Fermuar · 2 → 1':'Geçiş önceliği · DUR ve YOL VER');
 const add=(k,p,v)=>{const o=item(k,p,{...clone(templates[k]),...v});d.items.push(o);return o};
 const road=(name,p,attr={})=>add('road',p,{name,lw:24,walk:8,line:false,outline:true,...attr});
 add('grass',[[0,0],[980,0],[980,660],[0,660]],{tone:'#c6daba',fill:'custom'});
 if(kind==='zip'){
  road('İki şerit',[[0,330],[565,330]],{dir:1,f:2});
  road('Tek şerit',[[565,330],[980,330]],{dir:1});
 }else{
  const a=road('İstasyon Caddesi',[[0,330],[980,330]]),b=road('Okul Sokak',[[490,0],[490,660]]);
  const pole=(g,at,d,type)=>add('sign',[[0,0]],{rid:g.id,at,side:d,face:d===1?'ab':'ba',mount:'outside',w:31,gap:4,stack:[faceData({type})]});
  pole(a,.40,1,'priority');pole(a,.60,-1,'priority');pole(b,.36,1,'stop');pole(b,.64,-1,'yield');
 }
 return d
}
// Check projected separation on the two bodies' four axes. Pose coordinates
// are already in metres. This covers crossing, merging and skew approaches.
function overlaps(a,b,extra=0){
 if(a.level!=null&&b.level!=null&&a.level!==b.level)return false;
 const x=a.x-b.x,y=a.y-b.y;
 const A=a.len||lenCar,B=b.len||lenCar,W=a.wid||wCar,H=b.wid||wCar;
 if(Math.abs(x)>Math.max(A,B)+1+extra*2||Math.abs(y)>Math.max(A,B)+1+extra*2)return false;
 const c=Math.abs(a.u*b.u+a.v*b.v),s=Math.abs(a.v*b.u-a.u*b.v);
 return Math.abs(x*a.u+y*a.v)<(A+B*c+H*s)*.5+extra&&Math.abs(x*b.u+y*b.v)<(B+A*c+W*s)*.5+extra&&
  Math.abs(x*a.v-y*a.u)<(W+H*c+B*s)*.5+extra&&Math.abs(x*b.v-y*b.u)<(H+W*c+A*s)*.5+extra
}
function bodyAt(r,s){
 const {p,v}=busPassPose(r,s);
 const backing=!!r.reverse&&s<r.reverse;
 let axis=v;
 if(r.reverse&&Math.abs(s-r.reverse)<lenCar*.17){
  axis=backing?vec(posAt(r.way,(s-.62)/r.px),posAt(r.way,r.reverse/r.px)):vec(posAt(r.way,r.reverse/r.px),posAt(r.way,(s+.62)/r.px))
 }
 return {x:p[0]*r.px,y:p[1]*r.px,u:axis[0],v:axis[1],p,backing,len:r.len,wid:r.wid,level:r.sections?roadSection(r,s).level:undefined}
}
function driveLeg(j,l){
 const {px,len}=j.size,arm=l.arm;
 let far=l.station;
 if(!l.pocket){
  const avail=(arm.near?arm.free*.94:arm.free)-len*.53;
  const limit=(l.incoming?37:24)/px;
  const extra=clamp(avail-Math.abs(l.s-arm.s),0,limit);
  if(extra>Math.abs(l.station-l.s))far=l.s+arm.step*extra
 }
 const mask=getMask(j);
 let p;
 for(let i=0;i<6;i++){
  p=leg(l,l.incoming?far:l.s,l.incoming?l.s:far);
  const path=makePath(p);
  if(!footprint(j,path,mask))return p;
  if(Math.abs(far-l.station)<1e-6)break;
  far=i>=3?l.station:(far+l.station)/2
 }
 return leg(l,l.incoming?l.station:l.s,l.incoming?l.s:l.station)
}
function flowRoute(j,x,legs,cap,split=wideApproaches(j).get(x)){
 const start=split?legs.get(x.a).concat(split.lead):legs.get(x.a),end=legs.get(x.b),px=j.size.px;
 const way=makePath([...start,...(split?.mid||x.mid).pts,...end]);
 const enter=makePath(start).L*px,L=way.L*px,leave=L-makePath(end).L*px;
 const r={x,px,enter,leave,trace:split?makePath([...split.lead,...split.mid.pts]):x.mid,channel:split?.channel,line:Math.max(0,enter-lenCar/2-.4),L,way,a:x.a,b:x.b,conflicts:new Map(),limits:[],frames:[]};
 r.ds=L/clamp(Math.ceil(L/.44),6,3000);
 for(let i=0;i<=Math.round(L/r.ds);i++){
  const s=i*r.ds;
  const a=bodyAt(r,s-1.42),b=bodyAt(r,s+1.42);
  const k=Math.acos(clamp(a.u*b.u+a.v*b.v,-1,1))/2.84;
  const max=Math.min(cap/3.6,Math.sqrt(2.25/(k+.00002)));
  r.limits.push(max)
 }
 for(let i=r.limits.length-2;i>=0;i--)r.limits[i]=Math.min(r.limits[i],Math.sqrt(r.limits[i+1]**2+5.2*r.ds));
 const last=r.L,steps=clamp(Math.ceil(last/.55),4,480);
 for(let i=0;i<=steps;i++){
  const s=last*i/steps;
  r.frames.push({...bodyAt(r,s),s})
 }
 prepareRoadEffects(r);r.first=bodyAt(r,0);
 r.seconds=r.limits.reduce((s,t)=>s+r.ds/t,0);
 return r
}
function clearWaitZones(routes){
 // A vehicle waiting for entry must not be in a turning vehicle's sweep.
 // Move the queue upstream of the first such conflict on a shared input.
 const inputs=new Map(routes.map(r=>[r.channel||r.a,r]));
 for(const [lane,ref] of inputs){
  let line=ref.line;
  for(const p of ref.frames){
   if(p.s>line+.35)break;
   let unsafe=false;
   for(const r of routes){
    for(const q of r.frames){
     if(ref.a===r.a&&q.s<=p.s+spacing+.6)continue;
     if(!overlaps(p,q,.25))continue;
     if(p.s<.7){ref.exclusive=true;r.exclusive=true}
     unsafe=true;break
    }
    if(unsafe)break
   }
   if(unsafe){line=Math.max(0,Math.min(line,p.s-.65));break}
  }
  for(const r of routes)if((r.channel||r.a)===lane){r.line=line;if(ref.exclusive)r.exclusive=true}
 }
 for(const r of routes)r.frames=r.frames.filter(p=>p.s>=r.line-.4);
}
function conflictZone(a,b){
 // A pair can run concurrently unless its swept bodies intersect. Common
 // approaches are protected by following distance up to the stop line.
 let firstA=Infinity,firstB=Infinity,lastA=-1,lastB=-1,point=null;
 for(const p of a.frames)for(const q of b.frames){
  if(!overlaps(p,q,.32))continue;
  if(!point)point=mix(p.p,q.p,.5);
  firstA=Math.min(firstA,p.s);firstB=Math.min(firstB,q.s);
  lastA=Math.max(lastA,p.s);lastB=Math.max(lastB,q.s)
 }
 if(a.b===b.b){
  if(a.x.j.tap){
   // Both lanes feed a single through stream. After the first vehicle
   // has a full headway the next one can follow into the taper.
   lastA=a.line+spacing+2;lastB=b.line+spacing+2
  }else{
   // Beyond this point both vehicles are on the same exit centreline.
   // Following distance takes over once the lead car clears the throat.
   lastA=a.leave+spacing;lastB=b.leave+spacing
  }
  point=point||a.b.p
 }
 if(point){
  const kind=a.b===b.b?'Birleşme':a.a===b.a?'Ayrılma':'Kesişme';
  a.conflicts.set(b,{from:firstA,to:lastA,until:lastB+.45,point,kind});
  b.conflicts.set(a,{from:firstB,to:lastB,until:lastA+.45,point,kind})
 }
}
function flowNetwork(j,cfg){
 const open=targets(j),legs=new Map(),routes=[];
 for(const x of open){
  for(const l of [x.a,x.b])if(!legs.has(l))legs.set(l,driveLeg(j,l.incoming?wideApproaches(j).get(x)?.base||l:l));
  const e=cfg.entries.find(c=>c.i===x.a.arm.idx);
  const r=flowRoute(j,x,legs,e?.limit||30);
  if(r.enter<lenCar*.51||r.L-r.leave<lenCar*.51)continue;
  const alt=wideApproaches(j).get(x)?.alternate;
  if(alt){
   r.fork=makePath(legs.get(x.a)).L*j.size.px;
   r.alternate=flowRoute(j,x,legs,e?.limit||30,alt)
  }
  routes.push(r)
 }
 const all=routes.flatMap(r=>r.alternate?[r,r.alternate]:[r]);
 clearWaitZones(all);
 for(let i=0;i<all.length;i++)for(let k=0;k<i;k++)conflictZone(all[i],all[k]);
 for(const r of all){
  const spans=[];
  for(const [q,z] of r.conflicts)if(q.a!==r.a)spans.push({from:z.from-r.enter,to:z.to-r.enter});
  // Only the first clear approach can be used without an internal claim.
  const [offset]=safeStops(spans,r.leave-r.enter,lenCar);
  if(!r.exclusive&&offset&&offset<spans[0].from)r.refuge=r.enter+offset
 }
 return {routes,legs}
}
function randomStream(seed){
 let z=seed>>>0;
 return ()=>{z=(Math.imul(1664525,z)+1013904223)>>>0;return z/4294967296}
}
function prepareFlow(j,cfg=localConfig(j),net=null){
 const {routes,legs}=net||flowNetwork(j,cfg);
 const state={j,cfg,lights:signalPlan(j,cfg),routes,legs,fast:quick(),switches:0,passes:0,arrivals:true,net:{routes,legs},clock:0,total:0,done:0,lost:0,wait:0,waits:[],cars:[],lines:[],entries:[],last:new Map(),closed:new Set(),conflicts:0,log:[],events:[],holds:0,violations:0,blocked:0,chosen:0,focus:null,inspect:false,failed:'',grants:[],danger:null};
 for(const e of cfg.entries){
  const a=j.arms[e.i],sign=localSigns(a);
  const control=e.control==='auto'?autoControl(j,a,cfg,sign):e.control;
  const source={e,a,sign,control,issued:0,wait:0,done:0,lost:0,peak:0,peakM:0,q:0,back:0,external:0,lanes:[],recent:'',arrive:randomStream(cfg.seed+381823*(a.idx+1)),turn:randomStream(cfg.seed+983*(a.idx+1))};
  source.routes=routes.filter(r=>r.a.arm===a);
  source.due=e.rate?Math.floor(source.arrive()*Math.min(36000/e.rate,25)):Infinity;
  for(const l of a.ins){
   const line={l,source,control:state.lights?'priority':e.control==='auto'?autoControl(j,a,cfg,laneSigns(l)):e.control,queue:[],head:0,launched:0};source.lanes.push(line);state.lines.push(line)
  }
  state.entries.push(source)
 }
 state.drivable=routes.length>0;
 state.outside=0;
 state.unserved=state.entries.flatMap(q=>q.e.shares.flatMap((p,k)=>p>0&&q.e.rate&&!q.routes.some(r=>r.b.arm.idx===k)?[q.a.label+' → '+j.arms[k].label]:[]));
 return state
}
function flowEvent(f,kind,c,other,p){
 const ev={kind,id:c.id,opponent:other?.id,point:p||c.body.p,tick:f.clock,from:c.r.a.key,to:c.r.b.key,other:other?.r};
 f.log.unshift(ev);if(f.log.length>30)f.log.pop();
 return ev
}
function issueTraffic(f){
 for(const src of f.entries)if(!f.arrivals){src.due++;src.paused=(src.paused||0)+1}else if(f.clock>=src.due){
  const id=++f.total,draw=src.turn()*100;
  let k=0,cut=0;
  while(k<src.e.shares.length&&(cut+=src.e.shares[k])<=draw)k++;
  src.issued++;src.due=(src.paused||0)+Math.round((src.issued+.55*(src.arrive()-.5))*36000/src.e.rate);
  if(src.due<=f.clock)src.due=f.clock+1;
  let score=Infinity,route,line;
  for(const r of src.routes)if(r.b.arm.idx===k){
   const q=src.lanes.find(t=>t.l===r.a);
   const load=q.queue.length-q.head+f.cars.filter(c=>c.line===q&&c.s<c.r.leave).length;
   const rank=load*3.3+r.seconds*(r.x.preferred?.72:1)+.001*q.launched;
   if(rank<score){score=rank;route=r;line=q}
  }
  if(!line){src.lost++;f.lost++;continue}
  line.queue.push({id,r:route,created:f.clock});
  src.external++;f.outside++
 }
 for(const line of f.lines){
  if(line.head===line.queue.length)continue;
  const next=line.queue[line.head],r=next.r;
  const first=r.first;
  if(f.cars.some(c=>c.r.exclusive||r.exclusive||overlaps(first,c.body,.55)||c.line===line&&c.s<spacing+.15))continue;
  line.head++;line.launched++;line.source.external--;f.outside--;
  if(line.head>128){line.queue=line.queue.slice(line.head);line.head=0}
  const waiting=(f.clock-next.created)*.1;
  const c={...next,s:0,v:Math.min(4.2,r.limits[0],Math.sqrt(4*r.line)),line,body:first,previous:first,
    start:f.clock,external:waiting,stopped:0,permit:false,stopTicks:0,ready:0,reason:'',blockedBy:0,lastKind:'',still:0};
  f.cars.push(driver(f,c))
 }
}
function rightOfWay(c){
 if(c.r.x.turn==='uturn'&&!c.r.x.j.ring)return -1;
 return {priority:3,equal:2,yield:1,stop:0}[c.line.control]
}
function outputFull(f,c){
 const r=c.r;
 if(f.closed.has(r.b.arm.idx))return true;
 if(!r.exclusive&&!r.conflicts.size&&ordinaryJoin(r.x,c.line.control))return false;
 // An exit reservation includes vehicles on their way to this exit.
 for(const t of f.cars)if(t!==c&&t.permit&&t.r.b===r.b){
  if(t.s<t.r.leave+spacing&&t.r!==r&&!r.x.j.tap&&!fitsGap(f,c,t))return true;
  if(t.s>=t.r.leave&&t.s-t.r.leave<spacing&&t.v<stopSpeed)return true
 }
 return false
}
function denyPass(f,c,reason,blocker=null,location=null){
 c.reason=reason;c.blockedBy=blocker?.id||0;
 const code=reason+'|'+c.blockedBy;
 if(c.lastKind!==code){
  if(blocker){f.conflicts++;flowEvent(f,reason,c,blocker,location)}
  else if(reason==='Çıkış dolu')flowEvent(f,reason,c,null,c.r.b.p);
  c.lastKind=code
 }
}
function resolveCrossing(f){
 const requests=[],active=[],heads=new Map();
 for(const c of f.cars){
  c.reason='';c.blockedBy=0;
  if(c.permit&&c.s<c.r.line-.02&&redSignal(f.lights,c.r.a.arm,f.clock)){
   c.permit=false;c.ready=0
  }
  if(c.permit){active.push(c);continue}
  const key=c.r.channel||c.line,q=heads.get(key);
  if(!q||q.s<c.s)heads.set(key,c)
 }
 for(const c of heads.values()){
  const d=Math.max(0,holdPoint(c,c.r)-c.s);
  c.distance=d;c.rank=rightOfWay(c);c.eta=d/Math.max(1,c.v);
  if(redSignal(f.lights,c.r.a.arm,f.clock)){c.reason='Kırmızı ışık';continue}
  const roll=c.line.control==='stop'&&mayRoll(f,c,null);
  c.rollLine=roll?c.r.line:null;
  if(roll&&d>2.5)continue;
  if(!roll&&c.line.control==='stop'&&c.stopTicks<10){
   if(d<.065&&c.v<.04)c.stopTicks++;
   if(c.stopTicks<10){c.reason='DUR';continue}
  }
  if(d>requestRange(c,c.line.control))continue;
  if(!c.ready)c.ready=f.clock;
  // Only a ready head at the line can claim the next gap. Its stop
  // and signal must be satisfied before it joins the request list.
  if(!f.lights&&!f.j.tap&&d<=.3&&c.still>=110)c.rank=4;
  requests.push(c)
 }
 const zipper=c=>f.last.get(c.r.b)===c.line&&requests.some(q=>q.r.b===c.r.b&&q.line!==c.line&&q.rank===c.rank);
 for(const c of requests)c.alternate=zipper(c)?1:0;
 requests.sort((a,b)=>b.rank-a.rank||a.alternate-b.alternate||a.ready-b.ready||a.id-b.id);
 const pending=[];
 for(const c of requests){
  const r=c.r,isU=r.x.turn==='uturn'&&!f.j.ring;
  let blocked=false,parallel=false;
  if(f.closed.has(r.b.arm.idx)){denyPass(f,c,'Çıkış dolu');continue}
  // An earlier equal-priority request must get the first usable gap.
  // Otherwise a stream on one lane could starve the adjacent lane.
  const ahead=pending.find(q=>(q.rank===c.rank||q.rank===4)&&r.conflicts.has(q.r)&&(q.r.b===r.b||f.clock-q.ready>=28));
  if(ahead){denyPass(f,c,f.j.tap?'Fermuar sırası':'Geçiş sırası',ahead,r.conflicts.get(ahead.r).point);continue}
  for(const q of active){
   const zone=r.conflicts.get(q.r);
   if(!zone||q.s>zone.until)continue;
   if(fitsGap(f,c,q)){parallel=true;continue}
   const cause=isU?'U dönüşü için boşluk':f.j.ring&&f.cfg.mode==='ring'?'Göbekte araç var':f.j.tap?'Fermuar sırası':c.rank<2?'Yol ver':zone.kind==='Birleşme'?'Birleşme':'Çakışan dönüş';
   denyPass(f,c,cause,q,zone.point);blocked=true;break
  }
  if(blocked){
   if(c.rank!==4||!outputFull(f,c))pending.push(c);
   continue
  }
  if(outputFull(f,c)){
   denyPass(f,c,'Çıkış dolu');
   if(c.rank!==4)pending.push(c);
   continue
  }
  // Do not enter on a short time gap in the priority stream. A vehicle
  // held at an obstructed exit cannot indefinitely veto a compatible turn.
  if(!f.lights&&c.rank<3)for(const q of heads.values()){
   if(q===c||q.permit||q.rank<=c.rank||q.reason==='DUR'||q.v<.3||q.eta>(isU?3.6:c.rank<=1?2.7:1.65))continue;
   const zone=r.conflicts.get(q.r);if(!zone||outputFull(f,q))continue;
   if(fitsGap(f,c,q)){parallel=true;continue}
   denyPass(f,c,isU?'U dönüşü için boşluk':'Yol ver',q,zone.point);blocked=true;break
  }
  if(blocked)continue;
  if(parallel)f.passes++;
  c.dynLine=null;c.permit=true;c.granted=f.clock;c.lastKind='';c.reason='';active.push(c);
  f.last.set(r.b,c.line);
  f.grants.push({id:c.id,time:f.clock,from:r.a.key,to:r.b.key,stop:c.stopTicks,kind:r.x.turn,rule:c.line.control});
  if(f.grants.length>80)f.grants.shift()
 }
 for(const c of requests){
  const r=c.r;
  if(c.permit||!r.refuge||c.dynLine!=null||!movableLine(r.x,c.line.control,f.lights)||outputFull(f,c))continue;
  const landing=bodyAt(r,r.refuge);
  if(!f.cars.some(q=>q!==c&&overlaps(landing,q.body,.4)))c.dynLine=r.refuge
 }
}
function proposeMotion(f,c){
 const {r,s,v}=c;
 let room=Infinity,lead=null;
 if(!c.permit){
  room=Math.max(0,holdPoint(c,r)-s);
  if(!c.reason)c.reason='Sıra bekliyor'
 }else if(f.closed.has(r.b.arm.idx)){
  room=Math.max(0,r.L-s);c.reason='Çıkış dolu'
 }
 for(const t of f.cars){
  if(t===c)continue;
  let diff=Infinity;
  if(t.r===r)diff=t.s-s;
  else if(t.line===c.line&&s<r.enter&&t.s<t.r.enter+spacing&&
    !nextToQueue(r.channel,t.r.channel,t.s-(t.r.enter-lenCar*.5-.4)))diff=(t.s-t.r.enter)-(s-r.enter);
  else if(t.r.b===r.b&&((t.s>t.r.leave-2&&s>r.leave-spacing)||r.x.j.tap&&t.permit&&c.permit))diff=(t.s-t.r.leave)-(s-r.leave);
  const gap=c.gap;
  if(diff<=0||diff-gap>=room)continue;
  room=Math.max(0,diff-gap);lead=t
 }
 if(c.waitAt!=null&&c.waitAt-s<room){room=Math.max(0,c.waitAt-s);lead=null;c.reason='Park boşluğunda yol ver'}
 let target=desiredV(c);
 if(Number.isFinite(room)){
  const brake=c.brakeRate;
  const safe=Math.max(0,Math.sqrt((lead?lead.v**2:0)+brake*brake*.01+2*brake*room)-brake*.1);
  const speed=lead?Math.min(safe,(room+.8*lead.v)/c.headway):safe;
  if(speed<target&&lead){c.reason='Öndeki araç';c.blockedBy=lead.id}
  if(!lead&&speed>=target&&room>2)c.reason='';
  target=Math.min(target,speed);
  if(room<.022)target=0
 }
 const step=Math.min(room,.05*(v+target));
 c.nextS=Math.min(r.L,s+step);
 c.nextV=step+.000001<.05*(v+target)?0:target;
 c.nextBody=step>0?bodyAt(r,c.nextS):c.body;
 if(c.nextV>stopSpeed&&c.reason==='Sıra bekliyor')c.reason=''
}
function preventContact(f){
 // Validate proposed simultaneous poses. If a vehicle brakes, propagate
 // that constraint to its followers before applying any position change.
 const freeze=(c,t)=>{
  if(c.nextS===c.s)return false;
  c.nextS=c.s;c.nextBody=c.body;c.nextV=0;
  if(c.lastKind!=='space'+t.id){f.holds++;flowEvent(f,'Güvenlik aralığı',c,t);c.lastKind='space'+t.id}
  c.reason='Güvenlik aralığı';c.blockedBy=t.id;
  return true
 };
 // If both proposed positions would close each other's path, hold the
 // last entrant while a clear trajectory still exists for the other.
 const canLeave=(c,body)=>{
  if(overlaps(c.nextBody,body,.06))return false;
  for(let step=.24;step<3.3&&c.nextS+step<c.r.L;step+=.32){
   if(overlaps(bodyAt(c.r,c.nextS+step),body,.06))return false
  }
  return true
 };
 // A car finishing this tick will adopt its slot's exact heading and
 // parked clearance. Check both possible retreat poses before committing.
 for(const c of f.cars)if(c.retreat){
  for(const t of c.near||f.cars){
   if(t===c||!t.r.arrive||t.nextS<t.r.L-1e-6)continue;
   const parked=parkedBody(f,t.r.arrive);
   if(overlaps(c.body,parked,.09))freeze(t,c);
   else if(overlaps(c.nextBody,parked,.09))freeze(c,t)
  }
 }
 for(let i=0;i<f.cars.length;i++)f.cars[i].order=i;
 for(let pass=0;pass<=f.cars.length;pass++){
  let repeat=false;
  for(let i=0;i<f.cars.length;i++)for(const b of f.cars[i].near||f.cars){
   const a=f.cars[i]; if(b.order<=i)continue;
   if(a.nextS===a.s&&b.nextS===b.s)continue;
   if(!overlaps(a.nextBody,b.nextBody,.06)){
    if(f.fast&&a.permit&&b.permit&&a.r!==b.r&&Math.abs(a.nextBody.x-b.nextBody.x)<6&&Math.abs(a.nextBody.y-b.nextBody.y)<6&&
       !canLeave(a,b.nextBody)&&!canLeave(b,a.nextBody)){
     if(b.nextS>b.s&&canLeave(a,b.body))repeat=freeze(b,a)||repeat;
     else if(a.nextS>a.s&&canLeave(b,a.body))repeat=freeze(a,b)||repeat
    }
    continue
   }
   const first=a.permit&&!b.permit||a.permit===b.permit&&(a.granted||a.id)<=(b.granted||b.id)?a:b;
   const second=first===a?b:a;
   if(!overlaps(first.nextBody,second.body,.06))repeat=freeze(second,first)||repeat;
   else if(!overlaps(second.nextBody,first.body,.06))repeat=freeze(first,second)||repeat;
   else{repeat=freeze(a,b)||repeat;repeat=freeze(b,a)||repeat}
  }
  if(!repeat)break
 }
 // Advance a reversing queue only after every safety hold has propagated.
 for(const c of f.cars)if(c.retreat)confirmRetreat(c,f.clock)
}
function tickFlow(f){
 if(f.failed)return;
 f.clock++;issueTraffic(f);
 if(f.fast)for(const c of f.cars)flowChoice(f,c);
 resolveCrossing(f);managePassing(f);
 for(const car of f.cars)proposeMotion(f,car);
 preventContact(f);
 for(const src of f.entries){src.q=0;src.back=0;src.recent=''}
 for(const line of f.lines)line.q=0;
 const keep=[];f.blocked=0;
 for(const c of f.cars){
  c.previous=c.body;c.body=c.nextBody;c.v=c.nextV;c.s=c.nextS;
  const src=c.line.source;
  if(c.s>=c.r.L-1e-6&&!f.closed.has(c.r.b.arm.idx)){
   f.done++;src.done++;f.wait+=c.stopped;src.wait+=c.stopped;f.waits.push(Math.round(c.stopped*10));
   if(f.chosen===c.id){f.chosen=0;f.focus=null}
   continue
  }
  if(c.v<stopSpeed){
   c.stopped+=.1;c.still++;src.q++;c.line.q++;
   src.back=Math.max(src.back,Math.max(0,c.r.line-c.s+lenCar));
   if(!src.recent||c.reason!=='Öndeki araç')src.recent=c.reason;
   if(c.still>=300)f.blocked++;
   if(c.still===300)flowEvent(f,'30 sn hareketsiz',c)
  }else c.still=0;
  keep.push(c)
 }
 for(const src of f.entries){
  src.peak=Math.max(src.peak,...src.lanes.map(l=>l.q));
  src.peakM=Math.max(src.peakM,src.back)
 }
 f.cars=keep;
 for(let i=0;i<keep.length;i++)for(let k=0;k<i;k++){
  const a=keep[i],b=keep[k];
  if(!overlaps(a.body,b.body))continue;
  f.violations++;f.failed='Gövde çakışması · #'+a.id+' ve #'+b.id;
  f.danger=flowEvent(f,'Gövde çakışması',a,b);
 }
 if(f.total!==f.outside+f.cars.length+f.done+f.lost)f.failed='Araç sayımı tutarsız. Simülasyon durduruldu.'
}
function flowSummary(f){
 const sorted=f.waits.slice().sort((a,b)=>a-b);
 return {ticks:f.clock,total:f.total,inside:f.cars.length,done:f.done,waiting:f.outside,invalid:f.lost,mean:f.done?f.wait/f.done:0,p95:(sorted[Math.ceil(sorted.length*.95)-1]||0)*.1,
  conflicts:f.conflicts,holds:f.holds,overlap:f.violations,blocked:f.blocked,failed:f.failed,peaks:f.entries.map(a=>[a.a.label,a.peak,a.peakM,a.external])}
}
