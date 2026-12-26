// Explore local lateral displacements on the actual drivable surface. A
// solution is usable only if the complete swept body fits back on the lane.
function aroundIsland(j,base,mask,lo,hi){
 const {len,wid}=j.size,W=j.lw;
 if(lo==null||hi==null||lo<len*.35||base.L-hi<len*.35)return null;
 const count=clamp(Math.ceil(base.L/Math.min(wid*.21,W*.15)),30,580);
 const samples=Array.from({length:count+1},(_,k)=>{
  const s=base.L*k/count,{p,v}=pose(base,s,len);return {s,p,n:normal(v)}
 });
 function trySide(sign){
  let best=null;
  const lead=Math.min(lo,base.L-hi);
  for(const span of [4.6,3.2,2.1,1.45]){
   const start=Math.max(0,lo-W*span),end=Math.min(base.L,hi+W*span);
   const shoulder=Math.min(lead*.28,len*.46);
   const weights=samples.map(({s})=>easeRoad((s-start)/Math.max(.00001,lo-shoulder-start))*easeRoad((end-s)/Math.max(.00001,end-hi-shoulder)));
   for(let a=.42;a<=Math.min(6.5,W*3.8/wid);a+=.14){
    const shift=a*wid*sign;
    if(best&&a>best.amp+.3)break;
    // Cheap initial sweep rejects offsets still colliding with the island.
    let ok=true;
    for(let k=0;k<=count;k+=2){
     const {s,p,n}=samples[k];if(s<lo-len*.56||s>hi+len*.56)continue;
     const q=along(p,n,weights[k]*shift);
     for(const r of [-.45,0,.45])if(mask.test(q[0]+n[0]*wid*r,q[1]+n[1]*wid*r)!==1){ok=false;break}
     if(!ok)break
    }
    if(!ok)continue;
    const pts=samples.map(({p,n},i)=>along(p,n,shift*weights[i])),path=makePath(pts);
    if(path.L>base.L*1.7||footprint(j,path,mask))continue;
    const score=pathQuality(path,j)+a*.4;
    if(!best||score<best.score)best={path,score,amp:a,side:sign};
    break
   }
  }
  return best
 }
 const right=trySide(1),left=trySide(-1);
 return !right||left&&left.score<right.score-.1?left:right
}
function bypassTurn(x,set,start,end,mask){
 const j=x.j;
 if(j.ring||x.turn==='uturn'||x.ban)return null;
 for(const q of set.filter(t=>['island','hatch'].includes(t.bad?.kind)).slice(0,4)){
  const base=q.mid,steps=clamp(Math.ceil(base.L/(j.size.wid*.24)),18,210);
  let lo=Infinity,hi=-Infinity;
  for(let i=0;i<=steps;i++){
   const s=base.L*i/steps,{p,v}=pose(base,s,j.size.len);
   for(const y of [-.51,-.25,0,.25,.51]){
    const pt=along(p,normal(v),y*j.size.wid);
    if(mask.test(...pt)>=3){lo=Math.min(lo,s);hi=Math.max(hi,s)}
   }
  }
  if(hi<lo)continue;
  const result=aroundIsland(j,base,mask,lo,hi);
  if(!result)continue;
  const way=makePath(start.concat(result.path.pts,end));
  if(!footprint(j,way,mask))return {mid:result.path,way,bad:null,side:result.side}
 }
 return null
}
function bypassCorridor(pts,valid,g,px,tile,clear){
 const L=lenCar/px,W=wCar/px,step=dist(pts[0],pts[1])||W*.2;
 const span=Math.ceil(Math.max(5*lw(g),3*L)/step);
 if(!(span>0))return;
 const j={size:{len:L,wid:W},lw:lw(g)};
 const mask={test:(x,y)=>tile([x,y],g.o.level).test(x,y)};
 for(let i=1;i<valid.length-1;i++){
  if(valid[i]>0)continue;
  let k=i;
  while(k<valid.length-1&&valid[k+1]<0)k++;
  const from=Math.max(0,i-span),to=Math.min(pts.length-1,k+span),bad=i;i=k;
  if(bad-from<3||to-k<3)continue;
  let island=false;
  for(let m=bad;m<=k&&!island;m++){
   const p=pts[m],n=normal(vec(pts[m-1],pts[Math.min(pts.length-1,m+1)]));
   island=[-.5,-.25,0,.25,.5].some(y=>mask.test(...along(p,n,y*W))>=3)
  }
  if(!island)continue;
  const route=makePath(pts.slice(from,to+1));
  const opt=aroundIsland(j,route,mask,route.lens[bad-from],route.lens[k-from]);
  if(!opt)continue;
  const patch=[];
  for(let m=from;m<=to;m++)patch.push(posAt(opt.path,opt.path.L*(m-from)/(to-from)));
  if(footprint(j,makePath(patch),mask))continue;
  for(let m=from;m<=to;m++){pts[m]=patch[m-from];valid[m]=1}
 }
}
