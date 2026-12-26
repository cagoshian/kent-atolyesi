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
 for(let i=0;i<=n;i++)poses.push(bodyAt({way,px},length*i/n));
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
   e.hit=new Set();e.sweep=laneSweep(e.way,px);
   for(const q of list){
    if(q.a===e.a||q.move.b===x.b||e.sweep.some(a=>q.sweep.some(b=>overlaps(a,b,.32)))){e.hit.add(q);q.hit.add(e)}
   }
   list.push(e)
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
  const approaches=new Map();
  const clearance=(l,p)=>l.g.park?Math.max(0,Math.min(...l.g.park.centers.map(t=>dist(p,at(l.g,t))*px))-12.2):43;
  for(const e of list){
   if(!approaches.has(e.a)){
    const row=[];
    for(const l of links)if(l.b===e.a&&!l.change){
     const L=l.way.L*px;
     for(let u=1;u<Math.min(L,clearance(l,last(l.pts)));u+=.57)row.push({u,b:bodyAt({way:l.way,px},L-u)})
    }
    if(e.a.branch){
     const {L,way}=e.a.branch;
     for(let u=1;u<L;u+=.42)row.push({u,b:bodyAt({way,px},L-u)})
    }
    approaches.set(e.a,row)
   }
   e.release=2.4;
  }
  for(const e of list){
   const sweep=e.sweep.slice();
   for(const l of links)if(l.a===e.b&&!l.change){
    for(let u=.5;u<Math.min(l.way.L*px,clearance(l,l.pts[0]));u+=.57){
     const b=bodyAt({way:l.way,px},u);sweep.push(b);
     for(const [v,row] of approaches)if(row.some(t=>overlaps(t.b,b,.35)))e.release=Math.max(e.release,u+2.4)
    }
   }
   for(const [v,row] of approaches){
    // Both sibling sweeps were tested against the other waiting body at the line.
    if(v.branch&&v.branch.channel.lane===e.channel?.lane&&v!==e.a)continue;
    let wait=0;
    for(const {u,b} of row)if(sweep.some(a=>overlaps(a,b,.12)))wait=Math.max(wait,u+.35);
    if(wait>0&&(v!==e.a||wait>5.8)){
     v.stopBack=Math.max(v.stopBack||0,Math.min(wait,lenCar*1.15));
     for(const other of list)if(other.a===v){e.hit.add(other);other.hit.add(e)}
    }
   }
  }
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
     e.continuous=true
    }
   }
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
 return {source:roads,clear,ops,lightPlans,guideTargets,parking,flares:shifted.size,edges,vertices,places,origins,routing,crossings,links,size,px,unreachable,service:passengerNetwork(px,cfg,ops.plans),zone:view,autoRate:clamp(Math.round((crossings.size*145+origins.length*32)/50)*50,300,7000)}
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
  if(needsPermit(e))gates.push({e,enter:start,leave:total,line:Math.max(0,start-Math.max(e.a.stopBack||0,lenCar/2+.55)-(length-lenCar)*.5),control:e.control})
 }
 // Where two junctions have no room to store a whole car, reserve
 // the consecutive movements together and hold back at the first line.
 for(let k=gates.length-1;k>=0;k--){
  const g=gates[k],next=gates[k+1];
  const linked=next&&!next.e.lights&&next.line<g.leave+length*.66;
  // A short route A -> B -> A needs a free return lane. Keep its
  // exit clear without granting a turn or overriding controls at B.
  const back=gates[k+2];
  if(back&&back.e.move.j===g.e.move.j&&next.e.move.j!==g.e.move.j&&
     Math.max(next.enter-g.leave,back.enter-next.leave)<4*spacing){
   g.returnGate=next;next.returning=true
  }
  g.last=linked?next.last:k;
  g.mustStop=g.control==='stop'||(linked&&next.mustStop)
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
 return {stats:{cycles:0,backups:0,cleared:0,reroutes:0,grants:0,stalled:0},ops:createOperations(net),parking:newParking(net),net,zone,cfg,riders:passengerState(cfg.seed),inCount:0,outCount:0,transit:0,fast:quick(),px:net.px,rate:cfg.rate||net.autoRate,random:randomStream(cfg.seed),routeRandom:randomStream(cfg.seed^0x68ad2731),clock:0,total:0,done:0,km:0,elapsed:0,queues:new Map(),queued:0,cars:[],passes:0,holds:0,conflicts:0,violations:0,failed:'',log:[],chosen:0,focus:null,arrivals:true,due:0,recent:[],showPoints:true}
}
function weighted(list,rnd){
 let x=rnd()*list.reduce((s,t)=>s+t.weight,0);
 for(const t of list){x-=t.weight;if(x<=0)return t}
 return last(list)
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
 // A building can sit on the few metres between consecutive boxes.
 // Never spawn a car into a section already granted to a through trip.
 const committed=new Set();
 for(const c of d.cars)if(c.permit){
  const gates=c.r.gates,g=gates[c.idx];
  if(g)for(let i=c.idx+1;i<=g.last;i++)committed.add(gates[i].e.a)
 }
 for(const [vertex,queue] of d.queues){
  const job=queue[0],r=itinerary(d.net,job.origin,job.choice),a=r.first;
  const first=r.gates[0];
  if(first&&first.line<spacing&&committed.has(first.e.a))continue;
  if(d.busy.size&&r.gates.some(g=>d.busy.has(g.e.move.j)))continue;
  if((r.leave||d.parking.merging?.length)&&!departureClear(d,r)||!canStartStreet(d,r)||!canPullOut(d,r)||d.ops.slots.some(q=>overlaps(q.at,a,1.8)))continue;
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
  queue.shift();if(!queue.length)d.queues.delete(vertex);d.queued--;
  d.cars.push(driver(d,{...releaseSpace(d,job,r),id:job.id,r,created:job.created,born:d.clock,body:a,previous:a,s:0,v:Math.min(3.7,r.limits[0],Math.sqrt(4*(r.gates[0]?.line??10))),idx:0,permit:false,still:0,stopped:0,reason:'',blockedBy:0}))
 }
}
// A car following a queue may slow down inside a junction. In that
// case a free-running forecast would promise the crossing too early.
function regionalGap(d,a,g,b,h){
 if(b.wasFollowing&&b.v<2||a.still>=3&&b.v<1)return false;
 if(!freeWindow(a,b,d.clock,Math.min(a.r.L,g.leave+g.e.release+3),Math.min(b.r.L,h.leave+h.e.release+3)))return false;
 const obstructed=(c,part)=>{
  const end=Math.min(c.r.L,part.leave+spacing,c.s+19);
  for(const u of d.cars){
   if(u===a||u===b||Math.abs(u.body.x-c.body.x)>25||Math.abs(u.body.y-c.body.y)>25)continue;
   if(!u.wasFollowing&&u.v>4.6&&u.v>=c.v-.7)continue;
   for(let s=c.s+2.6;s<end;s+=2.2)if(overlaps(bodyAt(c.r,s),u.body,.48))return true
  }
  return false
 };
 return !obstructed(a,g)&&!obstructed(b,h)
}
// Do not enter a blocked box. Count cars already committed to this
// same exit as well as the visible queue beyond the junction.
function regionalExit(d,c,g,active){
 const outlet=g.e.b;
 let capacity=0;
 for(const t of active)if(t.c!==c&&t.g.e.b===outlet&&t.c.s<t.g.leave+lenCar*.55)capacity++;
 const remaining=c.r.L-g.leave;
 if(remaining<.05)return null;
 const span=Math.min(remaining,spacing*(1+capacity)+2);
 const pos=bodyAt(c.r,g.leave+Math.min(2.45,remaining));
 const probes=[pos];
 for(let x=4.5;x<span;x+=2.4)probes.push(bodyAt(c.r,g.leave+x));
 probes.push(bodyAt(c.r,g.leave+span));
 for(const t of d.cars){
  if(t===c||Math.abs(pos.x-t.body.x)>span+7||Math.abs(pos.y-t.body.y)>span+7)continue;
  if(t.v>3.1&&!t.wasFollowing&&t.body.u*pos.u+t.body.v*pos.v>.6)continue;
  if(probes.some(b=>overlaps(b,t.body,.45)))return t
 }
 return null
}
function regionalPermits(d){
 const events=new Map(),front=new Map(),reserved=new Map();
 const claim=(c,g)=>{if(g.returnGate)reserved.set(g.returnGate.e.b,c)};
 for(const c of d.cars){
  const g=c.r.gates[c.idx];
  if(g&&c.permit&&c.s<g.line-.02&&redSignal(g.e.lights,g.e.move.a.arm,d.clock)){c.permit=false;c.ready=null}
  if(g?.returning)reserved.set(g.e.b,c);
  if(c.permit&&g)for(let i=c.idx;i<=g.last;i++)claim(c,c.r.gates[i]);
  if(g&&!c.permit){const v=g.e.a;const cur=front.get(v);if(!cur||cur.room>g.enter-c.s)front.set(v,{room:g.enter-c.s,c})}}
 const group=j=>{if(!events.has(j))events.set(j,{active:[],requests:[]});return events.get(j)};
 for(const c of d.cars){
  const g=c.r.gates[c.idx];
  c.section=roadSection(c.r,c.s);
  c.wasFollowing=c.reason==='Öndeki araç'||c.reason==='Güvenlik aralığı'||c.reason==='Çıkış dolu';
  c.lastLeader=c.reason==='Öndeki araç'?c.blockedBy:0;c.blockedBy=0;c.reason='';
  // Retain the previous conflict until the rear bumper leaves the exit.
  for(let i=c.idx-1;i>=0;i--){
   const prev=c.r.gates[i];
   if(c.s>=prev.leave+46)break;
   const keep=prev.e.move.a.g.o.service&&!prev.e.move.b.g.o.service?Math.min(prev.e.release,.5):prev.e.release+(c.bus?.9:0);
   if(c.s<prev.leave+keep)group(prev.e.move.j).active.push({c,g:prev})
  }
  if(!g)continue;
  const list=group(g.e.move.j);
  if(c.permit){
   for(let i=c.idx;i<=g.last;i++){const next=c.r.gates[i];group(next.e.move.j).active.push({c,g:next})}
   continue
  }
  if(front.get(g.e.a)?.c!==c)continue;
  if(c.retreat||c.yieldUntil>d.clock)continue;
  const room=g.line-c.s;
  if(c.bus&&c.bus.calls[c.call]?.s<=g.line&&c.bus.calls[c.call].s>=c.s-.02)continue;
  if(room>requestRange(c,g.control))continue;
  if(redSignal(g.e.lights,g.e.move.a.arm,d.clock)){c.reason='Kırmızı ışık';continue}
  const roll=g.mustStop&&mayRoll(d,c,g);
  c.rollLine=roll?g.line:null;
  if(roll&&room>2.5)continue;
  if(g.mustStop&&!roll&&c.stopped<(d.fast?6:10)){
   if(room<.19&&c.v<.2)c.stopped++;
   c.reason='DUR';continue
  }
  c.ready??=d.clock;
  const rank=({priority:3,equal:2,yield:1,stop:1})[g.control]||1;
  list.requests.push({c,g,rank:rank+Math.floor((d.clock-c.ready)/240)})
 }
 for(const [j,list] of events){
  const {requests}=list;
  requests.sort((a,b)=>b.rank-a.rank||a.c.ready-b.c.ready||a.c.id-b.c.id);
  for(const {c,g} of requests){
   const end=c.r.gates[g.last];
   if(lotApproachBlocked(d,c,end))continue;
   const street=c.r.streets?.find(t=>t.line>=g.line-.02&&t.line<=end.leave+2);
   if(street&&c.street!==street){const other=streetBlock(d,c.r,street,c);if(other){c.blockedBy=other.id;c.reason="Dar yol dolu";continue}}
   let blocked=null,pass=false;
   for(let i=c.idx;i<=g.last&&!blocked;i++){
    const part=c.r.gates[i],next=part.returnGate;
    const ahead=i>c.idx&&front.get(part.e.a);
    if(ahead&&ahead.c!==c&&ahead.room<spacing){blocked=ahead.c;c.reason='Çıkış dolu';break}
    const owner=reserved.get(part.e.b);
    if(owner&&owner!==c){blocked=owner;c.reason='Dönüş için ayrılan çıkış';break}
    if(next){
     blocked=reserved.get(next.e.b)||regionalExit(d,c,next,group(next.e.move.j).active);
     if(blocked){c.reason='Dönüş çıkışı dolu';break}
    }
    for(const t of group(part.e.move.j).active){
     if(c===t.c||!part.e.hit.has(t.g.e))continue;
     if(part.e.merge&&t.g.e.merge&&t.g.e.b===part.e.b&&
        part.leave-part.line-(t.g.leave-t.c.s)>=c.gap+.25)continue;
     if(d.fast&&!part.e.merge&&!part.e.move.j.tap&&regionalGap(d,c,part,t.c,t.g)){pass=true;continue}
     blocked=t.c;break
    }
    if(!blocked&&part.e.move.a.g.o.service&&!part.e.move.b.g.o.service){
     for(const q of part.e.hit){
      if(!q.continuous||q.a===part.e.a)continue;
      const other=d.cars.find(t=>t!==c&&(t.section?.e===q&&t.s<t.section.end+2||t.r.sections.some(sec=>sec.e===q&&t.s>=sec.start-Math.max(18,t.v*3.2)&&t.s<sec.end+2&&!(t.v<.35&&t.s<sec.start-2))));
      if(other){blocked=other;break}
     }
    }
   }
   if(!blocked&&!end.e.merge&&!(end.control==='priority'&&end.e.move.turn==='through'&&end.e.move.j.arms.length<=3&&!end.e.lights)){
    blocked=regionalExit(d,c,end,group(end.e.move.j).active);
    if(blocked)c.reason='Çıkış dolu'
   }
   if(blocked){
    c.reason||=j.ring?'Göbekte araç var':g.control==='yield'?'Yol ver':'Kavşak sırası';c.blockedBy=blocked.id;
    if(c.lastDeny!==blocked.id){d.conflicts++;c.lastDeny=blocked.id}
   }else{
    d.stats.grants++;c.permit=true;c.granted=d.clock;
    if(c.r.arrive?.port.lot&&shortLotApproach(c.r)===end)d.parking.used.set(c.r.arrive.port,c);
    for(let i=c.idx;i<=g.last;i++){
     const part=c.r.gates[i];claim(c,part);group(part.e.move.j).active.push({c,g:part})
    }
    if(pass)d.passes++
   }
  }
 }
}
function regionalMotion(d,c){
 if(backing(d,c))return;
 const {r,s,v,body:a}=c,g=r.gates[c.idx];
 if(c.bus&&stopBus(d,c)){
  c.nextS=s;c.nextV=0;c.nextBody=a;return
 }
 let room=!c.permit&&g?Math.max(0,g.line-s):Infinity,lead=null;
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
  if(u.e.change&&w.e.change){
   const safe=weaveLimit(c,t,u,w);
   if(safe<room){room=safe;lead=t;c.blockedBy=t.id;c.reason='Şerit değişim sırası'}
  }
  if(t.r.arrive){
   const safe=Math.min(kerbLimit(c,t),parkingFollowLimit(c,t));
   if(safe<room){room=safe;lead=null;c.blockedBy=t.id;c.reason='Park manevrasına yol ver'}
  }
  if(u.e.b===w.e.b&&u.e!==w.e&&(u.e.change||w.e.change)&&u.e.road===w.e.road){
   const ahead=(u.end-s)-(w.end-t.s);
   if((ahead>0||ahead===0&&c.id>t.id)&&ahead-c.gap<room){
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
  let gap=dx*a.u+dy*a.v;
  if(gap<=0||gap>=room+spacing+2||a.u*b.u+a.v*b.v<.36)continue;
  const side=Math.abs(dx*a.v-dy*a.u);
  if(side>1.9){
   if(gap<2.5||side>gap*.59)continue;
   gap=Math.hypot(dx,dy);
   const ahead=bodyAt(r,Math.min(r.L,s+gap));
   if(Math.hypot(ahead.x-b.x,ahead.y-b.y)>1.75||ahead.u*b.u+ahead.v*b.v<.66)continue
  }
  const closing=c.closeUntil>d.clock&&v<1.8&&t.v<.4;
  const limit=gap-(closing?Math.min(c.gap,4.67):c.gap)-(t.bus?.9:0);
  if(limit<room){lead=t;room=Math.max(0,limit)}
 }
 if(c.waitAt!=null&&c.waitAt-s<room){room=Math.max(0,c.waitAt-s);lead=null;c.reason=c.r.streets?.some(t=>t.g.singleTrack&&t.line===c.waitAt)?'Dar iç yol dolu':'Park boşluğunda yol ver';c.blockedBy=c.streetWait}
 room=parkingRoom(d,c,room);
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
 launchServices(d);regionArrivals(d);indexTraffic(d);resolveGridlock(d);parkingAccess(d);regionalPermits(d);managePassing(d);planBusPasses(d);
 for(const c of d.cars)regionalMotion(d,c);
 preventContact(d);
 const active=[];d.clock++;
 for(const c of d.cars){
  c.previous=c.body;c.body=c.nextBody;c.brake=c.nextV<c.v-.05||c.nextV<.22;
  c.s=c.nextS;c.v=c.nextV;c.still=c.v<stopSpeed?c.still+1:0;
  if(c.v>stopSpeed)c.lastKind='';
  const g=c.r.gates[c.idx];
  if(g&&c.s>=g.leave-1e-6){
   c.idx++;c.permit=c.idx<=g.last;c.ready=null;c.stopped=0;c.fullStop=false;c.rollLine=null;c.lastDeny=0;if(!c.permit)c.granted=0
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
   d.recent.unshift({id:c.id,park:c.r.arrive?.port.name,from:c.r.a.key,to:c.r.b.key,leg:c.idx,time:(d.clock-c.created)*.1});
   if(d.recent.length>8)d.recent.pop()
  }else active.push(c)
 }
 d.cars=active;
 const P=d.parking;
 if(P.initial+P.parked-P.left!==P.occupied||P.occupied+P.held>P.spaces.length||P.held<0)d.failed='Park kapasitesi tutarsız.';
 if(active.filter(c=>!c.bus).length+d.queued+d.done!==d.total)d.failed='Araç sayısı tutarsız. Simülasyon durduruldu.'
}
