const arrowNames={left:'Yalnız sol',straight:'Yalnız ileri',right:'Yalnız sağ',bothL:'İleri ve sol',sides:'Sol ve sağ',bothR:'İleri ve sağ',uturn:'U dönüşü',all:'Üç yön'};
let brush='straight';
function arrowGlyph(type,color){
 let d='';
 if(type==='uturn')d='M.44 1.31V-.52A.51.51 0 0 0-.58-.52V.56M-.93.13L-.58.56-.23.13';
 else{
  let straight=['straight','bothL','bothR','all'].includes(type);
  d=straight?'M0 1.3V-1.16M-.43-.64 0-1.16 .43-.64':'M0 1.3V.28';
  if(['left','bothL','sides','all'].includes(type))d+='M0 .38Q0-.1-.51-.1H-.96M-.54-.51-.96-.1-.54.31';
  if(['right','bothR','sides','all'].includes(type))d+='M0 .38Q0-.1.51-.1H.96M.54-.51.96-.1.54.31'
 }
 return path(d,color,.235,'stroke-linecap="round"')
}
function readArrows(arr){
 if(!Array.isArray(arr))return [];
 return arr.filter(m=>m&&Object.hasOwn(arrowNames,m.type)&&typeof m.type==='string').map(m=>({at:num(m.at,0,1),flow:m.flow===-1?-1:1,lane:Math.round(num(m.lane,0,5)),type:m.type}))
}
function laneLocation(g,stamp,pocket=null){
 const o=g.o,d=pocket?.flow??stamp.flow;
 if(!pocket&&stamp.lane>=lanes(o,d))return null;
 let range=pocket?pocketSpan(g,pocket):null;
 const s=pocket?range.full+(range.end-range.full)*stamp.at:stamp.at*g.L;
 if(pocket&&range.len-range.tap<.001)return null;
 const center=q=>pocket?pocketCenter(g,pocket,q):laneMid(g,d,stamp.lane,q);
 const space=pocket?o.lw:Math.abs(laneEdge(g,d,stamp.lane+1,s)-laneEdge(g,d,stamp.lane,s));
 if(space<o.lw*.45)return null;
 let p=at(g,s,center(s)),h=Math.min(o.lw*.12,g.L*.1);
 const lo=clamp(s-h,pocket?Math.min(range.full,range.end):0,pocket?Math.max(range.full,range.end):g.L);
 const hi=clamp(s+h,pocket?Math.min(range.full,range.end):0,pocket?Math.max(range.full,range.end):g.L);
 const angle=ang(at(g,lo,center(lo)),at(g,hi,center(hi)))+(d<0?270:90);
 const size=Math.min(space*.415,o.lw*.415,(pocket?range.len-range.tap:g.L)*.33);
 return {p,angle,size,s,pocket,stamp}
}
function stampList(g){
 let marks=[];
 for(let owner of [g.o,...g.o.pockets])for(let stamp of owner.manualArrows||[]){
  let q=laneLocation(g,stamp,owner===g.o?null:owner);if(q)marks.push({...q,owner})
 }
 return marks
}
function stampArt(q,col=light){return local(q.p,q.angle,q.size,arrowGlyph(q.stamp.type,col))}
function allStamps(o){return [o,...o.pockets].reduce((sum,t)=>sum+(t.manualArrows?.length||0),0)}
function closestStamp(g,p){
 let best=null,limit=g.o.lw*.62;
 for(let q of stampList(g)){let d=dist(p,q.p);if(d<limit){best=q;limit=d}}
 return best
}
function stampTarget(g,p){
 const n=transitionProject(g,p),o=g.o,lw=o.lw,choices=[];
 if(n.dist>width(o)/2+lw*2+2/z)return null;
 let s=clamp(n.s,Math.min(g.L/2,lw*.62),Math.max(g.L/2,g.L-lw*.62));
 for(let flow of [1,-1])for(let lane=0;lane<lanes(o,flow);lane++){
  let q=laneLocation(g,{at:s/g.L,lane,flow,type:brush});if(q)choices.push({...q,owner:o})
 }
 for(let t of o.pockets){
  if(isBay(t))continue;
  let {full,end}=pocketSpan(g,t),u=end-full;
  if(Math.abs(u)<1e-4)continue;
  let pad=Math.min(.5,lw*.62/Math.abs(u)),a=clamp((n.s-full)/u,pad,1-pad);
  let q=laneLocation(g,{at:a,flow:t.flow,lane:0,type:brush},t);
  if(q)choices.push({...q,owner:t})
 }
 let best=null,limit=.57*lw+Math.min(2/z,lw*.15);
 for(let q of choices){
  let d=dist(p,q.p);if(d<limit){best=q;limit=d}
 }
 if(best&&o.level===0&&visible.some(i=>i.k==='circle'&&dist(i.p[0],best.p)<i.w*.5))return null;
 return best
}
function stampPreview(g){
 let h=endFlags(g.o),msg='Şeride tıkla, oku sürükle veya sağ tıklayarak sil.';
 for(let d of [-1,1])h+=strip(pathFrames(g),s=>outer(g,d,s),'#0cab88',1.5/z,'stroke-opacity=".85"');
 if(!cursor)return {h,msg};
 let old=closestStamp(g,cursor),target=stampTarget(g,cursor);
 let q=old||target;
 if(q){
  const erase=brush==='erase';
  let r=Math.max(g.o.lw*.69,6/z);
  if(!erase||old)h+=circle(q.p,r,erase?'#c62b2845':old?'#126b61':'#00c88a45',erase?'#ef6c64':'#14c995',1.5/z);
  if(!erase)h+=stampArt({...q,stamp:{...q.stamp,type:brush}},'#8affdf');
  const lane=q.pocket?'Dönüş cebi':(q.stamp.flow>0?'A → B':'B → A')+' · '+(q.stamp.lane+1)+'. şerit';
  msg=lane+' · '+(erase?'Oku sil':old?'Oku değiştir veya sürükle':arrowNames[brush]+' oku yerleştir')
 }
 return {h,msg}
}
function placeStamp(p,erase=false){
 let g=geoms.get(selected);if(!g||!objActive(g.o))return;
 const hit=closestStamp(g,p);
 if(erase||brush==='erase'){
  if(hit)edit(()=>hit.owner.manualArrows.splice(hit.owner.manualArrows.indexOf(hit.stamp),1));
  else if(!erase)toast('Silmek istediğin okun üzerine tıkla.');
  return
 }
 if(hit){if(hit.stamp.type!==brush)edit(()=>hit.stamp.type=brush);return}
 const q=stampTarget(g,p);
 if(!q){toast('Seçili yolun bir şeridine veya dönüş cebine tıkla.');return}
 edit(()=>{(q.owner.manualArrows??=[]).push(q.stamp)})
}
function moveStamp(p,d){
 const g=geoms.get(d.id),target=stampTarget(g,p);
 if(!target)return;
 let collision=closestStamp(g,target.p);if(collision&&collision.stamp!==d.hit.stamp)return;
 if(!d.changed){d.before=snapshot();d.changed=true}
 let {stamp,owner}=d.hit;
 if(owner!==target.owner){owner.manualArrows.splice(owner.manualArrows.indexOf(stamp),1);(target.owner.manualArrows??=[]).push(stamp);d.hit.owner=target.owner}
 Object.assign(stamp,{at:target.stamp.at,lane:target.stamp.lane,flow:target.stamp.flow});
 cursor=null;editFeedback(d)
}
function arrowModePanel(o,editing){
 let mode=o.arrows?o.arrowMode:'off';
 let s=seg('arrowMode','Yön okları',mode,[['auto','Otomatik'],['manual','Manuel'],['off','Kapalı']]);
 if(mode==='auto')s+=arrowsPanel(o);
 if(mode==='manual'){
  s+=editing?btn('brush','Ok yerleştir ('+allStamps(o)+')','arrow','full'):tip('Yolu bitirince şeritlere tek tek ok yerleştirebilirsin.')
 }
 if(!doc.showArrows&&mode==='manual')s+=tip('Ok yerleştirirken Katmanlar içindeki ok görünürlüğü açılır.');
 return s
}
function stampPanel(o){
 let s='<div class="palette">'+Object.entries(arrowNames).map(([type,title])=>'<button data-act="glyph" data-key="'+type+'" aria-pressed="'+(brush===type)+'" class="'+(brush===type?'on':'')+'"><svg viewBox="-1.55 -1.55 3.1 3.1">'+arrowGlyph(type,'currentColor')+'</svg>'+title+'</button>').join('')+btn('glyph','Silgi','trash',brush==='erase'?'on danger':'danger','data-key="erase"')+'</div>';
 return sect(heading('Şerit okları',badge(allStamps(o)+' ok'))+seg('arrowMode','Yön okları','manual',[['auto','Otomatik'],['manual','Manuel'],['off','Kapalı']])+s+tip('Şeride veya dönüş cebine tıkla. Kavşağa en yakın ok izin verilen yönleri belirler. Levha yasakları önceliklidir.'))+
 sect(tip('Oku taşımak için sürükle. Değiştirmek için başka bir ok seçip üzerine tıkla. Sağ tıklayarak sil.')+btn('focus','Yola odaklan','fit','full')+btn('wipe','Bu yoldaki okları temizle','trash','full danger',allStamps(o)?'':'disabled'))
}
function enterBrush(){
 let o=sel();if(!o||o.k!=='road'||!objActive(o))return;
 if(!doc.showArrows){historyPush();doc.showArrows=true;changed();render()}
 if(brush==='erase')brush='straight';
 tool='stamp';tab='properties';photoMode=false;vertex=pocketIndex=-1;cursor=null;prevTap=null;v.style.cursor='crosshair';
 backdrop();inspector(false);preview()
}
function setArrowMode(mode){
 let active=tool==='select'||tool==='stamp'?sel():null;
 let o=active||defaults.road;
 if(o?.k!=='road')return;
 const modeChanged=active&&mode!==(o.arrows?o.arrowMode:'off');
 if(modeChanged)historyPush();
 o.arrows=mode!=='off';if(o.arrows)o.arrowMode=mode;
 if(modeChanged){if(mode==='manual')doc.showArrows=true;changed()}
 if(active){
  render();
  if(mode==='manual'){enterBrush();return}
  if(tool==='stamp')selectId(o.id)
 }
 inspector(true);preview()
}
