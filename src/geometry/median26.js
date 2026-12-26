// A median is parameterized by the parent road's arclength. Its width and
// lateral control points belong to that road, while a cut may span a joint.
let medPick=null,medMode='gap',isles=[],medLength=0,medParent=0;
function readIslands(d,j){
 for(const [i,o] of d.items.entries()){
  if(o.k!=='median'&&o.k!=='road')continue;
  const q=j.items[i];
  if(o.k==='road'&&Array.isArray(q.forkMed))o.forkMed=[q.forkMed[0]===true,q.forkMed[1]===true];
  if(Array.isArray(q.medCuts))o.medCuts=q.medCuts.filter(Boolean).slice(0,2000).map(m=>({at:num(m.at,0,1,.5),len:num(m.len,.1,50000,10)}));
  if(Array.isArray(q.medNodes))o.medNodes=q.medNodes.filter(Boolean).slice(0,2000).map(m=>({at:num(m.at,0,1,.5),w:num(m.w,.1,5000,2),off:num(m.off,-5000,5000,0)}))
 }
}
function extendMed(o,atA,length,L){
 if(o.forkMed)o.forkMed[atA?0:1]=false;
 for(const m of [...o.medCuts||[],...o.medNodes||[]])m.at=clamp((m.at*L+(atA?length-L:0))/length,0,1)
}
function splitMed(o,l,r,s,L){
 if(o.forkMed){l.forkMed=[o.forkMed[0],false];r.forkMed=[false,o.forkMed[1]]}
 const g=geoms.get(o.id);
 const state=g?.isle&&o.medNodes?.length?medProfile(g,s):null;
 for(const k of ['medCuts','medNodes'])if(o[k]){
  l[k]=[];r[k]=[];
  for(let m of o[k]){
   let x=m.at*L;
   if(x>s)r[k].push({...m,at:(x-s)/(L-s)});else l[k].push({...m,at:x/s})
  }
 }
 if(state){
  const point={w:state.w,off:state.off-medBase(g,s).off};
  if(!l.medNodes.some(m=>m.at>.99999))l.medNodes.push({...point,at:1});
  if(!r.medNodes.some(m=>m.at<.00001))r.medNodes.push({...point,at:0})
 }
}
function medBase(g,s){
 return g.o.k==='median'?{w:g.o.w,off:0}:{w:baseMedSize(g,s),off:baseMedPos(g,s)}
}
function clampMed(g,s,w,off){
 if(g.o.k==='median')return {w:Math.max(.1,w),off};
 const limit=roadW(g,s)*.5-Math.min(g.o.lw*.26,roadW(g,s)*.17);
 w=clamp(w,0,Math.max(.001,2*limit));
 return {w,off:clamp(off,-limit+w*.5,limit-w*.5)}
}
function medProfile(g,s,join=true){
 let {w,off}=medBase(g,s);
 const a=g.isle;
 if(!a)return {w,off};
 if(a.knots.length){
  const k=a.knots;
  let i=0,j=k.length;
  while(i<j){let m=(i+j)>>1;if(k[m].s<s)i=m+1;else j=m}
  const left=k[Math.max(0,i-1)],right=k[Math.min(k.length-1,i)];
  const t=easeRoad((s-left.s)/Math.max(.00001,right.s-left.s));
  w+=left.dw*(1-t)+right.dw*t;off+=left.off*(1-t)+right.off*t
 }
 if(join)for(let end of [0,1]){
  const link=a.ends[end];if(!link)continue;
  let u=1-easeRoad(endS(g,end,s)/link.blend);
  w+=(link.w-w)*u;off+=(link.off-off)*u
 }
 return clampMed(g,s,w,off)
}
function medianSize(g,s){return medProfile(g,s).w}
function medianPos(g,s){return medProfile(g,s).off}
function medSample(g,s){
 s=clamp(s,0,g.L);
 const m=medProfile(g,s);
 let p=at(g,s,m.off);
 for(const end of [0,1]){
  const q=g.isle.ends[end];if(!q)continue;
  p=along(p,q.fix,1-easeRoad(endS(g,end,s)/q.blend))
 }
 return {s,p,...m}
}
function pairMedian(g,e,h,f){
 const a=medSample(g,endS(g,e)),b=medSample(h,endS(h,f));
 if(Math.min(a.w,b.w)<.015)return;
 const ca=g.o.medNodes?.some(m=>Math.abs(m.at-e)<.00001),cb=h.o.medNodes?.some(m=>Math.abs(m.at-f)<.00001);
 const weight=ca&&!cb?0:cb&&!ca?1:.5;
 const p=mix(a.p,b.p,weight);
 let w=a.w+(b.w-a.w)*weight;
 for(let [r,k] of [[g,e],[h,f]])w=Math.min(w,clampMed(r,endS(r,k),w,0).w);
 for(let [r,k,peer,other] of [[g,e,h,f],[h,f,g,e]]){
  const s=endS(r,k),u=frame(r,s),off=clampMed(r,s,w,dot(delta(p,u.p),u.n)/Math.max(.001,dot(u.n,u.n))).off;
  const blend=Math.max(.0001,Math.min(r.L*.38,Math.max(w*2,Math.abs(a.w-b.w)*2.3,dist(a.p,b.p)*2,(r.o.lw||w)*1.35)));
  r.isle.ends[k]={peer,other,w,off,fix:delta(p,at(r,s,off)),blend}
 }
}
function revealAsphalt(g,s,amount,dir){
 const passed=new Set();
 while(amount>.00001&&g){
  const k=dir>0?1:0,key=g.o.id+'/'+k;
  if(passed.has(key)){g.isle.hide.push([0,g.L]);break}
  passed.add(key);
  let q=clamp(s+amount*dir,0,g.L);
  g.isle.hide.push([Math.min(s,q),Math.max(s,q)]);
  amount-=Math.abs(q-s);
  const next=g.isle.ends[k];
  if(!next)break;
  g=next.peer;s=endS(g,next.other);dir=next.other?-1:1
 }
}
function prepareIslands(){
 isles=[];
 for(let g of geoms.values()){
  const o=g.o;
  if(o.filled)continue;
  if(o.k!=='median'&&!(o.k==='road'&&!o.dir&&(separate(o)||g.joins?.some(t=>t?.wide===g&&t.cross?.med))))continue;
  const a=g.isle={ends:[null,null],knots:[],hide:[],hints:[],steps:[],runs:[]};isles.push(g);
  if(o.medNodes?.length){
   for(const m of o.medNodes){
    const s=m.at*g.L;a.knots.push({s,dw:m.w-medBase(g,s).w,off:m.off})
   }
   a.knots.sort((a,b)=>a.s-b.s);
   if(a.knots[0].s>.00001)a.knots.unshift({s:0,dw:0,off:0});
   if(a.knots.at(-1).s<g.L-.00001)a.knots.push({s:g.L,dw:0,off:0})
  }
 }
 const pairs=[];
 function tryJoin(a,b,ea,eb){
  if(ea<0||eb<0||a===b)return;
  const align=-dot(endDir(a,ea),endDir(b,eb));
  if(align<-.32)return;
  pairs.push({a,b,ea,eb,align})
 }
 for(const {a,b,ea,eb,s,t} of roadLinks){
  // roadIntersections only emits a cross-level link for aligned end faces.
  // Keep the median continuous at portals. Never pair at a flyover crossing.
  if(a.o.level!==b.o.level){
   if(a.isle&&b.isle&&ea>=0&&eb>=0&&a.o.level*b.o.level===0)tryJoin(a,b,ea,eb);
   continue
  }
  if(a.isle)a.isle.hints.push({s,len:width(b.o)});
  if(b.isle)b.isle.hints.push({s:t,len:width(a.o)});
  if(a.isle&&b.isle)tryJoin(a,b,ea,eb)
 }
 const loose=isles.filter(g=>g.o.k==='median');
 const paired=new Map(loose.filter(m=>m.o.dual).map(m=>[m.o.dual,m]));
 for(const g of roads)if(g.o.dual)g.pairedMedian=paired.get(g.o.dual);
 for(let i=0;i<loose.length;i++)for(let j=0;j<i;j++){
  const a=loose[i],b=loose[j];
  for(let e of [0,1])for(let f of [0,1])if(dist(endPoint(a,e),endPoint(b,f))<.045&&((a.o.level||0)===(b.o.level||0)||a.o.dual&&b.o.dual&&!(a.o.level*b.o.level)&&dot(endDir(a,e),endDir(b,f))<-.4))tryJoin(a,b,e,f)
 }
 for(const {a,b,ea,eb} of pairs.sort((a,b)=>b.align-a.align)){
  if(!a.isle.ends[ea]&&!b.isle.ends[eb])pairMedian(a,ea,b,eb)
 }
 for(const g of isles){
  dividerOpenings(g);
  for(const m of g.o.medCuts||[])for(let d of [-1,1])revealAsphalt(g,m.at*g.L,m.len/2,d);
  if(!g.o.dir)for(const m of g.o.pockets||[])if(m.uturn&&m.side===-1){
   revealAsphalt(g,m.at*g.L,m.gap||g.o.lw*2.5,m.flow);
   revealAsphalt(g,m.at*g.L,g.o.lw*.12,-m.flow)
  }
  if(!g.o.level)for(const r of ringWays.values())clipRingMedian(g,r)
 }
 for(const g of isles){
  const a=g.isle;
  let steps=[0,g.L,...g.lens,...g.extra];
  for(let k of [0,1]){
   const t=a.ends[k];if(!t)continue;
   for(let i=0;i<=16;i++)steps.push(endS(g,k,t.blend*i/16))
  }
  for(let i=1;i<a.knots.length;i++){
   let x=a.knots[i-1].s,y=a.knots[i].s;
   for(let n=0;n<=20;n++)steps.push(x+(y-x)*n/20)
  }
  steps=steps.filter(s=>s>=0&&s<=g.L).sort((x,y)=>x-y).filter((s,i,l)=>!i||s>l[i-1]+1e-6);
  a.steps=steps.map(s=>medSample(g,s));
  if(g.o.k==='road'&&(a.knots.length||a.ends.some(Boolean))){
   g.extra=steps.slice(1,-1);g.all=null
  }
  let u=0;
  for(let [x,y] of a.hide.sort((a,b)=>a[0]-b[0])){
   if(y-x<1e-6)continue;
   if(x-u>.02)a.runs.push([u,x]);
   u=Math.max(u,y)
  }
  if(g.L-u>.02)a.runs.push([u,g.L])
 }
}
function medColor(g){
 const o=g.o;
 return medColors[o.k==='median'?o.kind:separate(o)?o.median:g.joins?.find(t=>t?.wide===g&&t.cross.med)?.narrow.o.median]||medColors.grass
}
const medRim=(g,w)=>g.o.curb==='none'?0:g.o.k==='median'?w*.08:Math.min(g.o.lw*.068,w*.21);
function renderMedianRun(g,lo,hi){
 // Inset a free end by its cap radius. Shared faces reach the actual joint.
 let fullA=lo<=.0001&&(g.isle.ends[0]||g.forkMeds?.[0]||g.o.k==='median'),fullB=hi>=g.L-.0001&&(g.isle.ends[1]||g.forkMeds?.[1]||g.o.k==='median');
 function trim(pos,sign,full){
  if(full)return pos;
  let x=pos;
  for(let pass=0;pass<4;pass++){
   let w=medSample(g,x).w;
   x=pos+sign*Math.min((hi-lo)*.47,w/2+medRim(g,w))
  }
  return x
 }
 let s=trim(lo,1,fullA),t=trim(hi,-1,fullB);
 if(t-s<.00001)return ['',''];
 const list=[medSample(g,s),...g.isle.steps.filter(a=>a.s>s+.0001&&a.s<t-.0001),medSample(g,t)];
 function ribbon(inner){
  let a=[],b=[],caps='';
  const c=inner?medColor(g):light;
  for(const [i,r] of list.entries()){
   const last=i===list.length-1;
   let prev=i?unit(delta(r.p,list[i-1].p)):null,next=last?null:unit(delta(list[i+1].p,r.p));
   let tangent=last?prev:i===0?next:unit([prev[0]+next[0],prev[1]+next[1]]);
   if(!hypot(...tangent))tangent=next||prev;
   const link=i===0&&fullA?g.isle.ends[0]:last&&fullB?g.isle.ends[1]:null;
   const portal=link&&(link.peer.o.level||0)!==(g.o.level||0);
   if(portal){
    const axis=unit(delta(endDir(g,last?1:0),endDir(link.peer,link.other)));
    tangent=last?axis:axis.map(x=>-x)
   }
   const n=normal(tangent);
   let outer=r.w/2+medRim(g,r.w);
   if(!fullA)outer=Math.min(outer,(hi-lo)*.49);
   if(!fullB)outer=Math.min(outer,(hi-lo)*.49);
   let radius=inner?Math.max(0,outer-Math.min(outer*.35,medRim(g,r.w))):outer;
   const u=radius/Math.max(.68,dot(tangent,next||prev));
   a.push(along(r.p,n,u));b.push(along(r.p,n,-u));
   if(!portal&&(i===0&&!((lo<.0001)&&g.forkMeds?.[0])||last&&!((hi>g.L-.0001)&&g.forkMeds?.[1]))&&radius>.0001)caps+=circle(r.p,radius,c)
  }
  const stripe=!inner&&['yellow','black'].includes(g.o.curb)?[a,b].map(edge=>curbStripe(dpath(edge),medRim(g,list[0].w)*1.6,g.o.curb)).join(''):'';
  return fill(a.concat(b.reverse()),c)+caps+stripe
 }
 return [ribbon(false),ribbon(true)]
}
function filledMedianArt(o){
 const d=roundedArea(o.p,o.radius),rim=o.curb==='none'?0:o.rim;
 return '<path d="'+d+'" fill="'+medColors[o.kind]+'" stroke="'+light+'" stroke-width="'+rim+'" stroke-linejoin="round"/>'+curbStripe(d,rim,o.curb)
}
function islandArt(level){
 let shell='',surface='';
 if(level==='loose'&&canSee('island'))for(const o of visible)if(o.filled)surface+=filledMedianArt(o);
 for(const g of isles){
  if(g.o.k==='median'?level!==(g.o.dual?g.o.level||0:'loose')||!canSee('island'):level!==g.o.level||!canSee('ways'))continue;
  for(const [s,t] of g.isle.runs){
   const a=renderMedianRun(g,s,t);shell+=a[0];surface+=a[1]
  }
 }
 if(canSee('ways'))for(const f of forks)if(f.link&&f.trunk.o.level===level){shell+=f.link.shell;surface+=f.link.skin}
 return shell+surface
}
function medProject(g,p){
 let best=null;const list=g.isle.steps;
 for(let i=1;i<list.length;i++){
  const a=list[i-1],b=list[i],d=delta(b.p,a.p),len=dot(d,d);
  if(len<1e-10)continue;
  const t=clamp(dot(delta(p,a.p),d)/len,0,1),q=along(a.p,d,t),distance=dist(p,q);
  if(!best||distance<best.dist)best={s:a.s+(b.s-a.s)*t,dist:distance,p:q,g}
 }
 return best
}
function editableIsland(g){return g?.isle&&objActive(g.o)}
function medField(mode=medMode){return mode==='gap'?'medCuts':'medNodes'}
function medActive(ref=medPick){
 if(!ref)return null;
 const g=geoms.get(ref.id),m=g?.o[medField(ref.mode)]?.[ref.i];
 return editableIsland(g)&&m?{g,m,s:g.L*m.at}:null
}
function medDistancePoint(g,s,dx){
 let n=0;
 while(n++<=isles.length+1){
  let x=s+dx;
  if(x>=0&&x<=g.L)return {g,s:x,p:medSample(g,x).p};
  let end=x>g.L?1:0,t=g.isle.ends[end];
  if(!t){let y=endS(g,end);return {g,s:y,p:medSample(g,y).p}}
  dx=Math.abs(x-endS(g,end))*(t.other?-1:1);g=t.peer;s=endS(g,t.other)
 }
 return {g,s,p:medSample(g,s).p}
}
function medNear(p,snap=true){
 let winner=null;
 for(const g of isles){
  if(!editableIsland(g))continue;
  const q=medProject(g,p);if(!q||q.dist>medSample(g,q.s).w/2+13/z)continue;
  let score=q.dist-(g.o.id===medParent?3/z:0);
  if(winner&&score>winner.score)continue;
  let s=q.s,arm=0;
  if(snap&&medMode==='gap'){
   let best=10/z;
   for(const t of g.isle.hints){
    let d=Math.abs(t.s-q.s);
    if(d<best){s=t.s;best=d;arm=t.len}
   }
  }
  winner={g,s,p:medSample(g,s).p,score,arm}
 }
 return winner
}
function medGripPositions(){
 const a=medActive();if(!a)return [];
 const {g,s,m}=a;
 if(medMode==='gap')return [-1,1].map(sign=>({...medDistancePoint(g,s,m.len*.5*sign),sign}));
 const q=medSample(g,s);
 return [{p:along(q.p,unit(frame(g,s).n),q.w*.5+10/z),sign:1}]
}
function medGrip(p){
 const a=medActive();
 if(a){
  const center=medSample(a.g,a.s).p,dc=dist(center,p);
  for(const h of medGripPositions())if(dist(h.p,p)<Math.min(dc,8/z))return {ref:medPick,kind:'size',h};
  if(dc<7/z)return {ref:medPick,kind:'move'};
 }
 let best=9/z,r=null;
 for(const g of isles)if(editableIsland(g))for(const [i,m] of (g.o[medField()]||[]).entries()){
  const d=dist(p,medSample(g,m.at*g.L).p);
  if(d<=best){best=d;r={ref:{id:g.o.id,i,mode:medMode},kind:'move'}}
 }
 return r
}
function beginMed(id){
 medParent=id||0;medPick=null;medMode='gap';medLength=0;
 if(sel()?.k==='median'&&!canSee('island'))doc.layers.island.vis=true;
 render()
}
function medHint(){
 return medMode==='gap'?'Refüje tıkla. Turuncu nokta açıklığı taşır, beyaz uçlar boyunu ayarlar. Sağ tıkla kapat.'+(forks.some(f=>separate(f.trunk.o))?' Y ayrımında + ile adaya bağla, − ile ayır.':''):'Nokta eklemek için refüje tıkla. Noktayı taşı, mavi tutamaçla eni ayarla.'
}
function medOverlay(){
 let s='',dots='',a=medActive();
 for(const g of isles){
  if(!editableIsland(g))continue;
  const q=g.isle;
  s+=line(q.steps.map(t=>t.p),'#007a5a',1.5/z,'opacity=".73" stroke-dasharray="'+4/z+' '+4/z+'"');
  if(medMode==='gap')for(const h of q.hints)s+=dotHandle(medSample(g,h.s).p,false,'#007d63',4.6);
  if(medMode==='node')for(const e of [0,1])s+=dotHandle(medSample(g,endS(g,e)).p,false,'#007d63',4.5);
  for(const [i,m] of (g.o[medField()]||[]).entries()){
   const selected=a?.m===m,p=medSample(g,m.at*g.L).p;
   dots+=dotHandle(p,true,selected?'#e6760d':'#047865',selected?6.4:5)
  }
 }
 if(a){
  const q=medSample(a.g,a.s),handles=medGripPositions();
  for(const h of handles){
   s+=line([q.p,h.p],medMode==='node'?'#1978bf':'#e87709',1.7/z);
   s+=dotHandle(h.p,medMode==='node',medMode==='node'?'#1978bf':'#d86a09',5.6)
  }
  s+=local(q.p,0,1/z,artKit.rect(-39,-30,78,18,'#9b500f',5,'#fff',1)+textAt([0,-21],valLen(medMode==='gap'?a.m.len:q.w),'#fff',11,0,'middle','none'))
 }
 if(cursor&&!drag&&!medGrip(cursor)){
  const q=medNear(cursor);if(q)s+=dotHandle(q.p,true,'#e87709',5.5)
 }
 return s+dots+linkHandles()
}
function medOpen(o){
 return btn('medOpen','Refüjü düzenle','medEdit','full','data-i="'+o.id+'"')
}
function medPanel(){
 const a=medActive(),isGap=medMode==='gap',parent=geoms.get(medParent);
 let x=sect(heading('Refüj düzenle')+'<div class="segments">'+[['gap','Açıklık'],['node','Geometri']].map(([k,n])=>btn('medMode',n,'',k===medMode?'on':'','data-key="'+k+'"')).join('')+'</div>'+tip(medHint()));
 if(editableIsland(parent)&&forkLinkList(parent.o).length)x+=sect(forkLinkControl(parent.o));
 if(!isles.some(editableIsland)){
  x+=sect(note('Önce çift yönlü bir yola orta refüj ekle veya ayrı bir refüj çiz. Kilitli katmanları düzenlemek için kilidi aç.')+btn('medDraw','Refüj çiz','median','full'))
 }else if(a){
  const {m,g,s}=a;
  x+=sect(heading(isGap?'Refüj açıklığı':'Kontrol noktası',badge(valLen(s)))+
   (isGap?number('med.len','Açıklık uzunluğu',m.len,.1,50000,.1):number('med.w','Refüj genişliği',m.w,.1,5000,.1)+number('med.off','Merkezden kaydır',m.off,-5000,5000,.1)+tip('A → B yönünde eksi değer sola, artı değer sağa kaydırır.'))+
   number('med.at','Parçanın A ucundan',round(m.at*100,3),0,100,.1,'%')+
   btn('medDelete',isGap?'Açıklığı kapat':'Noktayı kaldır','trash','danger full'))
 }else if(isGap){
  x+=sect(tip('Beyaz noktalar birleşimleri gösterir. Y ayrımında + ile refüjü bağla, − ile bağlantıyı kaldır.')+number('med.length','Yeni açıklık uzunluğu',medLength,0,50000,.1)+tip('0 seçersen boyu yol genişliğine göre hesaplanır.'))
 }else x+=sect(tip('Refüjde birden fazla nokta ekleyebilirsin. Aralarındaki genişlik ve yön yumuşak geçişle değişir.'))
 if(editableIsland(parent)){
  const list=parent.o[medField()]||[];
  if(list.length)x+=sect(cap('Bu parçadakiler')+list.map((m,i)=>btn('medSelect',(i+1)+'. '+(isGap?'Açıklık':'Nokta')+' · '+valLen(m.at*parent.L),'',m===a?.m?'full on':'full','data-i="'+i+'"')).join(''))
 }
 return x+sect(btn('finish','Bitir','check','primary full'))
}
function medUpdate(key,val){
 if(!key.startsWith('med.'))return false;
 const a=medActive(),k=key.slice(4);
 if(k==='length')medLength=+val;
 else if(a)edit(()=>{
  a.m[k]=k==='at'?+val/100:+val;
  if(medMode==='node')limitNode(a.g,a.m)
 });
 return true
}
function medAct(a,k,i){
 if(a==='linkFork'){toggleForkMedian(forks.find(f=>f.trunk.o.id===i&&f.end===+k));return true}
 if(a==='medOpen'){setTool('medEdit',i);return true}
 if(a==='medDraw'){setTool('median');return true}
 if(a==='medMode'){medMode=k;medPick=null;cursor=null;inspector();preview();return true}
 if(a==='medDelete'){medDelete();return true}
 if(a==='medSelect'){medPick={id:medParent,mode:medMode,i};inspector(true);preview();return true}
 return false
}
function medDelete(){
 const a=medActive();if(!a)return;
 edit(()=>{a.g.o[medField()].splice(medPick.i,1);medPick=null;cursor=null},false)
}
function medPlace(p,remove=false){
 const hit=medGrip(p);
 if(hit){
  medPick=hit.ref;medParent=medPick.id;if(remove)medDelete();else{inspector();preview()}return
 }
 const q=medNear(p);
 if(!q){if(!remove)toast('Refüjün üzerine veya kesikli çizgiye tıkla.');return}
 const {g,s,arm}=q;
 const old=g.o[medField()]||[],i=old.findIndex(m=>Math.abs(m.at*g.L-s)<=(medMode==='gap'?m.len*.5:.02));
 medParent=g.o.id;
 if(i>=0){
  medPick={id:medParent,mode:medMode,i};
  if(remove)medDelete();else{inspector();preview()}return
 }
 if(remove)return;
 const length=medLength||arm||Math.max(g.o.lw*2||0,medSample(g,s).w*2.65);
 let a=medSample(g,s),base=medBase(g,s);
 const m=medMode==='gap'?{at:s/g.L,len:round(clamp(length,.1,50000))}:{at:s/g.L,w:Math.max(.1,round(a.w,3)),off:round(a.off-base.off,3)};
 historyPush();const list=g.o[medField()]??=[];list.push(m);
 medPick={id:g.o.id,mode:medMode,i:list.length-1};cursor=null;changed();redraw()
}
function medDown(e,p){
 const link=medLinkHit(p);if(link){toggleForkMedian(link);return true}
 const h=medGrip(p);if(!h)return false;
 medParent=h.ref.id;medPick=h.ref;inspector();preview();
 startDrag(e,p,'medGrip');drag.med=h;drag.medStart=clone(medActive().m);return true
}
function limitNode(g,m){
 const s=g.L*m.at,base=medBase(g,s),v=clampMed(g,s,m.w,base.off+m.off);
 m.w=round(Math.max(.1,v.w),4);m.off=round(v.off-base.off,4)
}
function medDrag(d,p){
 const a=medActive();if(!a)return;
 if(!d.changed){d.before=snapshot();d.changed=true}
 const {g,s,m}=a;
 if(d.med.kind==='move'){
  if(medMode==='gap'){
   const r=medNear(p,false);
   if(r&&r.g!==g&&g.isle.ends.some(t=>t?.peer===r.g)){
    g.o.medCuts.splice(medPick.i,1);m.at=r.s/r.g.L;
    const list=r.g.o.medCuts??=[];list.push(m);medPick={id:r.g.o.id,i:list.length-1,mode:'gap'};medParent=r.g.o.id
   }else m.at=medProject(g,p).s/g.L
  }else{
   const q=transitionProject(g,p);
   m.at=q.s/g.L;m.off=q.off-medBase(g,q.s).off;limitNode(g,m)
  }
 }else if(medMode==='gap'){
  let h=d.med.h;
  const target=geoms.get(h.g.o.id),q=medProject(target,p);
  const start=d.medStart.len;
  let dir=h.sign;
  if(target!==g){const next=g.isle.ends[h.sign===1?1:0];if(next)dir=next.other?-1:1}
  m.len=round(clamp(start+2*(q.s-h.s)*dir,.1,50000),3)
 }else{
  const n=unit(frame(g,s).n);
  m.w=clamp(d.medStart.w+2*dot(delta(p,d.start),n),.1,5000);limitNode(g,m)
 }
 editFeedback(d)
}
