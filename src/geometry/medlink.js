// Link the median on a divided approach to its splitter island. Only the
// user's choice at A or B is stored. The island is recomputed from the actual
// arm edges, the median profile and the roundabout at each edit.
function forkLinkOn(f){return !!f.trunk.o.forkMed?.[f.end]}
function forkLinkList(o){
 if(!o)return [];
 return forks.filter(f=>separate(f.trunk.o)&&objActive(f.trunk.o)&&(f.trunk.o===o||f.arms.some(a=>a.g.o===o)))
}
function forkLinkControl(o){
 return forkLinkList(o).map(f=>{
  const on=forkLinkOn(f),name=f.trunk.o===o?(f.end?'B':'A')+' ucu':'Ana yol';
  return '<div class="linkCard"><div class="spread"><b>Y ayrımı · '+name+'</b>'+badge(f.link?'Bağlı':'Açık')+'</div>'+
    btn('linkFork',on?'Refüj bağlantısını kaldır':'Refüjü adaya bağla',on?'split':'join','full'+(on?'':' shapeOpen'),'data-i="'+f.trunk.o.id+'" data-key="'+f.end+'"')+
    (on&&!f.link?tip('Yol ucundaki refüj açıklığı veya göbek bağlantıyı kesiyor.'):tip(on?'Refüj, iki kolun ve adanın şeklini izler.':'İki tek yönlü kolun arasına kadar uzat.'))+'</div>'
 }).join('')
}
function toggleForkMedian(f){
 if(!f||!objActive(f.trunk.o)||!separate(f.trunk.o))return;
 const o=f.trunk.o,next=!forkLinkOn(f);
 edit(()=>{(o.forkMed??=[false,false])[f.end]=next;if(tool==='medEdit'){medPick=null;medParent=o.id}});
 toast(next?(forks.some(y=>y.trunk.o.id===o.id&&y.end===f.end&&y.link)?'Refüj adaya bağlandı.':'Uçtaki açıklık veya göbek bağlantıyı kesiyor.'):'Ada ile refüj arasına boşluk bırakıldı.')
}
function medLinkHandle(f){
 const a=medSample(f.trunk,endS(f.trunk,f.end));
 const end=mix(f.tip.p,f.tip.q,.5);
 return mix(a.p,end,.48)
}
function medLinkHit(p){
 if(medMode!=='gap')return null;
 return forks.find(f=>separate(f.trunk.o)&&editableIsland(f.trunk)&&dist(p,medLinkHandle(f))<10/z)
}
function linkHandles(){
 if(medMode!=='gap')return '';
 return forks.filter(f=>separate(f.trunk.o)&&editableIsland(f.trunk)).map(f=>{
  const on=forkLinkOn(f),p=medLinkHandle(f);
  return local(p,0,1/z,circle([0,0],8.5,on?'#047864':'#fff',on?'#fff':'#007861',1.7)+path(on?'M-4 0H4':'M-4 0H4M0 -4V4',on?'#fff':'#007861',2,'stroke-linecap="round"'))
 }).join('')
}
function connectSplitters(){
 for(const f of forks){
  const g=f.trunk,e=f.end,lw=f.lw;
  if(!g.isle||!separate(g.o)||!forkLinkOn(f))continue;
  const terminal=endS(g,e),m=medSample(g,terminal);
  if(!g.isle.runs.some(a=>Math.abs(a[e]-terminal)<.001)||m.w<.01)continue;
  const [a,b]=f.arms;
  const rim=medRim(g,m.w),start=m.w/2+rim,nose=(f.tip.u+f.tip.v)/2;
  const limit=Math.min(...f.arms.map(x=>x.g.L*(forkEnd(x.g,1-x.e)?.inner? .5:1)));
  // If both arms enter one circle the far edge follows its circumference.
  let ring=null;
  if(!g.o.level)for(const o of visible)if(o.k==='circle'&&o.ring>0){
   const c=o.p[0],r=o.w/2;
   if(dist(m.p,c)<=r||dot(delta(c,m.p),f.A)<0)continue;
   if(f.arms.every(x=>dist(c,at(x.g,endS(x.g,1-x.e)))<r+x.g.o.lw*.58)){
    ring={c,r:r-o.w*.0175};break
   }
  }
  let len=Math.min(limit,ring?dist(m.p,ring.c)-ring.r+lw*1.4:nose+lw*.75);
  if(len<.001)continue;
  const root=mix(forkEdge(a,0,'body'),forkEdge(b,0,'body'),.5);
  const left=[],right=[],steps=clamp(Math.ceil(len/lw*20),32,128);
  // If there is no circle, blend the two kerbs into the respective
  // road markings instead of exposing two cut-off parallel white lines.
  const last=forkSection(f,len,'body');
  const transition=!ring&&last.gap>lw*.2;
  for(let i=0;i<=steps;i++){
   const x=len*i/steps,t=easeRoad(x/Math.max(nose,.01)),q=forkSection(f,x,'body');
   const axis=unit([q.du[0]+q.dv[0],q.du[1]+q.dv[1]]),n=unit(mix(f.N,normal(axis),t));
   const natural=mix(q.p,q.q,.5);
   const p=along(natural,delta(m.p,root),1-t);
   const room=Math.max(0,q.gap/2),soft=lw*.12;
   let extra=room+rim*.55-start;
   // A smooth maximum avoids an abrupt shoulder as the gap grows.
   const h=start+(extra<=-soft?0:extra>=soft?extra:(extra+soft)**2/(4*soft))*t;
   const buffer=Math.min(...f.arms.map(r=>dist(p,at(r.g,endS(r.g,r.e,Math.min(x,r.g.L))))));
   const half=i===0?start:Math.min(h,Math.max(start,buffer-lw*.21));
   for(const [side,list,arm,d] of [[-1,left,a,q.u],[1,right,b,q.v]]){
    let out=along(p,n,side*half),inside=along(p,n,side*(half-rim));
    if(transition){
     const blend=easeRoad((x-len)/Math.min(len*.45,lw*.85)+1),s=endS(arm.g,arm.e,d);
     const w=arm.g.o.line?Math.max(.08,arm.g.o.lw*.068)*.425:0;
     const v=forkEdge(arm,d,w?'marks':'body'),N=frame(arm.g,s).n;
     out=mix(out,along(v,N,-arm.inner*w),blend);
     inside=mix(inside,along(v,N,arm.inner*w),blend)
    }
    list.push({out,inside})
   }
   if(ring&&i>3&&[left,right].every(v=>dist(v.at(-1).out,ring.c)<ring.r-rim))break
  }
  // Continue a fraction into the stem, so anti-aliasing cannot expose a
  // line of asphalt between the two filled polygons.
  const inset=medSample(g,endS(g,e,Math.min(g.L*.03,lw*.11)));
  for(const [side,list] of [[-1,left],[1,right]]){
   list.unshift({out:along(inset.p,f.N,side*(inset.w*.5+medRim(g,inset.w))),inside:along(inset.p,f.N,side*inset.w*.5)})
  }
  function boundary(list,key,R){
   const pts=list.map(v=>v[key]);
   if(!ring)return {pts};
   for(let i=1;i<pts.length;i++){
    const p=pts[i-1],q=pts[i];
    if(dist(q,ring.c)>R)continue;
    let u=0,v=1;
    for(let j=0;j<15;j++){
     const t=(u+v)/2;
     if(dist(mix(p,q,t),ring.c)<R)v=t;else u=t
    }
    return {pts:[...pts.slice(0,i),mix(p,q,v)],clipped:true}
   }
   return {pts}
  }
  function section(key,R,col){
   const a=boundary(left,key,R),b=boundary(right,key,R);
   let pts=a.pts.slice();
   if(a.clipped&&b.clipped){
    const u=delta(pts.at(-1),ring.c),v=delta(b.pts.at(-1),ring.c);
    const start=Math.atan2(u[1],u[0]),sweep=Math.atan2(cross2(u,v),dot(u,v));
    for(let i=1;i<24;i++){const t=start+sweep*i/24;pts.push(along(ring.c,[Math.cos(t),Math.sin(t)],R))}
   }
   const polygon=pts.concat(b.pts.slice().reverse());
   const stripes=key==='out'?[a,b].map(b=>curbStripe(dpath(b.pts),rim*1.6,g.o.curb)).join(''):'';
   return fill(polygon,col)+stripes
  }
  const radius=ring?.r||0;
  f.link={shell:section('out',radius,light),skin:section('inside',radius+Math.max(rim*1.2,ring&&rim?ring.r*.056:0),medColor(g))};
  // Keep placement on the filled part, stopping at the roundabout rim.
  const spine=[],widths=[];
  for(let i=1;i<left.length;i++){
   const p=mix(left[i].inside,right[i].inside,.5);
   if(ring&&dist(p,ring.c)<radius+Math.max(rim*1.2,ring.r*.056))break;
   spine.push(p);widths.push(dist(left[i].inside,right[i].inside))
  }
  if(spine.length>1){
   const axis=f.link.axis=shape({k:'median',p:spine,s:false});
   f.link.widthAt=u=>widths[Math.round(u*(widths.length-1))]
  }
  (g.forkMeds??=[])[e]=true;
  f.art.marks=forkSeam(f,'marks');
  a.medCut=ring?a.g.L:transition?last.u:len;
  b.medCut=ring?b.g.L:transition?last.v:len
 }
}
function splitDemo(connected=true){
 const d=newDoc(720,660,'Göbek girişi · Y ayrımı');
 function add(k,p,opts){const o=item(k,p,{...clone(templates[k]),...opts});d.items.push(o);return o}
 const bg=(p,tone)=>add('grass',p,{tone,fill:'custom'});
 bg([[0,0],[720,0],[720,660],[0,660]],'#bad6ae');
 bg([[0,309],[185,297],[229,380],[215,660],[0,660]],'#e7dfcb');
 bg([[720,318],[510,296],[457,388],[454,660],[720,660]],'#dfdbc8');
 const mid=[360,342],opts={lw:47,outline:true,walk:0,level:0,arrows:true};
 const main=add('road',[[348,624],mid],{...opts,median:'concrete',mw:14,line:true,forkMed:[false,connected]});
 add('road',[mid,[286,173]],{...opts,dir:-1});
 add('road',[mid,[430,173]],{...opts,dir:1});
 add('road',[[0,30],[258,75]],{...opts,lw:32,line:false,arrows:false});
 add('road',[[453,78],[720,40]],{...opts,lw:32,line:false,arrows:false});
 add('circle',[[358,54]],{w:324,ring:89});
 add('bump',[[0,0]],{model:'striped',rid:main.id,span:'right',at:.702,autoDepth:true,ratio:94});
 return d
}
