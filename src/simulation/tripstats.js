// Simulation time in 0.1 s ticks. Only passenger cars contribute to trip
// averages. Buses, queued jobs and journeys in progress are separate cohorts.
function tripCounters(){
 return {started:0,wait:0,longest:0,over180:0,delays:new Map(),queue:0,stopped:0,moving:0,
  approaches:new Map(),parking:new Map(),sources:new Map(),active:new WeakMap()}
}
function recordStart(d,job){
 const t=d.times,delay=d.clock-job.created;
 t.started++;t.wait+=delay;t.longest=Math.max(t.longest,delay);
 if(delay>=1800)t.over180++;
 t.delays.set(delay,(t.delays.get(delay)||0)+1);
 const source=job.origin;
 let q=t.sources.get(source);
 if(!q)t.sources.set(source,q={name:source.name,count:0,total:0,max:0});
 q.count++;q.total+=delay;q.max=Math.max(q.max,delay)
}
function recordStop(d,c,g){
 // Keep optional telemetry off the hot vehicle objects. It must not
 // follow a shared route, nor keep finished vehicles in memory.
 const active=d.times.active;
 let entry=active.get(c);
 if(!entry)active.set(c,entry={ticks:0,lastStop:null,stopAt:-1,hereTicks:0});
 entry.ticks++;
 // Credit the next approach only when close to its line and still waiting
 // to enter. Do not assign parking manoeuvres to nearby junctions.
 let map,key;
 if(c.s<c.r.parkOut||c.s>=c.r.parkIn||c.reason==='Otopark girişi'){
  map=d.times.parking;key=c.s<c.r.parkOut?'Parktan çıkış':'Parka giriş'
 }else if(g&&!c.permit&&g.line-c.s<=65&&c.s<g.enter){
  map=d.times.approaches;key=g.e.move.j.id
 }else return;
 let q=map.get(key);
 if(!q)map.set(key,q={key,total:0,peak:0,reasons:new Map()});
 if(map===d.times.approaches){
  const from=g.e.move.a.g?.o,to=g.e.move.b.g?.o;
  if(from&&to){
   const byIn=q.byIn??=new Map();
   if(!byIn.has(from))byIn.set(from,new Map());
   const byOut=byIn.get(from),ticks=(byOut.get(to)||0)+1;
   byOut.set(to,ticks);
   if(ticks>(q.main?.ticks||0)){
    const main=q.main??={};
    main.from=from;main.to=to;main.ticks=ticks
   }
  }
 }
 const reason=c.reason||'Diğer';
 if(entry.lastStop!==q||entry.stopAt!==d.clock-1)entry.hereTicks=0;
 entry.lastStop=q;entry.stopAt=d.clock;entry.hereTicks++;
 q.total++;q.peak=Math.max(q.peak,entry.hereTicks);
 q.reasons.set(reason,(q.reasons.get(reason)||0)+1)
}
function recordFinish(d,c){
 const t=d.times;
 const queue=c.born-c.created,stopped=t.active.get(c)?.ticks||0,moving=d.clock-c.born-stopped;
 t.queue+=queue;t.stopped+=stopped;t.moving+=moving;
 return {queue,moving,stopped}
}
function departureP95(t){
 let left=Math.ceil(t.started*.95);
 for(const [delay,count] of [...t.delays].sort((a,b)=>a[0]-b[0])){
  if((left-=count)<=0)return delay
 }
 return 0
}
function tripReport(d){
 const t=d.times,avg=n=>d.done?sn(n/10/d.done):'—';
 let oldest=0;
 const queued=new Map();
 for(const jobs of d.queues.values())for(const job of jobs){
  const source=job.origin,age=d.clock-job.created;
  oldest=Math.max(oldest,age);
  if(!queued.has(source))queued.set(source,{name:source.name,count:0,max:0});
  const q=queued.get(source);
  q.count++;q.max=Math.max(q.max,age)
 }
 const waiting=[...queued.values()].sort((a,b)=>b.max-a.max).slice(0,10);
 const sources=[...t.sources.values()].filter(q=>q.total).sort((a,b)=>b.total-a.total).slice(0,10);
 const approaches=[...t.approaches.values()].sort((a,b)=>b.total-a.total).slice(0,10);
 const duration=ticks=>ticks<600?sn(ticks/10):Math.floor(ticks/600)+' dk '+sn((ticks%600)/10);
 const road=o=>esc(o.name||'Yol '+o.id);
 const delayRow=(name,q)=>{
  const [reason]=[...q.reasons].sort((a,b)=>b[1]-a[1])[0];
  return '<div class="rgLog"><b>'+name+' · '+duration(q.total)+'</b>'+
   (q.main?'<small>'+road(q.main.from)+' → '+road(q.main.to)+' · '+duration(q.main.ticks)+'</small>':'')+
   '<small>En sık '+esc(reason)+' · En uzun duruş '+duration(q.peak)+'</small></div>'
 };
 const section=(title,body)=>'<details><summary>'+title+'</summary>'+body+'</details>';
 return cap('Tamamlanan otomobil yolculukları')+
  metric('Kalkış öncesi · ortalama',avg(t.queue))+
  metric('Hareket · ortalama',avg(t.moving))+
  metric('Yolda duruş · ortalama',avg(t.stopped))+
  metric('Toplam · ortalama',d.done?sn(d.elapsed/d.done):'—')+
  tip('Duruş süresine 1 km/sa altındaki adımlar ve hedefteki kısa bekleme dahildir. Süreler tüm şehirdeki otomobiller içindir.')+
  cap('Kalkış kuyruğu')+
  metric('Şu an en uzun bekleyen',d.queued?duration(oldest):'—')+
  metric('Yola çıkanlar · ortalama',t.started?duration(t.wait/t.started):'—')+
  metric('Yola çıkanlar · %95 sınırı',t.started?duration(departureP95(t)):'—')+
  metric('Yola çıkanlar · en uzun',t.started?duration(t.longest):'—')+
  metric('En az 3 dk bekleyip çıkan',t.over180+' / '+t.started)+
  (waiting.length?section('Şu an kalkış bekleyen noktalar',waiting.map(q=>
   '<div class="rgLog"><b>'+esc(q.name)+' · '+q.count+' araç</b><small>En eski talep '+duration(q.max)+'</small></div>').join('')):'')+
  (sources.length?section('Yola çıkanların toplam kalkış beklemesi',sources.map(q=>
   '<div class="rgLog"><b>'+esc(q.name)+' · '+duration(q.total)+'</b><small>'+q.count+' kalkış · En uzun '+duration(q.max)+'</small></div>').join('')):'')+
  (approaches.length?section('Kavşak yaklaşımında toplam duruş',tip('İzin bekleyen otomobillerin çizgiye son 65 metrede biriken duruş süreleri. Her kavşakta en fazla duruş biriken yön gösterilir. Kuyruğun nedeni daha ileride olabilir.')+
   approaches.map(q=>delayRow('K'+q.key,q)).join('')):'')+
  (t.parking.size?section('Park manevralarında toplam duruş',[...t.parking.values()].map(q=>delayRow(q.key,q)).join('')):'')
}
