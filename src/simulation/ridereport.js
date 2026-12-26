const ptPct=(a,b)=>b?'%'+(a*100/b).toLocaleString('tr-TR',{maximumFractionDigits:1}):'—';
const ptName=c=>c.stop.name||((c.line.rail?'İstasyon ':'Durak ')+(c.i+1));
const ptTitle=line=>(line.rail?'Metro ':'Otobüs ')+line.o.code;
const ptButton=()=>sb('ptReport','Hat istatistikleri','listStats','full mini');
function modePanel(d){
 const net=d.net.service;
 if(!net.count)return '';
 const status=d.cfg.transit?net.lines.length+' hat':'Kapalı';
 return sect('<div class="heading">'+cap('Ulaşım tercihi')+badge(status)+'</div>'+
  '<div class="fxCounts modeCounts"><div><b id="rAuto">0</b>Otomobil</div><div><b id="rBus">0</b>Otobüs</div><div><b id="rMetro">0</b>Metro</div></div>'+
  (net.lines.length&&d.cfg.transit?metric(d.zone.length?'Toplu taşıma · tüm şehir':'Toplu taşıma payı','<span id="rShare">—</span>')+
   metric('Aktarmalı yolculuk','<span id="rChanged">0</span>')+tip('Her yolculuk ilk binişine göre bir kez sayılır.')+ptButton():
   tip(!d.cfg.transit?'Talep bölümünden toplu taşımayı açabilirsin.':'Bir hatta en az iki bağlı durak veya istasyon gerekiyor.')))
}
function modeReport(d){
 const r=d.riders,n=d.total+r.bus+r.metro;
 if(!d.net.service.count)return metric('Toplam talep',n);
 return metric('Toplam yolculuk talebi',n)+metric('Otomobil',d.total)+metric('İlk biniş · otobüs',r.bus)+metric('İlk biniş · metro',r.metro)+
  (d.cfg.transit&&d.net.service.lines.length?metric('Aktarmalı yolculuk',r.changed)+metric('Hat değişimi',r.transfers)+cap('Hatlara göre biniş')+
    '<div class="fxList modeList">'+d.net.service.lines.map(l=>metric(esc(ptTitle(l)+' · '+serviceTitle(l.o)),r.byLine.get(l.o.id)||0)).join('')+'</div>'+ptButton():'')+
  cap('Otomobil trafiği')
}
function modePreview(d){
 if(!d.cfg.transit||!d.net.service.lines.length)return '';
 const {choices,chance}=d.net.service.options(d.focus,d.preview);
 if(!choices.length)return tip('Bu yolculuk için uygun hat veya aktarma yok.');
 const label=chance<.005?'%1’den az':'%'+Math.round(chance*100);
 return '<div class="modePreview">'+metric('Toplu taşıma olasılığı',label)+
  choices.map(({legs,a,b,seconds})=>'<div class="modeTrip"><b>'+(legs.length===1?'Direkt':(legs.length-1)+' aktarma')+' · yaklaşık '+Math.ceil(seconds/60)+' dk</b>'+
    '<div><small>Başlangıçtan '+Math.round(a.walk)+' m yürü</small></div>'+
    legs.map(({line,a,b},i)=>(i?'<div><small>Aktarma · '+(a.walk<1?'aynı durak':Math.round(a.walk)+' m yürü')+'</small></div>':'')+
     '<div><b>'+esc(ptTitle(line))+'</b> · '+line.interval+' dk arayla</div><div>'+esc(ptName(a.call))+' → '+esc(ptName(b.call))+'</div>').join('')+
    '<small>Hedefe '+Math.round(b.walk)+' m yürü</small></div>').join('')+'</div>'
}
function ptData(d){
 const r=d.riders,rides=r.bus+r.metro;
 const records=d.net.service.lines.map(l=>ptStats(r,l)).sort((a,b)=>b.n-a.n);
 const links=Array.from(r.links.values()).sort((a,b)=>b.n-a.n);
 const stops=new Map();
 for(const rec of records)for(const row of rec.stops){
  const key=row.c.stop.id;
  if(!stops.has(key))stops.set(key,{c:row.c,lines:new Set(),on:0,off:0,from:0,to:0});
  const s=stops.get(key);s.lines.add(row.c.line);
  for(const k of ['on','off','from','to'])s[k]+=row[k]
 }
 return {rides,r,records,links,stops:[...stops.values()].sort((a,b)=>b.on+b.off-a.on-a.off)}
}
function ptSegments(rec){
 const line=rec.line,out=[];
 for(const dir of line.rail?[1,-1]:[1]){
  ptLegs(line,dir>0?0:line.calls.length-1,dir,line.calls.length-(line.loop?0:1),(x,y)=>{
   const sec=rec.sections.get(x+'-'+y);
   out.push({a:line.calls[x],b:line.calls[y],dir,n:sec?.n||0,peak:sec?.peak||0})
  })
 }
 return out
}
function ptCSV(d){
 const {r,rides,records,links,stops}=ptData(d),rows=[];
 rows.push(['Süre (sn)','Otomobil','İlk otobüs','İlk metro','Aktarmalı yolculuk','Hat değişimi','Toplam biniş'],
  [d.clock/10,d.total,r.bus,r.metro,r.changed,r.transfers,rides+r.transfers],[],
  ['Hat','Ad','Biniş','Yolculuk payı (%)','Yolcu-km','Sefer aralığı (dk)','Kapasite','Zirve talep','Zirve (%)']);
 const ratio=(x,y)=>y?Math.round(x*1000/y)/10:0;
 for(const q of records)rows.push([ptTitle(q.line),serviceTitle(q.line.o),q.n,ratio(q.n,rides),Math.round(q.pkm*10)/10,q.line.interval,q.line.capacity,q.peak,ratio(q.peak,q.line.capacity)]);
 rows.push([],['Hat','Durak','Biniş','İniş','Aktarmayla binen','Aktarmaya inen']);
 for(const s of stops)rows.push(['Tümü',ptName(s.c),s.on,s.off,s.from,s.to]);
 for(const q of records)for(const s of q.stops)rows.push([ptTitle(q.line),ptName(s.c),s.on,s.off,s.from,s.to]);
 rows.push([],['İnilen hat','İniş durağı','Binilen hat','Biniş durağı','Yürüyüş (m)','Aktarma']);
 for(const x of links)rows.push([ptTitle(x.u.line),ptName(x.u),ptTitle(x.v.line),ptName(x.v),Math.round(x.walk),x.n]);
 rows.push([],['İlk durak','Son durak','Sırasıyla kullanılan hatlar','İniş ve biniş durakları','Yolculuk']);
 for(const {legs,n} of r.chains.values())rows.push([ptName(legs[0].a.call),ptName(last(legs).b.call),legs.map(l=>ptTitle(l.line)).join(' → '),legs.slice(1).map((l,i)=>ptName(legs[i].b.call)+' → '+ptName(l.a.call)).join(' / '),n]);
 rows.push([],['Hat','Kesim başlangıcı','Kesim sonu','Yolcu','Tek seferde zirve','Kapasite','Zirve (%)']);
 for(const q of records)for(const s of ptSegments(q))rows.push([ptTitle(q.line),ptName(s.a),ptName(s.b),s.n,s.peak,q.line.capacity,ratio(s.peak,q.line.capacity)]);
 rows.push([],['Hat','Biniş durağı','İniş durağı','Yolcu']);
 for(const q of records)for(const {i,j,n} of q.pairs.values())rows.push([ptTitle(q.line),ptName(q.line.calls[i]),ptName(q.line.calls[j]),n]);
 const cell=x=>{
  const t=typeof x==='number'?String(x).replace('.',','):String(x).replace(/^([\s]*[=+@-])/,"'$1");
  return '"'+t.replaceAll('"','""')+'"'
 };
 download('KentAtolyesi-TopluTasima.csv',new Blob(['\uFEFF'+rows.map(row=>row.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
}
function ptReport(d,tab='ptReport',idx=-1){
 stop();regionPlayer();
 const {rides,r,records,links,stops}=ptData(d);
 const card=(val,title)=>'<div><strong>'+val+'</strong>'+title+'</div>';
 const badgeLine=l=>sb('ptLine',esc(l.o.code),l.o.k,'ptTag',sx('i',l.index));
 const mark=(v,max)=>'<div class="ptBar'+(v>max?' hot':'')+'"><i style="width:'+Math.min(100,100*v/Math.max(1,max))+'%"></i></div>';
 const table=(head,data,empty='Bu sürede henüz kayıt yok.')=>data.length?'<div class="ptWrap"><table><thead><tr>'+head.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+
   data.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':tip(empty);
 const stopTable=items=>table(['Durak / istasyon','Biniş','İniş','Aktarmayla<br>binen','Aktarmaya<br>inen'],items.map(s=>[
   esc(ptName(s.c))+(s.lines?'<div>'+[...s.lines].map(badgeLine).join(' ')+'</div>':''),s.on,s.off,s.from,s.to]));
 const linkTable=arr=>table(['İnilen hat ve durak','Binilen hat ve durak','Yürüyüş','Aktarma'],arr.map(x=>[
   badgeLine(x.u.line)+' '+esc(ptName(x.u)),badgeLine(x.v.line)+' '+esc(ptName(x.v)),Math.round(x.walk)+' m',x.n]),
   d.cfg.changes?'Henüz aktarma yok. Durak yakınlığı, sefer aralığı ve yolculuk yönü seçimi etkiler.':'Talep ayarlarında yalnızca direkt yolculuk açık.');
 const note=t=>'<p class="ptNote">'+t+'</p>';
 const loadNote=note('Zirve, aynı seferin tek durak aralığındaki en yüksek yolcu talebidir. Seferler eşit aralıklı varsayılır. %100 üzeri değerler kapasite açığını gösterir. Yolcu bekletilmez.');
 const heads=[['ptReport','Hatlar'],['ptStops','Duraklar'],['ptTransfers','Aktarmalar']];
 let body='<div class="ptReport"><div class="ptTabs">'+heads.map(([a,label])=>sb(a,label,'',tab===a?'ptActive':'mini')).join('')+sb('ptCSV','CSV indir','export','mini')+'</div>';
 body+='<div class="ptCards">'+card(rides,'Toplu taşıma yolculuğu')+card(ptPct(rides,rides+d.total),'Tüm yolculuklarda pay')+card(rides+r.transfers,'Toplam biniş')+card(r.changed,'Aktarmalı yolculuk')+'</div>'+
  note('Tüm şehir · '+fmtTime(d.clock)+' · Yolculuk başladığında planlanan biniş ve inişler sayılır. '+r.transfers+' hat değişimi var.');
 const rec=records.find(x=>x.line.index===idx);
 if(tab==='ptLine'&&rec){
  const l=rec.line;
  body+='<h3>'+esc(ptTitle(l)+' · '+serviceTitle(l.o))+'</h3>'+
   note(l.interval+' dk arayla · '+l.capacity+' kişi kapasite · '+rec.n+' biniş · '+rec.pkm.toLocaleString('tr-TR',{maximumFractionDigits:1})+' yolcu-km')+
   '<h4>Durak sırasına göre hareket</h4>'+stopTable(rec.stops);
  const segs=ptSegments(rec),max=Math.max(1,...segs.map(s=>s.n));
  for(const dir of l.rail?[1,-1]:[1]){
   const subset=segs.filter(s=>s.dir===dir);
   body+='<h4>'+esc(ptName(subset[0].a)+' → '+ptName(last(subset).b))+' · Kesim yoğunluğu</h4>'+
    table(['Durak aralığı','Yolcu','Tek seferde zirve','Kapasiteye oran'],subset.map(s=>[
     esc(ptName(s.a)+' → '+ptName(s.b))+mark(s.n,max),s.n,s.peak,ptPct(s.peak,l.capacity)]))
  }
  body+=loadNote+'<h4>Yolcu akışı</h4>'+table(['Biniş durağı','İniş durağı','Yolcu'],[...rec.pairs.values()].sort((a,b)=>b.n-a.n).map(s=>[
   esc(ptName(l.calls[s.i])),esc(ptName(l.calls[s.j])),s.n]))+
   '<h4>Bu hattaki aktarmalar</h4>'+linkTable(links.filter(x=>x.u.line===l||x.v.line===l))
 }else if(tab==='ptStops'){
  const sort=Math.max(0,idx)||0;
  const score=s=>[s.on+s.off,s.on,s.off,s.from+s.to][sort];
  stops.sort((a,b)=>score(b)-score(a));
  body+='<h3>En hareketli duraklar</h3><div class="ptSort">'+['Toplam','Biniş','İniş','Aktarma'].map((label,i)=>sb('ptStops',label,'',i===sort?'mini ptActive':'mini',sx('i',i))).join('')+'</div>'+
   note('Seçtiğin değere göre büyükten küçüğe sıralanır. Aktarmalar iniş ve binişlere dahildir.')+stopTable(stops)
 }else if(tab==='ptTransfers'){
  const foot=links.reduce((n,q)=>n+q.walk*q.n,0);
  body+='<h3>Hatlar arası geçişler</h3>'+note(ptPct(r.changed,rides)+' aktarmalı yolculuk · '+(r.transfers?Math.round(foot/r.transfers)+' m ortalama yürüyüş':'Henüz yürüyüş verisi yok'))+linkTable(links)
  if(r.chains.size)body+='<h4>Aktarmalı yolculuklar</h4>'+note('Yolculuk başına bir kayıt sayılır. Hatlar biniş sırasıyla gösterilir.')+
   table(['İlk durak','Kullanılan hatlar','Son durak','Yolculuk'],[...r.chains.values()].sort((a,b)=>b.n-a.n).map(({legs,n})=>[
    esc(ptName(legs[0].a.call)),legs.map(l=>badgeLine(l.line)).join(' → '),esc(ptName(last(legs).b.call)),n]))
 }else{
  const total=rides+r.transfers;
  body+='<h3>Hat kullanımı</h3>'+
   note(['bus','metro'].map(k=>{const n=records.reduce((a,q)=>a+(q.line.o.k===k?q.n:0),0);return (k==='bus'?'Otobüs':'Metro')+' '+n+' biniş ('+ptPct(n,total)+')'}).join(' · '))+
   table(['Hat ve güzergâh','Biniş','Yolculuk<br>payı','Yolcu-km','Zirve / kapasite'],records.map(q=>[
    badgeLine(q.line)+' '+esc(serviceTitle(q.line.o)),q.n,ptPct(q.n,rides),q.pkm.toLocaleString('tr-TR',{maximumFractionDigits:1}),
    q.peak+' / '+q.line.capacity+' · '+ptPct(q.peak,q.line.capacity)+mark(q.peak,q.line.capacity)]))+
   note('Ayrıntılar için hat numarasına tıkla. Pay, bu hattı kullanan toplu taşıma yolculuklarının oranı. Aktarmalar nedeniyle hat payları toplamı %100’ü geçebilir.')+loadNote
 }
 openDialog('Toplu taşıma istatistikleri',body+'</div>');modal.scrollTop=0
}
