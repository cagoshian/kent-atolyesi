// At a Y, a pair of one-way arms takes up the full cross section of the
// approach. Resolve all three ends before looking for a two-road taper.
// Everything here is derived. The user's vertices and project stay untouched.
let forks=[];
const forkEnd=(g,e)=>g.forkEnds?.[e];
const outward=(g,e)=>endDir(g,e).map(x=>-x);
function prepareForks(asphalt){
 forks=[];
 const arms=asphalt.filter(g=>g.o.dir);
 if(arms.length<2)return;
 for(const trunk of asphalt){
  const o=trunk.o,count=taperCount(o),W=width(o),lw=o.lw;
  if(count<2)continue;
  for(const end of [0,1]){
   const P=endPoint(trunk,end),A=endDir(trunk,end),N=normal(A);
   if(forkEnd(trunk,end))continue;
   if(!o.level&&doc.items.some(r=>r.k==='circle'&&r.ring>0&&dist(P,r.p[0])<r.w*.5))continue;
   const near=[],pad=W*.5+lw*.3+.035;
   for(const g of arms){
    if(g===trunk||g.o.level!==o.level||taperCount(g.o)>=count)continue;
    if(P[0]+pad<g.xmin||P[0]-pad>g.xmax||P[1]+pad<g.ymin||P[1]-pad>g.ymax)continue;
    for(const e of [0,1]){
     if(!freeToMatch(trunk,end,g,e))continue;
     const q=endPoint(g,e),v=delta(q,P),D=outward(g,e);
     const x=dot(v,N),y=dot(v,A),w=width(g.o),t=Math.min(lw,g.o.lw);
     if(Math.abs(y)>t*.25+.035||Math.abs(x)>Math.max(0,(W-w)/2)+t*.28+.035)continue;
     if(dot(A,D)<.33||g.L<t*.55||forkEnd(g,e))continue;
     near.push({g,e,q,D,x,sign:e?-1:1})
    }
   }
   if(near.length!==2||near[0].g===near[1].g)continue;
   const sum=near.reduce((n,a)=>n+taperCount(a.g.o),0);
   if(sum!==count)continue;
   // Use the arm positions beyond the shared endpoint to distinguish a
   // center snap from two lane-center snaps, in either drawing direction.
   const sample=Math.min(near[0].g.L*.86,near[1].g.L*.86,lw*3);
   for(const a of near){
    const p=frameBase(a.g,endS(a.g,a.e,sample)).p;
    a.lateral=dot(delta(p,P),N)
   }
   near.sort((a,b)=>a.lateral-b.lateral);
   const [a,b]=near;
   if(b.lateral-a.lateral<lw*.19||a.x>b.x+lw*.28||dot(a.D,b.D)<-.55)continue;
   if((a.x>lw*.35&&b.x>lw*.35)||(a.x< -lw*.35&&b.x< -lw*.35))continue;
   // Don't take over a crossroads or a T with a fourth arm.
   if(roads.some(g=>g!==trunk&&g!==a.g&&g!==b.g&&g.o.level===o.level&&
     Math.min(dist(P,endPoint(g,0)),dist(P,endPoint(g,1)))<lw*.21+.025))continue;
   const fork={trunk,end,P,A,N,arms:near,lw,W};
   const missing=Math.max(0,(W+separate(o))*.5-(b.x-a.x));
   const spread=Math.max(.09,dot(delta(b.D,a.D),N));
   const run=clamp(missing*1.9/spread,2.15*lw,6.4*lw);
   (trunk.forkEnds??=[])[end]={fork,trunk:true,g:trunk,e:end};
   for(const arm of near){
    const {g,e,q,D}=arm,side=arm===a?-1:1;
    const w=taperCount(g.o)*lw+separate(o)*.5;
    const slot=along(P,N,side*(W-w)/2);
    Object.assign(arm,{fork,side,w,slot,inner:-side*arm.sign,shift:delta(slot,q),bend:delta(A,D),run});
    (g.forkEnds??=[])[e]=arm;
    g.forkArms=true
   }
   forks.push(fork)
  }
 }
}
function sizeForks(){
 for(const f of forks)for(const a of f.arms){
  const {g,e}=a,other=forkEnd(g,1-e),tap=g.joins?.[1-e];
  let free=g.L*(other&&!other.trunk ? .48 : .93);
  if(tap&&tap.wide===g)free=Math.max(g.L*.11,g.L-tap.len);
  a.len=Math.min(free,a.run);
  if(tap&&tap.narrow===g){
   tap.blend=Math.min(tap.blend,g.L-a.len);tap.keep=false;
   tap.roundLen=Math.min(tap.roundLen,tap.blend)
  }
  for(let i=0;i<=42;i++)g.extra.push(endS(g,e,a.len*i/42))
 }
}
function forkAt(g,s){
 if(g.forkArms)for(const a of g.forkEnds)if(a&&!a.trunk&&endS(g,a.e,s)<a.len)return a;
 return null
}
// Apply a cubic Hermite correction. Position and tangent agree with the
// approach at the seam, then agree with the original road at the far end.
function forkFrame(a,fr){
 const d=endS(a.g,a.e,fr.s),u=d/a.len,v=1-u;
 const p=along(along(fr.p,a.shift,v*v*(1+2*u)),a.bend,d*v*v);
 const tangent=unit([fr.n[1]*a.sign,-fr.n[0]*a.sign]);
 const dir=along(along(tangent,a.shift,-6*u*v/a.len),a.bend,v*(1-3*u));
 const m=1+(hypot(...fr.n)-1)*easeRoad(u);
 const n=normal(unit(dir)).map(x=>x*m*a.sign);
 return {p,n,s:fr.s}
}
function forkMix(a,s,from,to){
 const u=endS(a.g,a.e,s)/a.len;
 return from+(to-from)*easeRoad(u)
}
// A route starts on the trunk centerline and turns gradually toward its
// outgoing arm, reaching that lane before the central island begins.
function forkBusPoint(g,fr){
 const a=forkAt(g,fr.s);
 if(!a)return fr.p;
 const d=endS(g,a.e,fr.s),span=Math.min(a.len*.9,a.cut*.85,1.5*a.fork.lw);
 return d<span?along(fr.p,delta(a.fork.P,a.slot),1-easeRoad(d/span)):fr.p
}
function sameFork(g,s,h,t){
 if(!g.forkEnds||!h.forkEnds)return false;
 for(const a of g.forkEnds)if(a)for(const b of h.forkEnds)if(b&&a.fork===b.fork){
  if(endS(g,a.e,s)<a.fork.lw*1.4+.04&&endS(h,b.e,t)<a.fork.lw*1.4+.04)return true
 }
 return false
}
// The outside lines continue all the way to the seam. Start each inside
// line only where there is enough room between the diverging carriageways.
function forkStripe(g,dir,lo,hi){
 for(const a of g.forkEnds)if(a&&a.inner===dir){
  const cut=a.medCut??a.cut;
  if(a.e)hi=Math.min(hi,g.L-cut);else lo=Math.max(lo,cut)
 }
 if(g.ringCaps)for(const e of [0,1]){
  const ring=g.ringCaps[e];if(!ring)continue;
  const {c,r}=ring,arm=forkEnd(g,1-e);
  const inset=d=>{
   const s=endS(g,e,d);
   return dist(c,at(g,s,outer(g,dir,s)+dir*forkPad(g,s,'marks')))-r
  };
  let u=0,v=Math.min(g.L,r*1.6);
  if(inset(0)<0&&inset(v)>0)for(let i=0;i<12;i++){
   const mid=(u+v)*.5;
   if(inset(mid)<0)u=mid;else v=mid
  }
  const x=Math.min(g.L-(arm.inner===dir?arm.cut:0),Math.max(u,g.o.lw*.12));
  if(e)hi=Math.min(hi,g.L-x);else lo=Math.max(lo,x)
 }
 return pathFrames(g,lo,hi)
}
// A single road-width patch across the seam prevents SVG antialiasing
// from leaving a hairline, including at non-integral zoom factors.
const forkColors={margin:light,walk:'#c8c6be',bike:'#48a694',body:pavement,marks:'#fcfded'};
function forkPad(g,s,stage,d=0){
 if(stage==='body')return 0;
 if(stage==='marks'){
  const a=forkAt(g,s);
  const lw=a?forkMix(a,s,a.fork.lw,g.o.lw):g.o.lw;
  return -Math.max(.08,lw*.068)*1.35
 }
 let w=rimAt(g,s,'bike');
 if(stage!=='bike')w+=rimAt(g,s,'walk',d);
 if(stage==='margin')w+=rimAt(g,s,'margin');
 return w
}
function forkEdge(a,d,stage,inside=true){
 const s=endS(a.g,a.e,d),side=inside?a.inner:-a.inner;
 return at(a.g,s,outer(a.g,side,s)+side*forkPad(a.g,s,stage,side))
}
function forkSeam(f,k){
 const {trunk:g,end:e,arms,lw}=f;
 const h=Math.min(lw*.095,g.L*.16,...arms.map(a=>a.len*.1));
 let pieces=[],lines='';
 for(const a of arms){
  const side=a.side*(e?1:-1);
  const stem=x=>{
   const s=endS(g,e,x);
   return at(g,s,outer(g,side,s)+side*forkPad(g,s,k,side))
  };
  const pts=[stem(h),stem(0),forkEdge(a,0,k,false),forkEdge(a,h,k,false)];
  if(k==='marks'&&g.o.line&&a.g.o.line)lines+=line(pts,forkColors.marks,Math.max(.08,lw*.068)*.85);
  pieces.push(pts)
 }
 return k==='marks'?lines:fill(pieces[0].concat(pieces[1].reverse()),forkColors[k])
}
// Locate opposing points on the inner edges, even on asymmetric curves.
// The station correction keeps the chord normal to the local bisector.
function forkSection(f,station,k){
 const [a,b]=f.arms;
 let u=station,v=station;
 for(let i=0;i<4;i++){
  const p=forkEdge(a,u,k),q=forkEdge(b,v,k),diff=delta(q,p);
  const direction=(r,d)=>{
   const h=Math.min(f.lw*.015,r.g.L*.015);
   return unit(delta(forkEdge(r,Math.min(r.g.L,d+h),k),forkEdge(r,Math.max(0,d-h),k)))
  };
  const du=direction(a,u),dv=direction(b,v),axis=unit([du[0]+dv[0],du[1]+dv[1]]);
  const error=dot(diff,axis)*.5;
  if(i===3||Math.abs(error)<f.lw*.001)return {p,q,u,v,du,dv,gap:dot(diff,normal(axis))};
  u=clamp(u+error,0,a.g.L);v=clamp(v-error,0,b.g.L)
 }
}
function forkNose(f,k,bound){
 const target=f.lw*({margin:.095,walk:.13,bike:.17,body:.32})[k];
 let lo=0,hi=0,j;
 const steps=40;
 for(let i=1;i<=steps;i++){
  hi=bound*i/steps;
  j=forkSection(f,hi,k);
  if(j.gap>=target)break;
  lo=hi
 }
 if(lo<hi)for(let i=0;i<10;i++){
  const mid=(lo+hi)*.5,x=forkSection(f,mid,k);
  if(x.gap>=target){j=x;hi=mid}else lo=mid
 }
 j.open=j.gap>=Math.min(target,f.lw*.13);
 return j
}
function forkArc(j){
 const {p,q,du,dv}=j;
 const s=Math.sqrt(clamp((1-dot(du,dv))*.5,0,1));
 const h=Math.min(dist(p,q)*2/(3*(1+s)),Math.min(j.u,j.v)*.72);
 return 'C'+pair(along(p,du,-h))+' '+pair(along(q,dv,-h))+' '+pair(q)
}
// Replace the crossing inner borders with one tangent, rounded nose.
// The bridge overlaps each half of the pavement so no cracks show through.
function forkBridge(f,k,j){
 const {p,q,u,v}=j;
 function run(a,d){
  const pts=[];
  for(let i=0;i<=24;i++){
   const x=d*i/24,s=endS(a.g,a.e,x);
   const edge=forkEdge(a,x,k);
   pts.push(mix(edge,at(a.g,s),.4))
  }
  return pts
 }
 const [a,b]=f.arms;
 const left=run(a,u),right=run(b,v).reverse();
 const cap=j.open?forkArc(j):'L'+pair(q);
 return '<path d="'+dpath(left)+'L'+pair(p)+cap+'L'+right.map(pair).join('L')+'Z" fill="'+forkColors[k]+'"/>'
}
// Keep a lane divider on very shallow forks while the two lanes are
// still touching. End it before the rounded tip of the separating island.
function forkDivider(f,j){
 const [a,b]=f.arms,lw=f.lw,len=Math.min(j.u,j.v);
 if(len<lw*2.4||!f.trunk.o.dir||!doc.showLaneLines||!f.trunk.o.laneLines)return '';
 const from=lw*.42,to=len-lw*.55,pts=[];
 for(let i=0;i<=24;i++){
  const t=(from+(to-from)*i/24)/len;
  pts.push(mix(forkEdge(a,j.u*t,'body'),forkEdge(b,j.v*t,'body'),.5))
 }
 (f.trunk.sharedEnds??=[])[f.end]=true;
 return line(pts,light,Math.max(.08,lw*.068),'stroke-dasharray="'+lw*1.17+' '+lw*.84+'"')
}
function forkArrowStation(g,s,lo,hi){
 const lw=g.o.lw;
 for(const a of g.forkEnds)if(a&&!a.trunk&&endS(g,a.e,a.e?hi:lo)<.01){
  const d=endS(g,a.e,s);
  if(a.fork.tip.open){
   // Give automatic arrows room on the separated side of the nose.
   s+=a.sign*clamp(a.cut+lw*.24-d,0,lw*.45)
  }else if(d<a.len){
   const [u,v]=a.fork.arms;
   if(dist(at(u.g,endS(u.g,u.e,d)),at(v.g,endS(v.g,v.e,d)))<lw*.72)
    s=endS(g,a.e,Math.min(d,lw*1.35))
  }
 }
 return clamp(s,lo+lw*.93,hi-lw*.93)
}
function prepareForkArt(){
 prepareForkRings();
 for(const f of forks){
  const [a,b]=f.arms,art=f.art={};
  const bound=Math.min(f.lw*9,...f.arms.map(r=>r.g.L*(forkEnd(r.g,1-r.e)?.inner? .5:1)));
  for(const k of ['margin','walk','bike','body']){
   if((k==='walk'||k==='bike')&&![a.g,b.g,f.trunk].some(g=>g.o[k]))continue;
   const j=forkNose(f,k,bound);
   art[k]=forkSeam(f,k)+forkBridge(f,k,j);
   if(k==='body'){
    a.cut=j.u;b.cut=j.v;f.tip=j;
    art.marks=forkSeam(f,'marks')+forkDivider(f,j);
    if(j.open&&a.g.o.line&&b.g.o.line){
     const p=forkEdge(a,j.u,'marks'),q=forkEdge(b,j.v,'marks');
     art.marks+=path('M'+pair(p)+forkArc({...j,p,q}),forkColors.marks,Math.max(.08,f.lw*.068)*.85,'stroke-linecap="round"')
    }
   }
  }
 }
}

