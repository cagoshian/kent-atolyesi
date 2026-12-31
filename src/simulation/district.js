// District and whole-map routing use the actual, directed lane ports.
// There are no cross-component shortcuts or off-road connectors.
let district=null,regionTool=null;
const placeKinds={neighborhood:'Mahalle',suburb:'Banliyö',public:'Kamu binası',leisure:'Sosyal tesis',home:'Konut',work:'İş yeri',shop:'Alışveriş',school:'Okul',hub:'Aktarma',main:'Ana yol',gate:'Giriş / çıkış'};
function regionSettings(v={}){
 const point=p=>Array.isArray(p)&&p.length===2&&p.every(x=>Number.isFinite(x)&&Math.abs(x)<1e6);
 const polygon=Array.isArray(v?.polygon)&&v.polygon.length>=3&&v.polygon.length<=150&&v.polygon.every(point)?v.polygon.map(p=>p.slice()):[];
 const pois=Array.isArray(v?.pois)?v.pois.filter(q=>point(q?.p)).slice(0,300).map((q,i)=>({key:/^user[0-9]{1,16}$/.test(q.key)?q.key:'user'+i,p:q.p.slice(),name:String(q.name||'POI').slice(0,48),kind:Object.hasOwn(placeKinds,q.kind)?q.kind:'work',weight:Math.round(num(q.weight,1,30,5))})):[];
 return {polygon,pois,fleetOn:v?.fleetOn!==false,walkPark:Math.round(num(v?.walkPark,10,600,250)),parkShare:Math.round(num(v?.parkShare,0,100,25)),seed:Math.round(num(v?.seed,1,99999999,42)),rate:Math.round(num(v?.rate,0,15000,0)),automatic:v?.automatic!==false,transit:v?.transit!==false,transferWalk:Math.round(num(v?.transferWalk,0,800,220)),changes:Math.round(num(v?.changes,0,2,2))}
}
function polygonValid(ps){
 if(ps.length<3||Math.abs(area(ps))<.001)return false;
 for(let i=0;i<ps.length;i++){
  const a=ps[i],b=ps[(i+1)%ps.length],u=delta(b,a);
  if(dist(a,b)<.00001)return false;
  for(let k=i+2;k<ps.length;k++){
   if(!i&&k===ps.length-1)continue;
   const c=ps[k],d=ps[(k+1)%ps.length],v=delta(d,c),dv=cross2(u,v);
   if(Math.abs(dv)<1e-9){
    if(Math.min(cutLength(a,c,d),cutLength(b,c,d),cutLength(c,a,b),cutLength(d,a,b))<1e-6)return false;
    continue
   }
   const t=cross2(delta(c,a),v)/dv,w=cross2(delta(c,a),u)/dv;
   if(t>=0&&t<=1&&w>=0&&w<=1)return false
  }
 }
 return true
}
function cutLength(p,a,b){
 const v=delta(b,a),k=clamp(dot(delta(p,a),v)/(dot(v,v)||1),0,1);
 return dist(p,along(a,v,k))
}
function contained(ps,p,r){
 if(!ps.length)return true;
 if(!inside(p,ps))return false;
 for(let i=0;i<ps.length;i++)if(cutLength(p,ps[i],ps[(i+1)%ps.length])<r)return false;
 return true
}
function needsPermit(e){return e.move&&!e.continuous}
function laneSweep(way,px){
 const length=way.L*px,n=clamp(Math.ceil(length/.68),4,160),poses=[];
 for(let i=0;i<=n;i++)poses.push({...bodyAt({way,px},length*i/n),s:length*i/n});
 return poses
}
function regionNetwork(view,cfg){
 // Direct starts and editor rebuilds must use the same lane graph as the UI.
 if(compiledRoads!==roads)compile();
 const size=carUnits({lw:median(widths)}),px=size.px;
 const edges=[],vertices=[],places=[],port=new Map(),links=[],crossings=new Map(),tiles=new Map();
 const vertex=p=>{const v={id:vertices.length,p,out:[],incoming:[]};vertices.push(v);return v};
 const node=l=>{if(!port.has(l))port.set(l,vertex(l.p));return port.get(l)};
 function edge(a,b,pts,tags){
  if(!a||!b||a===b||pts.length<2)return;
  const way=makePath(pts);
  const L=way.L*px;if(L<.00001)return;
  const e={a,b,way,L,...tags};
  e.cost=L/(e.speed/3.6)+(e.change?1.8:0);
  a.out.push(e);b.incoming.push(e);edges.push(e);return e
 }
 function tile(p,level){
  const grid=medianWidth*22,ix=Math.floor(p[0]/grid),iy=Math.floor(p[1]/grid),key=level+'/'+ix+'/'+iy;
  if(!tiles.has(key)){
   const obj={p:[grid*(ix+.5),grid*(iy+.5)],lw:grid/12,arms:[],levels:[level]};
   if(tiles.size>=120)tiles.delete(tiles.keys().next().value);
   tiles.set(key,getMask(obj))
  }
  return tiles.get(key)
 }
 const medianWidth=median(widths);
 function clear(p,u,level){
  const screen=tile(p,level);
  for(const x of [-.46,0,.46])for(const y of [-.45,0,.45]){
   const X=p[0]+(x*lenCar*u[0]-y*wCar*u[1])/px,Y=p[1]+(x*lenCar*u[1]+y*wCar*u[0])/px;
   if(screen.test(X,Y)!==1)return false
  }
  return true
 }
 const lightPlans=[];
 const row=new Map(roads.map(g=>[g,[]])),shifted=new Map(),branches=new Map();
 for(const j of connections){
  for(const a of j.arms)row.get(a.g).push(a);
  const c=localConfig(j),list=[],lights=signalPlan(j,c);
  if(lights)lightPlans.push(lights);
  for(const x of targets(j)){
   const split=wideApproaches(j).get(x),pts=(split?.mid||x.mid).pts;
   const r=c.entries.find(t=>t.i===x.a.arm.idx),sign=laneSigns(x.a);
   const control=lights?'priority':r?.control&&r.control!=='auto'?r.control:autoControl(j,x.a.arm,c,sign);
   const sameLevel=x.a.g.o.level===x.b.g.o.level;
   let inlet=split?null:node(x.a);
   if(split){
    const {channel,base,lead}=split;
    if(!branches.has(channel)){
     const to=vertex(last(lead));
     const branch=edge(node(base),to,lead,{road:channel.g,d:channel.d,channel,speed:roadSpeed(channel.g),level:channel.g.o.level});
     branches.set(channel,branch);shifted.set(x.a,base);to.branch=branch
    }
    inlet=branches.get(channel).b
   }
   const e=edge(inlet,node(x.b),pts,{move:x,lights,channel:split?.channel,control,level:sameLevel?x.a.g.o.level:null,speed:r?.limit||roadSpeed(x.a.g)});
   if(!e)continue;
   if(x.preferred)e.cost*=.72;
   if(!lights&&j.passThrough){e.continuous=true;continue}
   e.hit=new Set();e.zones=new Map();e.sweep=laneSweep(e.way,px);
   for(const q of list)connectMovements(e,q);
   list.push(e)
  }
  // Only the conflict engine sees the alternate curve. It adds no
  // movement, exit, cost or shortcut to the routing graph.
  for(const e of list.slice()){
   if(!e.channel)continue;
   const alt=wideApproaches(j).get(e.move).alternate;
   if(!alt)continue;
   const way=alt.mid,a=branches.get(alt.channel).b;
   const q={...e,a,way,L:way.L*px,channel:alt.channel,hit:new Set(),zones:new Map(),sweep:laneSweep(way,px)};
   for(const peer of list)connectMovements(q,peer);
   e.alternate=q;list.push(q)
  }
  if(list.length)crossings.set(j,list)
 }
 const spot=(key,name,p,kind,weight,extra={})=>{
  let t=placesById.get(key);
  if(!t){t={id:places.length,key,name,p,kind,weight,entries:[],...extra};places.push(t);placesById.set(key,t)}
  return t
 };
 const placesById=new Map();
 function corridor(g,d,first,end){
  const countL=count(g,d);
  const dock=e=>g.driveways?.some(q=>q.terminal&&q.end===e);
  const startGate=!first&&dock(d<0?1:0),endGate=!end&&dock(d>0?1:0);
  if(!countL||g.interiorOnly)return;
  const a=first?first.outs:Array.from({length:countL},(_,i)=>({d,i,g,arm:{g},s:d>0?0:g.L}));
  const b=end?end.ins.map(l=>shifted.get(l)||l):Array.from({length:countL},(_,i)=>({d,i,g,arm:{g},s:d>0?g.L:0}));
  for(const x of a)for(const y of b){
   const gap=(y.s-x.s)*d;
   if(gap<1e-6)continue;
   const change=x.i!==y.i;
   if(change){
    if(y.pocket){
     if(x.i!== (y.i===-1?0:countL-1))continue
    }else if(!first||!end||Math.abs(x.i-y.i)>1||gap<lw(g)*4.8)continue
   }
   const samples=clamp(Math.ceil(gap*px/.47),3,12000);
   const pts=[];
   for(let k=0;k<=samples;k++){
    const t=k/samples,s=x.s+(y.s-x.s)*t;
    let p=lanePoint(x,s);
    if(change){
     const ratio=y.pocket?easeRoad((t-.68)/.32):easeRoad((t-.2)/.6);
     if(ratio>0)p=mix(p,lanePoint(y,s),ratio)
    }
    pts.push(p)
   }
   const valid=[];
   for(let k=0;k<pts.length;k++){
    const p=pts[k],u=vec(pts[Math.max(0,k-1)],pts[Math.min(k+1,samples)]);
    // A driveway continues the surface beyond a road tip. Keep the last
    // vehicle half-length so a short parking spur isn't trimmed away.
    const mouth=(startGate&&k*gap*px/samples<2.32)||(endGate&&(samples-k)*gap*px/samples<2.32);
    valid.push(mouth||clear(p,u,g.o.level)?1:-1)
   }
   if(!change&&valid.includes(-1)&&doc.items.some(o=>o.filled&&!g.o.level||o.k==='apron'&&o.kind!=='asphalt'&&o.level===g.o.level))bypassCorridor(pts,valid,g,px,tile,clear);
   let i=0;
   while(i<valid.length){
    while(i<valid.length&&valid[i]!==1)i++;
    if(i>=valid.length)break;
    let t=i;while(t+1<valid.length&&valid[t+1]===1)t++;
    let lo=i,hi=t;i=t+1;
    if(change&&(lo!==0||hi!==samples))continue;
    const vin=lo===0&&first,vout=hi===samples&&end;
    if(!vin&&lo===0&&!startGate)lo+=Math.ceil((lenCar*.52/px)*samples/gap);
    if(!vout&&hi===samples&&!endGate)hi-=Math.ceil((lenCar*.52/px)*samples/gap);
    if(hi-lo<(startGate||endGate?2:1)||(!vin||!vout)&&dist(pts[lo],pts[hi])*px<(startGate||endGate?.35:3))continue;
    const part=pts.slice(lo,hi+1);
    const startS=x.s+d*gap*lo/samples,endS=x.s+d*gap*hi/samples;
    if(roadClosed(g,d,startS,endS))continue;
    const link={g,d,i:x.i,startS,endS,pts:part,s:(x.s+(y.s-x.s)*(lo+hi)/(2*samples)),marks:[],change,way:makePath(part),
     speed:roadSpeed(g),level:g.o.level,a:vin?node(x):vertex(pts[lo]),b:vout?node(y):vertex(pts[hi])};
    links.push(link)
   }
  }
 }
 for(const g of roads)for(const d of [-1,1]){
  const arms=row.get(g).slice().sort((a,b)=>(a.s-b.s)*d||(a.step-b.step)*d);
  if(!arms.length){corridor(g,d,null,null);continue}
  if(arms[0].step===-d)corridor(g,d,null,arms[0]);
  for(let i=0;i<arms.length;i++)if(arms[i].step===d){
   const next=arms[i+1];
   if(!next||next.step===-d)corridor(g,d,arms[i],next||null)
  }
 }
 // Stop clear of close, skew merges where the two painted roads share
 // pavement well beyond the mathematical crossing of the centre lines.
 for(const [j,list] of crossings){
  const approaches=new Map(),paths=new Map(),conflicts=new Map();
  const clearance=(l,p)=>l.g.park?Math.max(0,Math.min(...l.g.park.centers.map(t=>dist(p,at(l.g,t))*px))-12.2):43;
  for(const e of list){
   if(!approaches.has(e.a)){
    const row=[],parts=[];
    const sample=(way,start,span,step,feeder=false)=>{
     const route={way,px},length=way.L*px,end=start+Math.min(length,span);
     parts.push({route,start,length,end,feeder});
     for(let t=feeder?0:1;t<end-start;t+=step)
      row.push({u:start+t,b:bodyAt(route,length-t),feeder})
    };
    for(const l of links)if(l.b===e.a&&!l.change)sample(l.way,0,clearance(l,last(l.pts)),.57);
    if(e.a.branch){
     const {L,way,a}=e.a.branch;
     // A flare is only the last section of the incoming lane. An
     // opposing exit may cross the common feeder *before* the fork.
     // Trace it upstream too, without treating siblings as opponents.
     sample(way,0,L,.42);
     for(const l of links)if(l.b===a&&!l.change)
      sample(l.way,L,Math.min(43-L,clearance(l,last(l.pts))),.42,true)
    }
    paths.set(e.a,parts);conflicts.set(e.a,[]);approaches.set(e.a,row)
   }
   e.release=2.4;
  }
  const touches=(t,b,pad)=>(!t.feeder||t.b.u*b.u+t.b.v*b.v<-.45)&&overlaps(t.b,b,pad);
  for(const e of list){
   const sweep=e.sweep.slice(),incoming=[];
   // Short links can leave a vehicle still turning through the previous
   // junction as it reaches this one. Include that approach envelope.
   for(const l of links)if(l.b===e.a&&!l.change&&l.way.L*px<2*spacing){
    for(let u=0;u<l.way.L*px;u+=.57)incoming.push(bodyAt({way:l.way,px},u));
    for(const prev of l.a.incoming)if(prev.move&&prev.move.j!==j){
     for(const b of prev.sweep||[])if(b.s>prev.L+l.way.L*px-2*spacing)incoming.push(b)
    }
   }
   // A safe prefix must also stop short of a neighbour's incoming
   // curve, even if the two centre lines only meet much later.
   if(incoming.length)for(const q of list){
    if(q.a===e.a)continue;
    const first=q.sweep.find(b=>incoming.some(a=>overlaps(a,b,.35)));
    if(first)q.approachLimit=Math.min(q.approachLimit??Infinity,first.s)
   }
   for(const l of links)if(l.a===e.b&&!l.change){
    for(let u=.5;u<Math.min(l.way.L*px,clearance(l,l.pts[0]));u+=.57){
     const b=bodyAt({way:l.way,px},u);sweep.push(b);
     for(const [v,row] of approaches)if(row.some(t=>touches(t,b,.35)))e.release=Math.max(e.release,u+2.4)
    }
   }
   for(const [v,row] of approaches){
    // Both sibling sweeps were tested against the other waiting body at the line.
    if(v.branch&&v.branch.channel.lane===e.channel?.lane&&v!==e.a)continue;
    let wait=0;
    if(v!==e.a&&incoming.length)for(const t of row)
     if(incoming.some(a=>touches(t,a,.35)))wait=Math.max(wait,t.u+.55);
    for(const t of row)if(sweep.some(a=>touches(t,a,.12)))wait=Math.max(wait,t.u+.35);
    if(wait>0&&(v!==e.a||wait>5.8)){
     if(v!==e.a)conflicts.get(v).push(sweep,incoming);
     v.stopBack=Math.max(v.stopBack||0,wait);
     for(const other of list)if(other.a===v){e.hit.add(other);other.hit.add(e)}
    }
   }
  }
  // If the stop moved upstream of a fork, its approach now forms part
  // of the reserved movement. Keep a second, converging queue clear of
  // this prefix as well. Snapshot the limits to avoid order dependence.
  const prefixes=new Map();
  for(const [v,row] of approaches)if(v.branch&&v.stopBack>v.branch.L)
   prefixes.set(v,row.filter(t=>t.u<=v.stopBack));
  for(const [v,prefix] of prefixes)for(const [w,row] of approaches){
   if(v===w||w.branch?.channel.lane===v.branch.channel.lane)continue;
   let wait=0;
   for(const t of row)if(prefix.some(q=>overlaps(t.b,q.b,.35)))wait=Math.max(wait,t.u+.55);
   if(!wait)continue;
   conflicts.get(w).push(prefix.map(t=>t.b));
   w.stopBack=Math.max(w.stopBack||0,wait);
   for(const e of list)if(e.a===v)for(const q of list)if(q.a===w){
    e.hit.add(q);q.hit.add(e)
   }
  }
  for(const [v,parts] of paths)if(v.stopBack)
   v.stopBack=refineStop(v.stopBack,parts,conflicts.get(v))
 }
 // Keep the geometry and road effects of a joint even when its lane
 // continues uninterrupted. A split can share an approach. A merge
 // still needs a turn in the zipper, but no empty intersection box.
 for(const [j,list] of crossings){
  for(const e of list){
   if(!e.lights&&ordinaryJoin(e.move,e.control)&&!e.hit.has(e)){
    const peers=[...e.hit];
    e.continuous=peers.every(q=>q.a===e.a);
    e.merge=!e.continuous&&continuousJoint(j)&&peers.every(q=>q.b===e.b&&ordinaryJoin(q.move,q.control))
   }else if(!e.lights&&e.control==='priority'&&e.move.turn==='through'&&!e.hit.has(e)&&j.type==='tee'&&j.arms.length===3){
    const peers=[...e.hit].filter(q=>q.a!==e.a);
    if(peers.length&&peers.every(q=>q.move.a.g.o.service&&!q.move.b.g.o.service&&!q.move.a.g.singleTrack&&(q.control==='stop'||q.control==='yield'))){
     e.continuous=true;e.monitored=true
    }
   }
   e.refuges=movementRefuges(e);
   if(!e.continuous)e.cost+=e.control==='stop'?2.5:e.control==='yield'?.8:.3
  }
  const controlled=list.filter(needsPermit);
  if(controlled.length)crossings.set(j,controlled);
  else crossings.delete(j)
 }
 // Access points live on lane vertices. The facade is a walking link only,
 // never a shortcut between different lanes or opposite carriageways.
 const unreachable=[],houses=doc.items.filter(o=>o.k==='building'||o.k==='grass'&&o.fill==='building');
 const eligible=links.filter(l=>!l.change&&l.way.L*px>3.4&&l.i===count(l.g,l.d)-1&&
  (!l.g.singleTrack||l.a.incoming.length||l.b.out.length));
 for(const l of eligible){
  const pts=l.pts,box=[Infinity,Infinity,-Infinity,-Infinity];
  l.access=[];
  for(let i=1;i<pts.length-1;i++){
   const u=l.way.lens[i]*px,v=(l.way.L-l.way.lens[i])*px;
   if(Math.min(u,v)<Math.min(3,(u+v)*.26))continue;
   const s=l.startS+(l.endS-l.startS)*i/(pts.length-1);
   if(l.g.park?.pocket&&Math.abs(s-l.g.park.centers[nearestRow(l.g.park,s)])*px<11.15||parkingBan(l.g,l.d,s,true))continue;
   const [x,y]=pts[i];box[0]=Math.min(box[0],x);box[1]=Math.min(box[1],y);box[2]=Math.max(box[2],x);box[3]=Math.max(box[3],y);
   l.access.push(i)
  }
  l.box=box
 }
 function pinPlace(p,key,name,kind,weight,index=-1,house=null){
  const building=!!house;
  if(!house)house=houses.filter(o=>inside(p,o.p)).sort((a,b)=>Math.abs(area(a.p))-Math.abs(area(b.p)))[0];
  let walls=house?house.p.map((a,i)=>[a,house.p[(i+1)%house.p.length]]):[[p,p]];
  if(house&&!building)walls=[walls.sort((a,b)=>cutLength(p,...a)-cutLength(p,...b))[0]];
  const choices=[];
  for(const [a,b] of walls){
   const vx=b[0]-a[0],vy=b[1]-a[1],vv=vx*vx+vy*vy||1;
   const minX=Math.min(a[0],b[0]),minY=Math.min(a[1],b[1]),maxX=Math.max(a[0],b[0]),maxY=Math.max(a[1],b[1]);
   for(const l of eligible){
    const box=l.box;
    if(px*Math.max(minX-box[2],minY-box[3],box[0]-maxX,box[1]-maxY)>150)continue;
    let best=Infinity,i=0,ratio=0;
    for(const k of l.access){
     const q=l.pts[k],x=q[0]-a[0],y=q[1]-a[1],t=clamp((x*vx+y*vy)/vv,0,1);
     const score=(x-t*vx)**2+(y-t*vy)**2+.0001*(t-.5)**2*vv;
     if(score<best){best=score;i=k;ratio=t}
    }
    if(!i||Math.sqrt(best)*px>150)continue;
    const wall=mix(a,b,ratio),q=l.pts[i];
    const facing=cross2(vec(l.pts[i-1],l.pts[i+1]),delta(wall,q))>=0;
    const score=Math.sqrt(best)*px+(facing?0:2)+(l.g.o.level?9:0);
    choices.push({l,i,score,wall,facing})
   }
  }
  choices.sort((a,b)=>a.score-b.score);
  const best=choices[0];
  if(!best){unreachable.push(name);return}
  const road=best.l.g;
  const place=spot(key,name,building?best.wall:p,kind,weight,{custom:index,anchor:best.l.pts[best.i],wall:best.wall,building,house:house?.id,road:road.o.id});
  const used=new Set();
  for(const q of choices){
   if(q.l.g!==road||used.has(q.l.d)||dist(q.l.pts[q.i],place.anchor)>width(road.o)*1.35||separate(road.o)&&!q.facing&&q!==best)continue;
   used.add(q.l.d);q.l.marks.push({i:q.i,place,facing:q.facing})
  }
 }
 for(const o of houses)pinPlace(o.p[0],'house'+o.id,o.name||'Bina '+o.id,o.use||'home',o.weight||5,-1,o);
 for(const o of doc.items)if(o.k==='poi')pinPlace(o.p[0],'point'+o.id,o.name||'POI '+o.id,o.use,o.weight);
 for(const [i,o] of cfg.pois.entries())pinPlace(o.p,o.key||'user'+i,o.name,o.kind,o.weight,i);
 if(cfg.automatic){
  const sample=doc.city&&places.length<2;
  if(doc.city)for(const [x,y,name] of [[195,313,'Havalimanı'],[728,623,'Kent merkezi'],[948,466,'Liman'],[565,446,'Batı meydanı'],[604,390,'Stadyum'],[687,540,'Çarşı'],[793,629,'Güney mahallesi'],[540,604,'Göl parkı'],[420,459,'Batı sahili'],[655,616,'İskele'],[785,401,'Doğu mahallesi'],[842,674,'Marina'],[761,347,'Kuzey parkı']].slice(0,sample?13:3))pinPlace([x,y],'city'+x,name,'hub',6);
  for(const o of doc.items)if(['stop','busStop','text'].includes(o.k)&&o.name&&o.name!=='Yeni yazı')pinPlace(o.p[0],'item'+o.id,o.name,o.k==='text'?'shop':'hub',4)
 }

 // Let vehicles travel between the kerb and an interior turning lane
 // when there is enough space to change lanes before the junction.
 function accessLanes(l,k,v,tags){
  if(l.change||l.i<=0)return;
  for(const other of links){
   if(other.g!==l.g||other.d!==l.d||other.change||other.i>=l.i)continue;
   if(Math.abs(l.startS-other.startS)+Math.abs(l.endS-other.endS)>lw(l.g)*.35)continue;
   for(const depart of [true,false]){
    const from=depart?k:0,to=depart?l.pts.length-1:k,N=to-from;
    const length=(l.way.lens[to]-l.way.lens[from])*px;
    if(length<12*(l.i-other.i)+6)continue;
    const ps=[];
    for(let i=from;i<=to;i++){
     const v=i/(l.pts.length-1),q=posAt(other.way,other.way.L*v);
     const u=easeRoad(((i-from)/N-.18)/.61);
     ps.push(mix(l.pts[i],q,depart?u:1-u))
    }
    if(!ps.every((p,i)=>clear(p,vec(ps[Math.max(0,i-1)],ps[Math.min(N,i+1)]),l.level)))continue;
    edge(depart?v:other.a,depart?other.b:v,ps,{...tags,change:true,s0:(l.startS+(l.endS-l.startS)*from/(l.pts.length-1))/l.g.L,s1:(l.startS+(l.endS-l.startS)*to/(l.pts.length-1))/l.g.L})
   }
  }
 }
 const parking=parkingGraph(links,px),stopMap=stopVertices(links,px);
 for(const l of links){
  let prev=l.a,k=0;
  const tags={level:l.level,road:l.g,d:l.d,speed:l.speed,change:l.change,link:l};
  const station=i=>(l.startS+(l.endS-l.startS)*i/(l.pts.length-1))/l.g.L;
  for(const m of l.marks.sort((a,b)=>a.i-b.i)){
   if(k!==m.i){
    const t=vertex(l.pts[m.i]);edge(prev,t,l.pts.slice(k,m.i+1),{...tags,s0:station(k),s1:station(m.i)});
    k=m.i;prev=t;if(!m.parking)accessLanes(l,k,t,tags)
   }
   if(!m.place.entries.includes(prev))m.place.entries.push(prev);
   if(m.parking)m.place.axes.set(prev,{u:vec(l.pts[m.i-1],l.pts[m.i+1]),cross:m.cross});
   if(m.facing)m.place.front=prev
  }
  edge(prev,l.b,l.pts.slice(k),{...tags,s0:station(k),s1:station(l.pts.length-1)})
 }
 // Use weighted, reachable destinations. Dijkstra works on directed lanes,
 // not physical proximity. Keep disconnected components independent.
 const origins=[],routing={trees:new Map(),size:vertices.length,turns:[]};
 for(const e of edges)if(e.move){
  const {j,a,b}=e.move;
  e.via=j.id+'/'+a.arm.idx+'/'+b.arm.idx;
  if(j.arms.length>2||j.ring||j.type==='uturn')routing.turns.push(e)
 }
 for(const p of places){
  const {best,prev}=laneTree(routing,p);
  p.options=[];
  for(const target of places)if(target!==p&&(!p.house||p.house!==target.house)){
   let dest=null;
   const cost=t=>best[t.id]+(target.front&&t!==target.front?5:0);
   for(const t of target.entries)if(best[t.id]<Infinity&&(!dest||cost(t)<cost(dest)))dest=t;
   if(!dest||best[dest.id]<.55)continue;
   const route=[];let at=dest,L=0;
   while(prev[at.id]){const e=prev[at.id];route.push(e);at=e.a;L+=e.L}
   if(L<7||!route.length)continue;
   route.reverse();
   const gates=route.filter(needsPermit).length;
   let weight=target.weight*(gates===0?.22:gates>1?1.35:1);
   if(p.kind==='home'&&['main','work','school','hub'].includes(target.kind))weight*=2;
   
   if(p.kind===target.kind&&target.kind==='home')weight*=.45;
   p.options.push({target,weight,route,L,gates,cost:cost(dest)});target.receives=true
  }
  if(p.options.length)origins.push(p)
 }
 assessParkingRoutes(parking,places);
 const guideTargets=new Set(doc.items.filter(o=>o.k==='guide').flatMap(o=>o.rows.map(t=>t.dest)).filter(Boolean));
 const ops=compileBuses({px},stopMap);
 return {source:roads,clear,ops,lightPlans,guideTargets,parking,flares:shifted.size,edges,vertices,places,origins,routing,crossings,links,size,px,unreachable,service:passengerNetwork(px,cfg,ops.plans),zone:view,loops:circulationLoops(edges),autoRate:estimateDemand(origins,crossings)}
}

