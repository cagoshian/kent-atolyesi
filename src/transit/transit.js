let busPick='mix',insertVia=-1;
let editingBus=0,lastBusStop=0,targetMetro=0,waitingLine=null;
function isService(o){return o?.k==='metro'||o?.k==='bus'}
function readServiceIds(d,j){
 const ids=new Map(j.items.map((o,i)=>[o.id,d.items[i]]).filter(([id])=>id!=null));
 let m=0,b=0;const usedMetro=new Set();
 for(let i=0;i<d.items.length;i++){
  const o=d.items[i],q=j.items[i];
  if(isService(o)){
   const serial=o.k==='metro'?'M'+(++m):String(++b);
   o.code=String(q.code||(!q.code&&/^M\d+[a-z]*$/i.test(o.name)?o.name:serial)).trim().slice(0,14)||serial;
   if(!q.code&&o.name===o.code)o.name='';
   if(o.k==='metro'){
    if(!q.code&&usedMetro.has(o.code)){o.code=serial;while(usedMetro.has(o.code))o.code='M'+(++m)}
    usedMetro.add(o.code)
   }
   o.capacity=Math.round(num(q.capacity,1,5000,o.k==='metro'?750:70));
   o.headway=Math.round(num(q.headway,1,1440,o.k==='metro'?5:15));
   if(o.k==='bus'){
    const seq=Array.isArray(q.order)&&q.order.length?q.order:Array.isArray(q.via)?q.via:[];
    o.order=seq.slice(0,5000).map(t=>isBusMark(t)?{rid:roadLike(ids.get(t.rid))?ids.get(t.rid).id:0,at:num(t.at,0,1,.5)}:ids.get(t)?.k==='busStop'?ids.get(t).id:null).filter(t=>t!=null);
    o.via=onlyCalls(o.order)
   }
  }
  if(o.k==='busStop'){
   if(Number.isFinite(q.iconPct)&&q.iconPct>0)o.iconPct=Math.round(clamp(q.iconPct,10,200));
   const road=ids.get(q.rid);
   o.rid=(road?.k==='road'||road?.k==='dirt')?road.id:0;o.side=q.side===-1?-1:1;o.at=num(q.at,0,1,.5)
  }
  if(o.k==='stop'){
   const parent=ids.get(q.track);
   o.track=parent?.k==='metro'?parent.id:0;o.at=num(q.at,0,1,.5)
  }
 }
}
function syncOldStations(){
 if(doc.stationLinks)return;
 const tracks=doc.items.filter(o=>o.k==='metro').map(o=>geoms.get(o.id));
 for(const o of doc.items)if(o.k==='stop'&&!o.track){
  let best=null;
  for(let g of tracks){
   let q=project(g,o.p[0]);
   if(q.dist<Math.max(o.w*.35,g.o.w*.65)&&(!best||q.dist<best.dist))best={g,...q}
  }
  if(best){o.track=best.g.o.id;o.at=best.s/best.g.L}
 }
 doc.stationLinks=true
}
function newCode(k){
 const ids=new Set(doc.items.filter(o=>o.k===k).map(o=>o.code)),prefix=k==='metro'?'M':'';
 let n=1;while(ids.has(prefix+n))n++;return prefix+n
}
function nextStopName(k){
 const names=new Set(doc.items.filter(o=>o.k===k).map(o=>o.name)),prefix=k==='stop'?'İstasyon ':'Durak ';
 let n=1;while(names.has(prefix+n))n++;return prefix+n
}
function initTransitTool(k){
 const restore=k==='bus'&&waitingLine;
 if(k!=='busStop')waitingLine=null;
 targetMetro=0;editingBus=0;lastBusStop=0;
 if(k==='bus'){busPick='mix';insertVia=-1;defaults.bus.strict=false}
 if(k==='metro'||k==='bus'){
  defaults[k].code=newCode(k);defaults[k].name='';defaults[k].headway=k==='metro'?5:15;defaults[k].capacity=templates[k].capacity;
  const palette=k==='metro'?['#cd2858','#047d6b','#7551b6','#de662a']:['#1965cb','#007d78','#ce5e0b','#7649c3'];
  defaults[k].tone=palette[doc.items.filter(o=>o.k===k).length%palette.length]
 }
 if(restore){
  Object.assign(defaults.bus,restore.fields);
  pts=restore.via.filter(id=>isBusMark(id)||transitById.has(id));
  editingBus=transitById.has(restore.editingBus)?restore.editingBus:0
 }
 if(k==='stop')defaults.stop.name=nextStopName('stop');
 if(k==='busStop'||k==='bus'){
  if(!canSee('ways'))doc.layers.ways.vis=true;
  render()
 }
}
function transitMetadata(o){
 return flex(string('code','Hat no',o.code,o.k==='metro'?'M1':'42'),number('headway','Sefer aralığı',o.headway,1,1440,1,'dk'))+string('name','Hat adı',o.name,'Örn. Merkez – Sahil')+number('capacity',o.k==='metro'?'Tren kapasitesi':'Otobüs kapasitesi',o.capacity||templates[o.k].capacity,1,5000,1,'kişi')
}
function linkedStops(o){
 return o.k==='bus'?o.via.map(id=>transitById.get(id)).filter(Boolean):doc.items.filter(t=>t.k==='stop'&&t.track===o.id).sort((a,b)=>a.at-b.at)
}
function serviceTitle(o){
 if(o.name)return o.name;
 const via=linkedStops(o);
 return via.length>1?(via[0].name||'İlk durak')+' – '+(via.at(-1).name||'Son durak'):info(o.k)
}
function serviceRow(o){
 const error=o.k==='bus'&&lineRoutes.get(o.id)?.error;
 return '<button class="serviceRow" data-act="openService" data-i="'+o.id+'"><b style="background:'+o.tone+'">'+esc(o.code)+'</b><span>'+esc(serviceTitle(o))+'<small>'+(error?'Bağlantı eksik':linkedStops(o).length+(o.k==='bus'?' durak':' istasyon')+' · '+o.headway+' dk')+'</small></span>'+icon('arrow')+'</button>'
}
// Keep the road anchor, catchment and service path independent of map styling.
// Zero on a stop inherits the plan setting, including stops in older projects.
function stopScale(o){return (o.iconPct||doc.busStopPct)/100}
function symbolWidth(o){return o.k==='busStop'?o.w*stopScale(o):o.w}
function stopSizeField(){
 return number('doc.busStopPct','Durak simgelerinin boyutu',doc.busStopPct,10,200,1,'%')
}
function busVisibility(){
 return check('doc.showBusLines','Otobüs hatlarını göster',doc.showBusLines)
}
function servicesPanel(){
 let lines=doc.items.filter(isService);
 let s=sect(heading('Hatlar',badge(lines.length+' hat')));
 for(let k of ['metro','bus']){
  const rows=lines.filter(o=>o.k===k);
  s+=sect(cap(k==='metro'?'Metro':'Otobüs')+(k==='bus'?busVisibility()+stopSizeField():'')+rows.map(serviceRow).join('')+(!rows.length?tip(k==='metro'?'Güzergâhı çiz, ardından istasyonları yerleştir.':'Durakları yerleştir, sonra güzergâhın geçeceği durak ve yolları sırayla seç.'):'')+
   flex(btn('serviceNew','Yeni hat','plus','mini','data-key="'+k+'"'),btn('serviceNew',k==='metro'?'İstasyon':'Durak',k==='metro'?'stop':'busStop','mini','data-key="'+(k==='metro'?'stop':'busStop')+'"')))
 }
 return s
}
function stopRows(list,editing=false){
 return '<div class="routeStops">'+list.map((o,i)=>'<div class="viaRow"><b>'+(i+1)+'</b><span>'+esc(o.name||info(o.k))+'</span>'+(editing?ib('viaRemove','close','Listeden çıkar','data-i="'+i+'"'):'')+'</div>').join('')+'</div>'
}
function servicePanel(o,editing){
 let rail=o.k==='metro',via=editing?linkedStops(o):[];
 let s=sect(heading(info(o.k),badge(editing?o.code:'Yeni'))+transitMetadata(o)+color(o.tone));
 if(editing){
  let error=rail?null:lineRoutes.get(o.id)?.error;
  s+=sect(heading(rail?'İstasyonlar':'Duraklar',badge(via.length))+(error?note(error):'')+(rail?stopRows(via):routeOrder(busSequence(o),false))+
    (rail?btn('stationOn','İstasyon ekle','stop','full'):btn('reroute','Güzergâhı düzenle','busStop','full')))
 }
 if(rail){
  s+=sect((editing?'':tip('Güzergâha tıkla. Enter ile hattı oluştur.'))+choice('style','Gösterim',o.style,{color:'Düz hat',rail:'Ray ve travers',tunnel:'Kesikli tünel'})+number('w','Hat genişliği',o.w)+smoothField(o))
 }
 return s+(editing?sect(btn('lines','Tüm hatlar','lines','full')):'')
}
function stationPanel(o,editing){
 const choices={0:'Bağımsız'};
 for(let m of doc.items)if(m.k==='metro')choices[m.id]=m.code+(m.name?' · '+m.name:'');
 return sect(heading('İstasyon',badge(editing?'Seçili':'Yeni'))+nameField(o)+
  (editing?choice('stationTrack','Metro hattı',o.track,choices):tip(targetMetro?'Seçili metro hattına tıkla.':'İstasyonu hat üzerinde bir noktaya yerleştir.'))+
  number('w','İstasyon çapı',o.w)+angleField(o)+(o.track?'':color(o.tone))+
  (editing&&o.track?btn('openService','Hattı aç','metro','full','data-i="'+o.track+'"')+btn('stationOn','Sonraki istasyonu ekle','plus','full'):''))
}
function busStopPanel(o,editing){
 let s=heading('Otobüs durağı',badge(editing?'Seçili':'Yeni'));
 if(editing){
  const lines=doc.items.filter(x=>x.k==='bus'&&x.via.includes(o.id));
  const size=number('iconPct','Simge boyutu',o.iconPct||doc.busStopPct,10,200,1,'%')+
   (o.iconPct?btn('prop','Genel boyuta dön (%'+doc.busStopPct+')','','link','data-key="iconPct" data-v="0"'):'');
  return sect(s+nameField(o)+size+(!stopRoots.has(o.id)?note('Yol bağlantısı yok. Durağı yol kenarına sürükle.'):tip('Durağı taşımak için yol boyunca sürükle.'))+
   btn('busFrom','Bu duraktan hat başlat','bus','full primary')+btn('serviceNew','Başka durak ekle','plus','full','data-key="busStop"'))+
   (lines.length?sect(cap('Geçen hatlar')+lines.map(serviceRow).join('')):'')
 }
 const last=transitById.get(lastBusStop);
 return sect(s+stopSizeField()+tip('Yol kenarına veya cebin üzerine tıkla. Her tıklama bir durak ekler.')+
   (last?string('placedName','Son durağın adı',last.name):'')+
   (last?btn('doneStops','Bitir','check','primary full'):'')+
   btn('serviceNew',waitingLine?'Hatta geri dön':'Otobüs hattı oluştur','bus','full','data-key="bus"'))
}
function routeOrder(seq,editing){
 let calls=0;
 return '<div class="routeStops route6">'+seq.map((ref,i)=>{
  const road=isBusMark(ref),o=transitById.get(road?ref.rid:ref);
  const txt=o?.name||(road?'Yol '+(ref.rid||'silinmiş'):'Durak');
  const hint=road?'Yol · #'+ref.rid:'Durak '+(++calls);
  const attr='data-i="'+i+'"';
  return '<div class="viaRow '+(road?'viaRoad':'')+(editing&&insertVia===i?' inserting':'')+'"><b>'+(i+1)+'</b><span>'+esc(txt)+'<small>'+hint+'</small></span>'+
  (editing?(i<seq.length-1?ib('busInsert','plus','Bu adımın sonrasına ekle',attr):'')+ib('viaRemove','close','Listeden çıkar',attr):'')+'</div>'
 }).join('')+'</div>'
}
function busPanel(){
 const count=doc.items.filter(o=>o.k==='busStop').length;
 const list=onlyCalls(pts),loop=list.length>1&&list[0]===list.at(-1);
 const r=list.length>=2&&!isBusMark(pts.at(-1))?busRoute(pts,defaults.bus.strict):null;
 return sect(heading('Otobüs hattı',badge(editingBus?'Düzenle':'Yeni'))+transitMetadata(defaults.bus)+color(defaults.bus.tone))+
  sect(heading('Güzergâh',badge(list.length+' durak · '+(pts.length-list.length)+' yol'))+
   (count<2?tip('Önce iki durak ekle.')+btn('moreStops','Durak ekle','busStop','full'):
    '<div class="segments">'+[['mix','İkisi'],['stop','Durak'],['road','Yol']].map(([k,s])=>btn('busPick',s,'',busPick===k?'on':'','data-key="'+k+'"')).join('')+'</div>'+
    tip(insertVia>=0?(insertVia+1)+'. adımdan sonrasına ekliyorsun.':!pts.length?'İlk durağı seç.':'İzlenecek yolları sırayla tıkla ve sonraki durağı seç. Araya eklemek için + kullan.')+
    check('strict','Yalnızca seçtiğim yollar',!!defaults.bus.strict)+
    (defaults.bus.strict?tip('Her iki durağın yolu ve arada işaretlediğin parçalar kullanılabilir.'):tip('İşaretlediğin yollar zorunlu. Aradaki bağlantılar otomatik tamamlanır.')))+
    (r?.error?note(r.error):'')+routeOrder(pts,true)+
    (list.length>=2&&!loop?btn('loopBus','İlk durağa bağla · Ring','undo','mini full'):loop?tip('Ring · İlk duraktan devam eder.'):'')+
    (pts.length?btn('clearVia','Sırayı temizle','','link'):''))
}
function nearbyStop(p){
 let best,limit=Infinity;
 for(let o of visible)if(o.k==='busStop'){
  const d=dist(o.p[0],p);
  if(d<=symbolWidth(o)*.7+9/z&&d<limit){limit=d;best=o}
 }
 return best
}
function placeBusStop(p){
 let q=proposeStop(p,defaults.busStop);
 if(!q){toast('Durağı bir yol kenarına veya cebe koy.');return}
 const existing=doc.items.find(t=>t.k==='busStop'&&t.rid===q.o.rid&&t.side===q.o.side&&dist(t.p[0],q.o.p[0])<q.o.w*.55);
 if(existing){lastBusStop=existing.id;toast('Burada zaten bir durak var.');inspector();preview();return}
 const o=item('busStop',q.o.p,{...q.o,name:nextStopName('busStop')});
 historyPush();doc.items.push(o);lastBusStop=o.id;cursor=null;changed();render();inspector();preview()
}
function busRoadAt(p){
 let result=null,score=Infinity;
 for(const g of roads){
  const q=transitionProject(g,p);
  if(q.dist>width(g.o)/2+7/z||q.dist>=score)continue;
  score=q.dist;result={rid:g.o.id,at:clamp(q.s/g.L,0,1)}
 }
 return result
}
function addVia(p){
 const o=busPick==='road'?null:nearbyStop(p);
 let value;
 if(o){
  if(!stopRoots.has(o.id)){toast('Önce bu durağı bir yola bağla.');return}
  value=o.id
 }else{
  if(!pts.length){toast('İlk olarak bir durak seç.');return}
  value=busPick==='stop'?null:busRoadAt(p);
  if(!value){toast('Bir durak veya yol seç.');return}
 }
 const idx=insertVia<0?pts.length:insertVia+1;
 if(value===pts[idx-1]||value===pts[idx])return;
 pts.splice(idx,0,value);insertVia=-1;cursor=null;inspector(true);preview();
 const list=document.querySelector('.routeStops');if(list&&idx===pts.length-1)list.scrollTop=list.scrollHeight
}
function finishBus(){
 const r=busRoute(pts,defaults.bus.strict);
 if(r.error){toast(r.error);return}
 let o=transitById.get(editingBus);
 const fields={...defaults.bus,code:defaults.bus.code.trim()||newCode('bus'),via:onlyCalls(pts),order:clone(pts),w:r.w,p:[r.path[0],r.path.at(-1)]};
 historyPush();
 if(o&&o.k==='bus')Object.assign(o,fields);
 else{o=item('bus',fields.p,fields);doc.items.push(o)}
 pts=[];cursor=null;editingBus=0;changed();render();selectId(o.id)
}
function openService(id){
 const o=transitById.get(id);if(!o)return;
 const group=layerFor[o.k];
 if(locked(group)){tab='layers';inspector();toast('Bu hat için önce katman kilidini aç.');return}
 doc.layers[group].vis=true;photoMode=false;backdrop();render();selectId(id);
 if(geoms.has(id))focusObject()
}
function rerouteBus(){
 let o=sel();if(o?.k!=='bus')return;
 setTool('bus');if(tool!=='bus')return;
 editingBus=o.id;pts=clone(busSequence(o));defaults.bus.strict=!!o.strict;
 for(let k of ['headway','name','code','tone','capacity'])defaults.bus[k]=o[k];
 render();inspector();preview()
}
function lineArt(points,tone,w){
 const roundEnds='stroke-linecap="round"';
 return line(points,'#fff',w*1.48,roundEnds)+line(points,tone,w,roundEnds)
}
function drawBusStop(o,q=stopRoots.get(o.id)){
 const p=o.p[0],w=symbolWidth(o),tone=q?'#174a87':'#a34235';
 const post=q?line([q.edge,p],tone,w*.16,'stroke-linecap="round"'):'';
 const body='<rect x="-10" y="-10" width="20" height="20" rx="5" stroke="#fff" stroke-width="1.8" fill="'+tone+'"/><rect x="-5.7" y="-6.4" width="11.4" height="11.7" rx="2.4" fill="#fff"/><rect x="-4.5" y="-4.4" width="9" height="5.5" rx="1.1" fill="'+tone+'"/>'+path('M-3 5v1.6M3 5v1.6','#fff',1.8,'stroke-linecap="round"')+path('M-4 3H-2M2 3H4',tone,1.35);
 return post+local(p,0,w/20,body)
}
function busArt(o,g){
 const seen=new Set();
 let markers='';
 for(let id of o.via){
  if(seen.has(id))continue;
  seen.add(id);
  const q=stopRoots.get(id);
  if(q)markers+=circle(q.root,o.w*.68,'#fff',o.tone,o.w*.31)
 }
 return lineArt(g.samples,o.tone,o.w)+markers
}
let rideBoxes=[];
function rideLabel(o){
 const g=geoms.get(o.id);if(!g)return '';
 let size=clamp(o.w*1.85,6,15),w=(o.code.length*.66+1.15)*size;
 const stops=linkedStops(o);
 const otherLines=visible.filter(t=>t!==o&&isService(t)).map(t=>geoms.get(t.id)).filter(Boolean);
 let pos=at(g,g.L*.5),best=-Infinity;
 for(let i of [.5,.38,.62,.25,.75,.15,.85,.45,.55]){
  let p=at(g,g.L*i),score=1;
  for(let v of stops){
   const anchor=stopRoots.get(v.id)?.root||v.p[0];
   score=Math.min(score,dist(p,anchor)/Math.max(g.L,.1))
  }
  for(let h of otherLines){
   const limit=Math.hypot(w/2,size)+h.o.w*.5;
   if(p[0]+limit<h.xmin||p[0]-limit>h.xmax||p[1]+limit<h.ymin||p[1]-limit>h.ymax)continue;
   if(project(h,p).dist<limit)score-=1
  }
  for(let b of rideBoxes)if(Math.abs(p[0]-b.p[0])<(w+b.w)*.56&&Math.abs(p[1]-b.p[1])<(size+b.size))score-=4;
  score-=Math.abs(.5-i)*.1;
  if(score>best){best=score;pos=p}
 }
 const label='<rect x="'+(-w/2)+'" y="'+(-.83*size)+'" width="'+w+'" height="'+(1.66*size)+'" rx="'+(.47*size)+'" stroke="white" stroke-width="'+(size*.14)+'" fill="'+o.tone+'"/>';
 const art=local(pos,0,1,label+textAt([0,0],o.code,'#fff',size,0,'middle','none'));
 rideBoxes.push({p:pos,w,size,art,id:o.id});
 return art
}
function busStopName(o){
 const root=stopRoots.get(o.id);
 let d=root?unit(delta(o.p[0],root.edge)):[0,-1],w=clamp(o.w*.71,5.8,14)*stopScale(o);
 const horiz=Math.abs(d[0])>.65;
 return textAt(along(o.p[0],d,symbolWidth(o)*.85+w*.45),o.name,'#1c405c',w,0,horiz?(d[0]>0?'start':'end'):'middle')
}
function transitPreview(){
 if(tool==='busStop'){
  const q=cursor&&proposeStop(cursor,defaults.busStop);
  return {h:q?'<g opacity=".83">'+drawBusStop(q.o,q)+'</g>'+dotHandle(q.edge,true,'#08785b',4):'',msg:'Yol kenarına tıklayarak durak ekle. Enter ile bitir.'}
 }
 let out='',hover=cursor&&busPick!=='road'&&nearbyStop(cursor),ids=pts.slice();
 if(hover&&hover.id!==pts.at(-1)&&insertVia<0)ids.push(hover.id);
 const r=busRoute(ids,defaults.bus.strict),trim=ids.slice();
 while(isBusMark(trim.at(-1)))trim.pop();
 const shown=r.error?busRoute(trim,defaults.bus.strict):r;
 if(shown.path?.length)out+=lineArt(shown.path,defaults.bus.tone,shown.w||2/z);
 const hovered=!hover&&cursor&&busPick!=='stop'&&pts.length?busRoadAt(cursor):null;
 for(const [i,ref] of [...pts,hovered].entries())if(isBusMark(ref)){
  const g=geoms.get(ref.rid);if(!g)continue;
  const q=at(g,g.L*ref.at),c=ref===hovered?'#07886f':'#d78712';
  out+=line(g.samples,c,Math.max(3/z,(g.o.lw||3)*.48),'stroke-opacity=".78"')+circle(q,9/z,c,'#fff',1.3/z)+textAt(q,ref===hovered?'+':String(i+1),'white',10/z,0,'middle','none')
 }
 for(const o of visible)if(o.k==='busStop'){
  const i=pts.indexOf(o.id),p=o.p[0];
  if(i>=0||o===hover){
   out+=circle(p,Math.max(symbolWidth(o)*.75,10/z),i>=0?defaults.bus.tone:'#167760','white',1.7/z);
   if(i>=0)out+=textAt(p,String(i+1),'white',Math.max(11/z,symbolWidth(o)*.72),0,'middle','none')
  }
 }
 return {h:out,msg:hover?hover.name+' · Durağı ekle':hovered?'Yolu güzergâha ekle':'Durak ve yolları sırayla seç. Enter ile kaydet.'}
}
