// Snap the rendered footprint, never the editable vertices. A joined edge
// follows the sampled outside of a road, including manual edge adjustments.
// The short overlap covers both subpixel cracks and the old edge stripe.
function apronJoinPath(o,joins=null){
 const frames=[];
 const minX=Math.min(...o.p.map(p=>p[0])),minY=Math.min(...o.p.map(p=>p[1])),maxX=Math.max(...o.p.map(p=>p[0])),maxY=Math.max(...o.p.map(p=>p[1]));
 for(const g of roads)if(g.o.k==='road'&&g.o.level===o.level){
  const pad=width(g.o)+g.o.lw*3+(g.edgePad||0);
  if(g.xmax+pad<minX||g.xmin-pad>maxX||g.ymax+pad<minY||g.ymin-pad>maxY)continue;
  const fr=pathFrames(g);
  for(const side of [-1,1]){
   const base=offList(fr,s=>outer(g,side,s));
   const ink=offList(fr,s=>outer(g,side,s)-side*.154*g.o.lw);
   frames.push({base,ink,fr,g,side,out:side,tol:Math.min(g.o.lw*.3,Math.max(.025,roadMargin(g.o)+g.o.lw*.06))})
  }
  for(const i of [0,fr.length-1])if(fr.length>1){
   const f=fr[i],d=endDir(g,i?1:0),base=[-1,1].map(t=>offset(f,outer(g,t,f.s)));
   frames.push({base,g,out:i?-1:1,ink:base.map(p=>along(p,d,-.08*g.o.lw)),tol:.06*g.o.lw})
  }
 }
 const candidates=o.p.map(p=>{
  const match=[];
  for(const e of frames){
   let best=null;
   for(let i=1;i<e.base.length;i++){
    const a=e.base[i-1],b=e.base[i],d=delta(b,a);
    const t=clamp(dot(delta(p,a),d)/(dot(d,d)||1),0,1),q=along(a,d,t),gap=dist(p,q);
    if(best&&gap>=best.gap)continue;
    // A point already on the edge stripe can be inside the road by a
    // little more than the outward snap tolerance on an unoutlined road.
    if(gap>e.tol&&(!e.fr||gap>.13*e.g.o.lw||cross2(d,delta(p,q))*e.side>0))continue;
    best={e,u:i-1+t,gap,s:e.fr?e.fr[i-1].s*(1-t)+e.fr[i].s*t:null,p:mix(e.ink[i-1],e.ink[i],t)}
   }
   if(best)match.push(best)
  }
  return match.sort((a,b)=>a.gap-b.gap)
 });
 if(!candidates.some(t=>t.length))return roundedArea(o.p,o.radius);
 // Match entire sides, not just pairs of coincident endpoints. At a
 // junction both roads can pass through the same two points.
 const original=apronArea2(o.p),wind=Math.sign(original);
 const faces=candidates.map((list,i)=>{
  const j=(i+1)%o.p.length,a=o.p[i],b=o.p[j];
  let best=null;
  for(const u of list){
   const v=candidates[j].find(t=>t.e===u.e);
   if(!v)continue;
   const face=apronFace(a,b,u,v,wind);
   if(face&&(!best||face.score<best.score))best=face
  }
  return best
 });
 const contacts=candidates.map((list,i)=>{
  const left=faces[(i+faces.length-1)%faces.length]?.v,right=faces[i]?.u;
  if(!left||!right||left.e===right.e)return left||right||list[0];
  const dx=delta(left.p,o.p[i]),dy=delta(right.p,o.p[i]);
  if(dot(dx,dy)<-.65*dist(left.p,o.p[i])*dist(right.p,o.p[i]))return {p:mix(left.p,right.p,.5)};
  return {p:along(left.p,dy,1)}
 });
 let path='';
 const outline=[];
 function sample(p){
  if(!outline.length||dist(outline.at(-1),p)>.00001)outline.push(p)
 }
 const add=p=>{path+=(path?'L':'M')+pair(p);sample(p)};
 for(let i=0;i<o.p.length;i++){
  const here=contacts[i],p=o.p[i];
  if(here){
   add(here.p);
   if(faces[i])faces[i].trace.forEach(add)
  }else if(o.radius>0){
   const j=(i+o.p.length-1)%o.p.length,a=contacts[j]?.p||o.p[j],b=contacts[(i+1)%o.p.length]?.p||o.p[(i+1)%o.p.length];
   const l=unit(delta(a,p)),r=unit(delta(b,p)),h=Math.min(.48*dist(a,p),.48*dist(b,p),o.radius/Math.max(.06,Math.tan(.5*Math.acos(clamp(dot(l,r),-1,1)))));
   const start=along(p,l,h),end=along(p,r,h);
   add(start);path+='Q'+pair(p)+' '+pair(end);
   for(let k=1;k<=6;k++){
    const t=k/6;
    sample(mix(mix(start,p,t),mix(p,end,t),t))
   }
  }else add(p)
 }
 // Commit stripe cuts only if the resulting surface is usable. Otherwise
 // keep the user's boundary, including the requested corner rounding.
 if(!apronOutlineValid(outline,original))return roundedArea(o.p,o.radius);
 if(joins)for(const face of faces)if(face?.u.e.fr){
  const {u,v}=face,key=u.e.g.o.id+'/'+u.e.side;
  if(!joins.has(key))joins.set(key,[]);
  joins.get(key).push([Math.min(u.s,v.s),Math.max(u.s,v.s)])
 }
 return path+'Z'
}

