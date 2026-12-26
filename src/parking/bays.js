// Curbside bays share the road's coordinate system but use a center anchor
// and two smooth tapers. Their side is always measured from A toward B.
function bayKind(k){return k==='parking'||k==='minibus'}
function isBay(t){return bayKind(t?.kind)}
function readBay(t){
 return {kind:t.kind,at:num(t.at,0,1,.5),side:t.side===-1?-1:1,len:num(t.len,.1,50000,26),
  w:num(t.w,.1,2500,3),taper:num(t.taper,0,25000,4),paint:t.paint!==false,
  ...(t.kind==='parking'?{occupancy:num(t.occupancy,0,100,30)}:{}),count:Math.round(num(t.count,0,120,0))}
}
const bayStyle={parking:{},minibus:{}};
function bayDefaults(k,o){
 const lw=o?.lw||roads.find(g=>g.o.k==='road')?.o.lw||defaults.road.lw;
 const park=k==='parking';
 return {kind:k,side:0,len:round(lw*(park?10:8),2),w:Math.max(.1,round(lw*(park?.82:1),2)),
  taper:round(lw*(park?1:2),2),paint:true,count:0,...(park?{occupancy:30}:{}),...bayStyle[k]}
}
function baySpan(g,t){
 const len=Math.min(g.L,t.len),mid=clamp(t.at*g.L,len/2,g.L-len/2),tap=Math.min(t.taper,len*.425);
 return {begin:mid-len/2,full:mid-len/2+tap,mid,exit:mid+len/2-tap,end:mid+len/2,tap,len}
}
function bayRatio(g,t,s){
 const {begin,end,tap}=baySpan(g,t),d=Math.min(s-begin,end-s);
 if(d<-.000001)return 0;
 return tap>0?easeRoad(d/tap):1
}
function baySamples(g,t){
 const {begin,full,exit,end,tap}=baySpan(g,t),out=[];
 if(tap>0){
  for(let i=0;i<=16;i++)out.push(begin+tap*i/16,exit+tap*i/16)
 }else out.push(begin-.001,begin,end,end+.001);
 out.push(begin,full,exit,end);
 return out
}
function bayFrames(g,t){
 const {begin,end}=baySpan(g,t);
 const xs=pathFrames(g,begin,end).map(f=>f.s);
 xs.push(...baySamples(g,t).filter(x=>x>begin&&x<end));
 return [...new Set(xs)].sort((a,b)=>a-b).map(s=>frame(g,s))
}
const bayEdge=(g,t,s,f=1)=>t.side*(roadW(g,s)/2+t.w*f*bayRatio(g,t,s));
function bayPoint(g,t,s,f=.5){return at(g,s,bayEdge(g,t,s,f))}
const bayTone=t=>t.kind==='parking'?'#2484bb':'#df9520';
const bayCount=(span,t)=>t.count||clamp(Math.floor((span.exit-span.full)/(t.w*2.22)+.35),1,120);
function bayBox(g,t){
 const frames=bayFrames(g,t);
 return [...offList(frames,s=>bayEdge(g,t,s,0)),...offList(frames,s=>bayEdge(g,t,s)).reverse()]
}
function parkingSymbol(g,t,s,room){
 const h=Math.min(room*.12,t.w*.15),p=bayPoint(g,t,s),a=ang(bayPoint(g,t,s-h),bayPoint(g,t,s+h));
 const az=a>90?a-180:a<-90?a+180:a;
 const size=Math.min(t.w*.61,room*.57);
  return local(p,az,size,'<rect x="-.5" y="-.5" width="1" height="1" rx=".16" fill="#226998" stroke="#d8f1ff" stroke-width=".046"/>'+
   path('M-.155 .295V-.295H.045C.328-.295 .328 .062 .045 .062H-.155','#fff',.118,'stroke-linecap="round"'))
}
function bayPaint(g,t){
 const park=t.kind==='parking',color=park?'#dfedfc':'#ffda72';
 const sp=baySpan(g,t),{begin,end,full,exit,mid}=sp,run=exit-full,w=t.w;
 const fr=bayFrames(g,t);
 let out=fill(bayBox(g,t),park?'#3d6280':'#575950');
 if(!t.paint)return out;
 const pen=Math.min(w*.052,run*.065);
 const track=f=>s=>bayEdge(g,t,s,f);
 const bar=(s,l,r,col=color,weight=pen)=>line([bayPoint(g,t,s,l),bayPoint(g,t,s,r)],col,weight,'stroke-linecap="round"');
 out+=strip(fr,track(.018),color,pen,'stroke-dasharray="'+round(w*.34,4)+' '+round(w*.24,4)+'"');
 if(park){
  const count=bayCount(sp,t),pitch=run/count;
  for(let i=0;i<=count;i++)out+=bar(full+i*pitch,.09,.83);
  for(let i=0;i<count;i++)out+=parkingSymbol(g,t,full+(i+.5)*pitch,pitch)
 }else{
  out+=strip(pathFrames(g,full,exit),track(.84),color,pen*1.25,'stroke-linecap="round"');
  out+=bar(full,.11,.84)+bar(exit,.11,.84);
  // A bay is road paint only. Transit signs come from placed stops.
  const zig=[],n=clamp(Math.round(run/(w*.61)),1,120);
  for(let i=0;i<=2*n;i++)zig.push(bayPoint(g,t,full+run*i/(2*n),i%2===0?.22:.65));
  out+=line(zig,color,pen,'stroke-linecap="round"')
 }
 return out
}
function bayHandles(g,t){
 const {begin,end,mid}=baySpan(g,t);
 return [{type:'bayStart',p:bayPoint(g,t,begin,0)},{type:'bayEnd',p:bayPoint(g,t,end,0)},
  {type:'bayWidth',p:bayPoint(g,t,mid,1)},{type:'pocket',p:bayPoint(g,t,mid)}]
}
function baySelection(g,t){
 const [a,b,w,m]=bayHandles(g,t),c='#00876c';
 let s=path(polygon(bayBox(g,t)),c,1.8/z,'stroke-linecap="round"')+
  line([w.p,m.p],c,1.6/z)+dotHandle(a.p,false,c,5)+dotHandle(b.p,false,c,5)+dotHandle(w.p,true,'#087fca',5.5);
 return s+dotHandle(m.p,true,'#db7312',6)
}
function bayCandidate(p){
 let best=null;
 for(let g of roads){
  const o=g.o;
  if(o.k!=='road'||!objActive(o)||(selected&&selected!==o.id))continue;
  const q=transitionProject(g,p),w=roadW(g,q.s),style=bayDefaults(tool,o);
  if(q.dist>w*.5+Math.min(style.w,3*o.lw)+15/z)continue;
  const score=Math.max(0,q.dist-w*.5)+q.dist*.05;
  if(best&&best.score<=score)continue;
  const side=style.side||(Math.abs(q.off)<.001?(o.dir||1):Math.sign(q.off));
  const t={...style,side,at:q.s/g.L};
  t.at=baySpan(g,t).mid/g.L;
  const conflict=pocketsConflict({...o,pockets:[...o.pockets,t]});
  best={o,g,t,score,conflict}
 }
 return best
}
function bayPreview(p){
 const q=bayCandidate(p);
 if(!q)return {h:'',msg:'Cebin ortasını istediğin yol kenarına getir.'};
 const {g,o,t,conflict}=q,sp=baySpan(g,t);
 let col=conflict?'#d14236':'#009671';
 const h=endFlags(o)+'<g opacity=".92">'+bayPaint(g,t)+'</g>'+path(polygon(bayBox(g,t)),col,2/z)+dotHandle(bayPoint(g,t,sp.mid),true,col,5);
 return {h,msg:conflict?'Bu kenarda başka bir cep var. Cebi kaydır veya kısalt.':info(t.kind)+' · '+(t.side<0?'Sol':'Sağ')+' kenar · '+valLen(sp.len)+' × '+valLen(t.w)}
}
function placeBay(p){
 const q=bayCandidate(p);
 if(!q){toast('Cebi bir asfalt yolun kenarına yerleştir.');return}
 if(q.conflict){toast('Bu kenardaki cepler çakışıyor. Cebi kaydır veya kısalt.');return}
 historyPush();q.o.pockets.push(q.t);changed();render();selectId(q.o.id,q.o.pockets.length-1)
}
function hitBay(o,p){
 if(o?.k!=='road')return -1;
 const g=geoms.get(o.id);
 return o.pockets.findIndex(t=>isBay(t)&&inside(p,bayBox(g,t)))
}
function dragBay(g,t,d,p){
 const span=d.span,q=transitionProject(g,p),lum=g.L,before={...t};
 if(d.type==='bayWidth'){
  const f=frame(g,span.mid),n=f.n;
  t.w=clamp(round(t.side*dot(delta(p,f.p),n)/Math.max(1e-8,dot(n,n))-roadW(g,span.mid)/2,2),.1,2500)
 }else if(d.type==='bayStart'||d.type==='bayEnd'){
  const limit=Math.min(.1,lum),left=d.type==='bayStart';
  let a=left?Math.min(q.s,span.end-limit):span.begin,b=left?span.end:Math.max(q.s,a+limit);
  t.len=clamp(round(b-a,3),limit,50000);t.at=(a+b)/(2*lum)
 }else{
  t.at=clamp((span.mid+q.s-d.bayS)/lum,span.len/(2*lum),1-span.len/(2*lum))
 }
 if(pocketsConflict(g.o))Object.assign(t,before)
}
function bayFields(t,key){
 const park=t.kind==='parking',choices=[[-1,'Sol kenar'],[1,'Sağ kenar']];
 if(key==='bay.')choices.splice(1,0,[0,'Otomatik']);
 return seg(key+'side','A → B yönüne göre',t.side,choices)+
  flex(number(key+'len','Uzunluk',t.len,.1,50000,.1),number(key+'w','Genişlik',t.w,.1,2500,.1))+
  number(key+'taper','Giriş ve çıkış uzunluğu',t.taper,0,25000,.1)+
  tip('İki geçiş de toplam uzunluğa dahildir. Giriş ve çıkışa aynı değer uygulanır.')+
  (park?number(key+'occupancy','İlk doluluk',t.occupancy??30,0,100,5,'%'):'')+
  check(key+'paint',park?'Park çizgileri ve P simgeleri':'Sarı cep çizgileri',t.paint)+
  (park&&t.paint?number(key+'count','Park yeri sayısı',t.count,0,120,1,'')+tip('Otomatik bölmek için 0 gir.'):'')
}
function bayToolPanel(k,o){
 const t=bayDefaults(k,o);
 return sect(heading(info(k),badge('Yeni'))+
  tip('Cebin ortasını yerleştirmek için istediğin yol kenarına tıkla. Otomatik seçimde imlece en yakın kenar kullanılır.')+
  (k==='minibus'?tip('Durağı Otobüs durağı aracıyla ayrıca yerleştir.'):'' )+bayFields(t,'bay.')+tip('Ölçü belirtmezsen cep, yolun şerit genişliğine göre boyutlanır.')+
  btn('bayDefault','Ölçüleri sıfırla','undo','full')+btn('cancel','Vazgeç','close','full'))
}
function bayEdit(o,t){
 const g=geoms.get(o.id),sp=baySpan(g,t);
 let item=heading(info(t.kind),badge(t.kind==='parking'?baySpaces(g,t,mapScale()).length+' araç':'Seçili'))+
  '<div class="spread"><small>Uygulanan ölçüler</small><b id="baySize">'+valLen(sp.len)+' × '+valLen(t.w)+'</b></div>'+
  bayFields(t,'p.')+
  (t.len>sp.len+.005?note('Cep bu yolun uzunluğuyla sınırlandı.'):'')+
  (t.taper>sp.tap+.005?tip('Bu uzunlukta her geçiş en fazla '+valLen(sp.tap)+' olabilir.'):'')+
  number('p.at','Cebin merkezi · A noktasından',round(sp.mid/g.L*100,2),0,100,.1,'%');
 if(t.kind==='parking'&&!baySpaces(g,t,mapScale()).length)item+=note('Geçişler, yasaklar ve araç ölçüleri hesaba katıldığında uygun park yeri kalmıyor.');
 if(t.kind==='minibus')item+=btn('serviceNew','Durak yerleştir','busStop','full','data-key="busStop"');
 return sect(item)+sect('<div class="bayKey"><i></i>Turuncu noktayı sürükleyerek taşı.</div><div class="bayKey"><i></i>Mavi noktadan genişliği ayarla.</div><div class="bayKey"><i></i>Beyaz noktalardan boyunu değiştir.</div>'+
  btn('focus','Cebe odaklan','fit','full')+btn('bayRepeat','Aynı ölçülerle bir tane daha','plus','full')+btn('pback','Yol ayarlarına dön','road','full'))
}
function focusBay(g,t){
 const bounds=bayBox(g,t).reduce((b,p)=>[Math.min(b[0],p[0]),Math.min(b[1],p[1]),Math.max(b[2],p[0]),Math.max(b[3],p[1])],[Infinity,Infinity,-Infinity,-Infinity]);
 const [x0,y0,x1,y1]=bounds,w=v.clientWidth,h=v.clientHeight-32,pad=Math.max(t.w,g.o.lw)*1.65;
 z=clamp(Math.min(Math.max(50,w-75)/(x1-x0+pad),Math.max(50,h-137)/(y1-y0+pad)),.001,300);
 tx=w/2-(x0+x1)*z/2;ty=h/2-(y0+y1)*z/2;cursor=null;camera()
}