// A journey belongs to exactly one vehicle, even as it crosses multiple
// intersections. Section ends are measured along its entire lane path.
function roadSection(r,s){
 let i=0,h=r.sections.length-1;
 while(i<h){const k=(i+h)>>1;if(s>r.sections[k].end)i=k+1;else h=k}
 return r.sections[i]
}
function itinerary(net,origin,choice){
 if(choice.path)return choice.path;
 const px=net.px,ps=[],sections=[],gates=[],length=choice.bus?midiLength:lenCar;
 let total=0;
 for(const e of choice.route){
  const start=total;
  for(const p of e.way.pts){
   if(ps.length){const diff=dist(last(ps),p);if(diff<1e-7)continue;total+=diff*px}
   ps.push(p)
  }
  sections.push({start,end:total,level:e.level,e});
  if(needsPermit(e)||e.monitored)gates.push(accessGate(e,start,total,length))
 }
 if(!choice.arrive&&!choice.bus)approachCurb(ps,sections,px);
 const way=makePath(ps),L=way.L*px,count=clamp(Math.ceil(L/.52),6,25000);
 const r={len:length,wid:choice.bus?midiWidth:wCar,reverse:sections[0].e.reverse||0,leave:choice.leave,arrive:choice.arrive,walk:choice.walk,parkOut:choice.leave?sections[0].end:0,parkIn:choice.arrive?last(sections).start:Infinity,origin,target:choice.target,routeNo:choice.routeNo||1,routeCount:choice.routeCount||1,a:{key:origin.name},b:{key:choice.target.name},way,L,px,sections,gates,ds:L/count,limits:[]};
 for(let i=0;i<=count;i++){
  const s=i*r.ds,a=bodyAt(r,s-1.42),b=bodyAt(r,s+1.42);
  const k=Math.acos(clamp(a.u*b.u+a.v*b.v,-1,1))/2.84;
  r.limits.push(Math.min(roadSection(r,s).e.speed/3.6,Math.sqrt(2.25/(k+.00002))))
 }
 for(let i=count-1;i>=0;i--)r.limits[i]=Math.min(r.limits[i],Math.sqrt(r.limits[i+1]**2+5.2*r.ds));
 last(r.sections).end=L;
 stageConnections(r);groupGates(gates,length);
 if(r.arrive?.port.lot)r.inbound=aisleTrip(r,r.arrive,false);
 if(r.leave?.port.lot)r.outbound=aisleTrip(r,r.leave,true);
 prepareRoadEffects(r);r.first=bodyAt(r,0);streetPlan(r);
 if(choice.bus||choice.leave||choice.arrive)return choice.path=r;
 // Bounded reuse for busy origin/destination pairs.
 net.cache??=[];
 if(net.cache.length>=220)delete net.cache.shift().path;
 net.cache.push(choice);
 return choice.path=r
}
function newDistrict(zone,cfg,net){
 if(!net||net.source!==roads)net=regionNetwork(zone,cfg);
 return {times:tripCounters(),stats:{windows:0,yields:0,switches:0,advances:0,avoided:0,cycles:0,backups:0,cleared:0,reroutes:0,grants:0,stalled:0},ops:createOperations(net),parking:newParking(net),net,zone,cfg,riders:passengerState(cfg.seed),inCount:0,outCount:0,transit:0,fast:quick(),px:net.px,rate:cfg.rate||net.autoRate,random:randomStream(cfg.seed),routeRandom:randomStream(cfg.seed^0x68ad2731),clock:0,total:0,done:0,km:0,elapsed:0,queues:new Map(),queued:0,cars:[],passes:0,holds:0,conflicts:0,violations:0,failed:'',log:[],chosen:0,focus:null,arrivals:true,due:0,recent:[],showPoints:true}
}
function weighted(list,rnd){
 let x=rnd()*list.reduce((s,t)=>s+t.weight,0);
 for(const t of list){x-=t.weight;if(x<=0)return t}
 return last(list)
}
// Dispatch is part of a district, not a property of shared map geometry.
// A driveway competes for the next uncommitted opening. After winning a
// contested start, let a waiting road user take the next turn on that row.
function departureOrder(d){
 d.dispatch??={turns:new Set(),meter:new Map()};
 const queues=[...d.queues];
 const credit=([v,q])=>v.lot?d.clock:q[0].created;
 // Order only long-waiting building queues. A saturated origin cannot
 // repeatedly win a newly free lane by its insertion order in the map.
 const old=queues.filter(pair=>d.clock-credit(pair)>=150);
 if(old.length<2)return queues;
 old.sort((a,b)=>credit(a)-credit(b)||a[1][0].id-b[1][0].id);
 let k=0;
 return queues.map(pair=>d.clock-credit(pair)>=150?old[k++]:pair)
}
function departurePressure(d,r,job){
 const first=r.gates[0];
 if(first&&d.flow?.guard.has(first.e.a)&&d.clock-job.created<450)return false;
 if(!d.busy.size)return null;
 const gates=r.gates.filter(g=>d.busy.has(g.e.move.j));
 if(!gates.length)return null;
 if(r.outbound){
  if(gates.some(g=>g.line<r.parkOut+spacing))return false;
  return d.cars.some(c=>c.r.outbound?.port===r.leave.port&&c.s<c.r.parkOut+spacing)?false:null
 }
 // A local spillback still closes the origin. Farther away, allow a
 // metered departure if the route has room to wait off the junctions.
 if(d.clock-job.created<300)return false;
 // A remote queue can outlast many local openings. Allow one metered
 // start on an empty approach, with room before the first junction.
 // All row, parking, braking and physical clearance checks still apply.
 const row=r.streets[0];
 if(d.clock-job.created>=600&&row?.line<=7&&!row.g.singleTrack&&first?.line>spacing*5&&
    gates.every(g=>!(d.dispatch.meter.get(g.e.move.j)>d.clock))&&
    !d.cars.some(c=>c.r.gates[c.idx]?.e.a===first.e.a||
      c.r.streets.some(h=>h.g===row.g&&h.dir===row.dir&&h.exit>c.s&&h.line-c.s<spacing)))return gates;
 // Do not feed extra traffic through an already queued narrow section.
 if(r.streets.length&&d.cars.some(c=>c.still>=150&&c.waitAt!=null&&
    c.r.streets.some(h=>h.line===c.waitAt&&r.streets.some(t=>t.keys.some(k=>h.keys.includes(k))))))return false;
 for(const g of gates){
  if(d.dispatch.meter.get(g.e.move.j)>d.clock||d.backlog.get(g.e.move.j)>=5)return false;
  if(g.line<spacing*4||g.linkedFrom&&r.gates[0].last>=r.gates.indexOf(g)){
   // Close the actual backed-up arm, not every arm of the same junction.
   if(d.cars.some(c=>c.r.gates[c.idx]?.e.a===g.e.a))return false
  }
 }
 return gates
}
function departureMovement(job){
 return job.choice.route.find(e=>e.move)||job.choice.route[0]
}
function regionArrivals(d){
 if(!d.net.origins.length)return;
 if(d.arrivals&&d.clock>=d.due){
  const origin=weighted(d.net.origins,d.random),target=weighted(origin.options,d.random);
  if(!takesTransit(d,origin,target)){
   const choice=parkingTrip(d,origin,target),v=choice.leave?.port||choice.route[0].a;
   if(!d.queues.has(v))d.queues.set(v,[]);
   d.queues.get(v).push({id:++d.total,origin,choice,created:d.clock});d.queued++
  }
  d.due=d.clock+Math.max(1,Math.round((.4+1.2*d.random())*36000/d.rate))
 }
 pressure(d);
 // Release cleared rows before a new departure and through traffic
 // compete on this tick, not halfway through the grant pass.
 for(const c of d.cars)if(c.street&&c.s>=c.street.exit-.001)c.street=null;
 for(const [vertex,queue] of departureOrder(d)){
  const head=queue[0];
  // FIFO within a movement. A different movement may use an otherwise
  // wasted opening, at most once per probe, without changing a booking.
  const probe=!vertex.lot&&!head.choice.leave&&queue.length>1&&(head.skips||0)<2&&
    d.clock-head.created>=80&&d.clock%10===head.id%10;
  const limit=vertex.lot?queue.length:probe?Math.min(8,queue.length):1;
  const tried=probe?new Set():null;
  for(let i=0;i<limit;i++){
   const job=queue[i];
   if(tried){
    const move=departureMovement(job);
    if(tried.has(move)||job.choice.leave)continue;
    tried.add(move)
   }
   const r=itinerary(d.net,job.origin,job.choice),a=r.first;
   const metered=departurePressure(d,r,job);
   if(metered===false)continue;
   const turn=originTurn(d,r,job);
   if(spawnReserved(d,r)||fillsCircuit(d,r))continue;
   if((r.leave||d.parking.merging?.length)&&!departureClear(d,r)||!canStartStreet(d,r,turn)||!canPullOut(d,r,job)||d.ops.slots.some(q=>overlaps(q.at,a,1.8)))continue;
   let full=false;
   // A through vehicle may already be committed to the berth at a
   // mid-block address. Keep the departure in its driveway until it clears.
   const bay=r.rows.find(t=>t.narrow&&t.stop<7);
   if(bay&&d.cars.some(c=>c.r.rows.some((t,i,rows)=>{
    if(t.key===bay.key&&t.d===bay.d&&c.s<t.stop+6&&c.s>=(rows[i-1]?.stop??t.stop-21))return true;
    // The driveway can be between two single-file rows. A vehicle
    // already in either row needs its exit clear on the far side.
    if(!t.narrow||c.s<=t.stop+.035||c.s>t.end+6)return false;
    const out=t.out??=bodyAt(c.r,t.end);
    return out.level===a.level&&Math.hypot(out.x-a.x,out.y-a.y)<9
   })))continue;
   for(const c of d.cars){
    const b=c.body;
    if(Math.abs(a.x-b.x)>14||Math.abs(a.y-b.y)>14||a.level!=null&&b.level!=null&&a.level!==b.level)continue;
    const back=(a.x-b.x)*b.u+(a.y-b.y)*b.v;
    if(overlaps(a,b,.95)||back>0&&back<spacing+c.v*.56&&Math.abs((a.x-b.x)*b.v-(a.y-b.y)*b.u)<2.2){full=true;break}
   }
   if(full)continue;
   recordStart(d,job);
   queue.splice(i,1);if(!queue.length)d.queues.delete(vertex);d.queued--;
   if(metered){
    for(const g of metered)d.dispatch.meter.set(g.e.move.j,d.clock+300);
    d.stats.metered=(d.stats.metered||0)+1
   }
   if(i&&!vertex.lot){
    head.skips=(head.skips||0)+1;
    d.stats.alternateStarts=(d.stats.alternateStarts||0)+1
   }
   if(turn?.contested){
    for(const key of turn.t.keys)d.dispatch.turns.add(key);
    d.stats.originTurns=(d.stats.originTurns||0)+1
   }
   d.cars.push(driver(d,{...releaseSpace(d,job,r),id:job.id,r,created:job.created,born:d.clock,body:a,previous:a,s:0,v:Math.min(3.7,r.limits[0],Math.sqrt(4*(r.gates[0]?.line??10))),idx:0,permit:false,still:0,stopped:0,reason:'',blockedBy:0}))
   if(turn?.contested)takeRow(d,last(d.cars),turn.t);
   break
  }
 }
}
function regionalMotion(d,c){
 if(backing(d,c))return;
 const {r,s,v,body:a}=c,g=r.gates[c.idx];
 if(c.bus&&stopBus(d,c)){
  c.nextS=s;c.nextV=0;c.nextBody=a;return
 }
 let room=Math.max(0,controlLimit(d,c,g)-s),lead=null;
 // Look along the upcoming route so followers can also see cars around
 // bends. Ignore opposite lanes and traffic on another bridge level.
 for(const t of c.near||d.cars)if(t!==c){
  const b=t.body,dx=b.x-a.x,dy=b.y-a.y;
  if(Math.abs(dx)>29||Math.abs(dy)>29||a.level!=null&&b.level!=null&&a.level!==b.level)continue;
  if(c.r.pass?.bus===t.id&&c.s>=c.r.pass.from&&c.s<c.r.pass.to)continue;
  if(g?.e.channel){
   const h=t.r.gates[t.idx];
   if(h&&nextToQueue(g.e.channel,h.e.channel,t.s-(h.enter-lenCar/2-.55)))continue
  }
  // A change to the kerb lane (or into a turn lane) can bring two
  // cars side by side into the same lane. Agree on their order before
  // their bodies touch, even if they followed different routes here.
  const u=c.section,w=t.section;
  // A shared lane exit supplies a common distance coordinate. Comparing
  // headings as well can reverse the order on a longer, curved lane change.
  const sharedExit=(u.e.change||w.e.change)&&u.e!==w.e&&u.e.b===w.e.b&&u.e.road===w.e.road;
  const ahead=sharedExit?(u.end-s)-(w.end-t.s):Infinity;
  const follow=ahead>0||ahead===0&&c.id>t.id;
  // The follower still brakes for a projected rear corner. It can
  // reach the leader's body well before the common exit.
  if(follow&&(u.e.change||w.e.change)){
   const safe=u.e.change&&w.e.change?weaveLimit(c,t,u,w):mergingFollowLimit(c,t,u,w);
   if(safe<room){room=safe;lead=t;c.blockedBy=t.id;c.reason='Şerit değişim sırası'}
  }
  if(t.r.arrive){
   const safe=Math.min(kerbLimit(c,t),parkingFollowLimit(c,t));
   if(safe<room){room=safe;lead=null;c.blockedBy=t.id;c.reason='Park manevrasına yol ver'}
  }
  if(sharedExit){
   if(follow&&ahead-c.gap<room){
    lead=t;room=Math.max(0,ahead-c.gap)
   }
   continue
  }
  // Once admitted to a taper, vehicles on converging lanes follow
  // the same queue, measured backwards from the common lane exit.
  if(c.permit&&g?.e.merge&&t.permit){
   const h=t.r.gates[t.idx];
   if(h?.e.b===g.e.b){
    const delta=(g.leave-s)-(h.leave-t.s);
    if(delta>0&&delta-c.gap<room){room=Math.max(0,delta-c.gap);lead=t}
   }
  }
  // A car on the next aisle can project onto our heading on a bend.
  // Follow it only if the actual route reaches its body.
  const inLot=r.inbound&&s>=r.parkIn||r.outbound&&s<r.parkOut;
  let gap=dx*a.u+dy*a.v;
  if(gap<=0||gap>=room+spacing+2||a.u*b.u+a.v*b.v<.36)continue;
  if((inLot||t.r.inbound&&t.s>=t.r.parkIn||t.r.outbound&&t.s<t.r.parkOut)&&
     !pathOccupied(c,t,s,Math.min(r.L,s+gap+1),.23))continue;
  const side=Math.abs(dx*a.v-dy*a.u);
  if(side>1.9){
   if(gap<2.5||side>gap*.59)continue;
   gap=Math.hypot(dx,dy);
   const ahead=bodyAt(r,Math.min(r.L,s+gap));
   if(Math.hypot(ahead.x-b.x,ahead.y-b.y)>1.75||ahead.u*b.u+ahead.v*b.v<.66)continue
  }
  const closing=c.closeUntil>d.clock&&v<1.8&&t.v<.4;
  const limit=gap-(closing?Math.min(c.gap,4.67):c.gap)-(t.bus?.9:0);
  if(limit<room&&!separateQueue(c,t)){lead=t;room=Math.max(0,limit)}
 }
 if(c.waitAt!=null&&c.waitAt-s<room){room=Math.max(0,c.waitAt-s);lead=null;c.reason=c.r.streets?.some(t=>t.g.singleTrack&&t.line===c.waitAt)?'Dar iç yol dolu':'Park boşluğunda yol ver';c.blockedBy=c.streetWait}
 const parking=parkingRoom(d,c,room);
 if(parking<room||c.aisleBlock&&parking===c.aisleLimit-s)lead=null;
 room=parking;
 const slot=serviceRoom(d,c,room);
 if(slot<room){room=slot;lead=null;c.reason='Otobüs çıkışı'}
 if(c.bus){
  const call=c.bus.calls[c.call];
  if(call&&call.s-s<room){room=Math.max(0,call.s-s);lead=null;if(room<14)c.reason=call.bay?'Durak cebine giriyor':'Durağa yanaşıyor'}
 }
 let target=desiredV(c);
 if(room!==Infinity){
  const brake=c.brakeRate;
  const safe=Math.max(0,Math.sqrt((lead?lead.v**2:0)+brake*brake*.01+2*brake*room)-brake*.1);
  const cap=lead?Math.min(safe,(room+.8*lead.v)/c.headway):safe;
  if(lead&&cap<target){if(c.reason!=='Şerit değişim sırası')c.reason='Öndeki araç';c.blockedBy=lead.id}
  target=Math.min(target,cap)
 }
 c.nextS=Math.min(r.L,s+Math.min(room,.05*(v+target)));
 if(r.reverse&&s<=r.reverse&&c.nextS>=r.reverse){
  if(s<r.reverse||!c.shiftAt||d.clock<c.shiftAt+6){c.nextS=r.reverse;c.shiftAt??=d.clock;target=0}
 }
 if(r.L-c.nextS<.015&&room>=r.L-s)c.nextS=r.L;
 c.nextV=c.nextS-s<.0001?0:target;
 c.nextBody=bodyAt(r,c.nextS)
}
function tickRegion(d){
 if(d.failed||!regionReady(d))return;
 if(d.clock%10===0)networkPressure(d);
 indexLandings(d);launchServices(d);regionArrivals(d);indexTraffic(d);resolveGridlock(d);
 if(d.clock%10===0)divertTraffic(d);
 if(d.fast&&d.net.flares)for(const c of d.cars)approachChoice(d,c);
 parkingAccess(d);regionalPermits(d);managePassing(d);planBusPasses(d);
 for(const c of d.cars)regionalMotion(d,c);
 preventContact(d);
 const active=[];d.clock++;
 for(const c of d.cars){
  c.previous=c.body;c.body=c.nextBody;c.brake=c.nextV<c.v-.05||c.nextV<.22;
  c.s=c.nextS;c.v=c.nextV;c.still=c.v<stopSpeed?c.still+1:0;
  if(c.v>stopSpeed)c.lastKind='';
  const g=c.r.gates[c.idx];
  if(!c.bus&&c.still)recordStop(d,c,g);
  if(g&&c.s>=g.leave-1e-6){
   c.idx++;c.permit=c.idx<=g.last;c.dynLine=null;c.ready=null;c.stopped=0;c.fullStop=false;c.rollLine=null;c.lastDeny=0;if(!c.permit)c.granted=0
  }
  if(c.r.outbound&&c.s>=c.r.reverse){
   const space=d.parking.spaces[c.r.leave.id];
   if(space.vacating===c.id)space.vacating=0
  }
  trackZone(d,c);
  if(c.bus){
   if(c.s<c.r.L-1e-6||!finishBusTrip(d,c))active.push(c);
   continue
  }
  if(c.s>=c.r.L-1e-6){
   c.v=0;c.reason='Sağda durdu';c.parkTicks=(c.parkTicks||0)+1;
   if(!c.r.arrive&&c.parkTicks<16){active.push(c);continue}
   occupySpace(d,c);
   d.done++;d.km+=c.r.L/1000;d.elapsed+=(d.clock-c.created)*.1;
   d.recent.unshift({...recordFinish(d,c),id:c.id,park:c.r.arrive?.port.name,from:c.r.a.key,to:c.r.b.key,leg:c.idx,time:(d.clock-c.created)*.1});
   if(d.recent.length>8)d.recent.pop()
  }else active.push(c)
 }
 d.cars=active;
 const P=d.parking;
 if(P.initial+P.parked-P.left!==P.occupied||P.occupied+P.held>P.spaces.length||P.held<0)d.failed='Park kapasitesi tutarsız.';
 if(active.filter(c=>!c.bus).length+d.queued+d.done!==d.total)d.failed='Araç sayısı tutarsız. Simülasyon durduruldu.'
}
