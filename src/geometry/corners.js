// Work on the outside edges of roads. Each pair of facing edges gives one corner.
const along=(p,v,l)=>[p[0]+l*v[0],p[1]+l*v[1]],normal=v=>[-v[1],v[0]];
let cornerSet=[],cornerPick=null,cornerRadius=8;
function buildEdges(g,d){
 const f=g.edgeFrames??=edgeFrames(g),p=offList(f,s=>outer(g,d,clamp(s,0,g.L))),edge=[];
 for(let i=1;i<p.length;i++){
  let v=delta(p[i],p[i-1]),l=hypot(...v);
  if(l<.0001||f[i].s-f[i-1].s<.01)continue;
  edge.push({i,pts:p,a:p[i-1],v,from:f[i-1].s,to:f[i].s,l})
 }
 return edge
}
function getCorners(){
 const candidates=mouths.flatMap(m=>m.faces.map(f=>f.c)),asphalt=roads.filter(g=>g.o.k==='road');
 for(let g of asphalt){
  g.edges=[buildEdges(g,-1),buildEdges(g,1)];
  const f=pathFrames(g);
  g.outsideHull=offList(f,s=>outer(g,-1,s)).concat(offList(f,s=>outer(g,1,s)).reverse())
 }
 for(let i=0;i<asphalt.length;i++)for(let j=0;j<i;j++){
  let a=asphalt[j],b=asphalt[i];
  if(a.o.level!==b.o.level)continue;
  const pad=width(a.o)+width(b.o)+a.o.lw+b.o.lw+(a.edgePad||0)+(b.edgePad||0);
  if(a.xmax+pad<b.xmin||b.xmax+pad<a.xmin||a.ymax+pad<b.ymin||b.ymax+pad<a.ymin)continue;
  for(let ka of [0,1])for(let kb of [0,1])for(let e of a.edges[ka])for(let f of b.edges[kb]){
   let den=cross2(e.v,f.v);if(Math.abs(den)<.15*e.l*f.l)continue;
   const diff=delta(f.a,e.a),u=cross2(diff,f.v)/den,v=cross2(diff,e.v)/den;
   if(u<-.00001||u>1.00001||v<-.00001||v>1.00001)continue;
   const q=along(e.a,e.v,u),da=2*ka-1,db=2*kb-1;
   const sa=-Math.sign(den)*db,sb=Math.sign(den)*da;
   let A=unit(e.v).map(x=>x*sa),B=unit(f.v).map(x=>x*sb);
   let s=e.from+u*(e.to-e.from),t=f.from+v*(f.to-f.from);
   let angle=Math.acos(clamp(dot(A,B),-1,1)),bis=unit([A[0]+B[0],A[1]+B[1]]);
   let remaining=Math.min(sa>0?a.L-s:s,sb>0?b.L-t:t);
   if(remaining<.1||angle<.32||angle>2.98)continue;
   if(sameFork(a,s,b,t)||mouthCovers(a,da,b,db,q))continue;
   if(candidates.some(c=>c.a===a&&c.b===b&&dist(c.q,q)<.05))continue;
   const key={a:a.o.id,b:b.o.id,da,db,u:clamp(s/a.L,0,1),v:clamp(t/b.L,0,1)};
   const limit=Math.min(2000,remaining*.96*Math.tan(angle/2),Math.max(width(a.o),width(b.o))*6);
   const armA=cornerArm(a,e,sa,da,q),armB=cornerArm(b,f,sb,db,q);
   candidates.push({a,b,A,B,bis,angle,key,q,limit,armA,armB,record:null})
  }
 }
 addRingCorners(candidates,asphalt);
 for(let rec of doc.corners){
  let c=matchCorner(rec,candidates,true);if(c)c.record=rec
 }
 return candidates
}
// Stored edits identify a particular edge pair. They cannot override the
// boundary of a third surface. Keep occluded records in the document so
// removing that surface restores the original edit without reassigning it.
function exposedCorners(list){
 if(!list.length)return list;
 const circles=visible.filter(o=>o.k==='circle');
 const patches=visible.filter(o=>o.k==='apron'&&o.kind==='asphalt');
 const ctx=patches.length?document.createElement('canvas').getContext('2d'):null,paths=new Map();
 const hulls=new Map();
 const streets=roads.filter(g=>g.o.k==='road');
 function covered(g,p){
  const pad=width(g.o)+(g.edgePad||0)+g.o.lw*2;
  if(g.xmin-pad>p[0]||g.xmax+pad<p[0]||g.ymin-pad>p[1]||g.ymax+pad<p[1])return false;
  if(!hulls.has(g)){
   const f=pathFrames(g),side=d=>mouthTrace(g,d,f,offList(f,s=>outer(g,d,s)),'body');
   hulls.set(g,!g.mouths&&g.outsideHull||side(-1).concat(mouthBridge(g,1),side(1).reverse(),mouthBridge(g,0)))
  }
  return inside(p,hulls.get(g))
 }
 return list.filter(c=>{
  const {q,a,b,bis}=c,level=a.o.level;
  if(!level&&circles.some(o=>o.id!==b.o.id&&dist(q,o.p[0])<(ringWays.get(o.id)?.outer??o.w/2)+1e-5))return false;
  const p=along(q,bis,Math.min(a.o.lw,b.o.lw)*.02);
  if(streets.some(g=>g!==a&&g!==b&&g.o.level===level&&covered(g,p)))return false;
  for(const o of patches){
   if(o.level!==level)continue;
   // A patch attached to this very handle follows it during editing.
   if(o.ties?.some(t=>t?.id===c.key.a&&t.peer===c.key.b&&t.side===c.key.da&&t.peerSide===c.key.db&&Math.abs(t.at-c.key.u)<1e-6))continue;
   if(!paths.has(o))paths.set(o,new Path2D(apronJoinPath(o)));
   if(ctx.isPointInPath(paths.get(o),p[0],p[1]))return false
  }
  return true
 })
}
function matchCorner(k,list=cornerSet,empty=false){
 if(!k)return null;
 let best=null,mind=Infinity;
 for(let c of list){
  if(empty&&c.record)continue;let b=c.key;
  if(b.a!==k.a||b.b!==k.b||b.da!==k.da||b.db!==k.db)continue;
  const dv=Math.abs(k.v-b.v);
  let score=Math.abs(k.u-b.u)+(c.b.ring?Math.min(dv,1-dv):dv);
  if(score<mind){best=c;mind=score}
 }
 return best
}
// Trace each incident road edge outwards. A pocket may end just short of the
// crossing. Continue that edge up to the bend, keeping its lane open.
function cornerArm(g,e,sign,side,q){
 const v=unit(e.v).map(x=>x*sign),n=normal(v).map(x=>x*side*sign),lw=g.o.lw;
 const pts=[q],raw=e.pts,f=g.edgeFrames||g.all;let shoulder=null;
 for(let i=sign>0?e.i:e.i-1; i>=0&&i<raw.length; i+=sign){
  let p=raw[i],prev=pts.at(-1),distP=dist(p,prev);
  if(distP<1e-5)continue;
  if(Math.abs(f[i].s-f[i-sign].s)<.01&&distP>.35*lw){
   if(!shoulder&&dist(q,prev)<=1.65*lw&&dot(delta(p,prev),n)>.35*lw){
    shoulder={before:prev,after:p};
    pts.splice(0,pts.length,along(q,n,dot(delta(p,q),n)));
    if(dist(pts[0],p)<.001)continue
   }else break
  }
  if(dot(delta(p,pts.at(-1)),v)<-.01)break;
  pts.push(p);if(dist(p,q)>Math.min(25000,44*width(g.o)))break
 }
 if(pts.length<2)pts.push(along(pts[0],v,.01));
 const ns=pts.slice(1).map((p,i)=>normal(unit(delta(p,pts[i]))).map(x=>x*side*sign));
 const normals=pts.map((p,i)=>{
  let a=ns[i-1]||ns[i],b=ns[i]||a,mid=unit([a[0]+b[0],a[1]+b[1]]);
  return mid.map(x=>x/Math.max(.7,dot(mid,a)))
 });
 return {pts,normals,shoulder,v,n,lw}
}
// The circle center is the intersection of both offset edges. Track the two
// contact points back onto their actual road edges, including curved roads.
function fitCorner(c,r){
 const {q,armA:a,armB:b}=c;
 const offsetEdge=(arm,R)=>arm.pts.map((p,i)=>along(p,arm.normals[i],R));
 function solve(R){
  const left=offsetEdge(a,R),right=offsetEdge(b,R);
  let best=null,cost=Infinity;
  for(let i=1;i<left.length;i++){
   const x=left[i-1],v=delta(left[i],x);
   if(dist(x,q)>cost+R+dist(x,left[i]))break;
   for(let j=1;j<right.length;j++){
    const y=right[j-1],w=delta(right[j],y),den=cross2(v,w);
    if(Math.abs(den)<1e-10)continue;
    const diff=delta(y,x),u=cross2(diff,w)/den,t=cross2(diff,v)/den;
    if(u<-.000001||u>1.000001||t<-.000001||t>1.000001)continue;
    const C=along(x,v,u),p=mix(a.pts[i-1],a.pts[i],u),end=mix(b.pts[j-1],b.pts[j],t);
    if(dist(C,q)>=cost||dot(c.bis,delta(C,q))<=0)continue;
    let na=unit(delta(C,p)),nb=unit(delta(C,end)),turn=Math.atan2(cross2(na,nb),dot(na,nb));
    if(turn*cross2(c.A,c.B)>=0||dist(C,p)<.8*R||dist(C,end)<.8*R)continue;
    best={C,p,end,i,j,na,nb,turn,R};cost=dist(C,q)
   }
  }
  return best
 }
 let R=Math.min(c.limit,r);
 if(c.cache?.input===R)return c.cache.value;
 let value=solve(R);
 if(!value){
  let lo=0,hi=R;
  for(let i=0;i<13;i++){
   let mid=(lo+hi)/2,trial=solve(mid);
   if(trial){lo=mid;value=trial}else hi=mid
  }
 }
 c.cache={input:R,value};return value
}
function cornerArt(c,r,ghost=false){
 const {q,bis}=c,a=c.a.o,b=c.b.o,fit=c.record?.reachA&&!ghost?cornerForm(c,c.record):fitCorner(c,r);
 if(!fit)return '';
 const {C,p,end,na,nb,turn,R}=fit,start=Math.atan2(-na[1],-na[0]);
 function curve(u,v){
  if(fit.outline)return fit.outline(u,v);
  let out=[],ra=dist(C,p),rb=dist(C,end);
  for(let i=0;i<=32;i++){
   let t=i/32,phi=start+t*turn,rad=Math.max(0,(ra-u)*(1-t)+(rb-v)*t);
   out.push([C[0]+rad*Math.cos(phi),C[1]+rad*Math.sin(phi)])
  }
  return out
 }
 function trace(arm,i,tangent,normalAtEnd){
  const {pts,normals,shoulder,v,n,lw}=arm,pad=Math.min(.205*lw,dist(q,tangent)*.5);
  let inside=[along(q,n,-pad)],lead=null;
  if(shoulder){
   inside.push(along(along(shoulder.before,n,-pad),v,pad),along(along(shoulder.after,n,-pad),v,pad));
   if(dot(delta(tangent,shoulder.after),v)<pad)lead=along(shoulder.after,v,pad)
  }
  if(!lead){
   for(let k=shoulder?2:1;k<i;k++)inside.push(along(pts[k],normals[k],-pad));
   inside.push(along(tangent,normalAtEnd,-pad))
  }
  return {inside,lead,n,pad}
 }
 const l=trace(c.armA,fit.i,p,na),rgt=trace(c.armB,fit.j,end,nb);
 const border=(u,v)=>[...(l.lead?[along(l.lead,l.n,u)]:[]),...curve(u,v),...(rgt.lead?[along(rgt.lead,rgt.n,v)]:[])];
 if(ghost)return line(border(0,0),'#fa8b28',2.5/z,'stroke-linecap="round"');
 const startFill=[along(q,bis,-Math.min(l.pad,rgt.pad)),...l.inside],finish=rgt.inside.reverse();
 const paint=(u,v,col)=>fill([...border(u,v),...border(-.04*a.lw,-.04*b.lw).reverse()],col);
 let wa=walkWidth(a,c.key.da),wb=walkWidth(b,c.key.db),walkA=wa+a.bike,walkB=wb+b.bike;
 let color=roadMargin(a)||roadMargin(b)?paint(walkA+roadMargin(a),walkB+roadMargin(b),light):'';
 if(wa||wb)color+=paint(walkA,walkB,'#c8c6be');
 if(a.bike||b.bike)color+=paint(a.bike,b.bike,'#48a694');
 color+=fill([...startFill,...border(0,0),...finish],pavement);
 if(a.line&&b.line)color+=line(border(-.0918*a.lw,-.0918*b.lw),'#fcfded',Math.min(a.lw,b.lw)*.0578,'stroke-linecap="round"');
 return color
}
function cornerTarget(c){
 if(c.record?.reachA)return cornerForm(c,c.record).center;
 const fit=c.record&&fitCorner(c,c.record.r);
 if(!fit)return along(c.q,c.bis,5/z);
 const middle=unit([fit.na[0]+fit.nb[0],fit.na[1]+fit.nb[1]]);
 return along(fit.C,middle,5/z-fit.R)
}
function nearestCorner(p){
 let best=null,min=15/z;
 for(let c of cornerSet){let m=Math.min(dist(p,cornerTarget(c)),dist(p,c.q));if(m<min){min=m;best=c}}
 return best
}
function cornerHelpers(){
 let s='',hover=cursor?nearestCorner(cursor):null,current=matchCorner(cornerPick);
 const onscreen=c=>{let [x,y]=cornerTarget(c);return x*z+tx>=-10&&x*z+tx<v.clientWidth+10&&y*z+ty>=-10&&y*z+ty<v.clientHeight+10};
 for(let c of cornerSet){
  if(!onscreen(c))continue;
  let p=cornerTarget(c),size=clamp(Math.min(width(c.a.o),width(c.b.o))*z*.44,2.5,5.5);
  if(c===hover||c===current)s+=cornerArt(c,c.record?.r??cornerRadius,true)+circle(p,9/z,'none','#e87312',2/z);
  s+=circle(p,size/z,c.record?'#008362':'white',c.record?'#fff':'#077a60',1.45/z)
 }
 return s
}
function applyCorner(c,remove=false,amount=cornerRadius){
 if(!c||tool!=='corner'||locked('ways'))return;
 cornerPick=c.key;
 if(remove&&!c.record){inspector(true);preview();return}
 if(!remove&&!fitCorner(c,amount)){toast('Bu köşede yuvarlatma için yeterli alan yok.');return}
 if(!remove&&c.record&&!c.record.reachA&&c.record.r===amount){inspector(true);preview();return}
 edit(()=>{
  if(c.record)doc.corners.splice(doc.corners.indexOf(c.record),1);
  if(!remove)doc.corners.push({...c.key,r:amount})
 })
}
function cornerClick(p,remove=false){
 const c=nearestCorner(p);
 if(tab!=='properties'){tab='properties';inspector()}
 if(!c){toast('Bir köşe noktasına tıkla. Küçük kavşaklarda önce yakınlaştır.');return}
 if(remove)applyCorner(c,true);
 else if(c.record){cornerPick=c.key;cornerRadius=c.record.r;inspector(true);preview()}
 else applyCorner(c)
}
function cornerPanel(){
 const c=matchCorner(cornerPick),r=c?.record?.r??cornerRadius,actual=c?fitCorner(c,r)?.R||0:r;
 return sect(heading('Köşe yumuşat',badge(c?.record?'Seçili':'Yeni'))+tip('Beyaz noktaya tıklayarak yalnız o köşeyi yuvarla. Yeşil noktaya tıklayarak yarıçapı değiştir.')+
 number('cornerRadius','Yarıçap',r,.1,2000,.1)+'<input id="radiusSlide" type="range" aria-label="Köşe yarıçapı" min="0.1" max="'+Math.max(40,Math.ceil(r),Math.min(250,Math.ceil(c?.limit||0)))+'" step="0.1" value="'+r+'">'+
 (c&&c.record?'<div class="spread"><small>Uygulanan yarıçap</small><b>'+valLen(actual)+'</b></div>'+btn('unround','Yuvarlatmayı kaldır','undo','full'):'')+
 (c&&c.record&&r>actual+.0001?tip('Yarıçap, yolun şekline ve kalan mesafeye göre sınırlandı.'):'')+
 tip('Sağ tıklama köşeyi eski hâline getirir. Aynı seviyedeki asfalt yolların kesişimlerinde çalışır.')+btn('cancel','Bitir','check','full primary'))
}
// The outer rim is split into SVG arcs outside the incoming road surfaces.
function roundabout(o){
 if(forkRings.has(o))return forkRings.get(o).top;
 const c=o.p[0],r=o.w/2,w=o.w*.035,TAU=2*Math.PI,polys=[],cuts=[0,TAU];
 let joins='';
 const polar=t=>[c[0]+r*Math.cos(t),c[1]+r*Math.sin(t)];
 function addPoly(poly){
  polys.push(poly);
  for(let i=0;i<poly.length;i++){
   const p=delta(poly[i],c),d=delta(poly[(i+1)%poly.length],poly[i]);
   let a=dot(d,d),b=dot(p,d),u=b*b-a*(dot(p,p)-r*r);
   if(a<1e-12||u<0)continue;
   for(let t of [(-b-Math.sqrt(u))/a,(-b+Math.sqrt(u))/a]){
    if(t>=0&&t<=1){let q=along(p,d,t);cuts.push((Math.atan2(q[1],q[0])+TAU)%TAU)}
   }
  }
 }
 for(let g of roads){
  if(g.o.level!==0)continue;
  const pad=r+width(g.o)*2+w;
  if(c[0]<g.xmin-pad||c[0]>g.xmax+pad||c[1]<g.ymin-pad||c[1]>g.ymax+pad)continue;
  let fr=pathFrames(g),sides=[-1,1].map(d=>offList(fr,s=>g.o.k==='road'?outer(g,d,s):d*g.o.w/2));
  for(let i=1;i<fr.length;i++){
   let quad=[sides[0][i-1],sides[0][i],sides[1][i],sides[1][i-1]];
   if(quad.every(p=>p[0]>c[0]+r)||quad.every(p=>p[0]<c[0]-r)||quad.every(p=>p[1]>c[1]+r)||quad.every(p=>p[1]<c[1]-r))continue;
   addPoly(quad)
  }
  for(let i of [0,fr.length-1]){
   let p=fr[i].p,D=dist(p,c),toward=unit(delta(c,p)),tangent=unit(delta(p,fr[i===0?1:i-1].p));
   if(D>r+w*.6||D<r*.48||dot(toward,tangent)<.38)continue;
   let a=sides[0][i],b=sides[1][i],poly=[a,b,along(b,toward,D),along(a,toward,D)];
   addPoly(poly);
   joins+=fill(poly,g.o.k==='dirt'?g.o.tone:pavement)
  }
 }
 cuts.sort((a,b)=>a-b);
 let arcs='';
 for(let i=1;i<cuts.length;i++){
  let a=cuts[i-1],b=cuts[i];if(b-a<1e-7||polys.some(poly=>inside(polar((a+b)/2),poly)))continue;
  if(b-a>TAU-1e-6){arcs=circle(c,r,'none',light,w);break}
  arcs+=path('M'+pair(polar(a))+'A'+r+' '+r+' 0 '+(b-a>Math.PI?1:0)+' 1 '+pair(polar(b)),light,w)
 }
 return joins+circle(c,r,pavement)+arcs+hubIsland(o)
}
