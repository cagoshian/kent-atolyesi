const btn=(act,label,ic='',cls='',extra='')=>'<button data-act="'+act+'" class="'+cls+'" '+extra+'>'+(ic?icon(ic):'')+esc(label)+'</button>';
const ib=(act,ic,title,extra='',cls='')=>btn(act,'',ic,'icon '+cls,'title="'+esc(title)+'" aria-label="'+esc(title)+'" '+extra);
const cap=t=>'<h4>'+t+'</h4>',sect=(s,c='')=>'<section class="'+c+'">'+s+'</section>',flex=(...s)=>'<div class="flex">'+s.join('')+'</div>',tip=s=>'<p class="tip">'+s+'</p>',heading=(s,t='')=>'<div class="heading"><h2>'+esc(s)+'</h2>'+t+'</div>',badge=s=>'<span class="badge">'+esc(s)+'</span>',note=s=>'<div class="note">'+s+'</div>';
const field=(t,v)=>'<div class="field"><span class="lab">'+esc(t)+'</span>'+v+'</div>';
const tag=(key,t)=>'data-prop="'+key+'" aria-label="'+esc(t)+'"';
const number=(key,t,v,min=.1,max=5000,step=.5,suffix='px')=>field(t,'<div class="num"><input type="number" '+tag(key,t)+' min="'+min+'" max="'+max+'" step="'+step+'" value="'+round(v,4)+'"><span>'+esc(suffix)+'</span></div>');
const string=(key,t,v,ph='')=>field(t,'<input type="text" maxlength="90" '+tag(key,t)+' placeholder="'+esc(ph)+'" value="'+esc(v)+'">');
const choice=(key,t,v,dict)=>field(t,'<select '+tag(key,t)+'>'+Object.entries(dict).map(([k,name])=>'<option value="'+k+'" '+(String(v)===k?'selected':'')+'>'+esc(name)+'</option>').join('')+'</select>');
const check=(key,t,v)=>'<label class="check">'+esc(t)+'<input '+tag(key,t)+' type="checkbox" '+(v?'checked':'')+'></label>';
const step=(key,t,v)=>field(t,'<div class="step">'+ib('step','minus','Azalt','data-key="'+key+'" data-d="-1" '+(v<=1?'disabled':''))+'<input type="number" '+tag(key,t)+' min="1" max="6" value="'+v+'">'+ib('step','plus','Artır','data-key="'+key+'" data-d="1" '+(v>=6?'disabled':''))+'</div>');
const seg=(key,t,v,options)=>field(t,'<div class="segments">'+options.map(([a,b])=>btn('prop',b,'',a===v?'on':'','data-key="'+key+'" data-v="'+a+'"')).join('')+'</div>');
const color=(v)=>field('Renk','<div class="swatches">'+['#cd2858','#196ddb','#078863','#e38320','#824abd','#263944'].map(c=>'<button title="'+c+'" style="background:'+c+'" class="swatch '+(c===v?'on':'')+'" data-act="prop" data-key="tone" data-v="'+c+'"></button>').join('')+'<input type="color" value="'+v+'" '+tag('tone','Özel renk')+'></div>');
const details=(id,t,s)=>'<details data-more="'+id+'"><summary>'+esc(t)+'</summary>'+s+'</details>';
const nameField=o=>string('name','Ad',o.name,'İsteğe bağlı');
const angleField=o=>number('angle','Döndür',o.angle,-360,360,5,'°');
const smoothField=o=>check('s','Virajları yumuşat',o.s);
const levelField=o=>seg('level','Yol seviyesi',o.level,[[-1,'Tünel'],[0,'Zemin'],[1,'Köprü']]);
const dirField=o=>seg('dir','Trafik yönü',o.dir,[[0,'Çift yön'],[1,'A → B'],[-1,'B → A']]);
const inlineTag=s=>'<span class="caps">'+esc(s)+'</span>';
function roadPreview(o){
 let w=width(o),dirt=o.k==='dirt',x=22,span=208,t=span/w,y=6,h=58,inner='<rect x="22" y="6" width="208" height="58" rx="4" fill="'+(dirt?o.tone:pavement)+'"/>';
 let count=dirt?1:lanes(o,1)+lanes(o,-1);
 if(!dirt&&separate(o)){let m=(centerOf(o)+w/2-o.mw/2)*t;inner+='<rect x="'+(x+m)+'" y="6" height="58" width="'+o.mw*t+'" fill="'+(o.median==='grass'?'#8bc77e':'#d4d5c6')+'" stroke="#ffffff" stroke-width=".75"/>'}
 for(let d of [-1,1]){
  let n=dirt?(d===(o.dir||1)?1:0):lanes(o,d),lw=dirt?w:o.lw,origin=dirt?-d*w/2:o.dir?-d*w/2:centerOf(o)+d*separate(o)/2;
  for(let i=0;i<n;i++){
   let cx=x+(w/2+origin+d*lw*(i+.5))*t;
   if(i&&o.laneLines&&doc.showLaneLines)inner+=path('M'+(cx-d*lw*t/2)+' 6v58','#fafafa',1,'stroke-dasharray="5 4"');
   if(!dirt||o.dir){
    if(!o.arrows||!doc.showArrows||o.arrowMode==='manual')continue;
    const type=dirt?'straight':(d===1?o.arrowsF:o.arrowsB)[i]||'straight';
    if(type==='uturn'||type==='all'){inner+=local([cx,35],d===1?0:180,Math.min(9,lw*t*.36),arrowGlyph(type,'white'));continue}
    let q=['auto','straight','bothR','bothL'].includes(type)?'M-13 0H12M5-6L12 0 5 6':type==='none'?'':'M-13 0H1';
    if(['right','bothR','sides'].includes(type))q+='M-4 0Q1 0 1 4V9M-3 5 1 9 5 5';
    if(['left','bothL','sides'].includes(type))q+='M-4 0Q1 0 1-4V-9M-3-5 1-9 5-5';
    inner+=local([cx,35],d===1?-90:90,Math.min(1,lw*t/26),path(q,'#fff',2.4,'stroke-linecap="round"'))
   }
   else inner+=path('M82 6v58M170 6v58','#f7d49a',10)
  }
 }
 if(!dirt&&o.laneLines&&doc.showLaneLines&&!o.dir&&!separate(o)&&o.mark!=='none')inner+=path('M'+(x+(centerOf(o)+w/2)*t)+' 6v58','#fff',1.4,o.mark==='dash'?'stroke-dasharray="6 4"':'');
 return '<svg class="dgm" viewBox="0 0 252 70">'+inner+textAt([11,54],'A','#526e6a',10)+textAt([11,17],'B','#526e6a',10)+path('M11 39v-12m-3 3 3-3 3 3','#526e6a',1.3)+'</svg>'
}
function layersPanel(){
 let s='';
 if(doc.src)s+=sect('<div class="photo-sample"><img src="'+doc.src+'" alt=""><div><b>Kuşbakışı</b><small>'+doc.W+' × '+doc.H+' px</small></div>'+ib('bg','image','Görseli değiştir','','push')+'</div><div class="spread"><span>Görsel opaklığı</span><b class="rangeval" id="alpha">%'+doc.opacity+'</b></div><input type="range" aria-label="Görsel opaklığı" min="0" max="100" id="opacity" value="'+doc.opacity+'">');
 else s+=sect(btn('bg','Görsel ekle','image','full'));
 let list='';
 for(let [k,[name,i,c]] of Object.entries(layerInfo)){
  if(!doc.city&&['coast','tags','notes'].includes(k)||!doc.src&&k==='image')continue;
  let n=doc.items.filter(o=>layerFor[o.k]===k).length,canLock=!['tags','notes','coast','image'].includes(k),l=doc.layers[k];
  list+='<div class="layer '+(l.vis?'':'off')+'"><div class="tile" style="color:'+c+';background:'+c+'16">'+icon(i)+'</div><span>'+name+'</span><small class="push">'+(canLock?n:k==='notes'?unknown.length:'')+'</small>'+(canLock?ib('lock',l.lock?'lock':'unlock',name+(l.lock?' kilidini aç':' katmanını kilitle'),'data-key="'+k+'"',l.lock?'locked':''):'')+ib('vis',l.vis?'eye':'hide',name+(l.vis?' gizle':' göster'),'data-key="'+k+'"')+'</div>'
 }
 s+=sect(cap('Katmanlar')+'<div class="layerlist">'+list+'</div>'+check('doc.showLaneLines','Şerit çizgileri',doc.showLaneLines)+check('doc.showArrows','Trafik yönü okları',doc.showArrows)+check('doc.labels','Nesne adları',doc.labels)+busVisibility()+stopSizeField());
 s+=sect('<div class="heading"><h4>Ölçek</h4>'+badge(doc.scale?'1 px ≈ '+valLen(1):'Piksel')+'</div>'+btn('scale',doc.scale?'Ölçeği değiştir':'İki noktayla ayarla','measure','full')+(doc.scale?btn('unscale','Ölçeği sıfırla','','link'):tip('Mesafeyi stud veya metre ile tanımlayabilirsin.'))+details('grid','Izgara ayarları',number('doc.gridSize','Izgara aralığı',doc.gridSize,1,2000,1)+check('doc.grid','Izgarayı göster',doc.grid)+check('doc.snap','Yakalama',doc.snap)));
 return s
}
function pocketFields(o,t,key){
 let available=o?.dir?[ [o.dir,o.dir>0?'A → B':'B → A'] ]:[[1,'A → B'],[-1,'B → A']];
 return seg(key+'flow','Yaklaşım yönü',o?.dir||t.flow,available)+(!o||t.uturn||!o.dir&&separate(o)?check(key+'uturn','U dönüş cebi',t.uturn):'')+(t.uturn?((o?number(key+'gap','Refüj açıklığı',t.gap||o.lw*2.5,.1,50000,.5):'')+tip('Cep bitiminde refüj kendiliğinden açılır.')):seg(key+'side','Sürücüye göre dönüş',t.side,[[-1,'Sola dönüş'],[1,'Sağa dönüş']]))+flex(number(key+'len','Toplam uzunluk',t.len,.1,50000,1),number(key+'taper','Geçiş kısmı',t.taper,0,50000,1))
}
function pocketList(o){
 let s=cap('Yol cepleri')+'<div class="pocketTools">'+btn('addPocket','Dönüş','pocket','mini')+btn('addParking','Park','parking','mini')+btn('addMinibus','Otobüs','minibus','mini')+'</div>';
 if(!o.pockets.length)return sect(s);
 let g=geoms.get(o.id)||shape(o);
 o.pockets.forEach((t,i)=>{
  const active=i===pocketIndex,len=pocketSpan(g,t).len;
  if(isBay(t)){
   s+='<div class="card"><div class="spread">'+btn('pchoose',(i+1)+'. '+info(t.kind)+' · '+(t.side<0?'Sol':'Sağ'),t.kind,'mini','data-i="'+i+'"')+ib('pdelete','trash','Cebi sil','data-i="'+i+'"','danger')+'</div><small>'+valLen(len)+' × '+valLen(t.w)+'</small></div>';
   return
  }
  s+='<div class="card"><div class="spread">'+btn('pchoose',(i+1)+'. '+(t.uturn?'U dönüşü':t.side>0?'Sağ':'Sol')+' · '+(t.flow>0?'A → B':'B → A'),'pocket','mini '+(active?'on':''),'data-i="'+i+'"')+ib('pdelete','trash','Cebi sil','data-i="'+i+'"','danger')+'</div>';
  if(active)s+=pocketFields(o,t,'p.')+number('p.at','Cebin bitişi · A noktasından',round(t.at*100,2),0,100,.1,'%')+tip('Turuncu noktayı yol boyunca sürükleyebilirsin.')+(len+.01<t.len?note('Bu tarafta '+valLen(len)+' yer var. Cep bu mesafeye kısaltıldı.'):'')+(t.taper>len*.85?tip('Geçiş, cep uzunluğunun en fazla %85’idir.'):'');
  s+='</div>'
 });
 return sect(s)
}
function arrowsPanel(o){
 if(!o.arrows)return '';
 let rows='';
 for(let dir of [1,-1]){
  let n=lanes(o,dir);if(!n)continue;
  let key=dir===1?'arrowsF':'arrowsB';
  rows+=cap(dir===1?'A → B':'B → A');
  for(let i=0;i<n;i++){
   let side=n===1?'':(i===0?' (sol)':i===n-1?' (sağ)':'');
   rows+=choice(key+'.'+i,(i+1)+'. şerit'+side,o[key][i]||'auto',laneOptions)
  }
 }
 return details('laneArrows','Şerit yön okları',tip('Şeritler sürücünün solundan sağına sayılır. Seçtiğin ok, sonraki kavşakta bağlayıcıdır. Otomatik ok yalnızca gidiş yönünü gösterir.')+rows+(doc.showArrows?'':note('Katmanlar sekmesinde yön okları gizli.')))
}
function objPanel(o,editing){
 if(o.k==='lot')return lotPanel(o,editing);
 if(o.k==='building'||o.k==='poi')return buildingPanel(o,editing);
 if(o.k==='apron')return apronPanel(o,editing);
 if(streetItem(o.k))return streetPanel(o,editing);
 if(isService(o))return servicePanel(o,editing);
 if(o.k==='stop')return stationPanel(o,editing);
 if(o.k==='busStop')return busStopPanel(o,editing);
 let k=o.k,g=editing&&geoms.get(o.id),measure=g?(k==='grass'||o.filled?valLen(area(o.p),2):valLen(g.L)):'',title=editing?({road:'Yol',grass:'Alan'}[k]||info(k)):info(k);
 if(o.filled)return sect(heading('Dolu refüj',badge(measure))+choice('kind','Kaplama',o.kind,surface)+
   choice('curb','Bordür',o.curb,curbNames)+(o.curb==='none'?'':number('rim','Bordür kalınlığı',o.rim,0,500,.1))+
   number('radius','Köşe yuvarlama',o.radius,0,5000,.25)+tip('Köşeleri sürükle. Kenara çift tıklayarak nokta ekle.'));
 if(o.service)title='İç yol';
 let s=heading(title,editing?badge(measure||'Seçili'):badge('Yeni'));
 if(roadLike(o)){
  if(!editing&&k==='road'&&!o.service)s+='<div class="flex">'+[[1,'1 + 1'],[2,'2 + 2'],[3,'Tek yön']].map(([i,t])=>btn('preset',t,'','mini','data-i="'+i+'"')).join('')+'</div>';
  s+=roadPreview(o)+'<div class="spread"><small>Taşıt yolu genişliği</small><b>'+valLen(width(o))+'</b></div>'+dirField(o);
  if(k==='road'){
   let counts=[];if(o.dir!==-1)counts.push(step('f','A → B şerit',o.f));if(o.dir!==1)counts.push(step('b','B → A şerit',o.b));
   s+=flex(...counts)+number('lw','Şerit genişliği',o.lw,.1,2500,.25);
   if(!o.dir){
    s+=flex(choice('median','Orta refüj',o.median,{none:'Yok',...surface}),o.median==='none'?choice('mark','Orta çizgi',o.mark,{dash:'Kesikli',solid:'Sürekli',double:'Çift çizgi',none:'Yok'}):number('mw','Refüj genişliği',o.mw,.1,1000,.25))
   }
   if(editing&&separate(o))s+=medOpen(o)+btn('separatePair','Yönleri ayrı yollara çevir','split','full mini');
   if(!editing&&separate(o)&&!extend)s+=check('splitDirections','Yolu ayrı parçalara böl',splitDirections)+tip(splitDirections?'İki tek yönlü yol ve ortadaki refüj ayrı ayrı düzenlenir.':'İki yön ve orta refüj tek yol olarak çizilir.');
   if(editing)s+=btn('nodes','Bağlantıları düzenle','node','full mini')+(o.dual?tip('Bu yönde yaptığın değişiklikler karşı taşıt yolunu etkilemez.'):'');
   if(editing)s+=forkLinkControl(o);
   s+=check('laneLines','Şerit çizgileri',o.laneLines)+(doc.showLaneLines?'':tip('Katmanlar sekmesinde tüm şerit çizgileri gizli.'));
   if(editing)s+=taperButtons(o);else s+=tip('Turuncu yol eksenini, mavi şerit merkezini yakalar. Aynı seviyedeki kesişimler otomatik bölünür. Alt ile serbest çiz.');
  }else s+=number('w','Yol genişliği',o.w)+check('tracks','Tekerlek izleri',o.tracks);
  if(editing&&k==='road'&&isBay(o.pockets[pocketIndex]))return bayEdit(o,o.pockets[pocketIndex]);
  if(editing&&k==='road'&&o.pockets.length&&pocketIndex>=0)return sect(heading('Yol',badge(measure))+tip('A ve B, yolun başlangıç ve bitiş noktalarıdır.'))+pocketList(o)+sect(btn('pback','Yol ayarlarına dön','road','full'));
  let side=k==='road'?number('bike','Bisiklet yolu',o.bike,0,500,.25)+check('line','Kenar çizgileri',o.line)+check('outline','Beyaz dış kontur',o.outline):color(o.tone);
  return sect(s)+(k==='road'?parkingPanel(o):'')+(k==='road'?sect((editing?btn('shapeOpen','Asfalt düzenle','shapeEdit','full shapeOpen'):'')+walkPanel(o)+(separate(o)?choice('curb','Refüj bordürü',o.curb,curbNames):''))+sect(arrowModePanel(o,editing)):'')+(editing&&k==='road'?pocketList(o):'')+sect(levelField(o)+nameField(o)+smoothField(o)+(k==='dirt'?check('arrows','Yön oklarını çiz',o.arrows):'')+details('road','Kenarlar ve görünüm',side))+(editing?sect(flex(btn('extendA','A’dan uzat'),btn('extendB','B’den uzat'))+btn('splitSel','Bu yolu böl','split','full')+btn('joinSel','Yolları birleştir','join','full')+btn('sameStyle','Aynı stille çiz','copy','full')):'')
 }
 if(k==='grass')s+=choice('fill','Alan türü',o.fill,fills)+(o.fill==='custom'?color(o.tone):'')+number('alpha','Opaklık',o.alpha,0,100,5,'%')+nameField(o)+tip('En az üç köşe belirle. İlk köşeye tıkla veya Enter ile kapat.');
 if(k==='median'||k==='circle'){
  s+=choice('kind','Kaplama',o.kind,surface)+choice('curb','Bordür',o.curb,curbNames)+(k==='circle'?walkPanel(o,false):'')+number('w',k==='median'?'Refüj genişliği':'Dış çap',o.w);
  s+=k==='median'?smoothField(o)+tip('Dolu refüj için en az üç köşe çizip ilk noktaya tıkla. Açık refüj için Enter ile bitir.'):number('ring','Dairesel yol genişliği',o.ring,0,1000)+tip('Mavi halka şerit ortasını gösterir. Yakalanan yol uçları kavşakla birlikte taşınır. Asfalt düzenle ile giriş ve çıkış köşelerini ayrı ayrı yuvarlayabilirsin.')
 }
 if(editing&&k==='median')s+=medOpen(o);
 if(k==='cross')s+=choice('kind','İşaret',o.kind,{cross:'Yaya geçidi',stop:'Dur çizgisi',yield:'Yol ver çizgisi'})+flex(number('w','En',o.w),number('depth','Derinlik',o.depth,.1,1000,.25))+angleField(o)+check('align','Yol açısına ve enine uydur',o.align);
 if(k==='text')s+=string('name','Yazı',o.name)+number('w','Yazı boyutu',o.w)+angleField(o)+color(o.tone);
 return sect(s)
}
function inspector(keep=false){
 let box=$('inspector'),old=keep?box.scrollTop:0,expanded=keep?all('details[open]').map(e=>e.dataset.more):[],s='',bottom='',o=sel();
 if(tab==='layers')s=layersPanel();
 else if(tool==='node')s=jointPanel();
 else if(tool==='pole')s=poleHelp();
 else if(tool==='shapeEdit'){s=shapePanel();bottom=btn('finish','Bitir','check','full primary')}
 else if(tool==='medEdit')s=medPanel();
 else if(tool==='lines')s=servicesPanel();
 else if(tool==='bus'){
  s=busPanel();
  bottom=btn('finish',editingBus?'Kaydet':'Hattı oluştur','check','primary',pts.length<2?'disabled':'')+btn('cancel','Vazgeç')
 }
 else if(tool==='busStop')s=busStopPanel(null,false);
 else if(tool==='taper')s=taperPanel();
 else if(tool==='corner')s=cornerPanel();
 else if(tool==='stamp'&&o){s=stampPanel(o);bottom=btn('endstamp','Yerleştirmeyi bitir','check','primary full')}
 else if(extend)s=sect(heading('Yolu uzat')+tip(extend.atA?'Yeni noktalar A ucuna eklenir.':'Yeni noktalar B ucuna eklenir.')+tip('Yön ve şerit sayıları korunur. Enter ile bitir.')+btn('cancel','Vazgeç','close','full'));
 else if(bayKind(tool))s=bayToolPanel(tool,o);
 else if(tool==='pocket')s=sect(heading('Dönüş cebi')+tip('Yolda cebin biteceği noktaya tıkla. Tek yönlü yollarda yön otomatik seçilir.')+pocketFields(o,defaults.pocket,'')+tip('Geçiş kısmı, şeridin kademeli genişlediği bölümdür. Sol cep için gidiş şeritleri dışa kayar.')+btn('cancel','Vazgeç','close','full'));
 else if(tool==='join')s=joinPanel(o);
 else if(tool==='split')s=sect(heading('Yolu böl')+tip('İç noktalar turuncuya döndüğünde tam oradan bölebilirsin. Alt ile serbest kes. İki parça birbirinden bağımsız düzenlenir. Ceplerin ortasından bölme yapılamaz.')+btn('cancel','Vazgeç','close','full'));
 else if(tool==='scale'||tool==='measure')s=sect(heading(info(tool))+tip(tool==='scale'?'Gerçek uzaklığını bildiğin iki noktayı seç.':'Ölçüm için sırayla noktalara tıkla. Enter ile ölçümü bitir.')+'<div class="card" id="reading">Başlangıç noktasını seç.</div>'+btn(tool==='scale'?'cancel':'clearMeasure',tool==='scale'?'İptal':'Ölçümü temizle','close','full')+(tool==='measure'?btn('scale','Ölçek belirle','measure','full'):''));
 else if(gatePicking()){s=lotPanel(o,true);bottom=btn('gateCancel','Yol seçimini iptal et','close','full')}
 else if(o&&tool==='select'){
  s=objPanel(o,true);
  if(!roadLike(o)&&!['bus','busStop','stop'].includes(o.k))s+=sect(btn('sameStyle','Aynı stille çiz','copy','full'));
  bottom=ib('focus','fit','Seçime odaklan (Shift + F)')+(!streetItem(o.k)?btn('duplicate','Çoğalt','copy'):'')+btn('delete',vertex>=0?'Noktayı sil':pocketIndex>=0?'Cebi sil':'Sil','trash','danger');
  if(['bus','busStop','stop'].includes(o.k))bottom=btn('lines','Hatlar','lines')+btn('delete','Sil','trash','danger');
  else if(isBay(o.pockets?.[pocketIndex]))bottom=btn('pback','Bitir','check','primary')+btn('delete','Cebi sil','trash','danger');
  else if(!pointTool(o.k))s+=sect(tip('Çizgiye çift tıklayarak nokta ekle. Bir noktayı seçip Delete ile kaldır.'))
 }else if(defaults[tool])s=objPanel(defaults[tool],false);
 else s=sect(heading('Çizim seç')+tip('Haritadaki bir yolu, alanı veya işareti seçerek özelliklerini değiştir.')+btn('startRoad','Yeni yol çiz','road','full primary')+btn('layers','Katmanları göster','layers','full'))+sect(cap('Proje özeti')+['ways','rail','bus','areas','mark'].map(k=>'<div class="spread">'+layerInfo[k][0]+'<b>'+doc.items.filter(o=>layerFor[o.k]===k).length+'</b></div>').join('')+'<div class="spread">Toplam yol uzunluğu<b>'+valLen(doc.items.filter(roadLike).reduce((a,o)=>a+shape(o).L,0))+'</b></div>');
 box.innerHTML=s;$('selectedActions').innerHTML=bottom;
 all('details').forEach(el=>el.open=expanded.includes(el.dataset.more));box.scrollTop=old;buttons()
}
function updateProp(key,val){
 if(key==='splitDirections'){splitDirections=!!val;inspector(true);preview();return}
 if(gateChange(key,val)||shapeUpdate(key,val)||streetEdit(key,val)||medUpdate(key,val))return;
 if(key==='placedName'){
  const o=transitById.get(lastBusStop);if(o)edit(()=>o.name=String(val));return
 }
 if(key==='stationTrack'){
  const o=sel();if(o?.k==='stop')edit(()=>{if(+val)trackStation(o,o.p[0],+val);else o.track=0});return
 }
 if(key.startsWith('bay.')&&bayKind(tool)){
  const name=key.slice(4);bayStyle[tool][name]=name==='paint'||name==='continuous'?!!val:+val;
  inspector(true);preview();return
 }
 if(key==='taperLen'){taperChange('len',+val);return}
 if(key==='tapEnd'||key==='tapFlow'){if(taperPlan){taperPlan[key==='tapEnd'?'end':'flow']=+val;inspector(true);preview()}return}
 if(key==='arrowMode'){setArrowMode(val);return}
 if(key==='cornerRadius'){
  cornerRadius=val;let c=matchCorner(cornerPick);if(c?.record)applyCorner(c,false,val);else{inspector(true);preview()}return
 }
 if(key.startsWith('doc.')){
  const name=key.slice(4);edit(()=>doc[name]=val);return
 }
 const active=tool==='select'?sel():null,target=active||defaults[tool];if(!target)return;
 if(key==='code')val=String(val).trim().slice(0,14)||newCode(target.k);
 if(key.startsWith('arrowsF.')||key.startsWith('arrowsB.')){
  const [a,i]=key.split('.');
  let arrows=target[a].slice();while(arrows.length<=+i)arrows.push('auto');arrows[+i]=val;
  if(active)edit(()=>active[a]=arrows);
  else{target[a]=arrows;inspector(true);preview()}
  return
 }
 let t=key.startsWith('p.')?active?.pockets[pocketIndex]:target;if(!t)return;
 key=key.split('.').at(-1);if(typeof t[key]==='number')val=+val;
 if(key==='at')val=clamp(val/100,0,1);
 let next=clone(target),obj=t===target?next:next.pockets[pocketIndex];obj[key]=val;
 if(key==='service'&&next.k==='road'&&target.service!==val){
  if(!active){setTool(val?'service':'road');return}
  next.lw=clamp(round(next.lw*(val?.77:1/.77),3),.1,2500);
  if(val){next.line=false;next.mark='none';next.arrows=false}
 }
 if(key==='uturn'&&val){obj.side=-1;if(active)obj.gap=obj.gap||active.lw*2.5}
 if(key==='gap')obj.gap=+val;
 if(isBay(obj)){const g=geoms.get(active.id);obj.at=baySpan(g,obj).mid/g.L}
 if(key==='dir'&&val&&next.pockets){
  if(target.dir&&target.dir!==val){
   next.manualArrows.forEach(m=>m.flow=-m.flow);[next.f,next.b]=[target.b,target.f];[next.arrowsF,next.arrowsB]=[target.arrowsB,target.arrowsF];
  }
  next.pockets.forEach(p=>{if(isBay(p))return;if(p.flow!==val&&active){
   let L=shape(active).L;p.at=clamp(p.at-p.flow*p.len/L,0,1)
  }p.flow=val});
 }
 if(key==='type'&&next.k==='sign'&&val==='limit'&&!next.speed)next.speed=50;
 if(key==='kind'&&next.k==='cross')next.depth=val==='stop'?1:3;
 if(next.k==='circle')next.ring=Math.min(next.w*.475,next.ring);
 if(next.k==='road'&&active&&pocketsConflict(next)){toast('Aynı taraftaki cepler çakışıyor. Konumu veya uzunluğu değiştir.');inspector(true);return}
 if(active){
  if(photoMode)togglePhoto(false);
  edit(()=>{
   const newLevel=roadLike(active)&&key==='level'&&active.level!==next.level;
   Object.assign(active,next);
   if(newLevel){
    delete active.pins;
    bakeNetwork(new Set([active.id]))
   }
  })
 }
 else{Object.assign(target,next);inspector(true);preview()}
}
