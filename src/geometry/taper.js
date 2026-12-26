// Width transitions live on a pair of road ends. The original vertices remain
// editable and removing the transition restores both centerlines.
let taperSet=[],taperPick=null;
const easeRoad=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const endPoint=(g,end)=>end?g.samples.at(-1):g.samples[0];
const endDir=(g,end)=>unit(end?delta(g.samples.at(-1),g.samples.at(-2)):delta(g.samples[0],g.samples[1]));
const endS=(g,end,d=0)=>end?g.L-d:d;
const taperKey=t=>[t.a,t.ea,t.b,t.eb].join('/');
const taperMatch=(t,u)=>t&&u&&((t.a===u.a&&t.b===u.b&&t.ea===u.ea&&t.eb===u.eb)||(t.a===u.b&&t.b===u.a&&t.ea===u.eb&&t.eb===u.ea));
const taperSelected=()=>taperSet.find(t=>taperMatch(t,taperPick));
const taperCount=o=>lanes(o,1)+lanes(o,-1);
function connectedEnd(g,e){
 const p=endPoint(g,e);
 return roads.some(h=>h!==g&&h.o.level===g.o.level&&project(h,p).dist<=width(h.o)*.56+.02)||
  visible.some(o=>o.k==='circle'&&g.o.level===0&&dist(o.p[0],p)<=o.w*.56)
}
function prepareTapers(){
 taperSet=[];
 let asphalt=roads.filter(g=>g.o.k==='road'&&g.L>.05);
 prepareForks(asphalt);
 for(let i=1;i<asphalt.length;i++)for(let j=0;j<i;j++){
  let a=asphalt[i],b=asphalt[j];
  if(a.o.level!==b.o.level)continue;
  if(width(a.o)<width(b.o))[a,b]=[b,a];
  const W=width(a.o),w=width(b.o),diff=W-w;
  if(diff<.01)continue;
  const reach=diff*.5+Math.min(a.o.lw,b.o.lw)*.65+.1;
  if(a.xmax+reach<b.xmin||b.xmax+reach<a.xmin||a.ymax+reach<b.ymin||b.ymax+reach<a.ymin)continue;
  for(let ea of [0,1])for(let eb of [0,1]){
   if(forkEnd(a,ea)||forkEnd(b,eb))continue;
   const p=endPoint(a,ea),q=endPoint(b,eb),gap=dist(p,q);
   if(gap>reach)continue;
   const A=endDir(a,ea),B=endDir(b,eb).map(x=>-x),align=dot(A,B);
   if(align<.10)continue;
   const D=unit([A[0]+B[0],A[1]+B[1]]),N=normal(D);
   const step=Math.abs(dot(delta(p,q),D));
   if(step>Math.max(a.o.lw,b.o.lw)*.92+.15)continue;
   const t={a:a.o.id,b:b.o.id,ea,eb,wide:a,narrow:b,p,q,A,B,D,N,diff,align,gap};
   resolveMerge(t);
   taperSet.push(t)
  }
 }
 // At forks prefer the most natural continuation, and never attach two
 // transitions to the same end of a road.
 taperSet.sort((x,y)=>Number(!!y.rec)-Number(!!x.rec)||(x.gap-y.gap)+y.align-x.align);
 const occupied=new Set();
 taperSet=taperSet.filter(t=>{
  let a=t.a+'-'+t.ea,b=t.b+'-'+t.eb;
  if(occupied.has(a)||occupied.has(b))return false;
  occupied.add(a);occupied.add(b);return true
 });
 for(let t of taperSet)if(t.rec){
  let a=t.wide,b=t.narrow;
  t.sign=t.ea?1:-1;t.follow=t.eb?-1:1;
  t.shift=-t.rec.side*t.diff/2;
  t.len=Math.min(t.rec.len,forkEnd(a,1-t.ea)?a.L*.68:a.L);
  (a.joins??=[])[t.ea]=t;(b.joins??=[])[t.eb]=t;
 }
 for(let g of asphalt)if(g.joins){
  const [x,y]=g.joins;
  if(x&&y&&x.wide===g&&y.wide===g&&x.len+y.len>g.L){
   let f=g.L/(x.len+y.len);x.len*=f;y.len*=f
  }else if(x&&y&&(x.wide===g||y.wide===g)){
   let t=x.wide===g?x:y;t.len=Math.min(t.len,g.L*.72)
  }
 }
 for(let t of taperSet)if(t.rec){
  const {wide:a,narrow:b,ea,eb,A,B,N,shift}=t;
  t.roundLen=Math.min(a.L*.44,b.L*.44,Math.max(width(a.o),t.diff*2,2*a.o.lw),t.len);
  t.bend=delta(B,A);
  t.joint=along(t.p,t.bend,t.roundLen/4);
  t.pos=along(t.joint,N,shift);
  // Match the narrow road even when its endpoint was already offset by a lane.
  const adjust=delta(t.p,t.q);
  t.displace=shift+dot(adjust,N);
  t.long=dot(adjust,t.D);
  t.blend=b.joins[1-eb]?.wide===b?Math.max(.001,b.L-b.joins[1-eb].len):b.L;
  t.keep=!t.rec.auto&&!b.joins[1-eb]&&!forkEnd(b,1-eb)&&!connectedEnd(b,1-eb);
  t.edgeCode=t.rec.side*t.sign;
  t.cross=taperProfiles(t);
  for(let [g,e,len] of [[a,ea,t.len],[b,eb,t.blend]]){
   for(let i=0;i<=32;i++)g.extra.push(endS(g,e,len*i/32));
   if(t.align<.999999||t.gap>.0001)for(let i=0;i<=16;i++)g.extra.push(endS(g,e,t.roundLen*i/16))
  }
 }
 sizeForks();
 for(let g of asphalt)if(g.joins||g.forkArms){
  g.extra=[...new Set(g.extra.map(x=>round(x,7)))];
  g.drawFrames=pathFrames(g);
  g.drawLine=g.drawFrames.map(f=>f.p);
  for(const [x,y] of g.drawLine){
   g.xmin=Math.min(g.xmin,x);g.xmax=Math.max(g.xmax,x);
   g.ymin=Math.min(g.ymin,y);g.ymax=Math.max(g.ymax,y)
  }
 }
}
function taperFrame(g,p,n,s){
 let shift=0;
 for(let end of [0,1]){
  let t=g.joins[end];if(!t)continue;
  let d=endS(g,end,s),wide=t.wide===g,sign=wide?t.sign:t.follow;
  if(d<t.roundLen){
   const u=d/t.roundLen,v=1-easeRoad(u);
   p=along(p,t.bend,t.roundLen*.25*(1-u)*(1-u));
   if(!wide)p=along(p,t.D,t.long*v);
   n=mix(n,t.N.map(x=>x*sign),v);
   if(d<.000001)n=t.N.map(x=>x*sign)
  }
  shift+=sign*(wide?t.shift*easeRoad(1-d/t.len):t.displace*(t.keep?1:easeRoad(1-d/t.blend)))
 }
 return {p:along(p,unit(n),shift),n,s}
}
function narrowing(g,s){
 if(g.joins)for(let i of [0,1]){
  const t=g.joins[i];
  if(t&&t.wide===g&&endS(g,i,s)<t.len)return t
 }
 return null
}
const narrowProgress=(g,t,s)=>easeRoad(1-endS(g,t.ea,s)/t.len);
function roadW(g,s){
 const a=forkAt(g,s);if(a)return forkMix(a,s,a.w,width(g.o));
 let t=narrowing(g,s);
 return width(g.o)-(t?t.diff*narrowProgress(g,t,s):0)
}
function rimAt(g,s,k,d=0){
 const o=g.o,t=narrowing(g,s);
 const size=(a,h)=>k==='margin'?roadMargin(a):k==='walk'?walkWidth(a,h):a[k];
 const arm=forkAt(g,s);
 if(arm){
  const m=arm.fork,side=arm.sign*d*(m.end?1:-1);
  return forkMix(arm,s,size(m.trunk.o,side),size(o,d))
 }
 const v=size(o,d);
 return v+(t?(size(t.narrow.o,d*t.sign*t.follow)-v)*narrowProgress(g,t,s):0)
}
function followsTaper(g,s,h,u){
 return g.joins?.some((t,e)=>t&&endS(g,e,s)<.06&&h.joins?.some((x,j)=>x===t&&endS(h,j,u)<.06))
}
function taperProfiles(t){
 let o=t.wide.o,m=t.narrow.o,K=t.sign*t.follow;
 // Cross sections are stored in A → B order, independent of traffic direction.
 const profile={};
 const med=separate(m),mf=lanes(m,K),mb=lanes(m,-K);
 const both=!o.dir&&!m.dir,mid=both?K*centerOf(m):0;
 const count=taperCount(m);
 for(let d of [-1,1]){
  const n=lanes(o,d);if(!n)continue;
  const target=both?(d>0?mf:mb):o.dir?count:Math.max(0,Math.min(n,Math.round(n*count/taperCount(o))));
  const first=o.dir?-d*width(o)/2:centerOf(o)+d*separate(o)/2;
  const next=both?mid+d*med/2:o.dir?-d*width(m)/2:0;
  const cut=t.edgeCode===-d?Math.max(0,n-target):0;
  const edge=[],drop=[],middle=t.rec.side===0&&o.dir&&n%2===1&&n-target===1;
  for(let i=0;i<=n;i++){
   let j=middle?i-(i>n/2?1:0):clamp(i-cut,0,target);
   let dest=both||o.dir?next+d*(target>0?j*(both?m.lw:width(m)/target):0):d*width(m)/2*i/n;
   edge.push([first+d*o.lw*i,dest]);
   drop.push(i>0&&i<n&&(j===0||j===target))
  }
  profile[d]={edge,drop}
 }
 profile.mid=mid;profile.med=both?med:0;
 return profile
}
function laneEdge(g,d,i,s){
 const y=basicLaneEdge(g,d,i,s);
 if(!g.isle||!separate(g.o))return y;
 const n=lanes(g.o,d);
 if(!n||i>=n)return y;
 const shift=medianPos(g,s)-baseMedPos(g,s)+d*(medianSize(g,s)-baseMedSize(g,s))*.5;
 return y+shift*(1-i/n)
}
function basicLaneEdge(g,d,i,s){
 if(forkAt(g,s))return d*roadW(g,s)*(i/lanes(g.o,d)-.5);
 const t=narrowing(g,s);
 if(!t)return laneOrigin(g,d,s)+d*g.o.lw*i;
 let [a,b]=t.cross[d].edge[i],q=narrowProgress(g,t,s);
 return a+(b-a)*q+(g.o.dir?0:d*pocketSum(g,d,s,true))
}
function laneDivider(g,d,i,s){
 const t=narrowing(g,s);
 if(t&&!t.edgeCode&&g.o.dir&&t.cross[d].drop[i])return d*roadW(g,s)*(i/lanes(g.o,d)-.5);
 return laneEdge(g,d,i,s)
}
function laneMid(g,d,i,s){
 const mid=(laneEdge(g,d,i,s)+laneEdge(g,d,i+1,s))/2;
 if(!g.profiles)return mid;
 const n=lanes(g.o,d),a=i===0&&g.o.dir?Math.min(0,edgeShift(g,-d,s)):0,b=i===n-1?Math.min(0,edgeShift(g,d,s)):0;
 return mid+(b-a)*d*.5
}
function baseMedPos(g,s){
 const t=narrowing(g,s),m=centerOf(g.o);
 return t?m+(t.cross.mid-m)*narrowProgress(g,t,s):m
}
function baseMedSize(g,s){
 const t=narrowing(g,s),m=separate(g.o);
 return t?m+(t.cross.med-m)*narrowProgress(g,t,s):m
}
// Stop paint before a lane vanishes. Adjacent lanes keep their markings.
function paintRange(g,start,end,d=0,index=0,auto=false){
 if(g.joins)for(let t of g.joins){
  if(!t||t.wide!==g)continue;
  const endStripe=d?t.cross[d]?.drop[index]:t.narrow.o.dir!==0||separate(t.narrow.o)>0;
  if(auto||endStripe){
   const span=t.len*(auto?1:t.rec.side===0?.77:.45);
   if(t.ea)end=Math.min(end,g.L-span);else start=Math.max(start,span)
  }
 }
 return [start,end]
}
function transitionProject(g,p){
 if(!g?.drawFrames)return project(g,p);
 let best={dist:Infinity},f=g.drawFrames;
 for(let i=1;i<f.length;i++){
  let a=f[i-1],b=f[i],v=delta(b.p,a.p),l=dot(v,v);if(l<1e-14)continue;
  let u=clamp(dot(delta(p,a.p),v)/l,0,1),q=mix(a.p,b.p,u),d=dist(p,q);
  if(d<best.dist)best={dist:d,p:q,s:a.s+(b.s-a.s)*u,off:cross2(v,delta(p,a.p))/Math.sqrt(l),angle:ang(a.p,b.p),owner:g.segments[indexAt(g,(a.s+b.s)/2)].owner}
 }
 return best
}

