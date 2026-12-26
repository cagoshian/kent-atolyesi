// Lot access is edited as one undoable operation. Automatic gates become
// explicit only on the first change, so hovering never changes a project.
let gatePick=null;
const gateTone={in:'#077559',out:'#b95017',both:'#19669b',off:'#68717a'};
function gatePicking(){return gatePick&&tool==='select'&&sel()===gatePick.c.o&&!inSim}
function gateList(o){return geoms.get(o.id).lot.doors.map(gateSpec)}
function gateAction(a,i){
 if(!['gateAdd','gateMove','gateRemove','gateAuto','gateCancel'].includes(a))return false;
 const o=sel();
 if(o?.k!=='lot'||!objActive(o))return true;
 const gates=gateList(o);
 gatePick=cursor=null;v.style.cursor='default';
 if(a==='gateAuto')edit(()=>{o.gate=0;delete o.gates});
 else if(a==='gateRemove'){
  gates.splice(i,1);edit(()=>{o.gates=gates;o.gate=0})
 }else{
  if(a!=='gateCancel'){
   if(photoMode)togglePhoto(false);
   const c=lotContext(o,mapScale(),gateObstacles());
   gatePick={c,i:a==='gateAdd'?-1:i};
   vertex=-1;v.style.cursor='crosshair';main.classList.remove('showright');
  }
  inspector(true);preview()
 }
 return true
}
function gateChange(key,val){
 if(!/^gate(Mode|At)\./.test(key))return false;
 const o=sel(),i=+key.split('.')[1];
 if(o?.k!=='lot'||!objActive(o))return true;
 const gates=gateList(o),r=gates[i];if(!r)return true;
 if(key.startsWith('gateAt')){
  const f=lotFaces(o,mapScale())[r.i];
  r.at=gateFoot(f,mix(f.p,f.q,+val/100),mapScale())
 }else r.mode=val;
 gatePick=null;
 edit(()=>{o.gates=gates;o.gate=0});return true
}
function proposeGate(p){
 const {c,i}=gatePick,{px,faces,nearby,obs}=c;
 let g=null,a=null;
 for(const h of nearby){
  if(!canSee('ways'))break;
  const b=transitionProject(h,p);
  if(b.p&&b.dist<=width(h.o)/2+10/z&&(!a||b.dist<a.dist)){a=b;g=h}
 }
 if(!g)return {error:'Otoparka yakın bir zemin yoluna tıkla.'};
 const tips=[],sides=[],doors=geoms.get(c.o.id).lot.doors;
 const end=a.s<g.L/2?0:1;
 const nearTip=Math.min(a.s,g.L-a.s)*px<Math.max(6,6*px/z);
 for(const f of faces){
  if(f.len<4.4)continue;
  if(nearTip){
   const t=tipGate(g,end,f,px,obs);
   if(t)tips.push(t)
  }
  const s=gateLink(g,f,gateFoot(f,a.p,px),px,obs);
  if(s)sides.push(s)
 }
 const r=(tips.length?tips:sides).sort((x,y)=>x.score-y.score)[0];
 if(!r)return {error:'Buraya geçit açılamıyor. Yolun yönünü, mesafeyi ve aradaki engelleri kontrol et.'};
 for(const [k,q] of doors.entries())if(i!==k&&q.g&&gatesOverlap(q,r,px))return {error:'K'+q.number+' burada. Başka bir konum seç.'};
 return r
}
function commitGate(p){
 const r=proposeGate(p);
 if(r.error){toast(r.error);return}
 const {c,i}=gatePick,o=c.o,gates=gateList(o);
 if(i<0&&gates.length>=gateLimit){toast('Kapı sınırına ulaştın.');return}
 const k=i<0?gates.length:i;
 gates[k]=gateSpec(r);
 gatePick=cursor=null;v.style.cursor='default';prevTap=null;
 edit(()=>{o.gates=gates;o.gate=0});
 scrollGate(k);
 const result=geoms.get(o.id).lot.doors[k];
 toast(result.error||'K'+(k+1)+' · '+gateNames[result.use]+' · '+(result.g.o.name||'Yol '+result.g.o.id))
}
function lotGateOverlay(t,o){
 if(!t)return '';
 let h='';
 for(const [i,a] of o.p.entries()){
  const b=o.p[(i+1)%o.p.length],q=mix(a,b,.5);
  if(dist(a,b)*z>34&&!t.doors.some(r=>dist(r.gate,q)*z<25))
   h+=circle(q,8.5/z,'#f2fbfb','#087765',1/z)+textAt(q,String(i+1),'#126353',10.5/z,0,'middle','none')
 }
 const badges=gateBadges(t);
 for(const [i,r] of t.doors.entries()){
  const color=gateTone[r.use],pos=badges[i];
  if(r.g&&r.use!=='off')h+=line([r.edge,r.gate],'#fff',4.3/z)+line([r.edge,r.gate],color,2.4/z);
  h+=line([r.gate,pos],color,2/z)+circle(r.gate,4/z,color,'white',1.4/z);
  h+=circle(pos,12/z,color,'white',1.6/z)+textAt(pos,'K'+r.number,'white',(r.number>9?9.7:11)/z,0,'middle','none')
 }
 return h
}
function gateCard(r,i){
 const name='K'+(i+1),a='data-i="'+i+'"',modes={auto:'Yola göre'};
 const road=r.g?.o;
 if(!road?.dir||!r.terminal||road.dir===r.side||r.mode==='in')modes.in='Yalnız giriş';
 if(!road?.dir||!r.terminal||road.dir===-r.side||r.mode==='out')modes.out='Yalnız çıkış';
 modes.off='Kapalı';
 return '<div class="gateCard"><div class="gateHead"><b style="background:'+gateTone[r.use]+'">'+name+'</b><strong>'+gateNames[r.use]+'</strong>'+
 ib('gateMove','target',name+' için yol seç',a)+ib('gateRemove','trash',name+' kapısını kaldır',a)+'</div>'+
 '<div class="gateRoad">'+esc(road?.name||'Yol '+(road?.id??r.rid))+(road?.dir?' · Tek yön '+(road.dir===1?'A → B':'B → A'):road?' · Çift yön':'')+' · '+(r.i+1)+'. kenar</div>'+
 (r.error?note(esc(r.error)):'')+flex(choice('gateMode.'+i,'Kullanım',r.mode,modes),number('gateAt.'+i,'Konum',round(100*r.at,2),0,100,.1,'%'))+'</div>'
}
function lotPanel(o,editing){
 const t=editing&&geoms.get(o.id)?.lot;
 let base=heading('Otopark',badge(t?t.slots.length+' araç':'Yeni'))+nameField(o);
 if(t){
  base+=metricRoad('Yüzölçümü',fnum(t.area)+' m²')+metricRoad('Kapasite',t.slots.length+' araç');
  if(t.large)base+=note('Alanı küçült. En fazla 180.000 m², 600 köşe ve 5.000 park yeri destekleniyor.');
  else if(!t.slots.length)base+=note('Park sırası ve manevra koridoru sığmadı. Alanı genişlet veya sıra yönünü değiştir.')
 }
 let h=sect(base);
 if(t){
  const auto=!o.gates,doors=t.doors;
  const count=k=>doors.filter(r=>r.use===k||r.use==='both').length;
  const a=count('in'),b=count('out');
  let s=heading('Kapılar',badge(auto?'Otomatik':'Elle düzenlendi'));
  if(gatePicking()){
   s+=tip('Bağlamak istediğin yolun ucuna veya kenarına tıkla. Kullanım, seçtiğin yolun yönüne göre ayarlanır.');
   return h+sect(s)
  }
  s+=flex(btn('gateAdd','Kapı ekle','plus','primary',doors.length>=gateLimit?'disabled':''),btn('gateAuto','Otomatik','reset','',auto&&!o.gate?'disabled':'title="Elle yapılan değişiklikleri kaldır ve yolları yeniden tara"'));
  if(!a&&!b)s+=note(auto?'Bağlantı bulunamadı. Otoparka doğru bir iç yol çiz veya Kapı ekle ile yol seç.':'Açık kapı yok. Araçlar bu otoparkı kullanamaz.');
  else if(!a||!b)s+=note(a?'Yalnız giriş var. Araçların ayrılabilmesi için bir çıkış ekle.':'Yalnız çıkış var. Yeni araçların park edebilmesi için bir giriş ekle.');
  else s+=tip(a+' giriş · '+b+' çıkış'+(doors.some(r=>r.use==='both')?' · Ortak kapılar iki yönde sayılır.':''));
  if(doors.length)s+=tip('K işaretlerini kenar boyunca sürükle. Başka bir yola bağlamak için hedef simgesine tıkla.');
  s+=doors.map(gateCard).join('');
  if(auto)s+=choice('gate','Bağlantı aranacak kenar',o.gate,Object.fromEntries([[0,'Tüm kenarlar'],...o.p.map((v,i)=>[i+1,(i+1)+'. kenar · '+valLen(dist(v,o.p[(i+1)%o.p.length]))])]));
  s+=tip(auto?'Otoparka bakan yol uçları önceliklidir. Düzenlediğinde kapı listesi sabitlenir.':'Yeni yol uçlarını da taramak için Otomatik’i seç. Bu işlem elle eklediğin kapıları sıfırlar.');
  h+=sect(s,'gatePanel')
 }
 h+=sect(cap('Park düzeni')+choice('layout','Manevra koridoru',o.layout,{auto:'Otomatik',across:'Kapı kenarına dik',along:'Kapı kenarına paralel'})+
 number('occupancy','İlk doluluk',o.occupancy,0,100,5,'%')+
 tip(t?'Konum, kenarın başlangıcından itibaren ölçülür. Tek yönlü bir yolun yanındaki kapı iki yönde de kullanılabilir. Araçlar yola hep izin verilen yönde katılır.':'En az üç köşe çiz. Enter ile bitir. Kapıları, koridorları ve park yerlerini otomatik oluşturur.')+
 tip('Yol ile kapı arasında en fazla 30 m bırak. Bir otoparka 16 kapı ekleyebilirsin. Park yerleri 2,5 × 5 m, koridor genişliği 5,6 m.')+
 (doc.scale?'':tip('Ölçek şerit genişliğinden tahmin ediliyor. Hassas kapasite için ölçeği ayarla.')));
 return h
}

