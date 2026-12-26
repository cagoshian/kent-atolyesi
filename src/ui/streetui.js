function activeStreet(){return tool==='select'?sel():defaults[tool]}
function changeStreet(fn){
 const o=activeStreet();if(!streetItem(o?.k))return;
 if(tool==='select')edit(()=>fn(o));
 else{fn(o);inspector(true);preview()}
}
function streetEdit(key,val){
 if(tool==='pole'&&key==='poleTarget'){poleTarget=val;inspector(true);preview();return true}
 const o=activeStreet();if(!streetItem(o?.k))return false;
 if(o.k==='sign'&&key==='mount'&&tool==='select'){
  const g=geoms.get(o.rid);
  if(val===o.mount)return true;
  if(val==='median'){
   const m=g&&postStation(g,o.at*g.L);
   if(!m){toast('Burada orta refüj yok. Direği bir refüje sürükle.');return true}
   changeStreet(t=>{t.mount='median';t.at=m.s/g.L;t.forkAt=null});return true
  }
  if(g?.o.k==='median'){toast('Yol kenarına taşımak için direği bir yola sürükle.');return true}
  changeStreet(t=>{t.mount=val;t.forkAt=null});return true
 }
 if(key==='forkPct'){changeStreet(t=>t.forkAt=clamp(+val/100,0,1));return true}
 if(key.startsWith('panel:')){
  const [,n,attr]=key.split(':');
  changeStreet(root=>{const o=plateData(root),a=(o.rows||o.subs)[+n];a[attr]=String(val);if(attr==='dest'&&val&&guidePlaces()[val])a.text=guidePlaces()[val].name;if(attr==='kind')a.text=''});return true
 }
 if(!['size','atPct','type','angle','face','side','mount','grade','model','autoDepth','speed','gap','arrow','caption','note','ratio','span','depth','w'].includes(key))return false;
 changeStreet(root=>{
  const o=['size','type','speed','grade','caption','note','arrow'].includes(key)?plateData(root):root;
  if(!o)return;
  if(key==='atPct'){
   const value=clamp(+val/100,0,1),g=geoms.get(o.rid);
   const m=o.mount==='median'&&g&&postStation(g,g.L*value);
   o.at=m?m.s/g.L:value;return
  }
  if(key==='type'&&o.type!==val){
   o.caption='';o.note='';
   if(val==='zone')o.speed=30;
   if(val==='limit'&&o.type==='zone')o.speed=50
  }
  if(key==='angle'){o.face='free';val=normAngle(+val)}
  o[key]=typeof o[key]==='number'?+val:val
 });
 return true
}
function smallSVG(art,w,h,cls=''){
 const pad=Math.max(w,h)*.065;
 return '<svg class="'+cls+'" viewBox="'+[-w/2-pad,-h/2-pad,w+2*pad,h+2*pad].join(' ')+'" aria-hidden="true">'+art+'</svg>'
}
function plateThumb(o){
 const q=signFace(o);
 return smallSVG(q.art,q.w,q.h,'plateThumb')
}
function platePicker(o){
 let select='<select '+tag('type','Levha')+'>';
 for(const [k,t] of Object.entries(plateGroups)){
  select+='<optgroup label="'+esc(t)+'">'+Object.values(signBook).filter(v=>v.group===k).map(b=>'<option value="'+b.type+'" '+(b.type===o.type?'selected':'')+'>'+esc(b.name)+'</option>').join('')+'</optgroup>'
 }
 return '<button class="choosePlate" data-act="catalog">'+plateThumb(o)+'<span>Levha seç<small>'+Object.keys(signBook).length+' görseli incele</small></span>'+icon('arrow')+'</button>'+select+'</select>'
}
const catalogBase=o=>({...templates.sign,type:o.type,speed:o.type==='zone'?30:50});
let catalogGroup='all';
function catalogOpen(add=false){
 addingPlate=add;
 catalogGroup='all';
 openDialog('Trafik levhaları','<div class="searchPlate"><input id="plateQuery" type="search" autocomplete="off" aria-label="Levha ara" placeholder="Levha ara"><span id="plateCount"></span></div><div id="plateFilters"></div><div id="plateShelf"></div>');
 const search=$('plateQuery');search.oninput=catalogList;catalogList();search.focus()
}
function catalogList(){
 const clean=t=>String(t).toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ı','i');
 const q=clean($('plateQuery').value).trim().split(/\s+/),active=addingPlate?'':plateData(activeStreet())?.type;
 $('plateFilters').innerHTML=Object.entries({all:'Tümü',...plateGroups}).map(([key,name])=>btn('catalogGroup',name,'',catalogGroup===key?'on':'','data-key="'+key+'"')).join('');
 let out='',count=0;
 for(const [k,t] of Object.entries(plateGroups)){
  if(catalogGroup!=='all'&&catalogGroup!==k)continue;
  const matches=Object.values(signBook).filter(v=>v.group===k&&q.every(s=>clean(v.name+' '+t+' '+v.keywords).includes(s)));
  if(!matches.length)continue;
  count+=matches.length;
  out+=cap(t)+'<div class="plateGrid">'+matches.map(v=>'<button data-act="platePick" data-key="'+v.type+'" class="'+(v.type===active?'on':'')+'" title="'+esc(v.name)+'">'+plateThumb(catalogBase(v))+'<span>'+esc(v.name)+'</span></button>').join('')+'</div>'
 }
 $('plateCount').textContent=count+' levha';
 $('plateShelf').innerHTML=out||tip('Eşleşen levha yok. Başka bir kelime dene.');
 $('plateShelf').scrollTop=0
}
function streetAct(a,k,i){
 if(postAction(a,k,i))return true;
 if(a==='catalog'){catalogOpen();return true}
 if(a==='catalogGroup'){catalogGroup=k;catalogList();return true}
 if(a==='platePick'){closeDialog();streetEdit('type',k);return true}
 if(a==='trafficRow'){
  changeStreet(o=>{
   o=plateData(o);
   const rows=o.rows||o.subs;
   if(k==='remove')rows.splice(i,1);
   if(k==='up'&&i>0)[rows[i-1],rows[i]]=[rows[i],rows[i-1]];
   if(k==='new'){
    if(o.rows&&rows.length<6)rows.push({color:'green',text:'Merkez',arrow:'u'});
    if(o.subs&&rows.length<5)rows.push({kind:'distance',arrow:'r',text:''})
   }
  });
  if(k==='new')all('.platePart').at(-1)?.scrollIntoView({block:'nearest'});
  return true
 }
 if(a==='turnPlate'){
  changeStreet(o=>{
   if(k==='flip'&&['ab','ba'].includes(o.face)){o.face=o.face==='ab'?'ba':'ab'}
   else{o.face='free';o.angle=normAngle(o.angle+(k==='flip'?180:Number(k)))}
  });return true
 }
 return false
}
function streetRow(t,i,guide,count){
 const key='panel:'+i+':',n=guide?'Pano':'Ek plaka';
 const act=(k,ic,title)=>ib('trafficRow',ic,title,'data-i="'+i+'" data-key="'+k+'"');
 let x='<div class="spread"><b>'+n+' '+(i+1)+'</b><span>'+(i?act('up','moveUp','Yukarı taşı'):'')+(!guide||count>1?act('remove','trash','Kaldır'):'')+'</span></div>';
 if(guide)x+=guideField(key,t)+string(key+'text','Yer adı',t.text,'Merkez')+flex(choice(key+'color','Renk',t.color,panels),choice(key+'arrow','Ok yönü',t.arrow,panelArrows));
 else x+=choice(key+'kind','Plaka türü',t.kind,panelKinds)+(t.kind==='arrow'?choice(key+'arrow','Yön',t.arrow,panelArrows):string(key+'text','Yazı',t.text,panelDefaults[t.kind]));
 return '<div class="platePart">'+x+'</div>'
}
const placementLabel=(o,editing)=>editing&&o.rid&&o.mount==='median'&&geoms.get(o.rid)&&postLink(geoms.get(o.rid),o)?number('forkPct','Ayırıcı ada üzerindeki konum',round(o.forkAt*100,3),0,100,.1,'%'):editing&&o.rid?number('atPct','A ucundan konum',round(o.at*100,3),0,100,.1,'%'):'';
function streetPanel(o,editing){
 const isB=o.k==='bump',isG=o.k==='guide';
 let x=heading(o.stack?'Levha direği':info(o.k),badge(o.stack?o.stack.length+' levha':editing?'Seçili':'Yeni'));
 if(editing&&!o.rid)x+=note('Bu nesne bir yola bağlı değil. Bağlamak için yol üzerine sürükle.');
 if(isB){
  x+='<div class="bumpGrid">'+Object.entries(bumps).map(([k,label])=>'<button class="'+(o.model===k?'on':'')+'" data-act="prop" data-key="model" data-v="'+k+'">'+smallSVG(bumpDrawing(k,128,k==='zebra'?50:k==='striped'?36:19),128,54)+'<span>'+label+'</span></button>').join('')+'</div>';
  x+=tip('Bir yola tıkla. Kasis enine yerleşir ve refüjü boş bırakır.');
  return sect(x)+sect(seg('span','A → B yönüne göre',o.span,[['left','Sol'],['all','Tamamı'],['right','Sağ']])+number('ratio','Kapladığı genişlik',o.ratio,5,100,1,'%')+check('autoDepth','Derinliği yola uydur',o.autoDepth)+(!o.autoDepth?number('depth','Geçiş derinliği',o.depth,.1,1000,.1):'')+placementLabel(o,editing))
 }
 const central=o.mount==='median',g=geoms.get(o.rid),loose=g?.o.k==='median';
 if(!isG){
  if(!loose)x+=seg('mount','Yerleşim',o.mount,[['road','Yol üstü'],['edge','Kenarda'],['outside','Dışarıda'],['median','Orta refüj']]);
  if(central&&editing){
   const m=g&&postStation(g,o.at*g.L);
   x+=!m?note('Refüj bulunamadı. Direği başka bir refüje sürükle.'):!postLink(g,o)&&Math.abs(m.s-o.at*g.L)>.001?note('Bu konumda açıklık var. Direk en yakın refüj ucunda.'):tip('Direk refüjü izler. Karşı yönden görülmesi için Ters çevir düğmesini kullan.');
  }
 }
 if(o.stack)x+=postList(o);
 else if(!isB&&!isG&&editing)x+=btn('plateAdd','Aynı direğe levha ekle','plus','full shapeOpen');
 if(isG)x+=tip('Her panoyu bir hedefe bağlayabilirsin. Ok, sıradaki kavşakta o yönden geçen yasal rotaların tercih edilme olasılığını artırır.')+'<div class="guideSample">'+plateThumb(o)+'</div>';
 else if(plateData(o)){
  const o={...plateData(activeStreet()),w:10};
  if(activeStreet().stack)x+=cap((plateSlot+1)+'. levha')+number('size','Levha boyutu',o.size,30,200,5,'%');
  x+=platePicker(o);
  if(['limit','endLimit','zone'].includes(o.type))x+=number('speed','Hız sınırı',o.speed,5,200,1,'km/sa');
  if(['uphill','downhill'].includes(o.type))x+=number('grade','Eğim',o.grade,1,100,1,'%');
  const ex=signBook[o.type].group==='extra',dir=o.type.startsWith('dir')||o.type==='cunda';
  if(dir||ex&&o.type!=='extraArrow'||['zone','pedZone','oneL','oneR','oneUp','uPlan','leftPlan','fuel'].includes(o.type)){
   x+=string('caption',dir?'Yer adı':'Yazı',o.caption,dir?'Cunda':'Varsayılan metin');
   if(o.type==='pedZone')x+=string('note','Alt yazı',o.note,'İzinli araçlar hariç');
   if(!dir)x+=tip('Yeni satır için | kullan.')
  }
  if(dir||o.type==='extraArrow')x+=choice('arrow','Ok yönü',o.arrow,panelArrows)
 }
 let side=seg('side','A → B yönüne göre',o.side,editing?[[-1,'Sol'],[1,'Sağ']]:[[-1,'Sol'],[0,'En yakın'],[1,'Sağ']]);
 let pos=seg('mount','Yerleşim',o.mount,[['road','Yol üstü'],['edge','Kenarda'],['outside','Dışarıda']]);
 if(!isG)pos='';
 if(central)side='';
 let face=choice('face','Levhayı gören trafik',o.face,{auto:'Yol yönüne göre',ab:'A → B yönünde giden',ba:'B → A yönünde giden',free:'Serbest açı'});
 if(o.face==='free')face+=number('angle','Dönüş açısı',round(o.angle,2),-360,360,.5,'°')+tip('0° aşağıya, 90° sola, 180° yukarıya, 270° sağa bakar.');
 if(editing)face+=flex(btn('turnPlate','90° sola','','mini','data-key="-90"'),btn('turnPlate','Ters çevir','','mini','data-key="flip"'),btn('turnPlate','90° sağa','','mini','data-key="90"'));
 let body=sect(x)+sect((editing?tip('Turuncu noktayı sürükleyerek levhayı çevir. Küçük üçgen levhanın baktığı tarafı gösterir.'):tip('Yola tıkla. Küçük üçgen levhanın baktığı tarafı gösterir.'))+side+pos+face+flex(number('w',isG?'Pano genişliği':'Boyut',o.w,.2,5000,.5),central?'':number('gap','Dışa kaydır',o.gap,0,500,.25))+placementLabel(o,editing));
 if(!plateData(o))return body;
 const arr=isG?o.rows:plateData(o).subs;
 body+=sect(heading(isG?'Panolar':'Ek plakalar',badge(arr.length))+arr.map((t,i)=>streetRow(t,i,isG,arr.length)).join('')+
  (arr.length<(isG?6:5)?btn('trafficRow',isG?'Pano ekle':'Ek plaka tak','plus','full','data-key="new"'):''));
 return body
}