function apronArea2(ps){
 return ps.reduce((sum,p,i)=>sum+cross2(p,ps[(i+1)%ps.length]),0)
}
function apronFace(a,b,u,v,wind){
 const e=u.e,dir=Math.sign(v.u-u.u);
 // The road interior must be on the opposite side from the fill. Works
 // for either winding, either digitising direction, and both end caps.
 if(dir*e.out!==wind||!dir)return null;
 const chord=delta(b,a),span=dist(a,b),trace=[];
 if(span<.00001)return null;
 let deviation=0,length=0,last=u.p;
 const tol=Math.max(e.tol,.13*e.g.o.lw);
 for(let k=dir>0?Math.floor(u.u)+1:Math.ceil(u.u)-1;(v.u-k)*dir>0;k+=dir){
  const t=clamp(dot(delta(e.base[k],a),chord)/(span*span),0,1);
  deviation=Math.max(deviation,dist(e.base[k],mix(a,b,t)));
  if(deviation>tol+Math.min(span*.12,e.g.o.lw*.5))return null;
  const p=e.ink[k];
  length+=dist(last,p);last=p;trace.push(p)
 }
 length+=dist(last,v.p);
 const direct=dist(u.p,v.p);
 if(direct<.00001||length>direct*1.5)return null;
 return {u,v,trace,score:u.gap+v.gap+deviation+length-direct}
}

// Detect folds, overlaps and loss of area after projecting onto road edges.
// Sweep bounding boxes so long curved joins need few segment comparisons.
function apronOutlineValid(ps,original){
 if(ps.length<3||!original||apronArea2(ps)/original<.5)return false;
 const edges=ps.map((a,i)=>{
  const b=ps[(i+1)%ps.length],c=ps[(i+2)%ps.length];
  const v=delta(b,a),w=delta(c,b);
  if(dot(v,v)<1e-10||Math.abs(cross2(v,w))<1e-10&&dot(v,w)<0)return null;
  return {i,a,b,v,x:Math.min(a[0],b[0]),end:Math.max(a[0],b[0]),lo:Math.min(a[1],b[1]),hi:Math.max(a[1],b[1])}
 });
 if(edges.includes(null))return false;
 edges.sort((a,b)=>a.x-b.x);
 const side=(e,p)=>Math.sign(cross2(e.v,delta(p,e.a)));
 for(let i=0;i<edges.length;i++){
  const e=edges[i];
  for(let k=i+1;k<edges.length&&edges[k].x<=e.end;k++){
   const f=edges[k],gap=Math.abs(e.i-f.i);
   if(gap===1||gap===ps.length-1||f.lo>e.hi||e.lo>f.hi)continue;
   if(side(e,f.a)*side(e,f.b)<=0&&side(f,e.a)*side(f,e.b)<=0)return false
  }
 }
 return true
}