function gateBadges(t){
 const placed=[];
 for(const r of t.doors){
  let pos=along(r.gate,r.n,18/z);
  for(let k=0;k<gateLimit&&placed.some(q=>dist(q,pos)*z<26);k++)pos=along(pos,r.n,27/z);
  placed.push(pos)
 }
 return placed
}
function gateGrip(t,p,tol){
 if(!t)return null;
 const badges=gateBadges(t);
 let best=null,limit=tol;
 for(const [i,r] of t.doors.entries()){
  const d=Math.min(dist(p,r.gate)*z,dist(p,badges[i])*z-6);
  if(d<limit){best={type:'lotGate',i};limit=d}
 }
 return best
}
function scrollGate(i){
 const el=$('inspector').querySelectorAll('.gateCard')[i];
 if(!el)return;
 el.scrollIntoView({block:'nearest'});el.classList.add('pickedGate');
 setTimeout(()=>el.classList.remove('pickedGate'),1050)
}
function moveLotGate(d,p){
 const t=geoms.get(d.id).lot,r=t.doors[d.i];
 d.edits??=lotContext(sel(),t.px,gateObstacles());
 const f=d.edits.faces[r.i];
 // Move the anchor along its original edge even when grabbed by its badge.
 const u=along(r.gate,delta(p,d.start),1);
 d.at=gateFoot(f,u,t.px);
 d.changed=Math.abs(r.at-d.at)*f.len>.025;
 if(d.previewFrame)return;
 d.previewFrame=requestAnimationFrame(()=>{
  d.previewFrame=0;if(d!==drag)return;
  const q=mix(f.p,f.q,d.at),k=gateLink(r.g,f,d.at,t.px,d.edits.obs,r.end,r.mode);
  const valid=k&&!k.error&&!t.doors.some(v=>v!==r&&v.g&&gatesOverlap(v,k,t.px));
  const color=valid?gateTone[k.use]:'#c54037';
  $('overlay').innerHTML=line([f.p,f.q],color,2/z)+
   (k?gatePath(k,t.px)+line([k.edge,q],color,2.8/z):'')+dotHandle(q,true,color,6)+
   textAt([q[0],q[1]-17/z],'K'+r.number+' · %'+fnum(100*d.at),color,13/z);
  hint(valid?'Konumu ayarlamak için sürükle. Esc ile geri dön.':'Bu konuma geçit açılamıyor. Başka bir konum dene.')
 })
}
function commitGateDrag(d,revert){
 const o=sel(),t=geoms.get(d.id)?.lot;
 if(!t||o?.id!==d.id||revert||!d.changed){preview();if(!revert)scrollGate(d.i);return}
 const {faces,obs}=d.edits,r=t.doors[d.i],f=faces[r.i],k=gateLink(r.g,f,d.at,t.px,obs,r.end,r.mode);
 if(!k||k.error||t.doors.some(v=>v!==r&&v.g&&gatesOverlap(v,k,t.px))){
  toast('Geçit açılamadı. Bağlandığı yolu değiştirmek için hedef simgesine tıkla.');preview();return
 }
 const gates=gateList(o);gates[d.i]=gateSpec(k);
 edit(()=>{o.gates=gates;o.gate=0});scrollGate(d.i)
}
