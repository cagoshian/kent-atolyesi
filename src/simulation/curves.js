// Estimate how much of the approach the designer made available for a
// fillet. Lane ports may recede, but must not pass the next intersection.
function turnSpace(j,a,reach){
 const g=a.g,w=lw(g);
 if(j.fork||j.tap||j.type==='uturn'||g.o.k!=='road'||j.arms.length<2)return reach;
 let extra=j.ring?Math.max(reach,w*1.2):reach;
 for(const o of doc.items)if(o.filled&&!g.o.level||o.k==='apron'&&o.level===g.o.level){
  const b=geoms.get(o.id);
  if(!b||!inside(j.p,o.p)&&project(b,j.p).dist>(j.r||0)+reach+w*2.4)continue;
  if(o.kind!=='asphalt'&&!inside(j.p,o.p)&&!o.p.some(p=>transitionProject(g,p).dist<width(g.o)*.46))continue;
  for(const p of o.p){
   const q=transitionProject(g,p);
   if(q.dist<=width(g.o)*.55+2*w+(g.edgePad||0))extra=Math.max(extra,(q.s-a.s)*a.step+w*(o.kind==='asphalt'?.32:2.9))
  }
 }
 for(const c of cornerSet)if((c.record||c.auto)&&(c.a===g||c.b===g)&&j.arms.some(q=>q.g===(c.a===g?c.b:c.a))){
  const rec=c.record||c.auto,fit=c.face?.fit||(rec.reachA?cornerForm(c,rec):fitCorner(c,rec.r));
  if(!fit)continue;
  const p=c.a===g?fit.p:fit.end,q=transitionProject(g,p);
  extra=Math.max(extra,(q.s-a.s)*a.step+w*.38)
 }
 for(const e of g.o.edgeNodes||[]){
  const gap=(e.at*g.L-a.s)*a.step;
  if(e.off>0&&gap-e.span<reach+w&&gap+e.span>0)extra=Math.max(extra,gap+e.span)
 }
 // Expanding the inside corner of the approach also moves the point
 // at which the vehicle can settle onto the outgoing lane.
 for(const other of j.arms)if(other.g!==g&&other.g.o.k==='road'){
  for(const edit of other.g.o.edgeNodes||[]){
   const s=edit.at*other.g.L;
   if(edit.off<=0||Math.abs(s-other.s)>edit.span+reach)continue;
   const point=at(other.g,s,outer(other.g,edit.side,s)),q=transitionProject(g,point);
   if(q.dist<Math.max(reach+edit.span+(j.r||0),w*3))extra=Math.max(extra,(q.s-a.s)*a.step+w*1.04,Math.min(edit.span,4.25*w))
  }
 }
 return Math.min(extra,Math.max(reach,7*w))
}
function pathQuality(path,j){
 const ds=Math.min(j.lw*.19,path.L/10),count=clamp(Math.ceil(path.L/ds),10,120);
 let lastDir=null,lastK=0,bending=0,peak=0,change=0,absolute=0;
 for(let i=0;i<=count;i++){
  const v=pose(path,path.L*i/count,j.size.len*.82).v;
  if(lastDir){
   const turn=Math.atan2(cross2(lastDir,v),dot(lastDir,v)),k=turn*j.lw*count/path.L;
   bending+=turn*k;peak=Math.max(peak,Math.abs(k));change+=Math.abs(k-lastK);absolute+=Math.abs(turn);lastK=k
  }
  lastDir=v
 }
 return peak*2.1+bending*.7+change*.18+absolute*.55+.085*path.L/j.lw
}
// In a curved approach the useful tangent may be well past the displayed
// lane port. Retain both lane traces and fit only the crossing between
// them. Rank the candidates before the more expensive swept-body check.
function approachBends(x,trial,mask){
 const {j,a,b}=x;
 if(x.ban||j.ring||j.fork||j.tap||j.type==='uturn'||a.arm===b.arm||a.pocket||b.pocket)return null;
 function samples(l,inward){
  const result=[],h=Math.min(lw(l.g)*.05,Math.abs(l.arm.s-l.s)*.25);
  if(h<.0001)return result;
  for(const r of [0,.28,.55,.78,1]){
   const s=l.arm.s+(l.s-l.arm.s)*r,p=lanePoint(l,s);
   const v=inward?vec(lanePoint(l,s-l.d*h),p):vec(p,lanePoint(l,s+l.d*h));
   const pts=inward?leg(l,l.s,s):leg(l,s,l.s);
   result.push({p,v,pts})
  }
  return result
 }
 const entry=samples(a,true),exit=samples(b,false);
 if(!entry.some(t=>dot(t.v,a.v)<.97)&&!exit.some(t=>dot(t.v,b.v)<.97))return null;
 const opts=[];
 for(const l of entry)for(const r of exit){
  const d=dist(l.p,r.p),u=vec(l.p,r.p);
  if(d<j.size.wid*.5||dot(l.v,u)<-.25||dot(r.v,u)<-.25)continue;
  for(const k of [.3,.44]){
   const pts=l.pts.concat(cubic(l.p,r.p,l.v,r.v,d*k,d*k,40),r.pts);
   opts.push(trial(pts))
  }
 }
 opts.sort((a,b)=>a.score-b.score);
 for(const q of opts)if(!footprint(j,q.way,mask))return {...q,bad:null};
 return null
}
function fitTurn(x,opts,start,end,mask){
 const {j,a,b}=x;
 const trial=pts=>{
  const mid=makePath(pts),way=makePath(start.concat(pts,end));
  return {mid,way,score:pathQuality(mid,j)}
 };
 if(j.fork||j.tap||j.type==='uturn'||x.turn==='uturn'&&!j.ring){
  let first;
  for(const pts of opts){
   const q=trial(pts);q.bad=footprint(j,q.way,mask);
   first??=q;if(!q.bad)return q
  }
  return first
 }
 // A large outer lane often runs straight past the roundabout. The
 // chord must remain on the circulating side of the centre island.
 const direct=!j.ring||x.turn==='through'&&cross2(delta(a.p,j.p),delta(b.p,a.p))<0;
 if(direct){
  const d=dist(a.p,b.p),dir=vec(a.p,b.p);
  if(dot(a.v,dir)>.945&&dot(b.v,dir)>.945)opts.unshift(cubic(a.p,b.p,a.v,b.v,d/3,d/3,36));
  if(j.ring)for(const k of [.23,.4,.51])opts.push(cubic(a.p,b.p,a.v,b.v,k*d,k*d,32))
 }
 if(!j.ring&&['left','right'].includes(x.turn)||j.ring&&x.turn==='right'){
  // A straight lead-in and a tangent arc work even when one arm was
  // lengthened much more than the other by a hand-drawn corner.
  const gap=delta(b.p,a.p),sin=cross2(a.v,b.v),u=cross2(gap,b.v)/sin,v=cross2(a.v,gap)/sin;
  if(Math.abs(sin)>.12&&u>0&&v>0){
   const phi=Math.acos(clamp(dot(a.v,b.v),-1,1)),r=Math.min(u,v)/Math.tan(phi*.5);
   for(const part of [1,.96,.91,.86,.81,.76,.71,.66,.61,.56,.51,.46,.41,.36,.31,.26]){
    const offset=Math.min(u,v)*part,h=r*part*4/3*Math.tan(phi*.25);
    const p=along(a.p,a.v,u-offset),q=along(b.p,b.v,offset-v);
    opts.push([a.p,...cubic(p,q,a.v,b.v,h,h,40),b.p])
   }
  }
 }
 if(!j.ring&&['left','right'].includes(x.turn)||j.ring&&x.turn==='right'){
  const h=dist(a.p,b.p);
  for(const [u,v] of [[.37,.37],[.31,.42],[.42,.31],[.22,.55],[.55,.22],[.48,.48],[.5,.33],[.33,.5],[.2,.2]]){
   opts.push(cubic(a.p,b.p,a.v,b.v,u*h,v*h,38))
  }
 }
 const set=opts.map(trial),fallback=set[0];set.sort((a,b)=>a.score-b.score);
 for(const q of set){
  q.bad=footprint(j,q.way,mask);
  if(!q.bad)return q
 }
 return approachBends(x,trial,mask)||bypassTurn(x,set,start,end,mask)||fallback
}
