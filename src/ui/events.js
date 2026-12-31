const v=$('canvas'),main=document.querySelector('main');
let pickedMeasure=false,lastReading='',prevTap=null,touches=new Map(),pinch=null;
function hint(s){$('hint').textContent=s}
function baseHint(){
 if(tool==='shapeEdit')return 'Yeşil kenarı veya turuncu köşeyi sürükle. Sağ tıkla düzenlemeyi kaldır.';
 if(tool==='node')return 'Ortak noktayı sürükle · Tek bir ucu ayırmak için V ile yolu seç';
 if(tool==='lot')return 'Otoparkın sınırını çiz. İlk noktaya tıkla veya Enter ile bitir. Shift ile açıları sabitle.';
 if(tool==='building')return 'Bina köşelerini tıkla. Enter ile tamamla. Shift ile açıları sabitle.';
 if(tool==='poi')return 'Haritaya veya bir binanın içine ilgi noktası yerleştir.';
 if(tool==='apron'&&!pts.length)return 'Sınırı tıklayarak çiz. En az üç köşeden sonra Enter ile kapat.';
 if(tool==='medEdit')return medHint();
 if(tool==='join')return selected?'Turuncu yollardan birine tıkla. Esc ile vazgeç.':'Birleştirmek istediğin ilk yola tıkla.';
 if(tool==='pole')return 'Yol kenarına veya orta refüje tıkla. Esc ile direği boş bırakabilirsin.';
 if(streetItem(tool))return 'Yerleştirmek için bir yola tıkla. A ve B yolun çizim yönünü gösterir.';
 if(tool==='select'&&streetItem(sel()?.k))return sel().k==='bump'?'Kasisi yol boyunca sürükle.':'Levhayı sürükleyerek taşı. Turuncu noktadan döndür.';
 if(tool==='lines')return 'Sağ panelden bir hat seç veya yeni hat oluştur.';
 if(tool==='select'&&sel()?.k==='bus')return 'Güzergâhı düzenle ile durakları ve yolları değiştir.';
 if(tool==='select'&&sel()?.k==='busStop')return 'Durağı yol kenarında sürükleyerek taşı.';
 if(photoMode)return 'Orijinal görüntü • Düzenlemeye dönmek için Plan’a geç.';
 if(tool==='taper')return taperPlan?'Turuncu bölüm bir şerit daralacak. Sağ panelden onayla.':taperSelected()?.rec?'Turuncu noktadan uzunluğu ayarla. Sağ tıkla geçişi kaldır.':'Geçişi düzenlemek için yeşil noktaya tıkla.';
 if(tool==='select'&&isBay(sel()?.pockets?.[pocketIndex]))return 'Turuncu nokta konumu, mavi nokta genişliği, beyaz uçlar uzunluğu ayarlar. Shift + F ile yakınlaş.';
 if(bayKind(tool))return 'Cebin merkezini yerleştirmek için istediğin yol kenarına tıkla.';
 if(tool==='corner')return 'Beyaz noktayı seçerek köşeyi yuvarla. Sağ tıkla geri al.';
 if(pts.length&&tool!=='measure')return tool==='scale'?'İkinci noktayı seç.':'Tıkla ve devam et. Enter ile bitir. Esc ile iptal et.';
 return ({select:sel()?'Noktaları sürükle. Çizgiye çift tıklayarak nokta ekle.':'Bir nesne seç veya soldan çizim aracı aç. Tekerlekle yakınlaştır.',pan:'Haritayı sürükleyerek gez.',scale:'Ölçeği belirlemek için iki noktayı seç.',measure:'Noktalara tıkla. Enter ile ölçümü bitir.',split:'Yolun bölüneceği noktayı seç.',pocket:'Dönüş cebinin biteceği noktaya tıkla.',grass:'Alanı çiz. İlk köşeye tıkla veya Enter ile kapat.'})[tool]||(pointTool(tool)?'Yerleştirmek için tıkla. Esc ile seçime dön.':'İlk noktayı seç. Shift ile 45° aralıklara hizala.')
}
function redraw(keep=false){backdrop();render();inspector(keep);preview();ruler()}
function ruler(){let u=doc.scale||1,raw=92*u/z,pow=10**Math.floor(Math.log10(raw)),n=([5,2,1].find(s=>s*pow<=raw)||1)*pow;
 $('ruler').innerHTML=Number(n.toPrecision(3)).toLocaleString('tr-TR',{maximumSignificantDigits:4})+' '+(doc.scale?doc.unit:'px')+'<div style="width:'+round(n/u*z)+'px"></div>';
 $('percent').textContent='%'+fnum(z*100)
}
function camera(){
 $('world').setAttribute('transform','translate('+tx+' '+ty+') scale('+z+')');ruler();gridRender();preview()
}
function fit(){const w=v.clientWidth,h=v.clientHeight-32;if(w<=0||h<=0)return;
 z=Math.max(.0001,Math.min((w-28)/doc.W,Math.max(80,h-56)/doc.H));tx=(w-doc.W*z)/2;ty=(h-doc.H*z)/2;cursor=null;camera()}
