// Traffic scope, polygon selection and POI inspector.
function scopeButtons(){
 const has=live().region?.polygon?.length>=3;
 return sect(heading('Simülasyon alanı')+
  '<div class="scopeBtns">'+sb('drawRegion','Bölge çiz','apron','primary')+sb('city','Tüm şehir','city')+'</div>'+
  (has?sb('savedRegion','Kayıtlı bölgeyi aç','map','full mini'):'')+
  tip('Birden fazla kavşakta trafik oluşturabilir veya haritadan tek bir kavşak seçebilirsin.'))
}
function regionLeft(){
 const y=$('siteList')?.scrollTop||0;
 if(regionTool){
  left.innerHTML='<div class="sHead"><div class="heading"><h2>Alan seçimi</h2>'+badge('Bölge')+'</div></div>'+
   sect(heading('Sınırı çiz')+tip('Haritaya sırayla tıklayıp bölgenin köşelerini işaretle. En az üç köşe seç. İlk noktaya tıkla veya Enter ile tamamla.')+
   tip('Haritayı sürükleyip yakınlaştırabilirsin. Sağ tık son köşeyi siler. Esc seçimi iptal eder.')+
   tip('Şehir genelindeki yolculukların yalnızca çizdiğin alandan geçen kısmı görünür. Dışarıdaki araçlar da yoluna devam eder.'))+
   '<div class="sFoot">'+sb('map','Kavşak haritası','map','full')+'</div>';return
 }
 const d=district,{places}=d.net;
 const items=places.slice().sort((a,b)=>Number(b.custom>=0)-Number(a.custom>=0)||Number(a.kind==='gate')-Number(b.kind==='gate'));
 left.innerHTML='<div class="sHead">'+heading('Yolculuk noktaları',badge(String(places.length)))+
 '<p>'+d.net.origins.length+' çıkış noktası · '+places.filter(q=>q.building).length+' bina</p>'+
 '<div class="segments">'+['Tümü','POI','Bina'].map((s,i)=>sb('filterPOI',s,'',(d.filter||0)===i?'on':'',sx('i',i))).join('')+'</div></div>'+
 '<div id="siteList">'+(items.filter(t=>!d.filter||(d.filter===1?!t.building:t.building)).map(t=>sb('spot','<i class="sNumber '+(t.custom>=0?'rgCustom':t.kind==='gate'?'rgGate':'')+'">'+icon(t.building?'building':t.kind==='main'?'road':'pin')+'</i><span><b>'+esc(t.name)+'</b><small>'+placeKinds[t.kind]+' · '+(t.options.length?t.options.length+' hedef':t.receives?'Sadece varış':'Rota yok')+'</small></span>','','simRow'+(d.focus===t?' selected':''),sx('i',t.id))).join('')||tip('Bu grupta nokta yok.'))+'</div>'+
 '<div class="sFoot">'+sb('newPOI','POI ekle','plus','full')+sb('map','Kavşak haritası','map','full')+'</div>';
 $('siteList').scrollTop=y
}
function previewRoutes(d){
 return d.preview&&d.focus?routeChoices(d.net,d.focus,d.preview):[]
}
function routePicker(d){
 const options=previewRoutes(d),k=d.variant||0,v=options[k]||options[0];
 if(!v)return '';
 return (options.length>1?
  '<div class="routeOptions" role="group" aria-label="Rotalar">'+options.map((o,i)=>sb('routeVariant',
   '<strong>Rota '+(i+1)+'</strong><small>'+Math.round(o.L)+' m</small>','',i===k?'on':'',
   sx('i',i)+' aria-pressed="'+(i===k)+'"')).join('')+'</div>':
  metric('Rota uzunluğu',Math.round(v.L)+' m'))+
  metric('Geçilen kavşak',v.gates)+directionPreview(d,options,v)+sb('routeZoom',options.length>1?'Rotalara sığdır':'Rotaya sığdır','fit','full mini')+modePreview(d)
}
function regionPanel(){
 if(regionTool)return sect(heading('Bölge çiz')+metric('Köşe sayısı',regionTool.ps.length)+tip('Sınır kapanınca görünüm bu bölgeye odaklanır. Mevcut rotalar ve POI’ler korunur.')+sb('finishRegion','Bölgeyi tamamla','check','primary full','',regionTool.ps.length<3)+sb('cancelRegion','İptal','close','full'));
 const d=district,t=d.focus,net=d.net,c=d.cars.find(c=>c.id===d.chosen);
 const ready=regionReady(d);
 let out=sect(heading(d.zone.length?'Seçili bölge':'Tüm şehir',badge(net.crossings.size+' kavşak'))+
  '<p class="sDesc">'+(net.size.estimate?'Yaklaşık ölçek · ':'')+net.places.length+' nokta · '+d.rate.toLocaleString('tr-TR')+' yolculuk/sa</p>'+
  pacePicker()+flareMessage(net.flares)+'<div class="scopeBtns">'+sb('configureRegion','Talep','sliders','mini')+sb('newPOI','POI ekle','pin','mini'+(d.placing?' on':''))+'</div>'+
  crosswalkToggle()+'<label class="check">Yeni yolculuk üret<input type="checkbox" id="regionArrivals" '+(d.arrivals?'checked':'')+'></label>'+
  (!ready?note('Birbirine ulaşabilen iki hedef gerekiyor. Planda Bina çiz veya yol yakınlarına iki POI ekle.'):'')+
  (net.unreachable.length?sb('detached',net.unreachable.length+' POI yola bağlanamadı','warn','full mini'):'')+
  (d.placing?note('Yeni nokta için haritada yola yakın bir konum seç. Esc ile iptal edebilirsin.'):'')
  ,'fxHeader');
 out+=sect('<div class="heading">'+cap('Canlı trafik')+sb('results','Sonuçlar','listStats','link')+'</div>'+
   '<div class="fxCounts">'+(d.zone.length?[['rN','İçeride'],['rIn','Girdi'],['rOut','Çıktı'],['rThru','Transit']]:[['rN','Yolda'],['rQ','Duran'],['rD','Vardı'],['rO','Sırada']]).map(([id,t])=>'<div><b id="'+id+'">0</b>'+t+'</div>').join('')+'</div>'+
   (d.zone.length?tip('Sayaçlar bu alanı, yolculuk süreleri ve sonuçlar tüm şehri kapsar.'):'')+metric('Ortalama yolculuk','<span id="rAvg">—</span>')+metric('Eşzamanlı geçiş izni','<span id="rPass">0</span>')+'<div class="note" id="rWarn" hidden></div>');
 out+=operationsPanel(d)+modePanel(d);
 if(d.inspection)out+=parkingDetail(d);
 else if(c){
  out+=sect(heading(c.bus?'Otobüs '+esc(c.bus.line.code):'Araç '+c.id,si('clearPick','close','Seçimi kaldır'))+
    '<div class="rgTrip">'+esc(c.r.a.key)+' → '+esc(c.r.b.key)+'</div><div id="rgInfo"></div>'+sb('routeZoom','Rotaya sığdır','fit','full mini'))
 }else if(t){
  const access=geoms.get(t.road),block=geoms.get(t.house);
  out+=sect(heading(t.name,si('clearPick','close','Seçimi kaldır'))+metric(placeKinds[t.kind],t.options.length+' hedef')+
   (block&&!t.building?metric('Bina',esc(block.o.name||'Bina '+block.o.id)):'')+
   (access?metric('Erişim yolu',esc(short(access))):'')+
   (t.options.length?field('Varış noktası','<select id="previewOD">'+t.options.map((o,i)=>'<option value="'+i+'" '+(d.preview===o?'selected':'')+'>'+esc(o.target.name)+'</option>').join('')+'</select>')+routePicker(d):tip(t.receives?'Yalnız bu noktaya ulaşan rotalar var.':'Bu nokta kullanılabilir bir yola bağlı değil.'))+
    (t.custom>=0?sb('editPOI','POI düzenle','pin','full mini',sx('i',t.custom)):''))
 }else out+=sect(cap('Yolculukları incele')+tip('Bir araca tıklayarak rotasını ve hızını gör. Otopark veya park cebi seçerek boş yerleri incele. Bir noktadan varış yeri seçerek rotaları karşılaştır. Seçtiğin rota sarı, alternatifler mavi kesikli çizgiyle gösterilir.')+
   '<div class="rgLegend"><span>POI</span><span>Bina</span><span>Eklenen POI</span></div>'+
   sb('marks',d.showPoints?'Noktaları gizle':'Noktaları göster',d.showPoints?'hide':'eye','full mini'));
 return out+parkingPanelLive(d)+sect(cap('Simülasyon alanı')+'<div class="scopeBtns">'+sb('drawRegion','Bölge çiz','apron','mini')+(d.zone.length?sb('city','Tüm şehir','city','mini'):live().region?.polygon?.length?sb('savedRegion','Kayıtlı alan','map','mini'):sb('map','Kavşaklar','map','mini'))+'</div>'+tip('Alan değiştirince trafik kaldığı yerden sürer. Mod ve talep değişikliği süreyi sıfırlar. POI’ler ve bölge sınırı projeyle kaydedilir.'))
}
function regionPlayer(){
 if(regionTool){
  player.innerHTML='<div class="rgDraw"><b>'+regionTool.ps.length+' köşe</b>'+si('undoPoint','undo','Son noktayı kaldır',!regionTool.ps.length)+sb('cancelRegion','İptal')+sb('finishRegion','Tamamla','check','primary','',regionTool.ps.length<3)+'</div>';
  hint('Köşeleri tıkla · Enter ile bitir · Sağ tıkla geri al · Esc ile vazgeç');return
 }
 const d=district,off=!regionReady(d)||!!d.failed;
 player.innerHTML='<div class="sRead fxRead"><b id="fxClock"></b><span id="fxRun"></span><span id="fxNow"></span></div>'+
 '<div class="sActions">'+sb('play',playing?'Duraklat':d.clock?'Devam et':'Başlat',playing?'pause':'play','primary','',off)+si('step','skip','Tek adım · 0,1 sn',off)+si('restart','reset','Başa dön')+
 '<div class="segments">'+stops.map((x,i)=>sb('rate',String(x).replace('.',',')+'×','',x===rate?'on':'',sx('i',i))).join('')+'</div>'+sb('jump','+1 dk','','fxJump','title="Bir dakika ilerlet ve duraklat"',off)+si('results','listStats','Sonuçlar')+'</div>';
 hint(d.placing?'POI konumunu haritada seç. Esc ile iptal et.':'Araca tıklayarak yolculuğunu incele · Boşluk oynatır veya duraklatır · F haritayı sığdırır');
 regionStats()
}
function regionStats(){
 const d=district,visible=d.cars.filter(c=>visibleCar(d,c)),stopped=visible.filter(c=>c.v<stopSpeed).length;
 const txt=(id,x)=>{const el=$(id);if(el)el.textContent=x};
 if($('fxRun'))$('fxRun').classList.toggle('live',playing);
 txt('fxClock',fmtTime(d.clock));txt('fxRun',(d.fast?'Agresif':'Normal')+' · '+visible.length+' araç');txt('fxNow',d.done+' varış');
 txt('rN',visible.length);txt('rIn',d.inCount);txt('rOut',d.outCount);txt('rThru',d.transit);txt('rQ',stopped);txt('rD',d.done);txt('rO',d.queued);txt('rPass',d.passes);txt('rAvg',d.done?sn(d.elapsed/d.done):'—');
 parkingStats(d,txt);
 operationsStats(d,txt);
 const rides=d.riders.bus+d.riders.metro,all=d.total+rides;
 txt('rChanged',d.riders.changed);txt('rAuto',d.total);txt('rBus',d.riders.bus);txt('rMetro',d.riders.metro);
 txt('rShare',all?'%'+(100*rides/all).toFixed(1).replace('.',','):'—');
 const warn=$('rWarn'),slow=d.cars.filter(c=>c.still>=600);
 if(warn){
  warn.hidden=!d.failed&&!slow.length;
  warn.textContent=d.failed||(slow.length?slow.length+' araç en az 1 dk bekliyor. İlk araç #'+slow[0].id+'.':'')
 }
 const c=d.cars.find(q=>q.id===d.chosen);
 if(c&&$('rgInfo')){
  if(c.bus){$('rgInfo').innerHTML=busInfo(c);return}
  $('rgInfo').innerHTML=(c.r.routeCount>1?metric('Seçilen rota',c.r.routeNo+' / '+c.r.routeCount):'')+metric('Sürücü',c.style)+metric('Hız',Math.round(c.v*3.6)+' km/sa')+metric('Kalan yol',Math.ceil(c.r.L-c.s)+' m')+metric('Kavşaklar',c.idx+' / '+c.r.gates.length)+
    (c.r.leave?metric('Çıkış',esc(parkAccessName(c.r.leave))):'')+
    (c.r.arrive?metric('Park yeri',esc(parkAccessName(c.r.arrive)))+metric('Hedefe uzaklık',Math.round(c.r.walk)+' m'):d.parking.spaces.length?metric('Varış','Yol kenarında duruş'):'')+
    (c.dynLine!=null?metric('Durma çizgisi',lineShift(c,c.r.gates[c.idx])):'')+
    (c.bus?'':metric('Kalkış beklemesi',sn((c.born-c.created)/10))+metric('Yolda toplam duruş',sn((d.times.active.get(c)?.ticks||0)/10)))+
    metric('Durum',esc(c.reason||'İlerliyor')+(c.blockedBy?' · #'+c.blockedBy:''))
 }
}
function activeWay(){
 const d=district,c=d.cars.find(c=>c.id===d.chosen);
 if(c)return c.r.way;
 const opts=previewRoutes(d),choice=opts[d.variant]||opts[0];
 return choice&&itinerary(d.net,d.focus,choice).way
}
function regionScene(){
 const d=district,ps=regionTool?.ps||d.zone;
 if(ps.length){
  const pts=ps.map(screen);
  if(pts.length>=3){
   ctx.beginPath();ctx.rect(0,0,w,h);ctx.moveTo(...pts[0]);for(const p of pts.slice(1))ctx.lineTo(...p);ctx.closePath();
   ctx.fillStyle='rgba(12,33,40,.41)';ctx.fill('evenodd')
  }
  const line=regionTool?ps:ps.concat([ps[0]]);
  trail(line,'#123f49b0',4);trail(line,'#79ffda',2,[8,4]);
  if(regionTool){
   if(regionTool.hover)trail([last(ps),regionTool.hover,ps[0]],'#ffcd56',2,[6,4]);
   for(const [i,p] of pts.entries()){disc(p,i===0?8:5,i===0?'#006953':'#167762');if(i===0)print(p,'1','#fff',10)}
  }
 }
 if(regionTool)return;
 const path=activeWay();
 if(d.showPoints||d.placing){
  const seen=[];
  const sorted=d.net.places.slice().sort((a,b)=>Number(b.custom>=0)-Number(a.custom>=0)||Number(b.kind==='gate')-Number(a.kind==='gate'));
  for(const t of sorted){
   const p=screen(t.p),custom=t.custom>=0;
   if(p[0]<-20||p[1]<-20||p[0]>w+20||p[1]>h+20)continue;
   const s=clamp(d.net.size.len*z*.26,3.2,6);
   if(t!==d.focus&&!custom&&seen.some(q=>dist(q,p)<s*2.9))continue;
   seen.push(p);
   if((custom||t===d.focus)&&t.anchor){
    const link=[t.p,t.wall||t.p,t.anchor];
    if(t===d.focus){trail(link,'#153d4a',3.4);if(t.wall)disc(screen(t.wall),4,'#ffd056','#29403e')}
    trail(link,'#fff',1.6,[4,3])
   }
   const color=!t.receives&&!t.options.length?'#808c92':custom?'#286ad4':t.building?'#c25d11':'#008267';
   disc(p,custom?Math.max(6,s+2):s,color,'#fff',custom?2:1.35);
   if(custom)disc(p,1.8,'#fff','')
  }
 }
 if(path){
  if(d.focus)for(const [i,o] of previewRoutes(d).entries())if(i!==(d.variant||0)){
   const pts=itinerary(d.net,d.focus,o).way.pts;
   trail(pts,'#18374cc9',5.5);trail(pts,'#8ad9ff',2.7,[7,5])
  }
  trail(path.pts,'#463814bd',6.4);trail(path.pts,'#ffcf50',3.3);
  const num=clamp(Math.round(path.L*z/100),1,35);
  for(let i=0;i<num;i++)arrow(path,(i+.5)/num,'#ffde68',6.5);
  for(const [p,label,bg] of [[path.pts[0],'A',blue],[last(path.pts),'B',green]]){disc(screen(p),10,bg);print(screen(p),label,'#fff')}
 }
 const rider=d.cars.find(c=>c.id===d.chosen);
 if(rider?.r.arrive){
  const t=rider.r.target;
  trail([rider.r.arrive.p,t.wall||t.p,t.p],'#17bf9b',2.4,[4,4]);disc(screen(t.p),6,'#067e68','#fff',1.5)
 }
 if(d.focus)disc(screen(d.focus.p),12,'#0000','#ffdc52',3)
}
function regionCar(p){
 return closest(p,district.cars.filter(c=>visibleCar(district,c)),c=>screen(c.body.p),Math.max(8,district.net.size.len*z*.6))
}
function paintRegion(){
 const d=district;
 car.save();
 if(d.zone.length){
  car.beginPath();car.moveTo(...screen(d.zone[0]));for(const p of d.zone.slice(1))car.lineTo(...screen(p));car.closePath();car.clip()
 }
 paintSpaces(d);paintTrains(d);
 for(const c of d.cars){
  if(!visibleCar(d,c))continue;
  car.globalAlpha=Math.min(1,(16-(c.parkTicks||0))/7,c.r.leave?1:(d.clock-c.born+1)/4);
  const u=playing?clamp(carry/100,0,1):1,b=c.body,a=c.previous;
  const A=(1-u)*(a.backing?-1:1),B=u*(b.backing?-1:1);
  const pos=mix(a.p,b.p,u),v=unit([a.u*A+b.u*B,a.v*A+b.v*B]);
  const selected=c.id===d.chosen,L=z*d.net.size.len;
  if(selected){
   car.beginPath();car.arc(...screen(pos),Math.max(9,L*.67),0,TAU);car.fillStyle='#fffac154';car.fill();car.strokeStyle='#ffc847';car.lineWidth=2.5;car.stroke()
  }
  if(c.bus){paintMidi(c,pos,v,selected);continue}
  const color=selected?'#ffcf4a':swatches[c.paint%swatches.length];
  if(L<6){
   car.save();car.translate(...screen(pos));car.rotate(Math.atan2(v[1],v[0]));
   car.fillStyle=c.brake?'#ff7a57':color;car.strokeStyle='#112e43';car.lineWidth=1;
   car.beginPath();car.roundRect(-3.6,-2,7.2,4,1.3);car.fill();car.stroke();car.restore()
  }else paintCar(pos,v,color,c.brake)
 }
 for(const plan of d.net.lightPlans)paintLights(plan,d.clock);
 const lot=d.inspection?.t;
 if(lot?.lot){
  car.globalAlpha=1;
  const badges=gateBadges(lot.lot);
  for(const [i,{r,use}] of lot.gates.entries()){
   const p=screen(badges[i]);
   car.beginPath();car.moveTo(...screen(r.gate));car.lineTo(...p);car.strokeStyle=gateTone[use];car.lineWidth=2;car.stroke();
   car.beginPath();car.arc(...p,11.5,0,TAU);car.fillStyle=gateTone[use];car.fill();
   car.strokeStyle='white';car.lineWidth=1.5;car.stroke();car.fillStyle='white';
   car.font='700 '+(r.number>9?9.5:10.5)+'px Inter, sans-serif';car.fillText('K'+r.number,p[0],p[1]+.5)
  }
 }
 car.restore()
}

