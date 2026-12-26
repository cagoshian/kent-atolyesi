// Road-edge displacements are expressed in road stations and perpendicular
// distances. They never move the spine or change the routing graph.
function closedArea(k){return k==='lot'||k==='building'||k==='grass'||k==='apron'}
function walkWidth(o,d){return !o.walkSide||!d||o.walkSide===d?o.walk:0}
function roadMargin(o){if(o.ringMargin!=null)return o.ringMargin;return o.outline===false?0:Math.min(.94,width(o)*.11)}
function readEdgeNodes(arr){
 if(!Array.isArray(arr))return [];
 return arr.filter(v=>v&&Number.isFinite(v.at)&&Number.isFinite(v.off)).slice(0,2000).map(t=>({
  at:clamp(t.at,0,1),side:t.side<0?-1:1,off:clamp(t.off,-5000,5000),span:num(t.span,.01,50000,10),smooth:t.smooth!==false
 }))
}
function edgeLimits(o){return [-o.lw*(taperCount(o)===1?.34:.66),o.lw*10]}
// Between isolated edits the edge falls back to the original width. Two
// overlapping edits form one continuous curve, with no dip between bulges.
function initEdges(g){
 if(!g.o.edgeNodes?.length)return;
 g.profiles={};g.edgePad=0;
 for(const d of [-1,1]){
  const arr=g.o.edgeNodes.filter(v=>v.side===d).sort((a,b)=>a.at-b.at);
  if(!arr.length)continue;
  const nodes=g.profiles[d]=[];
  function point(x,h,smooth){
   if(nodes.length&&x<=nodes.at(-1).x+1e-7){if(h)nodes[nodes.length-1]={x,h,smooth};return}
   nodes.push({x,h,smooth})
  }
  let end=-1;
  for(const m of arr){
   const x=m.at*g.L,h=clamp(m.off,...edgeLimits(g.o)),span=m.span;
   g.edgePad=Math.max(g.edgePad,h);
   if(x-span>=end||end<0){
    if(end>=0)point(end,0,true);
    if(x>.00001)point(Math.max(0,x-span),0,true)
   }
   point(x,h,m.smooth);end=Math.min(x+span,g.L)
  }
  point(end,0,true);
  for(let i=0;i<nodes.length;i++){
   const q=nodes[i],p=nodes[i-1];g.extra.push(q.x);
   if(!p||(!p.h&&!q.h)||!p.smooth&&!q.smooth)continue;
   const steps=clamp(Math.ceil((q.x-p.x)/g.o.lw*7),10,30);
   for(let k=1;k<steps;k++)g.extra.push(p.x+(q.x-p.x)*k/steps)
  }
 }
}
function edgeShift(g,d,s){
 const a=g.profiles?.[d];if(!a?.length||s<a[0].x||s>a.at(-1).x)return 0;
 if(a.length===1)return a[0].h;
 let lo=0,hi=a.length-1;
 while(hi-lo>1){const j=(hi+lo)>>1;if(s<a[j].x)hi=j;else lo=j}
 const p=a[lo],q=a[hi],t=clamp((s-p.x)/(q.x-p.x),0,1);
 const u=(p.h===0?q.smooth:q.h===0?p.smooth:p.smooth&&q.smooth)?easeRoad(t):t;
 return p.h+(q.h-p.h)*u
}
function splitEdges(g,s,l,r){
 l.edgeNodes=[];r.edgeNodes=[];
 for(const m of g.o.edgeNodes||[]){
  const x=g.L*m.at;
  if(x<=s+.000001)l.edgeNodes.push({...m,at:clamp(x/s,0,1)});
  if(x>=s-.000001)r.edgeNodes.push({...m,at:clamp((x-s)/(g.L-s),0,1)})
 }
 for(const side of [-1,1]){
  const off=edgeShift(g,side,s);if(Math.abs(off)<.000001)continue;
  const nodes=g.profiles[side],j=nodes.findIndex(v=>v.x>=s),a=nodes[j-1],b=nodes[j];
  if(!a||!b)continue;
  const smooth=a.h&&b.h?a.smooth&&b.smooth:a.h?a.smooth:b.smooth;
  if(!l.edgeNodes.some(m=>m.side===side&&m.at>.999999))l.edgeNodes.push({side,off,at:1,span:s-a.x,smooth});
  if(!r.edgeNodes.some(m=>m.side===side&&m.at<.000001))r.edgeNodes.push({side,off,at:0,span:b.x-s,smooth})
 }
}
function joinedEdges(g,h,sign,position,joint){
 const out=[];
 for(const r of [g,h])for(const m of r.o.edgeNodes||[]){
  const side=m.side*(r===h?sign:1),at=position(r,m.at);
  if(!out.some(v=>v.side===side&&Math.abs(v.at-at)<1e-7))out.push({...m,side,at})
 }
 for(const side of [-1,1])if(out.some(v=>v.side===side)&&!out.some(v=>v.side===side&&Math.abs(v.at-joint)<1e-7)){
  out.push({side,off:0,at:joint,span:.01,smooth:true})
 }
 return out
}
function extendEdges(o,atA,L,prev){
 if(!o.edgeNodes?.length)return;
 for(const m of o.edgeNodes)m.at=(m.at*prev+(atA?L-prev:0))/L;
 for(const side of [-1,1]){
  const p=atA?(L-prev)/L:prev/L;
  if(o.edgeNodes.some(m=>m.side===side)&&!o.edgeNodes.some(m=>m.side===side&&Math.abs(p-m.at)<1e-7))o.edgeNodes.push({at:p,off:0,span:.01,smooth:true,side})
 }
}
// On flared edges, offset the pavement itself. A constant displacement from
// the centerline would pinch a sidewalk along every diagonal segment.
function edgeRibbon(fr,g,d){
 const base=offList(fr,s=>outer(g,d,s));
 const ns=base.map((p,i)=>{
  if(!g.profiles?.[d])return fr[i].n;
  let a=i-1,b=i+1;
  while(a>=0&&dist(p,base[a])<1e-5)a--;
  while(b<base.length&&dist(p,base[b])<1e-5)b++;
  const u=a>=0?unit(delta(p,base[a])):null,v=b<base.length?unit(delta(base[b],p)):null;
  if(!u&&!v)return fr[i].n;
  const n=normal(unit(u&&v?[u[0]+v[0],u[1]+v[1]]:u||v));
  return n.map(x=>x/Math.max(.68,dot(n,normal(u||v))))
 });
 const pad=(key,i)=>rimAt(g,fr[i].s,key,d);
 const trace=type=>base.map((p,i)=>{
  const w=pad('bike',i)+(type==='bike'?0:pad('walk',i))+(type==='margin'?pad('margin',i):0);
  return along(p,ns[i],w*d)
 });
 return {base:mouthTrace(g,d,fr,base,'body'),trace:k=>mouthTrace(g,d,fr,trace(k),k)}
}
function drawRoadSurface(data,g,fr){
 const a=edgeRibbon(fr,g,-1),b=edgeRibbon(fr,g,1);
 const end=mouthBridge(g,1),start=mouthBridge(g,0);
 const join=(x,y,col)=>fill(x.concat(end,y.slice().reverse(),start),col);
 const any=k=>g.mouths?.some(m=>m&&m.strip.some(t=>rimAt(t.g,t.lo,k,t.d)>0))||fr.some(f=>rimAt(g,f.s,k,-1)>0||rimAt(g,f.s,k,1)>0);
 data.margin=any('margin')?join(a.trace('margin'),b.trace('margin'),light):'';
 data.walk=any('walk')?join(a.trace('walk'),b.trace('walk'),'#c8c6be'):'';
 data.bike=any('bike')?join(a.trace('bike'),b.trace('bike'),'#48a694'):'';
 data.bottom=data.margin+data.walk+data.bike;
 data.body=join(a.base,b.base,pavement)
}
// Intersections can be edited independently of each incident road. Measure
// along their real edges, not their bounding boxes, including on curves.
function armLength(a){
 if(a.lengths)return a.lengths.at(-1);
 a.lengths=[0];for(let i=1;i<a.pts.length;i++)a.lengths.push(a.lengths[i-1]+dist(a.pts[i],a.pts[i-1]));
 return a.lengths.at(-1)
}
function armPoint(arm,length){
 const x=clamp(length,0,armLength(arm));
 let i=1;while(i<arm.pts.length-1&&arm.lengths[i]<x)i++;
 const p=arm.pts[i-1],q=arm.pts[i],v=unit(delta(q,p));
 return {i,p:along(p,v,x-arm.lengths[i-1]),v,n:normal(v).map(x=>x*Math.sign(dot(normal(v),arm.n)||1))}
}
function armTrack(a,p){
 armLength(a);let best=Infinity,s=0;
 for(let i=1;i<a.pts.length;i++){
  const u=a.pts[i-1],v=delta(a.pts[i],u),f=clamp(dot(v,delta(p,u))/(dot(v,v)||1),0,1),err=dist(p,along(u,v,f));
  if(err<best){best=err;s=a.lengths[i-1]+f*(a.lengths[i]-a.lengths[i-1])}
 }
 return s
}
function cornerForm(c,m){
 const a=armPoint(c.armA,m.reachA),b=armPoint(c.armB,m.reachB),curve=m.curve;
 const handle=(arm,t,x)=>along(t.p,t.v,-Math.min(x*.98,dist(c.q,t.p),Math.max(0,dot(delta(t.p,c.q),t.v))*1.25)*curve);
 const h1=handle(c.armA,a,m.reachA),h2=handle(c.armB,b,m.reachB);
 const base=t=>mix(mix(mix(a.p,h1,t),mix(h1,h2,t),t),mix(mix(h1,h2,t),mix(h2,b.p,t),t),t);
 const p=base(.5),len=dist(a.p,b.p);
 function outline(u,v){
  const pts=[];
  // Keep the same outward side through an acute, curving Y. Comparing
  // every normal to a fixed bisector flips the paint halfway round.
  const orientation=curve>0?-Math.sign(dot(normal(a.v),a.n)):Math.sign(dot(normal(delta(b.p,a.p)),c.bis));
  for(let i=0;i<=36;i++){
   const t=i/36,at=base(t),tangent=unit(delta(base(Math.min(t+.001,1)),base(Math.max(t-.001,0))));
   let n=normal(tangent).map(x=>x*(orientation||1));
   if(i===0)n=a.n;if(i===36)n=b.n;
   const off=Math.min(len*.44,u+(v-u)*easeRoad(t));
   pts.push(along(at,n,off))
  }
  return pts
 }
 return {p:a.p,end:b.p,na:a.n,nb:b.n,i:a.i,j:b.i,center:p,outline,R:m.r}
}
function cornerLocation(c){
 if(c.face?.fit)return c.face.fit.center;
 if(c.auto&&!c.record)return cornerForm(c,c.auto).center;
 if(c.record?.reachA)return cornerForm(c,c.record).center;
 if(c.record)return cornerTarget(c);
 return c.q
}
