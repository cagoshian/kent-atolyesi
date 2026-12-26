// A post is one road attachment with a stack of full traffic signs. Each
// sign owns its caption, symbol, scale, speed and supplementary plates.
let plateSlot=0,addingPlate=false,repeatPost=null;
function faceData(q={}){
 const short=t=>String(t??'').slice(0,90),arrow=x=>one(x,Object.keys(panelArrows),'r');
 return {type:one(q.type,Object.keys(signBook),'stop'),speed:Math.round(num(q.speed,5,200,50)),grade:num(q.grade,1,100,10),caption:short(q.caption),note:short(q.note),arrow:arrow(q.arrow),size:num(q.size,30,200,100),
  subs:Array.isArray(q.subs)?q.subs.filter(Boolean).slice(0,5).map(t=>({text:short(t.text),arrow:arrow(t.arrow),kind:one(t.kind,Object.keys(panelKinds))})):[]}
}
function postFace(o,draw){
 const w=o.w,parts=o.stack.map(m=>signFace({...m,k:'sign',w:w*m.size/100},draw));
 if(!parts.length){
  const art=draw?circle([0,0],w*.29,'#edf2f4','#314e59',w*.06)+line([[-w*.14,0],[w*.14,0]],'#116e5c',w*.05)+line([[0,w*.14],[0,-w*.14]],'#116e5c',w*.05):'';
  return {w:w*.66,h:w*.66,art}
 }
 const gap=w*.095,h=parts.reduce((v,q)=>v+q.h+gap,0)+w*.18;
 const width=Math.max(...parts.map(q=>q.w));
 if(!draw)return {w:width,h,art:''};
 const t=h/2,start=-t+parts[0].h*.47;
 let art=line([[0,start],[0,t-w*.04]],'#edf3f6',w*.145)+line([[0,start],[0,t-w*.04]],'#526472',w*.086)+circle([0,t-w*.068],w*.09,'#364b55','#eef2f3',w*.025);
 let y=-t;
 for(const f of parts){art+=artKit.tr(f.art,0,y+f.h/2);y+=f.h+gap}
 return {w:width,h,art}
}
function plateData(o){
 if(!o?.stack)return o;
 return o.stack[clamp(plateSlot,0,Math.max(o.stack.length-1,0))]
}
function poleProposal(p){
 const seed=repeatPost||{...templates.sign,stack:[],mount:'edge'};
 const target=poleTarget;
 let hit=target==='edge'?null:medianProposal(seed,p,target==='median');
 if(!hit&&target!=='median')hit=proposeStreet(seed.mount==='median'?{...seed,mount:'edge',forkAt:null}:seed,p);
 if(target==='auto'&&hit&&!hit.medWidth&&hit.g.isle){
  const q=medProject(hit.g,p);
  if(q&&q.dist<=medSample(hit.g,q.s).w*.5&&!hit.g.isle.runs.some(([a,b])=>q.s>=a&&q.s<=b))return null
 }
 if(hit&&!repeatPost){
  hit.a.w=round(clamp(hit.medWidth?Math.min((hit.g.o.lw||hit.g.o.w)*1.05,hit.medWidth*.94):(hit.g.o.lw||hit.g.o.w)*1.05,.5,500));
  attachStreet(hit.a,hit.g)
 }
 return hit
}
function placePole(p){
 const q=poleProposal(p);if(!q){toast('Yol kenarına veya refüjün kesintisiz bir bölümüne tıkla.');return}
 const o=item('sign',q.a.p,clone(q.a));
 historyPush();doc.items.push(o);changed();render();selectId(o.id);
 if(!o.stack.length)catalogOpen(true)
}
function poleHelp(){
 return sect(heading('Levha direği',badge('Yeni'))+seg('poleTarget','Direk konumu',poleTarget,[['auto','Otomatik'],['edge','Yol kenarı'],['median','Orta refüj']])+tip(poleTarget==='median'?'Refüjlü yola veya çizdiğin refüje tıkla. Direk refüjün ortasını izler.':'Yol kenarına veya orta refüje tıkla. Açılan katalogdan ilk levhayı seç.')+
  '<div class="poleIntro">'+plateThumb({...templates.sign,stack:[faceData({type:'right'}),faceData({type:'barrier'})]})+'<div><b>Tek direk, çoklu levha</b>'+tip('Her levhayı ayrı düzenle. Direk taşındığında veya döndüğünde hepsi birlikte hareket eder.')+'</div></div>'+
  (repeatPost?btn('blankPost','Boş direğe geç','plus','full'):tip('Kataloğu kapatırsan direk boş kalır. Daha sonra seçip levha ekleyebilirsin.')))
}
function postList(o){
 const n=o.stack.length;
 plateSlot=clamp(plateSlot,0,Math.max(0,n-1));
 const rows=o.stack.map((t,i)=>{
  const attr='data-i="'+i+'"';
  return '<div class="poleRow '+(plateSlot===i?'active':'')+'"><button data-act="plateSlot" '+attr+'>'+plateThumb({...t,w:10})+'<span>'+esc(signs[t.type])+'</span></button>'+
   (i?ib('plateRaise','moveUp','Yukarı taşı',attr):'')+
   (i+1<n?ib('plateLower','moveUp','Aşağı taşı',attr,'flipVertical'):'')+
   ib('plateDrop','trash','Bu levhayı sök',attr,'danger')+'</div>'
 }).join('');
 return (n?'<div class="poleStack">'+rows+'</div>':tip('Direk boş. İlk levhayı katalogdan seç.'))+
  (n<12?btn('plateAdd','Levha ekle','plus','primary full'):'')+
  (n?tip('Sıra yukarıdan aşağıya doğru. Düzenlemek için bir levhayı seç.'):'')
}
function postAction(a,k,i){
 if(a==='blankPost'){repeatPost=null;inspector();preview();return true}
 const o=activeStreet();
 if(o?.k!=='sign')return false;
 if(a==='plateAdd'){catalogOpen(true);return true}
 if(a==='platePick'&&addingPlate){
  addingPlate=false;closeDialog();
  changeStreet(t=>{
   if(!t.stack)t.stack=[faceData(t)];
   if(t.stack.length<12){t.stack.push(faceData({type:k,speed:k==='zone'?30:50}));plateSlot=t.stack.length-1}
  });return true
 }
 if(!o.stack)return false;
 if(a==='plateSlot'){plateSlot=i;inspector(true);preview();return true}
 if(['plateDrop','plateRaise','plateLower'].includes(a)){
  const list=o.stack;
  if(!list[i])return true;
  changeStreet(()=>{
   if(a==='plateDrop'){list.splice(i,1);plateSlot=Math.max(0,Math.min(i,list.length-1))}
   else{const j=clamp(i+(a==='plateRaise'?-1:1),0,list.length-1);[list[i],list[j]]=[list[j],list[i]];plateSlot=j}
  });return true
 }
 return false
}

