const fmtTime=t=>[Math.floor(t/600),Math.floor(t%600/10)].map(n=>String(n).padStart(2,'0')).join(':')+','+(t%10);
const sn=x=>x.toFixed(1).replace('.',',')+' sn';
const metric=(label,value)=>'<div class="sStat"><span>'+label+'</span><b>'+value+'</b></div>';
const simModes=()=>'<div class="sModes"><div class="segments">'+sb('traffic','Trafik','drive',multi?'on':'')+sb('solo','Tek araç','curves',multi?'':'on')+'</div></div>';
const swatches=['#a4d9fa','#f9bf39','#c8e3d1','#df9c9e','#edeeee','#cca8f8','#95e1d4','#feb579'];
function chooseMode(on){
 if(multi===on&&(!on||fleet))return;
 stop();multi=on;held=focusInput=warning=null;editingCurve=false;
 if(on&&!fleet)fleet=prepareFlow(n);
 if(!on)buildProfile();
 fitNode();refresh()
}
function resetTraffic(){
 stop();
 const old=fleet;
 fleet=prepareFlow(n,old.cfg,old.net);
 fleet.closed=old.closed;fleet.inspect=old.inspect;
 refresh(false)
}
function toggleTraffic(){
 const f=fleet;
 if(!f||!f.drivable||f.failed)return;
 if(playing){stop();showPlayer();vehicle();return}
 if(!f.arrivals&&!f.cars.length&&!f.outside){toast('Tüm araçlar geçti. Yeni araç üretimini açabilirsin.');return}
 if(!f.entries.some(x=>x.e.rate)){toast('En az bir girişe araç talebi ekle.');return}
 playing=true;prev=0;carry=0;raf=requestAnimationFrame(trafficFrame);
 showPlayer()
}
function trafficFrame(now){
 if(!inSim||!inFlow()||!playing)return;
 if(prev)carry+=Math.min(350,now-prev)*rate;prev=now;
 const f=fleet,old=f.clock,chosen=f.chosen;
 while(carry>=100&&!f.failed){carry-=100;tickFlow(f)}
 if(f.failed||(!f.arrivals&&!f.cars.length&&!f.outside)){stop();showPlayer()}
 if(old!==f.clock){
  if(f.chosen!==chosen||f.failed)draw();
  updateTraffic()
 }
 vehicle();
 if(playing)raf=requestAnimationFrame(trafficFrame)
}
function trafficPlayer(){
 const off=!fleet.drivable||!!fleet.failed;
 const label=playing?'Duraklat':fleet.clock?'Devam et':'Başlat';
 player.innerHTML='<div class="sRead fxRead"><b id="fxClock"></b><span id="fxRun"></span><span id="fxNow"></span></div>'+
 '<div class="sActions">'+sb('play',label,playing?'pause':'play','primary','',off)+si('step','skip','Tek adım · 0,1 sn',off)+si('restart','reset','Denemeyi sıfırla')+
 '<div class="segments">'+stops.map((x,i)=>sb('rate',String(x).replace('.',',')+'×','',x===rate?'on':'',sx('i',i))).join('')+'</div>'+sb('jump','+1 dk','','fxJump','title="Bir dakika ilerlet ve duraklat"',off)+si('results','listStats','Sonuçları incele')+'</div>';
 updateTraffic(true)
}
function trafficPanel(){
 const f=fleet,vol=f.entries.reduce((t,s)=>t+s.e.rate,0);
 let header=heading(n.name,badge(tagId(n)))+'<p class="sDesc">'+esc(n.label)+'</p>';
 if(!f.drivable)return sect(header+note('Bu kavşakta otomobile uygun geçiş yok. Tek araç görünümünde bağlantıları ve yaklaşım uzunluklarını kontrol et.')+
   sb('solo','Şeritleri incele','curves','full')+sb('edit','Planda göster','shapeEdit','full'))+settings(n.size);
 header+=pacePicker()+flareMessage(new Set(f.routes.filter(r=>r.channel).map(r=>r.a)).size)+'<div class="heading">'+cap('Trafik talebi')+'<small>'+vol.toLocaleString('tr-TR')+' araç/sa</small></div>'+
  '<div class="segments">'+Object.entries(volumeNames).map(([k,v],i)=>sb('preset',v,'',f.cfg.preset===k?'on':'',sx('i',i))).join('')+'</div>'+
  sb('configure',f.cfg.preset==='custom'?'Özel talep ve öncelik':'Talep ve öncelik','sliders','full mini')+
  (signalArms(n).length>1?'<label class="check">Trafik ışıkları<input type="checkbox" id="fxLights" '+(f.lights?'checked':'')+'></label>':'')+
  crosswalkToggle()+'<label class="check" title="Kapattığında mevcut araçlar ve dışarıdaki sıra korunur.">Yeni araç üret<input id="incomingCars" type="checkbox" '+(f.arrivals?'checked':'')+'></label>';
 if(f.unserved.length)header+=note(esc(f.unserved.join(', '))+' için rota yok. Yalnız bu talepler geçersiz sayılacak.');
 if(f.entries.some(q=>q.sign.warning&&q.e.control==='auto'))header+=note('Bazı levhaların yönü veya önceliği belirsiz. Talep ve öncelik bölümünü incele.');
 if(f.routes.length<targets(n).length)header+=note('Bazı kollar bir otomobil için çok kısa. Geçişler tek araç görünümünde incelenebilir.');
 else if(f.routes.some(r=>r.exclusive))header+=note('Girişte bekleme alanı dar. Bu bölüme aynı anda tek otomobil alınıyor.');
 let out=sect(header,'fxHeader')+'<div id="fxPicked"></div>';
 out+=sect('<div class="heading">'+cap('Anlık durum')+sb('results','Sonuçlar','listStats','link')+'</div>'+
  '<div class="fxCounts">'+[['fxN','Haritada'],['fxQ','Duran'],['fxD','Geçen'],['fxO','Dışarıda']].map(([id,t])=>'<div><b id="'+id+'">0</b>'+t+'</div>').join('')+'</div>'+
  '<div class="sStat"><span>Ort. duruş · geçenler</span><b id="fxAvg">—</b></div><div id="fxWarn" class="note" hidden></div>'+
  '<div class="heading">'+cap('Giriş kuyrukları')+'<small>Duran / Dışarıda</small></div>'+
  '<div class="fxQueues">'+f.entries.map((s,i)=>sb('entry','<span><strong>'+s.a.label+'</strong> <small id="fxSignal'+i+'">'+(f.lights?'':approachLabel(s))+'</small></span><b id="fxQ'+i+'">0 / 0</b><i><i id="fxB'+i+'"></i></i>','','fxLine',sx('i',i))).join('')+'</div>'+
  tip('Kuyruğu ve bekleme nedenini görmek için girişe veya araca tıkla.'),'fxLive');
 out+=sect('<div class="heading">'+cap('Geçişler')+badge(f.lights?'Işıklı':n.ring&&f.cfg.mode==='ring'?'Dönel':n.ring?'Ana yol':'Öncelik')+'</div>'+
  sb('conflicts','<span>Önlenen çakışmalar</span><b id="fxConflict">0</b>','warn','full mini fxConflict')+
  '<p class="tip" id="fxEvent"></p>'+
  '<label class="check">Araç yollarını göster<input type="checkbox" id="showFlow" '+(f.inspect?'checked':'')+'></label>'+
  sb('solo','Şerit bağlantılarını düzenle','curves','full mini'));
 out+=sect(cap('Çıkış denemesi')+tip('Bir çıkışı dolu kabul etmek için seç. Yeniden tıklayınca trafik devam eder.')+
  '<div class="fxExits">'+n.arms.filter(a=>a.outs.length).map(a=>sb('outlet',a.label+(f.closed.has(a.idx)?' · Kapalı':''),'',f.closed.has(a.idx)?'closed':'',sx('i',a.idx))).join('')+'</div>'+
  sb('edit','Planda göster','shapeEdit','full mini'));
 return out+settings(n.size)
}
function updateTraffic(force=false){
 const f=fleet;if(!f||!$('fxClock'))return;
 const fill=(id,val)=>{const t=$(id);if(t&&t.textContent!==String(val))t.textContent=val};
 const q=f.entries.reduce((a,b)=>a+b.q,0);
 fill('fxClock',fmtTime(f.clock));
 fill('fxRun',f.failed?'Durduruldu':!f.arrivals&&!f.outside&&!f.cars.length?'Tamamlandı':playing?'Çalışıyor':f.clock?'Duraklatıldı':'Hazır');
 $('fxRun').className=playing?'live':'';
 fill('fxNow',f.cars.length+' araç · '+q+' duran');
 fill('fxN',f.cars.length);fill('fxQ',q);fill('fxD',f.done);fill('fxO',f.outside);fill('fxAvg',f.done?sn(f.wait/f.done):'—');
 fill('fxConflict',f.conflicts);
 for(const [i,s] of f.entries.entries()){
  if(f.lights)fill('fxSignal'+i,!f.lights.includes(s.a)?'Kapalı':redSignal(f.lights,s.a,f.clock)?'Kırmızı':'Yeşil');
  fill('fxQ'+i,s.q+' / '+s.external);
  const bar=$('fxB'+i);
  if(bar){bar.style.width=clamp(s.q*100/Math.max(3,s.lanes.length*4),0,100)+'%';bar.style.background=s.external?'#cc572d':'#dfa01c'}
 }
 const c=f.cars.find(c=>c.id===f.chosen);
 const event=f.log[0];
 if($('fxWarn')){
  const problem=f.failed||(f.blocked?f.blocked+' araç en az 30 sn hareketsiz.':f.lost?f.lost+' geçersiz talep.':'');
  $('fxWarn').hidden=!problem;fill('fxWarn',problem)
 }
 if($('fxPicked')){
  if(!c)$('fxPicked').innerHTML='';
  else{
   if(!$('fxWho')||$('fxWho').dataset.car!==String(c.id)){
    $('fxPicked').innerHTML=sect('<div class="heading"><h3 id="fxWho" data-car="'+c.id+'">Araç #'+c.id+' · '+c.r.a.key+' → '+c.r.b.key+'</h3>'+si('clearPick','close','Seçimi kaldır')+'</div>'+
     metric('Sürücü',c.style)+metric(c.r.a.arm.label+' → '+c.r.b.arm.label,motionNames[c.r.x.turn])+
     '<div class="sStat"><span id="fxReason"></span><b id="fxKph"></b></div>'+
     '<div class="sStat"><span>Durduğu süre</span><b id="fxTime"></b></div>','fxCar')
   }
   fill('fxReason',(c.reason||'İlerliyor')+(c.blockedBy?' · #'+c.blockedBy:'')+(c.dynLine!=null?' · '+lineShift(c,c.r):''));
   fill('fxTime',sn(c.stopped));fill('fxKph',Math.round(c.v*3.6)+' km/sa')
  }
 }
 fill('fxEvent',event?'#'+event.id+' · '+event.from+' → '+event.to+' · '+event.kind:'Dönüşler arasında henüz bekleme yok.');
 if(force||f.failed)hint(f.failed||'Tek kavşak • Senaryo tahmini. Araca tıkla ve bekleme nedenini incele. Boşluk ile oynat veya duraklat.')
}
function vehicleAt(p){
 return closest(p,fleet.cars,t=>screen(t.body.p),Math.max(10,n.size.len*z*.56))
}
function markTraffic(c){
 stop();fleet.chosen=c?.id||0;fleet.focus=null;
 showPlayer();draw();right.scrollTop=0;
 if(c&&w<790&&window.innerWidth<=790)main.classList.add('showright')
}
function flowScene(){
 const f=fleet;
 const active=f.cars.find(c=>c.id===f.chosen)?.r||f.focus?.r;
 if(f.inspect)for(const r of f.routes){
  if(r===active)continue;
  trail(r.trace.pts,'#a4f2dbb0',1.8);arrow(r.trace,.6,'#b7fbed',5)
 }
 if(active){
  const other=f.focus?.other;
  if(other){const path=f.routes.find(r=>r.x===other)?.trace||other.mid;trail(path.pts,'#ff9361',4);arrow(path,.55,'#ff8752',8)}
  trail(active.way.pts,'#152b35bb',7);trail(active.way.pts,'#ffcd4c',4);
  arrow(active.trace,.5,'#ffcd4c',8)
 }
 for(const src of f.entries){
  const a=src.a;
  for(const l of a.ins){
   const displayed=new Set();
   for(const r of src.routes){
    if(r.a!==l||displayed.has(r.channel))continue;
    displayed.add(r.channel);
    const pose=bodyAt(r,r.line+lenCar*.5+.12);
    const end=pose.p,width=r.channel?1.01/r.px:.39*lw(l.g),normal=[-pose.v,pose.u];
    const control=f.lights?'priority':src.lanes.find(v=>v.l===l).control,color=control==='stop'?'#ffb2a5':control==='yield'?'#ffd98b':'#edf9f3';
    trail([along(end,normal,-width),along(end,normal,width)],color,control==='stop'?3.5:2,control==='yield'?[4,3]:[])
   }
   if(f.inspect)drawLane(l,false)
  }
  const route=src.routes[0];if(!route)continue;
  const base=screen(route.first.p),dir=route.first;
  const shift=clamp(z*lw(a.g)*(Math.max(1,a.ins.length)+.8),42,110);
  const origin=[base[0]-dir.v*shift,base[1]+dir.u*shift];
  if(base[0]<-25||base[1]<-25||base[0]>w+25||base[1]>h+25)continue;
  const title=a.label;
  ctx.save();ctx.font='700 10.5px Inter,sans-serif';
  const width=ctx.measureText(title).width+15;
  const x=clamp(origin[0],width*.5+7,w-width*.5-7),y=clamp(origin[1],78,h-149);
  ctx.beginPath();ctx.roundRect(x-width/2,y-10,width,20,6);ctx.fillStyle='#123a33e8';ctx.fill();
  print([x,y],title,'#fff',10.5);ctx.restore()
 }
 for(const l of n.outs)if(f.closed.has(l.arm.idx)){
  const side=[-l.v[1],l.v[0]];
  trail([along(l.p,side,-lw(l.g)*.43),along(l.p,side,lw(l.g)*.43)],'#fb634d',6);
  crossMark(l.p)
 }else if(f.inspect)drawLane(l,false);
 if(f.focus)crossMark(f.focus.point);
 if(f.danger)crossMark(f.danger.point)
}
function paintLights(plan,time){
 if(!plan)return;
 const green=litArm(plan,time);
 car.save();car.globalAlpha=1;
 for(const arm of plan){
  const lane=arm.ins.find(l=>l.i===-2)||arm.ins.reduce((a,b)=>a.i>b.i?a:b);
  const u=lane.v,offset=.53*lw(arm.g)*z+7;
  let [x,y]=screen(lane.p);
  x-=u[1]*offset;y+=u[0]*offset;
  if(x< -12||y< -12||x>w+12||y>h+12)continue;
  const k=clamp(lw(arm.g)*z/18,.67,1.13);
  car.save();car.translate(x,y);car.scale(k,k);
  car.fillStyle='#122433';car.strokeStyle='#fff';car.lineWidth=1.2;
  car.beginPath();car.roundRect(-6,-11,12,22,5);car.fill();car.stroke();
  for(const top of [true,false]){
   car.beginPath();car.arc(0,top?-4.65:4.65,3.75,0,TAU);
   car.fillStyle=top?(arm===green?'#613841':'#ff554d'):(arm===green?'#2cf196':'#324e48');car.fill()
  }
  car.restore()
 }
 car.restore()
}
function paintFleet(){
 for(const c of fleet.cars){
  const u=playing?clamp(carry/100,0,1):1,b=c.body,a=c.previous;
  const pos=mix(a.p,b.p,u),v=unit([a.u+(b.u-a.u)*u,a.v+(b.v-a.v)*u]);
  const selected=c.id===fleet.chosen,id=c.id%swatches.length;
  if(selected){
   car.beginPath();car.arc(...screen(pos),Math.max(9,z*n.size.len*.67),0,TAU);car.fillStyle='#fffac15a';car.fill();car.strokeStyle='#ffc847';car.lineWidth=2.5;car.stroke()
  }
  paintCar(pos,v,selected?'#ffcf4a':swatches[id],c.v<stopSpeed)
 }
 paintLights(fleet.lights,fleet.clock);
}
function editDemand(){
 stop();showPlayer();
 const f=fleet;
 const numBox=(label,id,val,min,max)=>'<label>'+label+'<input type="number" id="'+id+'" value="'+val+'" step="1" min="'+min+'" max="'+max+'" required></label>';
 let form='<div id="flowForm"><div class="fxGeneral">'+numBox('Rastgelelik tohumu','flowSeed',f.cfg.seed,1,99999999)+
  (n.ring?'<label>Göbek işletmesi<select id="flowMode"><option value="ring">Dönel kavşak</option><option value="main" '+(f.cfg.mode==='main'?'selected':'')+'>Ana yol öncelikli ada</option></select></label>':'')+'</div>'+
  tip('Her girişin çıkış payları toplamı %100 olmalı. Araç sayısını sıfırlayarak o girişi kapatabilirsin.');
 for(const s of f.entries){
  const {a,e}=s,i=a.idx,auto=autoControl(n,a,f.cfg,s.sign);
  const options=n.arms.filter(b=>b.outs.length&&(s.routes.some(r=>r.b.arm===b)||e.shares[b.idx]>0));
  form+='<div class="fxDemand"><div class="heading"><h3>'+a.label+' · '+esc(short(a.g))+'</h3><b id="fxTotal'+i+'"></b></div>'+
   '<div class="fxFields">'+numBox('Araç/sa','dRate'+i,e.rate,0,6000)+
   '<label>Geçiş kuralı<select id="dControl'+i+'">'+Object.entries(controls).map(([k,v])=>'<option value="'+k+'" '+(e.control===k?'selected':'')+'>'+v+(k==='auto'?' · '+(s.sign.split?approachLabel(s,true):controls[auto]):'')+'</option>').join('')+'</select></label>'+
   numBox('Hız · km/sa','dLimit'+i,e.limit,5,90)+'</div>'+
   (s.sign.warning?note(esc(s.sign.warning)+'. Kuralı kendin seçebilirsin.'):'')+
   (options.length?'<div class="fxShares">'+options.map(b=>numBox('→ '+b.label+' %'+(s.routes.some(r=>r.b.arm===b)?'':' (kapalı)'),'dShare'+i+'x'+b.idx,e.shares[b.idx],0,100)).join('')+'</div>':tip('Kullanılabilir çıkış yok. Tek araç sekmesinden bağlantıları incele.'))+'</div>'
 }
 openDialog('Talep ve geçiş önceliği',form+'</div>'+tip('Otomatik seçim yaklaşan trafiğe bakan DUR, YOL VER ve ana yol levhalarını kullanır. İki yanda farklı öncelik levhası varsa Otomatik her şeridi ayrı işler. Elle seçilen kural tüm girişe uygulanır. Hız ilk başta levhadan alınır. Değişiklikler bu koşuyu sıfırlar.')+
  '<div class="flex">'+sb('cancelFlow','Vazgeç')+sb('applyFlow','Uygula ve sıfırla','check','primary')+'</div>');
 $('flowForm').oninput=()=>readDemand(false);
 readDemand(false)
}
function readDemand(submit){
 let valid=true;
 const f=fleet,cfg=clone(f.cfg);
 const value=id=>+$(id).value;
 cfg.preset='custom';cfg.seed=value('flowSeed');cfg.mode=$('flowMode')?.value||'ring';
 for(const [k,e] of cfg.entries.entries()){
  const i=e.i;e.rate=value('dRate'+i);e.control=$('dControl'+i).value;e.limit=value('dLimit'+i);
  $('dControl'+i).options[0].text='Otomatik · '+approachLabel(f.entries[k],true);
  e.shares=e.shares.map((v,b)=>$('dShare'+i+'x'+b)?value('dShare'+i+'x'+b):0);
  const sum=e.shares.reduce((a,b)=>a+b,0),ok=sum===100||e.rate===0;
  const el=$('fxTotal'+i);
  el.textContent=e.rate===0?'Kapalı':ok?'%100':'%'+sum+' / %100';el.className=ok?'ok':'bad';
  if(!ok)valid=false
 }
 if(!submit)return;
 if(!valid){toast('Etkin girişlerin her birinde çıkış paylarının toplamı %100 olmalı.');modal.querySelector('.bad')?.scrollIntoView({block:'center'});return}
 for(const el of $('flowForm').querySelectorAll('input'))if(!el.reportValidity())return;
 closeDialog();storeFlow(cfg)
}
function resultDialog(){
 stop();showPlayer();const f=fleet,q=flowSummary(f);
 const rows=f.entries.map(s=>'<tr><th>'+s.a.label+'</th><td>'+s.done+'</td><td>'+s.peak+'</td><td>'+Math.round(s.peakM)+'</td><td>'+s.external+'</td></tr>').join('');
 openDialog('Deneme sonuçları', '<div class="fxReport">'+
  metric('Senaryo süresi',fmtTime(q.ticks))+metric('Toplam talep',q.total+' araç')+
  metric('Tamamlayan',q.done)+metric('Haritada',q.inside)+metric('Dışarıda bekleyen',q.waiting)+metric('Geçersiz rota',q.invalid)+
  metric('Ortalama duruş',q.done?sn(q.mean):'—')+metric('Duruş süresi · %95',q.done?sn(q.p95):'—')+
  metric('Sürüş',f.fast?'Agresif':'Normal')+metric('Zaman aralığından yararlanma',f.passes)+metric('Önlenen çakışma',q.conflicts)+metric('Güvenlik müdahalesi',q.holds)+metric('Gövde çakışması',q.overlap)+
  (q.failed?note(q.failed):'')+'</div>'+
  '<table class="fxTable"><thead><tr><th>Giriş</th><th>Geçen</th><th>En çok</th><th>Metre</th><th>Dışarıda</th></tr></thead><tbody>'+rows+'</tbody></table>'+
  tip('En çok sütunu, tek şeritte aynı anda duran en yüksek araç sayısını gösterir. Metre sütunu ölçülen en uzun kuyruğu gösterir.'+(n.size.estimate?' Ölçek yaklaşık.':''))+
  (q.waiting?note('Bazı kuyruklar giriş sınırını aştı. Dışarıda bekleyen araçlar ölçülen uzunluğa dahil edilmedi.'):'')+
  tip('Duruşlar 1 km/sa altında sayılır. Ortalama ve %95 yalnızca denemeyi tamamlayanların harita üzerindeki duruş süreleridir. Dışarıda bekleyenler ayrıca gösterilir. Değerler senaryo tahminidir.')+
  sb('cancelFlow','Kavşağa dön','backArrow','full'))
}
function conflictsDialog(){
 stop();showPlayer();const f=fleet;
 const list=f.log.map((e,i)=>sb('event','<span><strong>'+e.kind+'</strong> · #'+e.id+(e.opponent?' / #'+e.opponent:'')+'<small>'+e.from+' → '+e.to+' · '+fmtTime(e.tick)+'</small></span>','target','entry',sx('i',i))).join('');
 const pairs=f.routes.flatMap((r,i)=>f.routes.slice(i+1).filter(q=>r.conflicts.has(q)&&r.a!==q.a).map(q=>[r,q]));
 f.events=pairs;
 openDialog('Çakışmalar ve beklemeler',metric('Önlenen çakışma',f.conflicts)+metric('Gövde çakışması',f.violations)+
  tip('Kayıtlar iki hareket aynı alanı istediğinde, bir çıkış dolduğunda veya bekleme uzadığında oluşur. Haritada görmek için birini seç.')+
  (list?'<div class="fxList">'+list+'</div>':tip('Henüz bir bekleme kaydı yok.'))+
  cap('Çakışabilecek hareketler · '+pairs.length)+
  '<div class="fxList">'+pairs.map(([a,b],i)=>sb('pairZone',a.a.key+' → '+a.b.key+'  /  '+b.a.key+' → '+b.b.key+' · '+a.conflicts.get(b).kind,'target','full',sx('i',i))).join('')+'</div>')
}
function fleetCommand(action,i){
 if(action==='cancelFlow'){closeDialog();return true}
 if(action==='traffic'||action==='solo'){chooseMode(action==='traffic');return true}
 if(!inFlow())return false;
 const f=fleet;
 switch(action){
  case 'play':toggleTraffic();break;
  case 'restart':resetTraffic();break;
  case 'step':stop();tickFlow(f);showPlayer();draw();break;
  case 'driveMode':if(quick()!==!!i)saveChange(o=>o.driving=i?'aggressive':'normal');break;
  case 'configure':editDemand();break;
  case 'applyFlow':readDemand(true);break;
  case 'preset':{
   const key=Object.keys(volumeNames)[i];
   if(key===f.cfg.preset)break;
   const cfg=presetFlow(n,key);
   cfg.lights=f.cfg.lights;cfg.seed=f.cfg.seed;cfg.mode=f.cfg.mode;
   cfg.entries.forEach((e,k)=>{
    const prev=f.cfg.entries[k];e.control=prev.control;e.limit=prev.limit;
    if(f.cfg.preset==='custom'&&prev.shares.reduce((a,b)=>a+b,0)===100)e.shares=prev.shares.slice()
   });
   storeFlow(cfg);break
  }
  case 'jump':{
   stop();
   for(let k=0;k<600&&!f.failed;k++){
    if(!f.arrivals&&!f.cars.length&&!f.outside)break;
    tickFlow(f)
   }
   showPlayer();draw();break
  }
  case 'results':resultDialog();break;
  case 'conflicts':conflictsDialog();break;
  case 'event':case 'pairZone':{
   const event=action==='event'?f.log[i]:null;
   const [r,q]=event?[f.routes.find(r=>r.a.key===event.from&&r.b.key===event.to),null]:f.events[i];
   closeDialog();f.chosen=0;f.focus={r,other:q?.x||event?.other?.x,point:event?event.point:r.conflicts.get(q).point};
   main.classList.remove('showright');fitNode();draw();updateTraffic();hint('İşaretlenen noktada yollar çakışıyor veya araç bekliyor. Boş alana tıklayarak işareti kaldır.');break
  }
  case 'outlet':{
   if(f.closed.has(i))f.closed.delete(i);else f.closed.add(i);
   refresh(false);toast(n.arms[i].label+' çıkışı '+(f.closed.has(i)?'dolu.':'açıldı.'));break
  }
  case 'entry':{
   const s=f.entries[i],line=f.cars.filter(c=>c.line.source===s).sort((a,b)=>b.still-a.still||a.id-b.id);
   if(line.length)markTraffic(line[0]);
   else toast(s.a.label+' girişinde araç yok.');break
  }
  case 'clearPick':markTraffic(null);break;
  default:return false
 }
 return true
}
document.addEventListener('change',e=>{
 if(inFlow()&&e.target.id==='fxLights'){storeFlow({...fleet.cfg,lights:e.target.checked});return}
 if(inFlow()&&e.target.id==='incomingCars'){
  fleet.arrivals=e.target.checked;
  toast(fleet.arrivals?'Yeni araç üretimi başladı.':'Yeni araç üretimi durdu. Sıradaki araçlar geçmeye devam edecek.')
 }
 if(inFlow()&&e.target.id==='showFlow'){fleet.inspect=e.target.checked;draw()}
});
