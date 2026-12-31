// A conservative reservation covers an entire movement. In the second
// mode, sample both bodies in time and admit a compatible earlier crossing.
const quick=()=>live().driving==='aggressive';
function pacePicker(){
 return '<div class="segments driving">'+sb('driveMode','Normal','',quick()?'':'on',sx('i',0)+' title="Kesişen hareketler sırayla geçer. Mod değişirse deneme sıfırlanır."')+sb('driveMode','Agresif','',quick()?'on':'',sx('i',1)+' title="Boşluk varsa birlikte geçerler. Asfalt yeterince genişse farklı dönüşler için yan yana dizilirler. Mod değişirse deneme sıfırlanır."')+'</div>'
}
function forecast(c,tick,end){
 if(c.planTick===tick&&c.planEnd===end)return c.pred;
 const {r}=c;
 let s=c.s,v=c.v;
 const out=[c.body];
 for(let i=1;i<=70&&s<end;i++){
  const next=desiredV(c,s,v,2,true);
  s+=.1*(v+next);v=next;
  out.push({...bodyAt(r,Math.min(r.L,s)),s})
 }
 c.planTick=tick;c.planEnd=end;c.pred=out;
 return out
}
function freeWindow(c,q,tick,endA,endB){
 if(q.still>=3||q.reason==='Çıkış dolu'||q.reason==='Öndeki araç')return false;
 const a=forecast(c,tick,endA),b=forecast(q,tick,endB);
 if(a.length>70&&b.length>70)return false;
 const guard=c.r.x?.j.ring||q.r.x?.j.ring?2:1;
 for(let i=0;i<a.length&&i<b.length+guard;i++){
  for(let k=Math.max(0,i-guard);k<=Math.min(i+guard,b.length-1);k++){
   if(overlaps(a[i],b[k],.29))return false
  }
 }
 return true
}
function fitsGap(f,c,q){
 if(!f.fast||f.j.tap||f.closed.has(q.r.b.arm.idx)||c.r.a===q.r.a||sharedOutlet(c.r,q.r))return false;
 const a=c.r.conflicts.get(q.r),b=q.r.conflicts.get(c.r);
 if(!a||!b)return false;
 if(f.cars.some(t=>t!==q&&t.permit&&t.r===q.r&&t.s>q.s&&t.s-q.s<spacing*1.9))return false;
 return freeWindow(c,q,f.clock,Math.min(c.r.L,b.until+1),Math.min(q.r.L,a.until+1))
}
function hoopTest(){
 const d=shapeDemo();
 d.name='Göbekte eşzamanlı geçiş';
 const ring=d.items.find(o=>o.k==='circle'),road=d.items.find(o=>o.k==='road');
 const pin={id:road.id,at:(275+ring.w/2)/560,step:1,lane:0};
 d.simulation={driving:'aggressive',rules:[{a:{...pin},b:{...pin},ring:ring.id,on:true}],stud:0,hatch:false};
 return d
}
