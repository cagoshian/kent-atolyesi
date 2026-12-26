// One set of physical connections feeds both the drawing and the routing graph.
// End caps are extended only at a real contact on the same level.
let roadLinks=[],junctions=[];
const endAt=(g,s)=>s<.02?0:s>g.L-.02?1:-1;
const roadRadius=(g,s)=>(g.o.k==='road'?roadW(g,s):width(g.o))/2;
function roadIntersections(roads){
 roadLinks=[];junctions=[];indexJoints(roads);
 // Record both branches, including the lane-offset case where neither
 // centerline intersects the trunk. Do not cut the paint as at a crossing.
 for(const f of forks)for(const a of f.arms){
  roadLinks.push({a:f.trunk,b:a.g,s:endS(f.trunk,f.end),t:endS(a.g,a.e),ea:f.end,eb:a.e,fork:true})
 }
 function cut(g,s,h,t,sin){
  const w=roadRadius(h,t),m=Math.min(w*2.3,(w+.12)/Math.max(.1,sin));
  g.gaps.push([Math.max(0,s-m),Math.min(g.L,s+m)])
 }
 for(let i=1;i<roads.length;i++)for(let j=0;j<i;j++){
  const a=roads[i],b=roads[j],pad=Math.max(width(a.o),width(b.o))*.55+.1,same=a.o.level===b.o.level;
  if(a.xmax+pad<b.xmin||b.xmax+pad<a.xmin||a.ymax+pad<b.ymin||b.ymax+pad<a.ymin)continue;
  const seen=[];
  const fixed=existingContacts(a,b);
  function link(s,t,sin=1,force=false){
   s=clamp(s,0,a.L);t=clamp(t,0,b.L);
   if(sameFork(a,s,b,t))return;
   if(!force&&(blockedEnd(a,s)||blockedEnd(b,t)))return;
   if(!force&&fixed.some(([x,y])=>Math.abs(x-s)<width(b.o)*.8+.04&&Math.abs(y-t)<width(a.o)*.8+.04))return;
   if(seen.some(r=>Math.abs(s-r.s)<.025&&Math.abs(t-r.t)<.025))return;
   const ea=endAt(a,s),eb=endAt(b,t),joint=ea!==-1&&eb!==-1;
   if(!same&&(!joint||dist(endPoint(a,ea),endPoint(b,eb))>.025||dot(endDir(a,ea),endDir(b,eb))>-.4))return;
   const r={a,b,s,t,ea,eb};seen.push(r);roadLinks.push(r);
   if(!same||followsTaper(a,s,b,t))return;
   const continued=joint&&dist(at(a,s),at(b,t))<Math.max(.06,.13*Math.min(roadRadius(a,s),roadRadius(b,t)))&&dot(endDir(a,ea),endDir(b,eb))<-.92&&Math.abs(roadRadius(a,s)-roadRadius(b,t))<.02;
   if(!continued){cut(a,s,b,t,sin);cut(b,t,a,s,sin)}
   if((ea!==-1||eb!==-1)&&a.o.k==='road'&&b.o.k==='road')junctions.push({...r,continued})
  }
  for(const [s,t] of fixed)link(s,t,Math.max(.17,Math.abs(cross2(unit(frame(a,s).n),unit(frame(b,t).n)))),true);
  for(let ea of [0,1])for(let eb of [0,1]){
   if(!freeToMatch(a,ea,b,eb))continue;
   const p=endPoint(a,ea),q=endPoint(b,eb),sa=endS(a,ea),sb=endS(b,eb),gap=dist(p,q);
   const va=endDir(a,ea),vb=endDir(b,eb);
   const dv=delta(q,p),tol=Math.max(.035,Math.min(.08*Math.min(a.o.lw||1,b.o.lw||1),.45));
   const aligned=dot(va,vb)<-.94&&gap<=.7*Math.min(roadRadius(a,sa),roadRadius(b,sb))&&Math.max(Math.abs(dot(dv,va)),Math.abs(dot(dv,vb)))<=tol;
   if(followsTaper(a,sa,b,sb)||gap<pad&&same&&(meetsLane(a,ea,b,eb)||meetsLane(b,eb,a,ea))||gap<.035||gap<tol&&dot(va,vb)<-.2||aligned)link(sa,sb,1)
  }
  if(!same)continue;
  for(const e of a.segments)for(const f of b.segments){
   const den=cross2(e.v,f.v);if(Math.abs(den)<1e-9)continue;
   const dv=delta(f.p,e.p),u=cross2(dv,f.v)/den,v=cross2(dv,e.v)/den;
   if(u<-.000001||v<-.000001||u>1.000001||v>1.000001)continue;
   link(e.s+u*e.l,f.s+v*f.l,Math.abs(den)/(e.l*f.l))
  }
  for(let [g,h] of [[a,b],[b,a]])for(let end of [0,1]){
   const s=endS(g,end);
   if(seen.some(r=>Math.abs((g===a?r.s:r.t)-s)<.025))continue;
   const p=at(g,s),near=transitionProject(h,p);
   if(g.o.pins?.[end]?.n&&jointTable.has(g.o.pins[end].n))continue;
   if(!freeToMatch(g,end,h,endAt(h,near.s)))continue;
   if(near.dist>roadRadius(h,near.s)+.025)continue;
   const dv=delta(near.p,p),v=endDir(g,end),toward=dot(v,dv);
   const tangent=unit(delta(at(h,near.s+.01),at(h,near.s-.01)));
   const he=endAt(h,near.s);
   if(he!==-1&&near.dist>.035){
    // A road ends in a flat face. A distance-to-centerline test alone
    // would connect two facing end caps even with clear air between them.
    const other=endDir(h,he),sin=Math.abs(cross2(v,other));
    if(toward>sin*roadRadius(h,near.s)+.035||-dot(other,dv)>sin*roadRadius(g,s)+.035)continue
   }
   if(near.dist>.035&&toward<near.dist*.12)continue;
   if(endAt(h,near.s)<0&&near.dist>.035&&Math.abs(dot(v,tangent))>.996)continue;
   if(g===a)link(s,near.s);else link(near.s,s)
  }
 }
 for(let g of roads){
  g.runs=[];let u=0;
  for(let [a,b] of g.gaps.sort((a,b)=>a[0]-b[0])){if(a-u>.15)g.runs.push([u,a]);u=Math.max(u,b)}
  if(g.L-u>.15)g.runs.push([u,g.L])
 }
 for(let j of junctions)if(j.continued){
  const touches=(g,e)=>g.runs.some(r=>Math.abs(r[e]-endS(g,e))<.001);
  if(!touches(j.a,j.ea)||!touches(j.b,j.eb)){j.continued=false;continue}
  (j.a.sharedEnds??=[])[j.ea]=true;
  (j.b.sharedEnds??=[])[j.eb]=true
 }
}
function roadHull(pts){
 const p=pts.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 function chain(list){
  const out=[];
  for(let q of list){
   while(out.length>=2&&cross2(delta(out.at(-1),out.at(-2)),delta(q,out.at(-1)))<=1e-10)out.pop();
   out.push(q)
  }
  return out.slice(0,-1)
 }
 return chain(p).concat(chain(p.reverse()))
}
function contactArt(j,k){
 const {a,b,s,t,ea,eb}=j;
 if(k==='arrows'||k==='marks'&&!j.continued)return '';
 const p=at(a,s),q=at(b,t);
 if(k==='marks'){
  if(!a.o.line||!b.o.line)return '';
  let result='';
  for(let d of [-1,1]){
   let k=ea===eb?-d:d;
   const x=at(a,s,outer(a,d,s)-d*.0918*a.o.lw),y=at(b,t,outer(b,k,t)-k*.0918*b.o.lw);
   result+=line([x,y],'#fcfded',Math.min(a.o.lw,b.o.lw)*.0578,'stroke-linecap="round"')
  }
  return result
 }
 function patch(stage,col){
  const points=[];
  function arm(g,s,e){
   let r=Infinity;
   const depth=Math.min(g.o.lw*.18,g.L*.15);
   for(let d of [-1,1]){
    const extra=(stage>=1?rimAt(g,s,'bike'):0)+(stage>=2?rimAt(g,s,'walk',d):0)+(stage>=3?rimAt(g,s,'margin'):0);
    let y=outer(g,d,s)+d*extra;r=Math.min(r,Math.abs(y));
    points.push(at(g,s,y));
    if(e!==-1)points.push(at(g,endS(g,e,depth),y));
    else points.push(at(g,s-depth,y),at(g,s+depth,y))
   }
   return r
  }
  const ra=arm(a,s,ea),rb=arm(b,t,eb),r=Math.min(ra,rb);
  // A round join fills the outside angle. The hull spans small offsets
  // between unequal end faces without producing sharp miter spikes.
  const center=mix(p,q,.5);
  if(dist(p,q)<.04)for(let i=0;i<32;i++)points.push(along(center,[Math.cos(i*Math.PI/16),Math.sin(i*Math.PI/16)],r));
  return fill(roadHull(points),col)
 }
 if(k==='body')return patch(0,pavement);
 if(k==='margin'&&(roadMargin(a.o)||roadMargin(b.o)))return patch(3,light);
 if(k==='walk'&&(a.o.walk||b.o.walk))return patch(2,'#c8c6be');
 if(k==='bike'&&(a.o.bike||b.o.bike))return patch(1,'#48a694');
 return ''
}
