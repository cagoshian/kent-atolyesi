// Derive the merge from the actual geometry. Only user edits (length,
// disabled connections and legacy manual tapers) are stored with the plan.
let taperGuide=null,taperDraft=null;
const mergeAxis=t=>normal(t.A);
const mergeOffset=t=>dot(delta(t.q,t.p),mergeAxis(t));
function mergeSide(t){
 const y=mergeOffset(t);
 // Nearest of the three alignments: left edge, center, right edge.
 return Math.abs(y)<=t.diff*.25?0:-Math.sign(y)
}
function mergeTarget(t,side){return along(t.p,mergeAxis(t),-side*t.diff*.5)}
function mergeLocation(t){
 const vertical=Math.abs(t.A[1])>Math.abs(t.A[0]);
 const s=t.rec?.side??mergeSide(t),off=s*Math.sign(mergeAxis(t)[vertical?0:1]);
 if(!s)return {fix:'Orta',moving:'İki kenar',title:'Ortadan bağlantı'};
 const moving=vertical?(off<0?'Sol':'Sağ'):(off<0?'Üst':'Alt');
 const fix=vertical?(off<0?'Sağ':'Sol'):(off<0?'Alt':'Üst');
 return {fix,moving:moving+' kenar',title:({Üst:'Üstten',Alt:'Alttan',Sağ:'Sağdan',Sol:'Soldan'})[fix]+' bağlantı'}
}
function validAutoMerge(t){
 if(!freeToMatch(t.wide,t.ea,t.narrow,t.eb))return false;
 const a=t.wide.o,b=t.narrow.o,L=Math.min(a.lw,b.lw);
 if((taperCount(a)-taperCount(b)!==1&&!t.islandOnly)||t.align<.5)return false;
 // Allow normal rounding errors and snapped offsets, not a stretch of empty road.
 const gap=delta(t.q,t.p);
 if(Math.min(Math.abs(dot(gap,t.A)),Math.abs(dot(gap,t.B)))>L*.28+.035||Math.abs(mergeOffset(t))>t.diff/2+L*.28+.035)return false;
 if(a.level===0&&visible.some(o=>o.k==='circle'&&Math.min(dist(t.p,o.p[0]),dist(t.q,o.p[0]))<=o.w*.51))return false;
 // A third arm meeting this node is a junction, not a lane drop.
 const tol=L*.25+.035;
 for(let g of roads){
  if(g===t.wide||g===t.narrow||g.o.level!==a.level)continue;
  for(let p of [t.p,t.q]){
   if(p[0]+tol<g.xmin||p[0]-tol>g.xmax||p[1]+tol<g.ymin||p[1]-tol>g.ymax)continue;
   if(project(g,p).dist<tol)return false
  }
 }
 return true
}
function resolveMerge(t){
 // Two carriageways of equal lane count can also change width solely
 // because the central reservation is wider on one side of the joint.
 const a=t.wide.o,b=t.narrow.o,same=t.ea!==t.eb;
 t.islandOnly=!!(separate(a)&&separate(b)&&Math.abs(a.mw-b.mw)>.01&&t.gap<.1&&
  a.f===(same?b.f:b.b)&&a.b===(same?b.b:b.f)&&Math.abs(a.lw-b.lw)<.01);

 const saved=doc.tapers.find(m=>taperMatch(m,t));
 t.saved=saved;t.eligible=validAutoMerge(t);
 if(saved?.off)return;
 if(saved&&!saved.auto)t.rec={...saved};
 else if(t.eligible){
  t.rec={...taperDefaults(t),auto:true,side:mergeSide(t)};
  if(saved)t.rec.len=saved.len
 }
 if(t.rec&&taperDraft&&taperMatch(t,taperDraft))t.rec.len=taperDraft.len
}
function setMergeRecord(t,value){
 const i=doc.tapers.findIndex(m=>taperMatch(t,m));
 if(i!==-1)doc.tapers.splice(i,1);
 if(value)doc.tapers.push({a:t.a,b:t.b,ea:t.ea,eb:t.eb,...value})
}
function resetMerge(){
 const t=taperSelected();if(!t||locked('ways'))return;
 edit(()=>setMergeRecord(t,t.eligible?null:taperDefaults(t)))
}
// Lane-sensitive snapping must happen before regular centerline snapping.
function mergeSnap(p,road,except,vertex=-1){
 if(!road||road.k!=='road')return null;
 const own=except&&geoms.get(except);
 if(own&&vertex>=0&&vertex!==0&&vertex!==road.p.length-1)return null;
 const prev=vertex>=0?road.p[vertex===0?1:road.p.length-2]:pts.at(-1);
 let best=null,cost=Infinity;
 for(let g of roads){
  const o=g.o;
  if(o.id===except||o.k!=='road'||road.level!==o.level||Math.abs(taperCount(o)-taperCount(road))!==1)continue;
  const h=Math.abs(width(o)-width(road))*.5;
  if(h<.005||(taperCount(o)-taperCount(road))*(width(o)-width(road))<=0)continue;
  for(let end of [0,1]){
   const origin=endPoint(g,end),A=endDir(g,end),N=normal(A);
   if(dist(p,origin)>h+10/z)continue;
   if(prev&&dist(prev,p)>.05&&dot(A,unit(delta(prev,p)))<.5)continue;
   const points=[origin,along(origin,N,-h),along(origin,N,h)];
   for(let i=0;i<3;i++){
    let q=points[i],d=dist(q,p);
    if(d>=cost||d>Math.min(9/z,Math.max(3/z,h*.88))||q[0]<0||q[1]<0||q[0]>doc.W||q[1]>doc.H)continue;
    const vertical=Math.abs(A[1])>Math.abs(A[0]);
    const lateral=(i===0?0:i===1?-1:1)*Math.sign(N[vertical?0:1])*(width(road)<width(o)?1:-1);
    const text=lateral===0?'Ortadan bağlantı · İki kenar daralır':vertical?
     (lateral<0?'Soldan bağlantı · Sağ kenar daralır':'Sağdan bağlantı · Sol kenar daralır'):
     (lateral<0?'Üstten bağlantı · Alt kenar daralır':'Alttan bağlantı · Üst kenar daralır');
    best={points,i,q,text:text+(h*z<7?' · Hassas hizalama için yakınlaştır.':''),h};cost=d
   }
  }
 }
 return best
}
function guideDrawing(guide){
 const {points,i,h}=guide;
 const r=clamp(h*z*.22,2.2,4.7);
 let s=line([points[1],points[2]],'#04785d',1.6/z);
 for(let j=0;j<points.length;j++)if(j!==i)s+=dotHandle(points[j],false,'#08765e',r);
 return s+dotHandle(points[i],true,'#dd741c',r+1.5)
}
function dragMergeAnchor(d,p){
 const t=d.base,g=t.narrow,o=g.o,idx=t.eb?o.p.length-1:0;
 if(!objActive(o))return;
 const alongSide=dot(delta(p,t.p),mergeAxis(t)),side=Math.abs(alongSide)<=t.diff*.25?0:-Math.sign(alongSide);
 const q=mergeTarget(t,side);
 if(dist(q,o.p[idx])<.00001||q[0]<0||q[1]<0||q[0]>doc.W||q[1]>doc.H)return;
 if(!d.changed){d.changed=true;d.before=snapshot()}
 const prev=o.p[idx];o.p[idx]=q;
 if(pocketsConflict(o))o.p[idx]=prev;
 cursor=null;dragOutline(d,o)
}
// The two unused snap points on a selected merge are also click targets.
function alternativeAnchor(p){
 const t=taperSelected();
 if(!t?.rec?.auto||t.diff*z<16||tool!=='taper')return null;
 const radius=Math.min(t.diff*.215,8/z);
 for(let side of [-1,0,1])if(side!==t.rec.side&&dist(mergeTarget(t,side),p)<radius)return {t,side};
 return null
}
function moveMergeTo(t,side){
 const d={base:t,changed:false};
 dragMergeAnchor(d,mergeTarget(t,side));
 if(d.changed){historyPush(d.before);changed();preview()}
}