// Paint across a shared cross-section in one fill. This avoids rasterizers
// showing a one-pixel hairline where two antialiased edges touch.
function taperSeam(t,part){
 const {wide:a,narrow:b,ea,eb,sign,follow}=t,h=Math.min(b.o.lw*.15,t.len*.07,t.roundLen*.12);
 const steps=[[a,ea,sign,h],[a,ea,sign,0],[b,eb,follow,h]];
 function stripAcross(lo,hi,col){
  const points=k=>steps.map(([g,e,d,x])=>{let s=endS(g,e,x);return at(g,s,k(g,s,d)*d)});
  return fill([...points(lo),...points(hi).reverse()],col)
 }
 const W=(g,s)=>roadW(g,s)/2,walk=(g,s)=>rimAt(g,s,'walk'),bike=(g,s)=>rimAt(g,s,'bike');
 if(part==='body')return stripAcross((g,s)=>outer(g,-1,s),(g,s)=>outer(g,1,s),pavement);
 let z='';
 if(part==='bottom'){
  for(let side of [-1,1]){
   const x=(g,s)=>outer(g,side,s),y=(g,s)=>x(g,s)+side*bike(g,s),p=(g,s)=>y(g,s)+side*rimAt(g,s,'walk',side*(g===b?sign*follow:1));
   z+=stripAcross(p,(g,s)=>p(g,s)+side*rimAt(g,s,'margin'),light);
   if(b.o.walk)z+=stripAcross(y,p,'#c8c6be');
   if(b.o.bike)z+=stripAcross(x,y,'#48a694')
  }
 }
 return z
}
let taperPlan=null;
function taperDefaults(t){
 const len=Math.max(t.wide.o.lw*5,t.diff*3.2);
 return {a:t.a,b:t.b,ea:t.ea,eb:t.eb,side:0,len:Math.max(.1,round(Math.min(t.wide.L*.83,len),2))}
}
function taperNames(t){
 const vertical=Math.abs(t.D[1])>Math.abs(t.D[0]),sgn=Math.sign(t.N[vertical?0:1]);
 return [[-sgn,vertical?'Soldan':'Üstten'],[0,'İki kenar'],[sgn,vertical?'Sağdan':'Alttan']]
}
function taperIcon(t,side){
 const vertical=Math.abs(t.A[1])>Math.abs(t.A[0]);
 let a=vertical?(t.A[1]>0?90:-90):(t.A[0]>0?0:180);
 let d1=side===1?-14:side===0?-7:0,d2=side===-1?14:side===0?7:0;
 const edge=(y,h)=>'M-25 '+y+'H-16C-1 '+y+' -3 '+h+' 13 '+h+'H25';
 const fillPath=edge(-14,d1)+'V'+d2+'H13C-3 '+d2+' -1 14 -16 14H-25Z';
 return '<svg viewBox="-31 -30 62 60" aria-hidden="true"><g transform="rotate('+a+')"><path fill="#495d6a" d="'+fillPath+'"/>'+path("M-25 0H-8",'#fff',1.4,'stroke-dasharray="4 3"')+path(edge(-14,d1),side!==1?'#15ab83':'#495d6a',2.2)+path(edge(14,d2),side!==-1?'#15ab83':'#495d6a',2.2)+'</g></svg>'
}
function taperCaption(t){
 const a=taperCount(t.wide.o),b=taperCount(t.narrow.o);
 return a!==b?a+' → '+b+' şerit':fnum(width(t.wide.o))+' → '+fnum(width(t.narrow.o))+' px'
}
function taperButtons(o){
 const list=taperSet.filter(t=>t.a===o.id||t.b===o.id);
 if(!list.length)return '';
 return '<div class="joinlink"><div class="spread"><b>'+icon('taper')+'Şerit geçişi</b><small>'+list.length+' bağlantı</small></div>'+list.map(t=>{
  const e=t.a===o.id?t.ea:t.eb;
  return btn('taperOpen',(e?'B':'A')+' ucu · '+taperCaption(t)+(t.rec?' · '+valLen(t.len):''),t.rec?'sliders':'plus','full mini'+(t.rec?' on':''),'data-key="'+taperKey(t)+'"')
 }).join('')+'</div>'
}
function taperPanel(){
 const t=taperSelected();
 if(taperPlan&&geoms.has(taperPlan.id)){
  const g=geoms.get(taperPlan.id),o=g.o,u=taperPlan,n=taperCount(o);
  let s=heading('Şerit daralt',badge(n+' → '+(n-1)+' şerit'))+tip('Seçtiğin noktada geçiş bitecek. Tek şerit eksilecek ve iki bölüm ayrı ayrı düzenlenebilecek.')+
   seg('tapEnd','Dar kalacak bölüm',u.end,[[0,'A tarafı'],[1,'B tarafı']]);
  if(!o.dir&&n===2)s+=seg('tapFlow','Tek şeritte trafik yönü',u.flow,[[1,'A → B'],[-1,'B → A']]);
  else if(!o.dir&&o.f>1&&o.b>1)s+=seg('tapFlow','Şeridi azalacak yön',u.flow,[[1,'A → B'],[-1,'B → A']]);
  return sect(s+btn('taperSplit','Böl ve daralt','taper','full primary')+btn('taperReset','Vazgeç','','full'))
 }
 if(!t||!t.rec){
  const n=taperSet.filter(t=>t.rec).length;
  return sect(heading('Şerit geçişi',badge(n+' etkin'))+
   tip('Aralarında bir şerit fark olan iki yolu uç uca bağla. Dar yolun konumu hangi kenarın daralacağını belirler.')+
   tip('Geçiş uzunluğunu ayarlamak için yeşil noktaya tıkla. Beyaz noktalarda geçişi elle ekleyebilirsin.'))+
   sect(heading('Tek parça yol')+tip('En az iki şeritli bir yola tıkla. Daralmanın biteceği yeri ve dar kalacak bölümü seç.'))+sect(btn('cancel','Bitir','check','primary full'))
 }
 const capLen=Math.max(.1,Math.floor(t.wide.L*10)/10);
 let s=heading('Şerit geçişi',badge(taperCaption(t)));
 if(t.rec.auto){
  const info=mergeLocation(t);
  s+='<div class="mergeInfo">'+taperIcon(t,t.rec.side)+'<div><small>Otomatik</small><b>'+info.title+'</b><span>'+info.moving+' daralır.</span></div></div>';
  s+=tip('Dar yolun ucunu taşımak için yeşil noktayı enine sürükle veya beyaz noktalardan birine tıkla.')
 }else{
  s+='<div class="field"><span class="lab">Daralan kenar</span><div class="tapgrid">'+taperNames(t).map(([side,title])=>'<button data-act="tapSide" data-v="'+side+'" aria-pressed="'+(side===t.rec.side)+'" class="'+(side===t.rec.side?'on':'')+'">'+taperIcon(t,side)+title+'</button>').join('')+'</div></div>';
  if(t.eligible)s+=tip('Bu geçiş eski projede elle ayarlanmış. Otomatiğe dönersen daralan kenarı yolun konumu belirler.')
 }
 s+=number('taperLen','Geçiş uzunluğu',round(t.rec.len,2),.1,50000,.1)+
  '<input id="taperSlide" type="range" aria-label="Geçiş uzunluğunu ayarla" min="0.1" max="'+capLen+'" step="0.1" value="'+Math.min(capLen,t.rec.len)+'">'+
  '<div class="spread"><small>Uygulanan uzunluk</small><b id="taperMeasure">'+valLen(t.len)+'</b></div>'+
  (t.rec.len>t.len+.01?tip('Geçiş, kullanılabilir yol uzunluğuyla sınırlandı.'):'')+
  tip('Turuncu noktayı sürükleyerek daralmanın başladığı yeri değiştir.');
 if(t.saved)s+=btn('tapDefault',t.eligible&&!t.rec.auto?'Otomatiğe dön':'Varsayılan uzunluğa dön','undo','full');
 return sect(s)+sect(btn('tapDelete','Geçişi kaldır','trash','danger full')+btn('cancel','Bitir','check','full primary'))
}
function chooseTaper(t,remove=false){
 if(!t||tool!=='taper'||locked('ways'))return;
 taperPlan=null;tab='properties';
 if(remove){
  taperPick=null;
  if(t.rec)edit(()=>setMergeRecord(t,t.eligible?{off:true,auto:true}:null));else{inspector();preview()}
  return
 }
 taperPick={a:t.a,b:t.b,ea:t.ea,eb:t.eb};
 if(!t.rec)edit(()=>setMergeRecord(t,t.eligible?null:taperDefaults(t)),false);
 else{inspector();preview()}
}
function taperChange(field,val){
 let t=taperSelected();
 if(!t?.rec||t.rec[field]===val||locked('ways'))return;
 edit(()=>setMergeRecord(t,{...t.rec,[field]:val}))
}
function taperAnchor(t){return t.pos||mix(t.p,t.q,.5)}
function taperStart(t){return at(t.wide,endS(t.wide,t.ea,t.len))}
function taperHit(p){
 let best=null,m=15/z;
 for(let t of taperSet){
  let d=Math.min(dist(p,taperAnchor(t)),dist(t.p,p),dist(t.q,p));
  if(d<m){best=t;m=d}
 }
 return best
}
function tapGrip(p){
 let t=taperSelected();if(!t?.rec)return null;
 return dist(p,taperStart(t))<10/z&&dist(p,taperStart(t))<=dist(p,taperAnchor(t))?t:null
}
function taperClick(p,remove=false){
 let t=taperHit(p);
 if(t){chooseTaper(t,remove);return}
 if(remove)return;
 let n=null;
 for(let g of roads)if(g.o.k==='road'&&objActive(g.o)){
  const q=transitionProject(g,p);
  if(!n||q.dist<n.dist)n={...q,g,o:g.o,raw:frameBase(g,q.s).p}
 }
 if(!n||n.dist>width(n.o)/2+8/z||taperCount(n.o)<2){
  toast('Bir bağlantı noktası veya en az iki şeritli bir yol seç.');return
 }
 if(Math.min(n.s,n.g.L-n.s)<.2){toast('Yolu bölmek için uçların arasında bir nokta seç.');return}
 const o=n.o;
 taperPick=null;taperPlan={id:o.id,p:n.raw,s:n.s,end:o.dir===-1?0:1,flow:o.dir||(!o.dir&&o.b>1&&o.f===1?-1:1)};
 tab='properties';inspector();preview()
}
function tapDrag(d,p){
 let t=taperSelected();if(!t?.rec)return;
 const s=project(t.wide,p).s;
 let len=clamp(round(endS(t.wide,t.ea,s),2),.1,50000);
 if(len===t.rec.len)return;
 if(!d.changed){d.changed=true;d.before=snapshot()}
 setMergeRecord(t,{...t.rec,len});d.len=len;editFeedback(d);
 const el=$('taperSlide');if(el){el.value=len;$('inspector').querySelector('[data-prop=taperLen]').value=len;$('taperMeasure').textContent=valLen(Math.min(t.wide.L,len))}
}
function taperPreview(){
 let h='',current=taperSelected(),hover=cursor&&taperHit(cursor);
 if(taperPlan&&geoms.has(taperPlan.id)){
  let g=geoms.get(taperPlan.id),u=taperPlan,start=u.end?u.s:0,end=u.end?g.L:u.s;
  h+=line(offList(pathFrames(g,start,end),0),'#eb9028',width(g.o),'opacity=".46"')+endFlags(g.o)+dotHandle(at(g,u.s),true,'#ce660c',6);
 }
 if(current?.rec){
  const t=current,g=t.wide,s=endS(g,t.ea,t.len),e=endS(g,t.ea),f=pathFrames(g,Math.min(s,e),Math.max(s,e));
  for(let side of [-1,1])h+=strip(f,q=>outer(g,side,q),!t.edgeCode||t.edgeCode===side?'#f68b22':'#0da77f',2/z,'stroke-linecap="round"');
  if(t.rec.auto){
   const a=mergeTarget(t,1),b=mergeTarget(t,-1);
   h+=line([a,b],'#008763',1.2/z);
   for(let k of [-1,0,1])if(k!==t.rec.side)h+=dotHandle(mergeTarget(t,k),false,'#058161',clamp(t.diff*z*.10,2,4))
  }
  h+=line([at(g,s,outer(g,-1,s)),at(g,s,outer(g,1,s))],'#d8731c',1.5/z,'stroke-dasharray="'+4/z+' '+3/z+'"')+dotHandle(taperStart(t),true,'#da7216',6)
 }
 for(let t of taperSet){
  let p=taperAnchor(t);
  if(t===hover||t===current)h+=circle(p,10/z,'none',t.rec?'#0aa078':'#dd761b',2/z);
  h+=dotHandle(p,!!t.rec,'#06795e',t===current?6:5)
 }
 return h
}