function focusObject(){
 const o=sel();if(!o){fit();return}
 const t=o.pockets?.[pocketIndex];
 if(isBay(t)){focusBay(geoms.get(o.id),t);return}
 let g=geoms.get(o.id),p=o.p[0],pad=Math.max(width(o)||0,1);
 if(isService(o))pad=Math.max(pad,Math.min(36,Math.max(12,(g?.L||0)*.06)));
 if(o.k==='road')pad+=2*(o.walk+o.bike+o.lw);
 let dx=g?g.xmax-g.xmin:0,dy=g?g.ymax-g.ymin:0;
 const middle=g?[(g.xmin+g.xmax)/2,(g.ymin+g.ymax)/2]:p;
 const w=v.clientWidth,h=v.clientHeight-32;
 z=clamp(Math.min((w-72)/(dx+pad*3),(h-155)/(dy+pad*3)),.001,100);
 tx=w/2-middle[0]*z;ty=h/2-middle[1]*z;cursor=null;camera()
}
function zoomAt(f,x=v.clientWidth/2,y=(v.clientHeight-32)/2){let nz=clamp(z*f,.0001,300);tx=x-(x-tx)*nz/z;ty=y-(y-ty)*nz/z;z=nz;camera()}
const vPoint=e=>{const r=v.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
const worldPt=([a,b])=>[clamp((a-tx)/z,0,doc.W),clamp((b-ty)/z,0,doc.H)];
function snapPoint(p,e,k,except=0,vertex=-1){
 taperGuide=laneGuide=apronGuide=null;snapped=false;let u=p.slice();
 if(k==='median'&&tool==='median'&&!except&&pts.length>=3&&dist(p,pts[0])<9/z){
  snapped=true;return pts[0].slice()
 }
 if(e.shiftKey&&pts.length){
  const q=pts.at(-1),dir=Math.round(ang(q,p)/45)*Math.PI/4,l=dist(q,p);
  return [clamp(q[0]+Math.cos(dir)*l,0,doc.W),clamp(q[1]+Math.sin(dir)*l,0,doc.H)]
 }
 if(!doc.snap||e.altKey)return u;
 if(doc.grid){let n=gridInterval();u=p.map((a,i)=>clamp(Math.round(a/n)*n,0,i?doc.H:doc.W))}
 let test=k==='median'?o=>o.k==='median':(k==='stop'||k==='metro')?o=>o.k==='metro':(['road','dirt','circle','cross'].includes(k)?roadLike:null);
 if(k==='apron'){
  apronGuide=apronAnchor(p,except?geoms.get(except)?.o.level:defaults.apron.level);
  if(apronGuide){snapped=true;return apronGuide.p.slice()}
 }
 if(!test)return u;
 if(k==='road'||k==='dirt'){
  laneGuide=captureLane(p,k,except,vertex);
  const road=except?geoms.get(except)?.o:defaults[k];
  laneGuide=ringSnap(p,road,laneGuide);
  const old=road?.pins?.[vertex===0?0:1];
  if(k==='road'&&!(vertex>=0&&old?.n)){
   taperGuide=mergeSnap(p,road,except,vertex);
   if(taperGuide&&(!laneGuide||dist(p,taperGuide.q)*z<laneGuide.err+(laneGuide.gap||laneGuide.kind==="ring"?-.35:.15))){snapped=true;laneGuide=null;return taperGuide.q.slice()}
   taperGuide=null
  }
  if(laneGuide){snapped=true;return laneGuide.p.slice()}
 }
 let m=9/z;
 let n=k==='road'||k==='dirt'?null:nearest(p,test,m,except);
 if(k==='median'){
  const guide=medianSnap(p,except);
  if(guide&&(!n||guide.err<n.dist*z)){laneGuide=guide;snapped=true;return guide.p.slice()}
 }
 if(n){u=n.p;snapped=true;let g=n.g;
  for(let end of [g.samples[0],g.samples.at(-1)])if(dist(p,end)<m*.74)u=end.slice()
 }
 return u
}
function positionPin(o,p,e={}){
 if(streetItem(o.k)){const q=proposeStreet(o,p,true);if(q)Object.assign(o,q.a);return o}
 if(o.k==='busStop'){
  const q=proposeStop(p,o);if(q)Object.assign(o,q.o);return o
 }
 let q=snapPoint(p,e,o.k,o.id);
 if(o.k==='stop'){
  const target=tool==='stop'?targetMetro:0;
  if(target||doc.snap&&!e.altKey)return trackStation(o,q,target);
  o.track=0;o.p=[q];return o
 }
 if(o.k==='cross'&&o.align){
  let n=nearest(p,roadLike,14/z);
  if(n){q=n.p;o.angle=round(n.angle);o.w=round(width(n.o))}
 }
 o.p=[q];return o
}
let mainStyle=defaults.road,serviceStyle=null;
function setTool(k,keepId=0,repeating=false){
 gatePick=null;
 if(k==='corner')k='shapeEdit';
 laneGuide=apronGuide=null;
 if(k==='service'||k==='road'){
  if(k==='service'){
   serviceStyle??={...clone(templates.road),service:true,lw:Math.max(.1,round(mainStyle.lw*.77,3)),mark:'none',arrows:false,line:false};
   defaults.road=serviceStyle;k='road'
  }else if(!repeating)defaults.road=mainStyle
 }
 if(!Object.hasOwn(tools,k))return;
 if(k==='shapeEdit'&&!keepId&&sel()?.k==='road')keepId=selected;
 let group=layerFor[k];
 if(group&&locked(group)){toast('Önce '+layerInfo[group][0]+' katmanının kilidini aç.');tab='layers';inspector();return}
 if(group&&!canSee(group)){doc.layers[group].vis=true;render()}
 if(drag)endDrag(true);
 if((streetItem(k)||k==='pole'||k==='medEdit')&&!canSee('ways')){doc.layers.ways.vis=true;render()}
 if(k==='scale')modeAfterScale=tool==='measure'?'measure':'select';
 const resetBus=tool==='bus'&&editingBus;
 photoMode=false;extend=null;tool=k;cursor=null;pts=[];vertex=pocketIndex=-1;selected=keepId;snapped=false;prevTap=null;pickedMeasure=false;lastReading='';
 main.classList.remove('showleft','showright');
 tab=k==='pan'?'layers':'properties';initTransitTool(k);if(resetBus)render();
 if(k==='pole'){repeatPost=null;poleTarget='auto'}
 if(k==='shapeEdit'){shapePick=null;render()}
 if(k==='apron')render();
 if(k==='node')selectJointTool();
 if(k==='medEdit')beginMed(keepId);
 if(k==='taper'){taperPick=null;taperPlan=null;render()}
 if(k==='corner'){cornerPick=null;render()}
 if(k==='pocket'&&sel()?.dir)defaults.pocket.flow=sel().dir;
 backdrop();inspector();preview();v.style.cursor=k==='pan'?'grab':k==='select'?'default':'crosshair';
 if(streetItem(k)||k==='pole'||k==='medEdit'||k==='join'||k==='shapeEdit'||k==='apron')document.querySelector('nav [data-tool="'+k+'"]')?.scrollIntoView({block:'nearest'});
 if(k==='scale')toast('Mesafesini bildiğin iki noktaya tıkla.')
}
function selectId(id,index=-1){
 gatePick=null;
 plateSlot=0;
 const resetBus=tool==='bus'&&editingBus;editingBus=targetMetro=lastBusStop=0;waitingLine=null;
 extend=null;tool='select';selected=id;vertex=-1;cursor=null;pts=[];pocketIndex=index;tab=id?'properties':'layers';
 if(resetBus)render();v.style.cursor='default';inspector();preview()
}
function cancel(){
 if(drag){endDrag(true);return}
 if(gatePicking()){gateAction('gateCancel');return}
 if(tool==='bus'){selectId(editingBus||0);return}
 if(tool==='busStop'){if(waitingLine)setTool('bus');else selectId(transitById.has(lastBusStop)?lastBusStop:0);return}
 if(extend){selectId(extend.o.id);return}
 if(pts.length&&tool!=='scale'){pts=[];cursor=null;pickedMeasure=false;preview();return}
 if(photoMode){togglePhoto(false);return}
 if(tool==='shapeEdit'||bayKind(tool)||tool==='pocket'||tool==='split'||tool==='join'||tool==='stamp'){selectId(selected);return}
 if(pocketIndex>=0){selectId(selected);return}
 setTool('select');tab='layers';inspector()
}
function togglePhoto(on){
 if(!doc.src&&on)return;photoMode=on;backdrop();buttons();preview()
}
function dotHandle(p,active=false,c='#007957',r=4.6){return circle(p,r/z,active?c:'white',active?'white':c,1.6/z)}
function flag(p,t,color){
 return local(p,0,1/z,'<rect x="-9" y="-30" width="18" height="18" rx="5" fill="'+color+'" stroke="white" stroke-width="1"/>'+textAt([0,-21],t,'white',11,0,'middle','none'))
}
function controlPos(o,i){
 let g=geoms.get(o.id);
 if(!g?.drawFrames||g.o!==o)return o.p[i];
 if(i===0)return at(g,0);
 if(i===o.p.length-1)return at(g,g.L);
 const raw=project(g,o.p[i]),q=at(g,raw.s);
 return along(o.p[i],delta(q,raw.p),1)
}
function endFlags(o){
 return flag(controlPos(o,0),'A','#0c755d')+flag(controlPos(o,o.p.length-1),'B','#274e72')
}
function spanPreview(g,t,color='#dc7415'){
 if(isBay(t))return baySelection(g,t);
 let {begin,end}=pocketSpan(g,t),pts=pathFrames(g,Math.min(begin,end),Math.max(begin,end));
 return strip(pts,s=>pocketCenter(g,t,s),color,g.o.lw,'opacity=".65"')+dotHandle(at(g,end,pocketCenter(g,t,end)),true,color,6)
}
function pocketPos(g,t){let e=isBay(t)?baySpan(g,t).mid:t.at*g.L;return at(g,e,pocketCenter(g,t,e))}
function pocketCandidate(p){
 let n=nearest(p,o=>o.k==='road'&&objActive(o)&&(!selected||o.id===selected),Infinity);
 if(!n||n.dist>width(n.o)/2+20/z)return null;
 let t={...defaults.pocket,flow:n.o.dir||defaults.pocket.flow,at:n.s/n.g.L};
 if(t.uturn){t.side=-1;t.gap=t.gap||n.o.lw*2.5}
 return {...n,t}
}
function pocketsConflict(o){
 let g=shape(o),ranges=[];
 for(let t of o.pockets){let {begin,end,len}=pocketSpan(g,t);if(len<.01)return true;
  let a=Math.min(begin,end),b=Math.max(begin,end);
  if(ranges.some(r=>r.a<b-.001&&r.b>a+.001&&((isBay(t)||isBay(r.t))?extraSide(o,t)===extraSide(o,r.t):t.side===r.t.side&&t.flow===r.t.flow)))return true;
  ranges.push({a,b,t})
 }
 return false
}
function preview(){
 if(inSim)return;
 const c='#008261',o=sel(),k=tool,handle='#087059';let h='',toolsBar='',msg=baseHint();
 if(!photoMode&&(k==='bus'||k==='busStop')){
  const q=transitPreview();h=q.h;msg=q.msg;
  if(k==='bus'&&pts.length)toolsBar='<div class="float">'+ib('back','undo','Son seçimi geri al')+btn('finish',editingBus?'Kaydet':'Hattı oluştur','check','primary',onlyCalls(pts).length<2||isBusMark(pts.at(-1))?'disabled':'')+ib('cancel','close','İptal')+'</div>';
  if(k==='busStop'&&transitById.has(lastBusStop))toolsBar='<div class="float">'+btn('doneStops','Bitir','check','primary')+'</div>'
 }
 if(!photoMode&&k==='node')h+=jointDrawing();
 if(!photoMode&&k==='shapeEdit')h+=shapeOverlay();
 if(!photoMode&&k==='medEdit')h+=medOverlay();
 if(!photoMode&&k==='join'){
  const j=joinPreview(o,cursor);h+=j.h;msg=j.msg||msg
 }
 if(!photoMode&&k==='taper')h+=taperPreview();
 if(!photoMode&&k==='corner')h+=cornerHelpers();
 if(!photoMode&&k==='stamp'&&o&&geoms.has(o.id)){let q=stampPreview(geoms.get(o.id));h+=q.h;msg=q.msg;toolsBar='<div class="float">'+btn('endstamp','Bitir','check','primary')+'</div>'}
 if(o&&(k==='select'||k==='split'||k==='pocket')){
  let g=geoms.get(o.id);
  if(streetItem(o.k))h+=streetOverlay(o);
  else if(pointTool(o.k))h+=circle(o.p[0],symbolWidth(o)*.58+4/z,'none',c,2/z,'stroke-dasharray="'+5/z+' '+3/z+'"');
  if(g){
   if(o.k==='bus'){if(doc.showBusLines)h+=busArt(o,g)}
   else if(g.drawFrames||g.profiles)h+='<g opacity=".17">'+band(pathFrames(g),s=>outer(g,-1,s),s=>outer(g,1,s),c)+'</g>'+line(g.drawLine||g.samples,'#00ab81',1.45/z);
   else h+=line(g.samples,c,(width(o)||1)+3/z,'opacity=".16"')+line(g.samples,'#00ab81',1.45/z);
   if(o.k==='lot'){h+=lotGateOverlay(g.lot,o);if(g.lot?.doors.length)msg='Kapıyı taşımak için K işaretini sürükle. Ayarlarını görmek için tıkla.'}
   if(isService(o)&&doc.labels)h+=rideBoxes.map(b=>b.art).join('');
   if(roadLike(o))h+=endFlags(o);
   if(k==='select'&&o.k!=='bus'){
    h+=o.p.map((p,i)=>dotHandle(controlPos(o,i),i===vertex,c)).join('');
    if(o.pockets)h+=o.pockets.map((t,i)=>i===pocketIndex?spanPreview(g,t):dotHandle(pocketPos(g,t),true,'#d86a09',5)).join('')
   }
  }
 }
 if(!photoMode&&bayKind(k)&&cursor){let q=bayPreview(cursor);h+=q.h;msg=q.msg}
 if(!photoMode&&k==='pocket'&&cursor){
  let q=pocketCandidate(cursor);
  if(q){const g=shape({...q.o,pockets:[...q.o.pockets,q.t]});initRoad(g);
   h+=spanPreview(g,q.t);if(!o)h+=endFlags(q.o);
   msg=(q.t.flow>0?'A → B':'B → A')+' · '+(q.t.side>0?'Sağ':'Sol')+' dönüş · '+valLen(pocketSpan(g,q.t).len)}
 }
 if(k==='split'&&cursor){
  let q=nearest(cursor,t=>roadLike(t)&&objActive(t)&&(!selected||t.id===selected),20/z);
  if(doc.snap&&!freeSplit)q=splitSnap(cursor,q);
  if(q){
   h+=q.o.p.slice(1,-1).map(p=>dotHandle(p,false,'#dc692c',4)).join('')+dotHandle(q.p,true,'#e06a24',q.vertex?8:6);
   if(q.vertex)msg='Yol noktası yakalandı · '+q.vertex
  }
 }
 if(k==='measure'||k==='scale'||(defaults[k]&&!pointTool(k)&&k!=='pocket'&&k!=='bus')){
  let pathPts=pts.slice();
  if(cursor&&!pickedMeasure&&(pathPts.length||k!=='measure')&&(!pathPts.length||dist(pathPts.at(-1),cursor)>.01))pathPts.push(cursor);
  if(k==='measure'||k==='scale'){
   if(pathPts.length>1){
    let d=shape({p:pathPts,s:false}).L;
    h+=line(pathPts,'white',4/z)+line(pathPts,'#a73c82',2/z);
    let p=pathPts.at(-1);
    h+=textAt([p[0],p[1]-14/z],valLen(d),'#763160',13/z);
    lastReading=valLen(d)+' · '+(pathPts.length-1)+' bölüm'
   }else lastReading=pts.length?'Sonraki noktayı seç.':'Başlangıç noktasını seç.';
   if($('reading'))$('reading').textContent=lastReading
  }else if(pathPts.length>1){
   let temp=extend?{...extend.o,p:extend.atA?pathPts.slice().reverse():pathPts,pockets:[]}:{...defaults[k],p:pathPts};let g=shape(temp),w=width(temp)||1;
   const closing=k==='median'&&pts.length>=3&&cursor&&dist(cursor,pts[0])<.00001;
   if(closing)h+='<g opacity=".82">'+filledMedianArt({...temp,p:pts,rim:temp.w*.08,radius:0})+'</g>';
   if(k==='apron'&&pathPts.length>=3)h+='<g opacity=".82">'+['margin','walk','body','island'].map(stage=>apronArt(temp,stage)).join('')+'</g>';
   if(k==='building'&&pathPts.length>=3)h+=buildingArt(temp);
   if(k==='lot'&&pathPts.length>=3)h+=fill(pathPts,'#35648999')+textAt(pathPts[0],fnum(area(pathPts)*mapScale()**2)+' m²','#18568a',12/z);
   if(k==='grass')h+='<g opacity=".55">'+fill(pathPts,'#77cb70')+'</g>';
   if(k==='road'||k==='dirt'){
    initRoad(g);g.runs=[[0,g.L]];let q=roadArt(g);
    h+='<g opacity=".8">'+q.bottom+q.body+q.marks+q.arrows+'</g>';
    h+=endFlags(temp)
   }else if(!closing)h+=line(g.samples,k==='metro'?temp.tone:handle,Math.max(w,2/z),'opacity=".75" stroke-linecap="round"');
   msg=closing?valLen(area(pts),2)+' · Dolu refüj için tıkla':k==='median'&&pts.length>=3?'İlk noktaya tıkla ve alanı doldur · Enter ile açık bırak':valLen(g.L)+' · Enter ile bitir, Esc ile iptal et.'
  }
  h+=pts.map(p=>dotHandle(p,false)).join('');
  if(cursor&&!pickedMeasure){
   if(k==='road'&&taperGuide&&dist(cursor,taperGuide.q)<.0001){h+=guideDrawing(taperGuide);msg=taperGuide.text}
   else if((k==='road'||k==='dirt'||k==='median'&&laneGuide?.kind==='medianGap')&&laneGuide&&snapped){
    h+=laneMarkers(laneGuide);msg=laneGuide.text+' · '+(pts.length?'Enter ile bitir':'Alt ile serbest çiz')
   }else if(k==='apron'&&apronGuide&&snapped){
    h+=dotHandle(cursor,true,'#eb8011',5.6);msg=apronGuide.text+' · Bağlı köşe'
   }else h+=dotHandle(cursor,snapped,snapped?'#eb8011':handle)
  }
  if(pts.length&&!pickedMeasure&&k!=='scale'){
   toolsBar='<div class="float">'+ib('back','undo','Son noktayı geri al')+btn('finish','Bitir','check','primary',pts.length<(closedArea(k)?3:2)?'disabled':'')+ib('cancel','close','İptal')+'</div>'
  }
 }else if((streetItem(k)||k==='pole')&&cursor){
  const q=k==='pole'?poleProposal(cursor):proposeStreet(defaults[k],cursor);
  if(q){h+=streetOverlay(q.a,true);msg=k==='bump'?'Kasis · '+valLen(q.a.w)+' × '+valLen(q.a.depth):(q.a.mount==='median'?'Orta refüj':(q.a.side===1?'Sağ':'Sol')+' kenar')+' · '+fnum(q.a.angle)+'°'}
  else msg='Bir yolun üzerine gel.'
 }else if(pointTool(k)&&cursor&&k!=='busStop'){
  let temp=positionPin({...defaults[k]},cursor,{altKey:!snapped});h+='<g opacity=".8">'+objArt(temp)+labelArt(temp)+'</g>'+dotHandle(cursor,false,handle,2)
 }
 if(gatePicking()&&!photoMode){
  msg='Kapı eklemek için bir yol ucuna veya yolun kenarına tıkla. Esc ile vazgeç.';
  let label='Yol seç';
  if(cursor){
   const r=proposeGate(cursor);
   if(r.error){msg=r.error;h+=dotHandle(cursor,true,'#b95017')}
   else{
    const color=gateTone[r.use];label=gateNames[r.use];
    h+=line([r.edge,r.gate],color,4/z)+dotHandle(r.edge,true,color,6)+dotHandle(r.gate,true,color,6);
    msg=label+' · '+(r.i+1)+'. kenar · '+fnum(r.gap)+' m · Tıkla ve bağla'
   }
  }
  toolsBar='<div class="float">'+badge(label)+btn('gateCancel','Vazgeç','close')+'</div>'
 }
 if($('floating').dataset.last!==toolsBar){$('floating').innerHTML=toolsBar;$('floating').dataset.last=toolsBar}
 $('overlay').innerHTML=h;hint(msg);buttons()
}
function beginExtend(atA){
 const o=sel();if(!roadLike(o))return;
 setTool(o.k);extend={o,atA};pts=[(atA?o.p[0]:o.p.at(-1)).slice()];inspector();preview()
}
function repeatStyle(){
 const o=sel();if(!o)return;
 let style=clone(o);if(style.filled){style.filled=false;style.s=true}stripLinks(style);delete style.gates;delete style.id;delete style.p;if(style.manualArrows)style.manualArrows=[];if(style.pockets)style.pockets=[];
 if(streetItem(o.k))style.rid=0;
 if(o.stack){setTool('pole');repeatPost=style;if(style.mount==='median')poleTarget='median';inspector();return}
 if(style.edgeNodes)style.edgeNodes=[];delete style.medNodes;delete style.medCuts;delete style.junctionVertices;
 if(o.k==='road'){if(o.service)serviceStyle=defaults.road=style;else mainStyle=defaults.road=style}
 Object.assign(defaults[o.k],style);setTool(o.k,0,true)
}
function finish(closeMedian=false){
 if(tool==='medEdit'||tool==='shapeEdit'){selectId(sel()?.id||0);return}
 if(tool==='bus'){finishBus();return}
 if(tool==='busStop'){if(waitingLine)setTool('bus');else selectId(transitById.has(lastBusStop)?lastBusStop:0);return}
 if(tool==='stamp'){selectId(selected);return}
 if(tool==='taper'){if(taperPlan)splitRoad(taperPlan.p,taperPlan);else cancel();return}
 if(tool==='corner'){cancel();return}
 if(extend){
  if(pts.length<2)return;
  const {o,atA}=extend,L=shape(o).L;
  const keep=junctionPoints(o);
  historyPush();o.p=atA?[...pts.slice(1).reverse(),...o.p]:[...o.p,...pts.slice(1)];
  retainJunctions(o,keep);
  const length=shape(o).L;
  extendMed(o,atA,length,L);extendEdges(o,atA,length,L);
  remapAprons(doc,(id,u)=>id===o.id&&[id,clamp((u*L+(atA?length-L:0))/length,0,1)]);
  remapRoadTest(doc,v=>{if(v.id===o.id)v.at=(v.at*L+(atA?length-L:0))/length});
  for(let t of [...doc.items,...busMarks(doc)])if((onRoadObject(t)||isBusMark(t))&&t.rid===o.id)t.at=clamp((t.at*L+(atA?length-L:0))/length,0,1);
  if(o.pockets)for(let t of [...o.pockets,...o.manualArrows])t.at=clamp((t.at*L+(atA?length-L:0))/length,0,1);
  for(let c of doc.corners)for(let [key,u] of [['a','u'],['b','v']])if(c[key]===o.id)c[u]=clamp((c[u]*L+(atA?length-L:0))/length,0,1);
  const edge=atA?0:1,anchor=drawHints.get(pts.at(-1));
  if(o.pins)o.pins[edge]=null;
  if(anchor)attachRoadEnd(o,edge,anchor);
  extend=null;pts=[];cursor=null;bakeNetwork(new Set([o.id]));changed();render();selectId(o.id);return
 }
 if(tool==='measure'){
  if(pts.length<2)return;
  pickedMeasure=true;cursor=null;preview();return
 }
 if(pts.length<(closedArea(tool)?3:2)||!defaults[tool]||tool==='pocket')return;
 if(tool==='building'&&!sim.polygonValid(pts)){toast('Bina sınırı kendi üzerinden geçemez.');return}
 if(['apron','lot'].includes(tool)&&!sim.polygonValid(pts)){toast('Alan kendi üzerinden geçemez.');return}
 const filled=tool==='median'&&closeMedian===true;
 if(filled&&!sim.polygonValid(pts)){toast('Refüj sınırı kendi üzerinden geçemez.');return}
 let o=item(tool,pts);
 if(filled)Object.assign(o,{filled:true,s:false,radius:0,rim:o.w*.08});
 historyPush();
 if(roadLike(o))finishNetworkRoad(o,pts);
 else{
  if(tool==='apron')pts.forEach((p,i)=>setApronTie(o,i,drawHints.get(p)));
  doc.items.push(o)
 }
 pts=[];cursor=null;changed();render();selectId(o.id)
}
function place(p,e){
 if(tool==='medEdit'){medPlace(p);return}
 if(tool==='pole'){placePole(p);return}
 if(streetItem(tool)){
  const q=proposeStreet(defaults[tool],p);
  if(!q){toast('Yerleştirmek için yolun üzerine tıkla.');return}
  const o=item(tool,q.a.p,clone(q.a));
  historyPush();doc.items.push(o);changed();render();selectId(o.id);return
 }
 if(tool==='busStop'){placeBusStop(p);return}
 if(tool==='bus'){addVia(p);return}
 if(tool==='lines'){const o=pick(p);if(isService(o)||o?.k==='stop'||o?.k==='busStop')selectId(o.id);return}
 if(bayKind(tool)){placeBay(p);return}
 if(tool==='stamp'){placeStamp(p);return}
 if(tool==='taper'){taperClick(p);return}
 if(tool==='corner'){cornerClick(p);return}
 if(tool==='pocket'){
  let q=pocketCandidate(p);
  if(!q){toast('Cebi asfalt yolun üzerine yerleştir.');return}
  let {o,t,g}=q;
  if(t.uturn&&(o.dir||!separate(o))){toast('U dönüş cebi için orta refüjlü çift yönlü bir yol seç.');return}
  if(pocketSpan(g,t).len<o.lw*.6){toast('Seçilen yönde yaklaşım mesafesi yetersiz. Yönü değiştir veya daha ileri tıkla.');return}
  if(pocketsConflict({...o,pockets:[...o.pockets,t]})){toast('Bu tarafta zaten bir cep var. Konumunu veya uzunluğunu değiştir.');return}
  historyPush();o.pockets.push(t);changed();render();selectId(o.id,o.pockets.length-1);return
 }
 if(tool==='join'){placeJoin(p);return}
 if(tool==='split'){splitRoad(p,null,doc.snap&&!e.altKey);return}
 if(pointTool(tool)){
  const o=positionPin(item(tool,[p]),p,e);
  if(tool==='stop'&&targetMetro&&(!o.track||dist(o.p[0],p)>Math.max(15/z,o.w))){toast('Seçili metro hattının üzerine tıkla.');return}
  historyPush();doc.items.push(o);changed();render();selectId(o.id);return
 }
 let q=snapPoint(p,e,tool,extend?.o.id);
 if(pickedMeasure){pts=[];pickedMeasure=false}
 if(tool==='median'&&pts.length>=3&&dist(q,pts[0])<.00001){finish(true);return}
 if(closedArea(tool)&&pts.length>=3&&dist(q,pts[0])<9/z){finish();return}
 if(pts.length&&dist(q,pts.at(-1))<1.75/z)return;
 if(laneGuide?.anchor)drawHints.set(q,laneGuide.anchor);
 if(apronGuide)drawHints.set(q,apronGuide);
 pts.push(q);cursor=null;
 if(tool==='scale'&&pts.length===2){scaleDialog();return}
 preview()
}
function splitRoad(p,plan=null,snap=true){
 let fixed=plan&&geoms.get(plan.id);
 if(plan&&(!fixed||!objActive(fixed.o)))return;
 let hit=plan?{...project(fixed,p),g:fixed,o:fixed.o}:nearest(p,o=>roadLike(o)&&objActive(o)&&(!selected||selected===o.id),Infinity);
 if(!plan&&snap)hit=splitSnap(p,hit);
 if(!hit||hit.dist>width(hit.o)/2+12/z){toast('Bölmek istediğin yola tıkla.');return}
 let {g,o,s,owner}=hit;
 if(Math.min(g.L-s,s)<.2){toast('Yolun iki ucu arasında bir nokta seç.');return}
 let l=clone(o),r=clone(o);r.id=++uid;
 if(o.pockets){
  splitEdges(g,s,l,r);
  l.pockets=[];r.pockets=[];l.manualArrows=[];r.manualArrows=[];
  for(let m of o.manualArrows){
   const x=m.at*g.L;if(x<=s)l.manualArrows.push({...m,at:x/s});else r.manualArrows.push({...m,at:(x-s)/(g.L-s)})
  }
  for(let t of o.pockets){
   let {begin,end}=pocketSpan(g,t);
   if(isBay(t)&&!plan&&begin<s-.001&&end>s+.001){
    const left=s-begin,right=end-s;
    const count=t.count?clamp(Math.round(t.count*left/(left+right)),1,Math.max(1,t.count-1)):0;
    l.pockets.push({...t,at:1-left/(2*s),len:left,count});
    r.pockets.push({...t,at:right/(2*(g.L-s)),len:right,count:t.count?Math.max(1,t.count-count):0});
    continue
   }
   if((begin-s)*(end-s)<-.001){toast('Bir cebin içinden bölemezsin. Cebin dışında bir nokta seç.');return}
   const anchor=isBay(t)?baySpan(g,t).mid:end;
   if(Math.max(begin,end)<=s+.001)l.pockets.push({...t,at:clamp(anchor/s,0,1)});
   else r.pockets.push({...t,at:clamp((anchor-s)/(g.L-s),0,1)})
  }
 }
 l.p=o.p.slice(0,owner+1);r.p=o.p.slice(owner+1);
 if(dist(l.p.at(-1),hit.p)>.01)l.p.push(hit.p);if(dist(r.p[0],hit.p)>.01)r.p.unshift(hit.p.slice());
 if(l.p.length<2||r.p.length<2)return;
 const keep=junctionPoints(o);retainJunctions(l,keep);retainJunctions(r,keep);
 let transition=null;
 if(plan){
  let wide=plan.end?l:r,narrow=plan.end?r:l,flow=plan.flow;
  if(!narrow.dir&&taperCount(narrow)===2){
   if(narrow.pockets.some(t=>!isBay(t)&&t.flow!==flow)){toast('Bu yönde bir dönüş cebi var. Tek şeritte diğer trafik yönünü seç veya cebi taşı.');return}
   narrow.dir=flow;narrow.median='none'
  }else{
   let key=flow>0?'f':'b';
   if(narrow[key]<2){toast('Bu yönde azaltılabilecek şerit yok.');return}
   narrow[key]--
  }
  let deltaW=width(wide)-width(narrow);
  transition={a:wide.id,b:narrow.id,ea:plan.end,eb:1-plan.end,side:0,len:Math.max(.1,round(Math.min(shape(wide).L*.83,Math.max(wide.lw*5,deltaW*3.2)),2))}
 }
 if(transition&&dot(endDir(shape(l),1),endDir(shape(r),0))>-.1){
  toast('Bu viraj çok keskin. Daralmanın biteceği noktayı düz bir kesime taşı.');return
 }
 historyPush();
 for(let t of doc.tapers){
  if(t.a===o.id&&t.ea===1)t.a=r.id;
  if(t.b===o.id&&t.eb===1)t.b=r.id
 }
 for(let c of doc.corners)for(let [key,u] of [['a','u'],['b','v']])if(c[key]===o.id){
  let x=c[u]*g.L;if(x>s){c[key]=r.id;c[u]=(x-s)/(g.L-s)}else c[u]=x/s
 }
 for(let t of [...doc.items,...busMarks(doc)])if((onRoadObject(t)||isBusMark(t))&&t.rid===o.id){
  const x=t.at*g.L;
  if(x>s){t.rid=r.id;t.at=(x-s)/(g.L-s)}else t.at=x/s
 }
 remapRoadTest(doc,v=>{if(v.id!==o.id)return;const x=v.at*g.L;
  if(x>s+.00001||Math.abs(x-s)<.00001&&v.step>0){v.id=r.id;v.at=(x-s)/(g.L-s)}else v.at=x/s
 });
 remapAprons(doc,(id,u)=>id===o.id&&(u*g.L>s?[r.id,(u*g.L-s)/(g.L-s)]:[l.id,u*g.L/s]));
 splitMed(o,l,r,s,g.L);pinSplit(o,l,r);
 doc.items.splice(doc.items.indexOf(o),1,l,r);
 if(transition){
  taperPlan=null;taperPick=transition;cursor=null;
  rebuild();
  if(!taperSelected()?.rec)doc.tapers.push(transition);
  changed();redraw();return
 }
 changed();render();selectId(r.id);toast('Yol iki parçaya ayrıldı. B tarafı seçildi.')
}
function removeSelected(){
 let o=sel();if(!o||!objActive(o))return;
 if(pocketIndex>=0&&o.pockets?.[pocketIndex]){edit(()=>{o.pockets.splice(pocketIndex,1);pocketIndex=-1});return}
 if(vertex>=0&&o.p.length>(closedArea(o.k)||o.filled?3:2)){edit(()=>{const keep=junctionPoints(o);if(o.pins&&(vertex===0||vertex===o.p.length-1))o.pins[vertex?1:0]=null;o.ties?.splice(vertex,1);const old=o.p.slice();o.p.splice(vertex,1);remapLotEdges(o,old);retainJunctions(o,keep);if(roadLike(o))bakeNetwork(new Set([o.id]));vertex=-1});return}
 if(vertex>=0){toast('Daha az nokta olamaz. Yolun tamamını silmek için önce çizgiyi seç.');return}
 historyPush();
 if(o.k==='metro')for(let t of doc.items)if(t.k==='stop'&&t.track===o.id)t.track=0;
 if(o.k==='busStop')for(let t of doc.items)if(t.k==='bus'){t.order=busSequence(t).filter(id=>id!==o.id).filter((id,i,a)=>i===0||a[i-1]!==id);t.via=onlyCalls(t.order)}
 if(roadLike(o)||o.k==='median')for(let t of [...doc.items,...busMarks(doc)])if((onRoadObject(t)||isBusMark(t))&&t.rid===o.id)t.rid=0;
 doc.tapers=doc.tapers.filter(t=>t.a!==o.id&&t.b!==o.id);doc.corners=doc.corners.filter(c=>c.a!==o.id&&c.b!==o.id);doc.items.splice(doc.items.indexOf(o),1);changed();render();selectId(0)
}
function duplicate(){
 let o=sel();if(!objActive(o))return;
 if(isBay(o.pockets?.[pocketIndex])){act('bayRepeat');return}
 if(streetItem(o.k)){repeatStyle();toast('Kopyayı yerleştirmek için yola tıkla.');return}
 if(['bus','busStop','stop'].includes(o.k))return;
 const d=clone(o);stripLinks(d);delete d.gates;d.id=++uid;
 if(o.k==='metro')d.code=newCode('metro');
 for(let q of d.p){q[0]=clamp(q[0]+14/z,0,doc.W);q[1]=clamp(q[1]+14/z,0,doc.H)}
 historyPush();doc.items.push(d);if(roadLike(d))bakeNetwork(new Set([d.id]));changed();render();selectId(d.id)
}
function addVertex(o,p){
 if(!o||pointTool(o.k)||!objActive(o))return;
 const g=geoms.get(o.id),q=project(g,p);
 if(q.dist>Math.max(width(o)||0,10/z)||o.p.some(a=>dist(a,q.p)<2/z))return;
 edit(()=>{const keep=junctionPoints(o);vertex=q.owner+1;o.ties?.splice(vertex,0,null);const old=o.p.slice();o.p.splice(vertex,0,q.p);remapLotEdges(o,old);retainJunctions(o,keep)})
}
function handleAt(o,p,hitDist){
 if(!objActive(o)||o.k==='bus')return null;
 if(streetItem(o.k))return o.k!=='bump'&&dist(p,spinHandle(o))<hitDist/z?{type:'spin'}:null;
 let g=geoms.get(o.id),r=hitDist/z;
 let best=null;
 const active=o.pockets?.[pocketIndex];
 if(isBay(active)){
  for(let handle of bayHandles(g,active)){
   let d=dist(handle.p,p);if(d<r){r=d;best={type:handle.type,i:pocketIndex}}
  }
  if(best)return best
 }
 if(!pointTool(o.k))for(let [i,q] of o.p.entries()){
   let d=dist(p,controlPos(o,i));if(d<r){best={type:'vertex',i};r=d}
 }
 if(!best&&o.k==='lot')return gateGrip(g?.lot,p,hitDist);
 if(o.pockets)for(let [i,t] of o.pockets.entries()){
   let d=dist(p,pocketPos(g,t));if(d<r){best={type:'pocket',i};r=d}
 }
 return best
}
function startDrag(e,p,kind,o,idx){
 drag={type:kind,start:p,screen:vPoint(e),tx,ty,id:o?.id,i:idx,p:o?clone(o.p):null,changed:false};
 if((kind==='pocket'||kind.startsWith('bay'))&&isBay(o?.pockets?.[idx])){
  const g=geoms.get(o.id);
  drag.span=baySpan(g,o.pockets[idx]);drag.bayS=transitionProject(g,p).s
 }
 if(kind==='vertex'&&geoms.get(o.id)?.drawFrames)drag.offset=delta(o.p[idx],controlPos(o,idx));
 if(kind==='pan')v.style.cursor='grabbing'
}
function motion(e,p){
 let d=drag;if(!d)return;
 let a=vPoint(e);if(!d.changed&&dist(a,d.screen)<2.5)return;
 if(d.type==='pan'){tx=d.tx+a[0]-d.screen[0];ty=d.ty+a[1]-d.screen[1];camera();return}
 if(d.type==='lotGate'){moveLotGate(d,p);return}
 if(d.type==='node'){moveJoint(d,p);return}
 if(d.type==='shapeGrip'){shapeDrag(d,p,e);return}
 if(d.type==='medGrip'){medDrag(d,p);return}
 if(d.type==='tapAlign'){dragMergeAnchor(d,p);return}
 if(d.type==='taperGrip'){tapDrag(d,p);return}
 if(d.type==='stampMove'){moveStamp(p,d);return}
 if(d.type==='place'){if(e.pointerType==='touch'&&dist(a,d.screen)>9){d.type='pan';motion(e,p)}return}
 const o=sel();if(!o||o.id!==d.id)return;
 if(!d.changed){d.before=snapshot();d.changed=true}
 if(d.type==='spin'){
  o.face='free';let t=ang(o.p[0],p)-90;o.angle=round(normAngle(e.shiftKey?Math.round(t/15)*15:t),2)
 }else if(d.type==='vertex'){
  let q=snapPoint(d.offset?along(p,d.offset,1):p,e,o.k,o.id,d.i);o.p[d.i]=q.map((x,i)=>clamp(x,0,i?doc.H:doc.W));
 }else if(d.span){
  const g=geoms.get(o.id),t=o.pockets[d.i];
  dragBay(g,t,d,p);
  if($('baySize'))$('baySize').textContent=valLen(baySpan(g,t).len)+' × '+valLen(t.w)
 }else if(d.type==='pocket'){
  let g=geoms.get(o.id),n=project(g,p),t=o.pockets[d.i],old=t.at;
  t.at=clamp(n.s/g.L,0,1);if(pocketsConflict(o))t.at=old;
 }else if(pointTool(o.k))positionPin(o,p,e);
 else{
  let dx=p[0]-d.start[0],dy=p[1]-d.start[1];
  for(let q of d.p){dx=clamp(dx,-q[0],doc.W-q[0]);dy=clamp(dy,-q[1],doc.H-q[1])}
  o.p=d.p.map(q=>[q[0]+dx,q[1]+dy])
 }
 if((d.type==='vertex'||d.type==='move')&&!pointTool(o.k)){dragOutline(d,o);return}
 editFeedback(d)
}
function endDrag(revert=false){
 let d=drag;drag=null;if(!d)return;
 if(d.previewFrame)cancelAnimationFrame(d.previewFrame);
 if(d.type==='lotGate'){v.style.cursor='default';commitGateDrag(d,revert);return}
 if(d.changed&&d.before){
  const bad=d.type==='tapAlign'&&!mergeStillValid()||sel()?.k==='road'&&pocketsConflict(sel())||(sel()?.filled||['lot','building','apron'].includes(sel()?.k))&&!sim.polygonValid(sel().p)||
   d.type==='node'&&d.original.some(({o})=>shape(o).L<.012);
  if(revert||bad){doc=d.before;if(d.type==='shapeGrip')shapePick=null;if(bad)toast(d.type==='node'?'Bir yol sıfır uzunluğa indi. İşlem geri alındı.':sel()?.k==='road'?'Ceplerin çakışmasını önlemek için hareket geri alındı.':'Geçersiz köşe geri alındı.')}
  else{historyPush(d.before);finishLinkEdit(d);changed()}
  render();inspector(true);preview()
 }
 v.style.cursor=photoMode||space||tool==='pan'?'grab':tool==='select'?'default':'crosshair'
}
v.onpointerdown=e=>{
 if(e.button===2)return;
 if(main.classList.contains('showleft')||main.classList.contains('showright')){main.classList.remove('showleft','showright');return}
 v.focus({preventScroll:true});v.setPointerCapture(e.pointerId);
 const a=vPoint(e),p=worldPt(a);
 if(e.pointerType==='touch'){
  touches.set(e.pointerId,a);
  if(touches.size>1){endDrag(true);const [b,c]=[...touches.values()];pinch={center:mix(b,c,.5),l:Math.max(1,dist(b,c))};return}
 }
 if(space||tool==='pan'||photoMode||e.button===1){startDrag(e,p,'pan');return}
 if(gatePicking()){commitGate(p);return}
 if(e.target.closest('.question')&&tool==='select'){toast(unknown[+e.target.closest('.question').dataset.qi][2]);return}
 if((a[0]-tx)/z<0||(a[1]-ty)/z<0||(a[0]-tx)/z>doc.W||(a[1]-ty)/z>doc.H){startDrag(e,p,'pan');return}
 const double=prevTap&&performance.now()-prevTap.ts<350&&dist(a,prevTap.p)<5&&prevTap.k===tool;
 prevTap={ts:performance.now(),p:a,k:tool};
 if(tool==='node'){downJoint(e,p);return}
 if(tool==='shapeEdit'){shapeDown(e,p);return}
 if(tool==='medEdit'&&medDown(e,p))return;
 if(tool==='taper'&&alternativeAnchor(p)&&e.pointerType!=='touch'){const hit=alternativeAnchor(p);moveMergeTo(hit.t,hit.side);return}
 if(tool==='taper'&&tapGrip(p)){startDrag(e,p,'taperGrip');return}
 if(tool==='taper'){
  const t=taperHit(p);
  if(t?.rec?.auto&&dist(p,taperAnchor(t))<=10/z){
   chooseTaper(t);startDrag(e,p,'tapAlign');drag.base=t;return
  }
 }
 if(tool==='stamp'&&brush!=='erase'){
  let g=geoms.get(selected),hit=g&&closestStamp(g,p);if(hit){startDrag(e,p,'stampMove',sel());drag.hit=hit;return}
 }
 if(tool!=='select'){
  if(double&&pts.length>=2){finish();prevTap=null;return}
  startDrag(e,p,'place');return
 }
 const o=sel(),h=handleAt(o,p,e.pointerType==='touch'?13:7);
 if(h){pocketIndex=h.type==='pocket'||h.type.startsWith('bay')?h.i:-1;vertex=h.type==='vertex'?h.i:-1;inspector(true);preview();startDrag(e,p,h.type,o,h.i);return}
 let hit=pick(p);if(hit?.k==='bus'){selectId(hit.id);return}
 const bi=hitBay(hit,p);
 if(bi>=0){selectId(hit.id,bi);startDrag(e,p,'pocket',hit,bi);return}
 if(double&&hit&&hit.id===selected){addVertex(hit,p);prevTap=null;return}
 selectId(hit?.id||0);
 if(hit)startDrag(e,p,'move',hit);
 else startDrag(e,p,'pan')
};
v.onpointermove=e=>{
 const a=vPoint(e),p=worldPt(a);
 if(touches.has(e.pointerId))touches.set(e.pointerId,a);
 if(pinch){
  if(touches.size===2){
   let [b,c]=[...touches.values()],center=mix(b,c,.5),l=Math.max(1,dist(b,c));tx+=center[0]-pinch.center[0];ty+=center[1]-pinch.center[1];zoomAt(l/pinch.l,...center);pinch={center,l}
  }return
 }
 $('coords').textContent=round(p[0],1)+' , '+round(p[1],1)+' px';
 if(drag){motion(e,p);return}
 if(photoMode||space||tool==='pan'){v.style.cursor='grab';return}
 if(gatePicking()){cursor=p;v.style.cursor='crosshair';preview();return}
 if(tool==='select'){
  if(e.target.closest('.question')){hint(unknown[+e.target.closest('.question').dataset.qi][2]);return}
  v.style.cursor=handleAt(sel(),p,7)?'move':pick(p)?'pointer':'default';hint(baseHint());return
 }
 if(tool==='node'){hoverJoint=nearbyJoint(p)?.id||0;v.style.cursor=hoverJoint?'move':'default';preview();return}
 if(tool==='split'){freeSplit=e.altKey;cursor=p;preview();return}
 if(tool==='taper')v.style.cursor=alternativeAnchor(p)?'pointer':tapGrip(p)||taperHit(p)?.rec?.auto?'grab':taperHit(p)?'pointer':'crosshair';
 if(tool==='shapeEdit'){cursor=p;v.style.cursor=shapeTarget(p)?'grab':'crosshair';preview();return}
 cursor=(streetItem(tool)||tool==='pole'||tool==='join'||tool==='medEdit'||tool==='bus'||tool==='busStop'||bayKind(tool)||tool==='stamp'||tool==='corner'||tool==='taper')?p:snapPoint(p,e,tool,extend?.o.id);preview()
};
v.onpointerup=e=>{
 touches.delete(e.pointerId);
 if(pinch){if(!touches.size)pinch=null;return}
 const d=drag;endDrag();if(d?.type==='place'||d?.type==='stampMove'&&!d.changed)place(d.start,e)
};
v.onpointercancel=e=>{touches.delete(e.pointerId);if(!touches.size)pinch=null;endDrag(true)};
v.onpointerleave=()=>{if(!drag){cursor=null;$('coords').textContent='';preview()}};
v.oncontextmenu=e=>{e.preventDefault();if(photoMode)return;if(tool==='shapeEdit'){shapeErase(worldPt(vPoint(e)));return}if(tool==='medEdit'){medPlace(worldPt(vPoint(e)),true);return}if(tool==='stamp'){placeStamp(worldPt(vPoint(e)),true);return}if(tool==='taper'){taperClick(worldPt(vPoint(e)),true);return}if(tool==='corner'){cornerClick(worldPt(vPoint(e)),true);return}if(pts.length)finish();else if(tool==='select'){let h=handleAt(sel(),worldPt(vPoint(e)),8);if(h?.type==='vertex'){vertex=h.i;removeSelected()}}};
v.onwheel=e=>{e.preventDefault();if(drag)return;cursor=null;zoomAt(Math.exp(-clamp(e.deltaY*(e.deltaMode?18:1),-350,350)*.0019),...vPoint(e))};
