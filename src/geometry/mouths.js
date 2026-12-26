// A side road has two independent edge contacts. Its lane pin is a routing
// coordinate, not a cutting plane. Work in signed distances along the receiving
// shoulder, so a contact can fall on either side of a split in the trunk.
let mouths=[];
function prepareMouths(){
 mouths=[];
 const ends=new Map();
 for(const j of junctions){
  for(const [g,e,h,s] of [[j.a,j.ea,j.b,j.t],[j.b,j.eb,j.a,j.s]]){
   if(e<0)continue;
   if(!ends.has(g))ends.set(g,[[],[]]);
   ends.get(g)[e].push({h,s,j})
  }
 }
 const index=new Map(roads.map((g,i)=>[g,i]));
 for(const [g,links] of ends)for(const e of [0,1]){
  const pin=g.o.pins?.[e],P=endPoint(g,e);
  if(!links[e].length||pin?.free||pin?.circle||g.joins?.[e]||forkEnd(g,e))continue;
  if(!g.o.level&&[...ringWays.values()].some(r=>dist(P,r.c)<=r.R+.001))continue;
  const A=outward(g,e),arms=[];
  for(const {h,s,j} of links[e]){
   const tip=endAt(h,s);
   if(tip>=0&&(forkEnd(h,tip)||h.joins?.[tip]))continue;
   for(const step of [-1,1]){
    const len=step>0?h.L-s:s;
    if(len<1e-5)continue;
    const D=unit(delta(at(h,s+step*Math.min(len,h.o.lw*.2)),at(h,s)));
    arms.push({h,s,step,D,j,tip})
   }
  }
  // Prefer an explicit lane host and the two halves of the same road.
  // A through movement must never be mistaken for a terminating side road.
  let pair=null,score=-Infinity;
  for(const a of arms)for(const b of arms){
   if(a===b||dot(a.D,b.D)>-.72)continue;
   if(dist(at(a.h,a.s),at(b.h,b.s))>Math.min(a.h.o.lw,b.h.o.lw)*.18)continue;
   const same=axisOf(a.h.o)===axisOf(b.h.o);
   if(pin?.host&&axisOf(a.h.o)!==pin.host&&axisOf(b.h.o)!==pin.host)continue;
   if(!pin?.host&&(axisOf(a.h.o)===axisOf(g.o)||axisOf(b.h.o)===axisOf(g.o)))continue;
   if(!same&&!pin?.host&&dot(a.D,b.D)>Math.min(dot(A,a.D),dot(A,b.D)))continue;
   const value=(same?2:0)-dot(a.D,b.D);
   if(value>score){score=value;pair=[a,b]}
  }
  if(!pair||arms.length>2&&!pin?.host)continue;
  const [neg,pos]=pair,tangent=unit(delta(pos.D,neg.D));
  const orientation=Math.sign(cross2(tangent,A));
  if(!orientation||arms.some(t=>!pair.includes(t)&&dot(t.D,A)<-.85&&axisOf(t.h.o)===axisOf(g.o)))continue;
  const m={g,e,pair,rail:[],faces:[],hosts:new Set(),index};
  for(const sign of [-1,1])traceHost(m,sign,orientation,ends);
  if(!m.rail.length)continue;
  const sides=[-1,1].map(d=>mouthContact(m,d));
  if(!sides.every(Boolean))continue;
  const [left,right]=sides.slice().sort((a,b)=>a.x-b.x);
  if(left.toward!==-1||right.toward!==1||right.x-left.x<.01)continue;
  if(sides.some(f=>f.s>=g.L-.01))continue;
  const other=g.mouths?.[1-e];
  if(other&&sides.some((f,i)=>f.s+other.faces[i].s>=g.L-.01))continue;
  // A short connector has to share each physical edge between both
  // junctions. Bound the editable arms before fitting either cubic.
  if(other)for(const [i,f] of sides.entries()){
   const back=other.faces[i],room=(g.L-f.s-back.s)/2;
   limitMouthArm(f,f.s+room);limitMouthArm(back,back.s+room);
   makeMouthCorner(other,back)
  }
  m.faces=sides;
  for(const f of sides)makeMouthCorner(m,f);
  (g.mouths??=[])[e]=m;mouths.push(m);
  for(const a of pair)a.j.mouth=m;
  for(const h of [g,...m.hosts]){
   h.clipEdges=true;h.neighbors??=new Set()
  }
 }
}
// Continue only along a confirmed, contiguous receiving edge. No ray cast
// against nearby streets, bridges, islands or roads with detached ends.
function traceHost(m,sign,orientation,ends){
 let {h,s,step}=m.pair[sign>0?1:0],x=0,prev=null;
 const visited=new Set(),reach=16*(width(m.g.o)+width(h.o));
 while(h&&!visited.has(h)&&Math.abs(x)<reach){
  visited.add(h);
  const d=step*orientation*sign;
  const frames=step>0?pathFrames(h,s,h.L):pathFrames(h,0,s).slice().reverse();
  let last=null;
  for(const f of frames){
   const p=offset(f,outer(h,d,f.s));
   if(!last&&prev&&dist(p,prev)>.08*h.o.lw)return;
   if(last){
    const length=dist(p,last.p);
    if(length>1e-7){
     const y=x+sign*length;
     const k={g:h,d,a:last.p,b:p,s:last.s,t:f.s,x,y};
     if(sign<0)Object.assign(k,{a:p,b:last.p,s:f.s,t:last.s,x:y,y:x});
     k.v=delta(k.b,k.a);k.n=normal(unit(k.v)).map(u=>u*orientation);
     if(sign>0)m.rail.push(k);else m.rail.unshift(k);
     m.hosts.add(h);x=y
    }
   }
   last={p,s:f.s};prev=p
  }
  const end=step>0?1:0;
  const next=ends.get(h)?.[end].filter(a=>{
   const e=endAt(a.h,a.s);
   return e>=0&&!visited.has(a.h)&&a.h!==m.g&&axisOf(h.o)===axisOf(a.h.o)&&
    dot(endDir(h,end),endDir(a.h,e))<-.8&&dist(endPoint(h,end),endPoint(a.h,e))<.025
  });
  if(next?.length!==1)break;
  h=next[0].h;s=next[0].s;step=endAt(h,s)?-1:1
 }
}
function railPoint(k,x){
 const t=clamp((x-k.x)/(k.y-k.x),0,1);
 return {p:mix(k.a,k.b,t),s:k.s+(k.t-k.s)*t}
}
function mouthContact(m,d){
 const {g,e,rail}=m,step=e?-1:1,fr=pathFrames(g).slice();
 if(e)fr.reverse();
 const pts=fr.map(f=>({p:offset(f,outer(g,d,f.s)),s:endS(g,e,f.s)}));
 const first=pts[0],D=unit(delta(pts[1].p,first.p)),normalSign=step*d;
 // Only the edge of the actual connected approach is continued past its
 // cap. Bound its runout by the local road width, never by viewport zoom.
 const run=2.5*width(g.o);
 let best=null;
 for(let i=0;i<pts.length;i++){
  const u=i?pts[i-1]:{p:along(first.p,D,-run),s:-run},v=pts[i],V=delta(v.p,u.p);
  if(best&&u.s>best.s)break;
  if(u.s>Math.abs(rail[0].x)+rail.at(-1).y+width(g.o)*2)break;
  for(const k of rail){
   if(dot(V,k.n)<=1e-8)continue;
   const den=cross2(V,k.v);
   if(Math.abs(den)<1e-10)continue;
   const diff=delta(k.a,u.p),t=cross2(diff,k.v)/den,h=cross2(diff,V)/den;
   if(t< -1e-7||t>1.0000001||h< -1e-7||h>1.0000001)continue;
   const s=u.s+(v.s-u.s)*t,x=k.x+(k.y-k.x)*h;
   if(best&&Math.abs(best.s)<=Math.abs(s))continue;
   const toward=Math.sign(dot(normal(V),k.v))*normalSign;
   best={k,x,s,i,q:along(k.a,k.v,h),toward}
  }
 }
 // With a nearly parallel entry the mathematical intersection can be
 // beyond the next bend. Land on the receiving edge and blend to its tangent.
 if(!best){
  let foot=null;
  for(const k of rail){
   const t=clamp(dot(delta(first.p,k.a),k.v)/dot(k.v,k.v),0,1);
   const q=along(k.a,k.v,t),gap=dist(first.p,q);
   if(!foot||gap<foot.gap)foot={q,k,x:k.x+t*(k.y-k.x),gap}
  }
  const {k,q,x,gap}=foot;
  if(dot(delta(first.p,q),k.n)<0||gap>width(g.o)||dot(D,k.n)<-.08)return null;
  const toward=Math.sign(dot(normal(D),k.v))*normalSign;
  const at=clamp(x+toward*run*.6,rail[0].x*.75,rail.at(-1).y*.75);
  const edge=rail.find(k=>at>=k.x&&at<=k.y);
  if(!edge||!toward||toward*(at-x)<=0)return null;
  const target=railPoint(edge,at).p;
  best={k:edge,x:at,s:-dist(first.p,target),i:0,q:target,toward,bend:true}
 }
 const {k,x,q,s,toward,i}=best;
 const branch=[{p:q,s},...pts.slice(i)],host=[{p:q,s:x}];
 const start=rail.indexOf(k);
 for(let j=start;rail[j];j+=toward){
  const seg=rail[j];
  host.push(toward>0?{p:seg.b,s:seg.y}:{p:seg.a,s:seg.x})
 }
 const a=mouthArm(branch,normalSign,g.o.lw),b=mouthArm(host,Math.sign(dot(normal(k.v),k.n))*toward,k.g.o.lw);
 if(!a||!b||dot(a.v,b.n)<1e-6||dot(b.v,a.n)<1e-6)return null;
 return {...best,a,b,d}
}
function mouthArm(list,sign,lw){
 const pts=[],stations=[];
 for(const {p,s} of list){
  if(pts.length&&dist(pts.at(-1),p)<1e-6)continue;
  if(pts.length>1&&dot(delta(p,pts.at(-1)),delta(pts[1],pts[0]))<0)break;
  pts.push(p);stations.push(s);
  if(pts.length>1&&dist(pts[0],p)>lw*48)break
 }
 if(pts.length<2)return null;
 const ns=pts.slice(1).map((p,i)=>normal(unit(delta(p,pts[i]))).map(x=>sign*x));
 const normals=pts.map((p,i)=>{
  const a=ns[i-1]||ns[i],b=ns[i]||a,t=unit([a[0]+b[0],a[1]+b[1]]);
  return t.map(x=>x/Math.max(.68,dot(t,a)))
 });
 return {pts,stations,normals,lw,v:unit(delta(pts[1],pts[0])),n:ns[0]}
}
function limitMouthArm(f,stop){
 const {pts,stations,n,lw,v}=f.a,i=stations.findIndex(s=>s>=stop);
 if(i<1)return;
 const list=pts.slice(0,i).map((p,j)=>({p,s:stations[j]}));
 list.push({p:mix(pts[i-1],pts[i],(stop-stations[i-1])/(stations[i]-stations[i-1])),s:stop});
 f.a=mouthArm(list,Math.sign(dot(normal(v),n)),lw)||f.a
}
function mouthStation(arm,x){
 const {i}=armPoint(arm,x),a=arm.stations[i-1],b=arm.stations[i];
 return a+(b-a)*clamp((x-arm.lengths[i-1])/(arm.lengths[i]-arm.lengths[i-1]),0,1)
}
function makeMouthCorner(m,f){
 const {g,e}=m,{a,b,k,d,s,x,q}=f,h=k.g,swap=m.index.get(h)<m.index.get(g);
 const u=clamp(endS(g,e,s)/g.L,0,1),v=railPoint(k,x).s/h.L;
 const key=swap?{a:h.o.id,b:g.o.id,da:k.d,db:d,u:v,v:u}:{a:g.o.id,b:h.o.id,da:d,db:k.d,u,v};
 const [armA,armB]=swap?[b,a]:[a,b],A=armA.v,B=armB.v,bis=unit([A[0]+B[0],A[1]+B[1]]);
 const angle=Math.acos(clamp(dot(A,B),-1,1)),w=Math.min(a.lw,b.lw);
 const len=Math.min(armLength(a),armLength(b)),limit=Math.min(2000,len*.96*Math.tan(angle/2));
 // Shallower merges need a longer tangent, while the splitter nose must
 // stay short enough to leave usable pavement on both sides.
 const run=w*(angle<Math.PI/2?1.18:2.15)*Math.abs(Math.cos(angle));
 const ra=Math.min(armLength(a)*.8,Math.max(.01,run,f.bend?-s+w:0)),rb=Math.min(armLength(b)*.8,Math.max(.01,run));
 const curve=clamp(4/3*Math.tan((Math.PI-angle)/4)*Math.tan(angle/2),.06,.665);
 const auto={...key,r:Math.max(.1,Math.min(limit,Math.min(ra,rb)*Math.tan(angle/2))),reachA:swap?rb:ra,reachB:swap?ra:rb,curve};
 const c={a:swap?h:g,b:swap?g:h,A,B,bis,angle,key,q,limit,armA,armB,record:null,auto,face:f};
 Object.assign(f,{m,c,swap})
}
// Resolve both tangency points once. Road paint, surface, editor, and the
// simulation's asphalt mask all consume the same trimmed outline.
function resolveMouths(){
 for(const m of mouths){
  for(const f of m.faces){
   const {c,swap}=f;
   let record=c.record||c.auto;
   if(!record.reachA){
    const fit=fitCorner(c,record.r);
    record=fit?{...record,reachA:armTrack(c.armA,fit.p),reachB:armTrack(c.armB,fit.end),curve:c.auto.curve}:c.auto
   }
   const fit=f.fit=cornerForm(c,record);
   f.cut=mouthStation(f.a,swap?record.reachB:record.reachA);
   f.end=mouthStation(f.b,swap?record.reachA:record.reachB);
   f.trace=(a,b)=>swap?fit.outline(b,a).reverse():fit.outline(a,b)
  }
  const [l,r]=m.faces.map(f=>f.end).sort((a,b)=>a-b);
  m.strip=[];
  for(const k of m.rail){
   const a=Math.max(l,k.x),b=Math.min(r,k.y);
   if(b-a<1e-7)continue;
   const p=railPoint(k,a),q=railPoint(k,b),g=k.g;
   const lo=Math.min(p.s,q.s),hi=Math.max(p.s,q.s);
   m.strip.push({g,d:k.d,lo,hi,p:p.p,q:q.p,n:k.n});
   const gaps=(g.mouthCuts??={})[k.d]??=[];
   const last=gaps.at(-1);
   if(last&&lo<=last[1]+1e-6&&hi>=last[0]-1e-6){
    last[0]=Math.min(lo,last[0]);last[1]=Math.max(hi,last[1])
   }else gaps.push([lo,hi])
  }
 }
}
function mouthVisible(g,d,s){
 const i=d>0?1:0;
 for(const m of g.mouths||[])if(m&&endS(g,m.e,s)<m.faces[i].cut-1e-6)return false;
 return !g.mouthCuts?.[d]?.some(([a,b])=>s>a+1e-6&&s<b-1e-6)
}
function mouthGaps(joins,level){
 for(const m of mouths)if(m.g.o.level===level)for(const {g,d,lo,hi} of m.strip){
  const key=g.o.id+'/'+d;
  if(!joins.has(key))joins.set(key,[]);
  joins.get(key).push([lo,hi])
 }
}
function mouthPad(g,d,s,stage){
 if(stage==='body')return 0;
 if(stage==='ink')return -Math.max(.08,g.o.lw*.068)*1.35;
 return rimAt(g,s,'bike',d)+(stage==='bike'?0:rimAt(g,s,'walk',d))+(stage==='margin'?rimAt(g,s,'margin',d):0)
}
function mouthTrace(g,d,fr,raw,stage){
 if(!g.mouths||!raw.length)return raw;
 let lo=0,hi=g.L,head=[],tail=[];
 for(const e of [0,1]){
  const m=g.mouths[e];if(!m)continue;
  const f=m.faces[d>0?1:0],cut=endS(g,e,f.cut);
  if(e)hi=Math.min(hi,cut);else lo=Math.max(lo,cut);
  if(Math.abs(fr[e?fr.length-1:0].s-endS(g,e))>.0001)continue;
  const k=m.rail.find(k=>k.x<=f.end&&k.y>=f.end)||f.k;
  const pa=mouthPad(g,d,clamp(cut,0,g.L),stage),pb=mouthPad(k.g,k.d,railPoint(k,f.end).s,stage);
  const arc=f.trace(pa,pb);
  if(e)tail=arc;else head=arc.reverse()
 }
 const body=raw.filter((_,i)=>fr[i].s>=lo-1e-7&&fr[i].s<=hi+1e-7);
 return head.concat(body,tail)
}
function mouthBridge(g,e){
 const m=g.mouths?.[e];if(!m)return [];
 const pts=[];
 for(const t of m.strip){
  const lap=-.035*Math.min(g.o.lw,t.g.o.lw);
  pts.push(along(t.p,t.n,lap),along(t.q,t.n,lap))
 }
 return (m.faces[0].end<m.faces[1].end)===!!e?pts:pts.reverse()
}
function mouthCovers(a,da,b,db,q){
 for(const [g,d,h,hd] of [[a,da,b,db],[b,db,a,da]])for(const m of g.mouths||[]){
  if(!m||!m.hosts.has(h))continue;
  const f=m.faces[d>0?1:0];
  if(f.k.d===hd&&dist(f.q,q)<.001)return true
 }
 return false
}