function saveScope(fn){
 historyPush();doc.simulation??={rules:[],stud:0,hatch:false};
 const cfg=regionSettings(live().region);fn(cfg,live());
 live().region=regionSettings(cfg);changed()
}
function beginDistrict(local,fit=true,net=null){
 stop();$('feedback').textContent='';n=m=warning=piece=held=focusInput=fleet=regionTool=null;overview=true;editingCurve=false;buildProfile();
 const cfg=regionSettings(live().region);
 if(local&&!polygonValid(cfg.polygon)){goMap();return}
 const zone=local?cfg.polygon:[];
 const show=district?.showPoints??true;
 if(fit&&district&&!net){
  Object.assign(district,{zone,cfg,inCount:0,outCount:0,transit:0,chosen:0,focus:null,preview:null,inspection:null,placing:false});
  district.net.zone=zone;
  for(const c of district.cars){c.inArea=visibleCar(district,c);c.entered=false;c.counted=false}
 }else district=newDistrict(zone,cfg,net||regionNetwork(zone,cfg));
 district.showPoints=show;
 main.classList.remove('showleft','showright');
 if(fit)fitMap();refresh()
}
function changeDistrict(fn,reuse=false){
 const d=district;stop();saveScope(fn);
 if(quick()!==d.fast){compile();reuse=false}
 beginDistrict(!!d.zone.length,false,reuse?d.net:null)
}
function regionProgress(d){
 if(d.chosen&&!d.cars.some(c=>c.id===d.chosen&&visibleCar(d,c))){d.chosen=0;renderRight(true);draw()}
 if(d.failed||!d.arrivals&&!d.cars.length&&!d.queued&&!d.ops.trains.length){stop();regionPlayer()}
 regionStats();vehicle()
}
function regionFrame(now){
 if(!inSim||!playing||!district||regionTool)return;
 const d=district,old=d.clock;
 if(prev)carry+=Math.min(350,now-prev)*rate;prev=now;
 while(carry>=100&&!d.failed){carry-=100;tickRegion(d)}
 if(old!==d.clock)regionProgress(d);else vehicle();
 if(playing)raf=requestAnimationFrame(regionFrame)
}
function districtDialog(){
 stop();regionPlayer();
 const d=district,cfg=d.cfg;
 openDialog('Yolculuk talebi',
  field('Saatlik yolculuk talebi','<input id="regionRate" type="number" min="0" max="15000" step="1" value="'+cfg.rate+'">')+
  tip('0 seçersen şerit ve kavşak yükü tahminine göre saatte '+d.net.autoRate.toLocaleString('tr-TR')+' yolculuk hedeflenir. Otomobille gidenler giriş doluysa sırada bekler.')+
  flex(field('Park yeri arayan araçlar (%)','<input id="regionParkShare" aria-label="Park yeri arayan araçlar (%)" type="number" min="0" max="100" step="1" required value="'+cfg.parkShare+'">'),
   field('Park arama mesafesi (m)','<input id="regionWalkPark" aria-label="Park arama mesafesi (m)" type="number" min="10" max="600" value="'+cfg.walkPark+'">'))+
  tip('Seçilen orandaki otomobiller otoparkta, park cebinde veya yol kenarında yer arar. Diğerleri ve yer bulamayanlar hedefte sağa yanaşır. Mesafe kuş uçuşudur ve kısa yolculuklarda azalır.')+
  field('Rastgelelik tohumu','<input id="regionSeed" type="number" min="1" max="99999999" value="'+cfg.seed+'">')+
  tip('Aynı yolculukları karşılaştırmak için tohumu sabit tut.')+
  '<label class="check">Otobüs ve metro araçlarını çalıştır<input id="regionFleet" type="checkbox" '+(cfg.fleetOn?'checked':'')+'></label>'+
  '<label class="check">Toplu taşımayı hesaba kat<input id="regionTransit" type="checkbox" '+(cfg.transit?'checked':'')+'></label>'+
  flex(field('En çok aktarma','<select id="ptSwitches">'+[0,1,2].map(x=>'<option value="'+x+'" '+(x===cfg.changes?'selected':'')+'>'+(x?x+' aktarma':'Yalnız direkt')+'</option>').join('')+'</select>'),
   field('Aktarma yürüyüşü (m)','<input id="ptWalk" type="number" min="0" max="800" value="'+cfg.transferWalk+'">'))+
  tip('İlk ve son yürüyüş otobüste '+walkingLimit.bus+' m, metroda '+walkingLimit.metro+' m ile sınırlı. Aktarma sınırı her hat değişiminde ayrı uygulanır. Mesafeler kuş uçuşudur.')+
  '<label class="check">Duraklar, etiketler ve örnek şehir noktaları<input id="regionAuto" type="checkbox" '+(cfg.automatic?'checked':'')+'></label>'+

  tip('Kendi noktaların daima korunur. Kapalı dönüşler ve tek yönler hesaba katılır. Bina ve POI’ler tüm şehirden seçilir. Bölge sınırı bir gözlem alanıdır.')+
  sb('applyRegion','Uygula ve sıfırla','check','full primary'))
}
function editRegionPOI(pos,i=-1){
 const d=district,obj=d.cfg.pois[i];
 stop();d.placing=false;d.pending=obj?.p||pos;refresh(false);
 openDialog(obj?'POI düzenle':'Yolculuk noktası ekle',
  field('Ad','<input id="regionName" maxlength="48" value="'+esc(obj?.name||'')+'" placeholder="Örn. Gar veya okul">')+
  field('Nokta türü','<select id="regionKind">'+Object.entries(placeKinds).filter(([k])=>k!=='gate').map(([k,s])=>'<option value="'+k+'" '+(obj?.kind===k?'selected':'')+'>'+s+'</option>').join('')+'</select>')+
  field('Talep ağırlığı · 1–30','<input type="number" id="regionWeight" min="1" max="30" value="'+(obj?.weight||5)+'">')+
  tip('Araçlar bu noktaya en yakın uygun yolda yolculuğa başlar veya yolculuğunu bitirir. Ağırlık arttıkça nokta daha sık seçilir.')+
  sb('applyPOI',obj?'Değişiklikleri uygula':'Noktayı ekle','check','primary full',sx('i',i))+
  (obj?sb('deletePOI','Noktayı sil','trash','danger full',sx('i',i)):''));
 $('regionName').focus()
}
function regionResults(){
 stop();regionPlayer();
 const d=district;
 const trips=d.recent.map(t=>'<div class="rgLog"><b>#'+t.id+' · '+esc(t.from)+' → '+esc(t.to)+'</b><small>'+t.leg+' kavşak · '+sn(t.time)+'<br>Kalkış '+sn(t.queue/10)+' · Hareket '+sn(t.moving/10)+' · Duruş '+sn(t.stopped/10)+(t.park?' · '+esc(t.park):'')+'</small></div>').join('');
 openDialog('Yolculuk sonuçları','<div class="fxReport">'+
  metric(d.zone.length?'Seçili bölge':'Tüm şehir',d.fast?'Agresif':'Normal')+metric('Geçen süre',fmtTime(d.clock))+
  modeReport(d)+(d.parking.spaces.length?metric('Dolu / toplam yer',d.parking.occupied+' / '+d.parking.spaces.length)+metric('Park etti',d.parking.parked)+metric('Parktan çıktı',d.parking.left)+metric('Yeniden yola çıktı',d.parking.reused)+metric('Yol üstünde sonlandı',d.parking.fallback):'')+metric('Yola çıkmayı bekleyen',d.queued)+metric('Yolda',d.cars.filter(c=>!c.bus).length)+metric('Hedefe ulaşan',d.done)+
  tripReport(d)+
  metric('Tamamlanan mesafe',(d.net.size.estimate?'≈ ':'')+d.km.toFixed(2).replace('.',',')+' km')+
  metric('Eşzamanlı geçiş izni',d.passes)+metric('Güvenlik freni',d.holds)+
  metric('Geçiş izni',d.stats.grants)+metric('İleri bekleme izni',d.stats.advances)+metric('Müdahale edilen bekleme halkası',d.stats.cycles)+metric('Geri çekilme',d.stats.backups)+metric('Rota değişikliği',d.stats.reroutes)+
  metric('Yoğunluk nedeniyle rota değişikliği',d.stats.diverted||0)+metric('İlerleme sağlamayan geri çekilme',d.stats.failedRetreats||0)+
  (d.stats.unstartedRetreats?metric('Başlayamayan geri çekilme',d.stats.unstartedRetreats):'')+
  (d.stats.interruptedRetreats?metric('Yarım kalan geri çekilme',d.stats.interruptedRetreats):'')+
  (d.stats.cycles?tip('Birbirini bekleyen araçlara en az 3 saniye sonra müdahale edilir. Sonradan çözülen halkalar da sayılır.'):'')+
  tip('Süreye başlangıç sırası dahildir. Sonuçlar bu senaryoya aittir.')+
  (d.cfg.fleetOn&&d.net.service.count?cap('Hat araçları')+metric('Otobüs seferi',d.ops.runs.reduce((s,q)=>s+q.started,0))+metric('Tamamlanan ring turu',d.ops.runs.reduce((s,q)=>s+q.laps,0))+metric('Otobüs durağı ziyareti',d.ops.visits)+metric('Cep çıkışı',d.ops.merged)+metric('Otobüsü geçen otomobil',d.ops.passed)+metric('Metro istasyonu ziyareti',d.ops.trainStops):'')+
  cap('Son varışlar')+'<div class="fxList">'+(trips||tip('Henüz tamamlanan yolculuk yok.'))+'</div></div>')
}
function chooseSpot(t,center){
 const d=district;
 stop();d.inspection=null;d.focus=t;d.chosen=0;d.variant=0;d.placing=false;
 d.preview=t?.options.slice().sort((a,b)=>b.gates-a.gates||b.L-a.L)[0]||null;
 if(t&&center)placeCamera(t.p,Math.max(z,Math.min(90,11/median(widths))));
 main.classList.remove('showleft');refresh(false)
}
function regionClick(p){
 const q=world(p);
 if(regionTool){
  const ps=regionTool.ps;
  if(ps.length>=3&&dist(screen(ps[0]),p)<11){regionCommand('finishRegion');return}
  if(ps.length>=150){toast('En fazla 150 köşe ekleyebilirsin.');return}
  if(ps.length&&dist(screen(last(ps)),p)<3)return;
  ps.push(q);regionTool.hover=null;renderRight(true);regionPlayer();draw();return
 }
 const d=district;
 if(d.placing){

  editRegionPOI(q);return
 }
 const c=regionCar(p);
 if(c){stop();d.inspection=d.focus=d.preview=null;d.chosen=c.id;refresh(false);return}
 const t=d.showPoints&&closest(p,d.net.places,x=>screen(x.p),10);
 if(!t&&chooseParking(d,q))return;
 if(t||d.chosen||d.focus||d.inspection)chooseSpot(t||null,false)
}
function regionCommand(a,i){
 if(a==='drawRegion'){
  stop();if(n||piece)goMap();
  regionTool={ps:[]};if(district)district.placing=false;
  main.classList.remove('showleft','showright');refresh();return true
 }
 if(a==='city'||a==='savedRegion'){beginDistrict(a==='savedRegion');return true}
 if(regionTool){
  switch(a){
   case 'undoPoint':regionTool.ps.pop();renderRight(true);regionPlayer();draw();return true;
   case 'finishRegion':
    if(!polygonValid(regionTool.ps)){toast('En az üç köşe seç. Sınır kendi üzerinden geçmemeli.');return true}
    saveScope(cfg=>cfg.polygon=regionTool.ps);beginDistrict(true);return true;
   case 'cancelRegion':regionTool=null;$('feedback').textContent='';refresh();return true;
   case 'play':case 'step':return true;
   default:return false
  }
 }
 const d=district;if(!d)return false;
 if(a==='ptCSV'){ptCSV(d);return true}
 if(['ptReport','ptLine','ptStops','ptTransfers'].includes(a)){ptReport(d,a,i);return true}
 const valid=id=>{const e=$(id);return e.value!==''&&e.reportValidity()};
 switch(a){
  case 'play':
   if(d.failed||!regionReady(d))break;
   d.placing=false;
   if(playing)stop();else{playing=true;prev=carry=0;raf=requestAnimationFrame(regionFrame)}
   renderRight(true);regionPlayer();vehicle();break;
  case 'step':case 'jump':{
   stop();
   const end=d.clock+(a==='step'?1:600);
   if(!regionReady(d)||d.failed)break;
   const go=()=>{
    const t=performance.now();
    while(d.clock<end&&!d.failed&&(d.arrivals||d.cars.length||d.queued||d.ops.trains.length)){
     tickRegion(d);
     if(performance.now()-t>30&&d.clock<end){
      regionProgress(d);
      if(inSim&&district===d){player.innerHTML='<div class="rgDraw"><b>'+fmtTime(d.clock)+' · İlerletiliyor</b>'+sb('pauseJump','Duraklat','pause')+'</div>';raf=requestAnimationFrame(go)}
      return
     }
    }
    stop();regionProgress(d);refresh(false)
   };go();break
  }
  case 'pauseJump':stop();refresh(false);break;
  case 'rate':rate=stops[i];regionPlayer();break;
  case 'results':regionResults();break;
  case 'driveMode':if(quick()!==!!i)changeDistrict((cfg,state)=>state.driving=i?'aggressive':'normal');break;
  case 'restart':beginDistrict(!!d.zone.length,false,d.net);break;
  case 'newPOI':
   if(d.cfg.pois.length>=300){toast('En fazla 300 elle eklenmiş POI kullanılabilir.');break}
   stop();d.placing=!d.placing;d.chosen=0;d.inspection=d.focus=d.preview=null;main.classList.remove('showleft','showright');refresh(false);break;
  case 'editPOI':editRegionPOI(null,i);break;
  case 'deletePOI':closeDialog();changeDistrict(cfg=>cfg.pois.splice(i,1));break;
  case 'applyPOI':{
   if(!valid('regionWeight'))break;
   const kind=$('regionKind').value,name=$('regionName').value.trim()||placeKinds[kind]+' '+(i>=0?i+1:d.cfg.pois.length+1);
   const obj={key:d.cfg.pois[i]?.key||'user'+Date.now(),p:d.pending,kind,name,weight:+$('regionWeight').value};
   closeDialog();const index=i>=0?i:d.cfg.pois.length;
   changeDistrict(cfg=>cfg.pois[index]=obj);
   const t=district.net.places.find(t=>t.custom===index);
   if(t)chooseSpot(t,false);else toast('Nokta kaydedildi ancak yakınında uygun yol yok.');
   break
  }
  case 'detached':
   stop();regionPlayer();openDialog('Yola bağlanamayan noktalar',tip('Yakında erişilebilir bir şerit bulunamadı. Bina ve harita noktalarını planda düzenleyebilirsin.')+tip(d.net.unreachable.map(esc).join(' · '))+d.cfg.pois.map((p,k)=>d.net.unreachable.includes(p.name)?sb('editPOI',esc(p.name),'pin','full',sx('i',k)):'').join(''));break;
  case 'configureRegion':districtDialog();break;
  case 'applyRegion':{
   if(!valid('regionRate')||!valid('regionSeed')||!valid('regionParkShare')||!valid('regionWalkPark')||!valid('ptWalk'))break;
   const update={fleetOn:$('regionFleet').checked,transferWalk:+$('ptWalk').value,changes:+$('ptSwitches').value,parkShare:+$('regionParkShare').value,walkPark:+$('regionWalkPark').value,rate:+$('regionRate').value,seed:+$('regionSeed').value,automatic:$('regionAuto').checked,transit:$('regionTransit').checked};
   closeDialog();changeDistrict(cfg=>Object.assign(cfg,update));break
  }
  case 'filterPOI':d.filter=i;regionLeft();$('siteList').scrollTop=0;break;
  case 'spot':chooseSpot(d.net.places[i],true);break;
  case 'clearPick':chooseSpot(null,false);break;
  case 'marks':d.showPoints=!d.showPoints;renderRight(true);regionStats();draw();break;
  case 'routeVariant':{
   if(!previewRoutes(d)[i])break;
   d.variant=i;renderRight(true);regionStats();regionCommand('routeZoom');break
  }
  case 'routeZoom':{
   const ways=d.focus?previewRoutes(d).map(o=>itinerary(d.net,d.focus,o).way):[activeWay()].filter(Boolean);
   if(ways.length)fitRect(ways.flatMap(way=>way.pts),2*median(widths));
   draw();break
  }
  default:return false
 }
 return true
}
document.addEventListener('change',e=>{
 if(!inSim||!district||regionTool)return;
 const el=e.target;
 if(el.id==='previewOD'&&district.focus){district.preview=district.focus.options[+el.value];district.variant=0;renderRight(true);regionStats();regionCommand('routeZoom')}
 if(el.id==='regionArrivals')district.arrivals=el.checked
});