// Median posts use the host's normalized station. A linked splitter has
// its own short centerline, starting at the selected end of the host.
let poleTarget='auto';
function postStation(g,s){
 let best=null;
 for(const [a,b] of g?.isle?.runs||[]){
  const x=clamp(s,a,b);
  if(best&&Math.abs(best.s-s)<=Math.abs(x-s))continue;
  const m=medSample(g,x);
  if(m.w>.001)best=m
 }
 return best
}
function postLink(g,o){
 return o.forkAt!=null&&(o.at===0||o.at===1)?forkEnd(g,o.at)?.fork?.link?.axis:null
}
function postAnchor(g,o){
 const axis=postLink(g,o);
 if(axis){
  const s=o.forkAt*axis.L;
  return {p:at(axis,s),theta:streetBasis(axis,s).theta+(o.at?0:180)}
 }
 const m=postStation(g,o.at*g.L);
 if(!m)return null;
 const h=Math.min(g.L*.001,.25);
 return {p:m.p,theta:ang(medSample(g,m.s-h).p,medSample(g,m.s+h).p)}
}
function medianProposal(o,p,forced=false){
 let best=null;
 function offer(g,m,at,forkAt=null){
  if(!m)return;
  const D=dist(m.p,p),r=m.w/2+medRim(g,m.w);
  const maxD=forced?Math.max(12/z,g.o.k==='road'?width(g.o)*.55:r):r+Math.min(3/z,(g.o.lw||m.w)*.14);
  if(D>maxD||best&&D>=best.score)return;
  const a={...o,rid:g.o.id,at,forkAt,mount:'median',side:o.side||1};
  attachStreet(a,g);best={g,s:at*g.L,a,score:D,medWidth:m.w}
 }
 for(const g of isles){
  if(!canSee(layerFor[g.o.k]))continue;
  const q=medProject(g,p);if(!q)continue;
  const m=postStation(g,q.s);
  if(m&&Math.abs(m.s-q.s)<1e-5)offer(g,m,m.s/g.L)
 }
 for(const f of forks){
  const axis=f.link?.axis;
  if(!axis||!canSee('ways'))continue;
  const q=project(axis,p),u=q.s/axis.L;
  offer(f.trunk,{p:at(axis,q.s),w:f.link.widthAt(u)},f.end,u)
 }
 return best
}
