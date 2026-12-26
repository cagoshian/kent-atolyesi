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
   frames.push({base,ink,fr,g,side,tol:Math.min(g.o.lw*.3,Math.max(.025,roadMargin(g.o)+g.o.lw*.06))})
  }
  for(const i of [0,fr.length-1])if(fr.length>1){
   const f=fr[i],d=endDir(g,i?1:0),base=[-1,1].map(t=>offset(f,outer(g,t,f.s)));
   frames.push({base,ink:base.map(p=>along(p,d,-.08*g.o.lw)),tol:.06*g.o.lw})
  }
 }
 const candidates=o.p.map(p=>{
  const match=[];
  for(const e of frames){
   let best=null;
   for(let i=1;i<e.base.length;i++){
   const a=e.base[i-1],b=e.base[i],d=delta(b,a);
   const t=clamp(dot(delta(p,a),d)/(dot(d,d)||1),0,1),q=along(a,d,t),gap=dist(p,q);
   if(gap>e.tol||best&&gap>=best.gap)continue;
   best={e,u:i-1+t,gap,s:e.fr?e.fr[i-1].s*(1-t)+e.fr[i].s*t:null,p:mix(e.ink[i-1],e.ink[i],t)}
   }
   if(best)match.push(best)
  }
  return match.sort((a,b)=>a.gap-b.gap)
 });
 if(!candidates.some(t=>t.length))return roundedArea(o.p,o.radius);
 // A vertex on a junction corner can belong to two edges. Match each
 // adjoining side independently so both road stripes stop at the seam.
 const faces=candidates.map((list,i)=>{
  const next=candidates[(i+1)%o.p.length];
  let pair=null;
  for(const u of list){
   const v=next.find(t=>t.e===u.e);
   if(v&&(!pair||pair.u.gap+pair.v.gap>u.gap+v.gap))pair={u,v}
  }
  return pair
 });
 const contacts=candidates.map((list,i)=>{
  const left=faces[(i+faces.length-1)%faces.length]?.v,right=faces[i]?.u;
  if(!left||!right||left.e===right.e)return left||right||list[0];
  const dx=delta(left.p,o.p[i]),dy=delta(right.p,o.p[i]);
  if(dot(dx,dy)<-.65*dist(left.p,o.p[i])*dist(right.p,o.p[i]))return list[0];
  return {p:along(left.p,dy,1)}
 });
 let path='';
 const add=p=>{path+=(path?'L':'M')+pair(p)};
 for(let i=0;i<o.p.length;i++){
  const here=contacts[i],p=o.p[i];
  if(here){
   add(here.p);
   if(faces[i]){
    const {u,v}=faces[i];
    const dir=v.u>u.u?1:-1;
    const trace=[];
    for(let k=dir>0?Math.floor(u.u)+1:Math.ceil(u.u)-1;(v.u-k)*dir>0;k+=dir)trace.push(u.e.ink[k]);
    let total=0,prev=u.p;
    for(const pt of [...trace,v.p]){total+=dist(pt,prev);prev=pt}
    if(total<=dist(u.p,v.p)*1.5){
     trace.forEach(add);
     if(joins&&u.e.fr){
      const key=u.e.g.o.id+'/'+u.e.side;
      if(!joins.has(key))joins.set(key,[]);
      joins.get(key).push([Math.min(u.s,v.s),Math.max(u.s,v.s)])
     }
    }
   }
  }else if(o.radius>0){
   const j=(i+o.p.length-1)%o.p.length,a=contacts[j]?.p||o.p[j],b=contacts[(i+1)%o.p.length]?.p||o.p[(i+1)%o.p.length];
   const l=unit(delta(a,p)),r=unit(delta(b,p)),h=Math.min(.48*dist(a,p),.48*dist(b,p),o.radius/Math.max(.06,Math.tan(.5*Math.acos(clamp(dot(l,r),-1,1)))));
   add(along(p,l,h));path+='Q'+pair(p)+' '+pair(along(p,r,h))
  }else add(p)
 }
 return path+'Z'
}