// When the two arms touch a roundabout, paint the outer rim under the
// carriageways. This also handles the small wedge between the arms, which
// can disappear entirely when the fork is very close to the roundabout.
const forkRings=new Map();
function prepareForkRings(){
 forkRings.clear();
 if(!canSee('ways'))return;
 for(const o of visible){
  if(o.k!=='circle')continue;
  const c=o.p[0],r=o.w/2,w=o.w*.035,inner=r-w*.5;
  if(ringWays.has(o.id))ringWays.get(o.id).outer=inner;
  if(!forks.some(f=>!f.trunk.o.level&&f.arms.some(a=>dist(c,at(a.g,endS(a.g,1-a.e)))<r+w*.6))){const ring=editedRing(o);if(ring)forkRings.set(o,ring);continue}
  let under=(o.walk?circle(c,r+w*.5+o.walk,'#c8c6be'):'')+circle(c,r+w*.5,light),top='';
  // Wrap any exposed flat cap into the ring. The two sides need different
  // lengths at an oblique entry, especially on the outside of the bend.
  for(const g of roads)if(!g.o.level)for(const e of [0,1]){
   const s=endS(g,e),p=at(g,s),D=dist(c,p);
   if(D>r+w*.6||D<r*.38)continue;
   const T=unit(delta(p,at(g,endS(g,e,Math.min(g.L*.1,r*.06)))));
   if(dot(T,unit(delta(c,p)))<-.3)continue;
   const asphalt=g.o.k==='road',length=Math.min(r*.52,width(g.o)*1.1);
   function bridge(rim,color,R){
    function edge(d){
     const p=at(g,s,asphalt?outer(g,d,s)+d*rim:d*width(g.o)*.5);
     const N=unit(delta(p,c)),spin=dot(T,normal(N));
     if(dist(p,c)<R-.02||Math.abs(spin)<.7)return [p,along(p,T,length*.52),mix(p,c,.47),c];
     // Tangential approaches continue along the circle instead of turning
     // sharply toward its center, which would leave a little hook.
     const h=clamp(1.65*length/R,.25,.79),angle=Math.atan2(N[1],N[0])+Math.sign(spin)*h;
     const v=[Math.cos(angle),Math.sin(angle)],end=along(c,v,R-.001);
     return [p,along(p,T,R*h*.34),along(end,normal(v),-R*h*.34*Math.sign(spin)),end]
    }
    const [a,b,u,v]=edge(-1),[z,y,x,t]=edge(1);
    const lap=Math.min(width(g.o)*.085,g.L*.025),A=along(a,T,-lap),Z=along(z,T,-lap);
    return '<path d="M'+pair(A)+'C'+[b,u,v].map(pair).join(' ')+'L'+pair(c)+'L'+pair(t)+'C'+[x,y,Z].map(pair).join(' ')+'Z" fill="'+color+'"/>'
   }
   if(asphalt)under+=bridge(forkPad(g,s,'margin'),light,r+w*.5);
   top+=bridge(0,asphalt?pavement:g.o.tone,inner);
   if(g.forkArms&&forkEnd(g,1-e)?.inner)(g.ringCaps??=[])[e]={c,r:r+w*.35}
  }
  top+=circle(c,inner,pavement)+hubIsland(o);
  forkRings.set(o,{under,top})
 }
}
