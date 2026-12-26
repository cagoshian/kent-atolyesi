function setTheme(dark,persist=true){
 const button=$('themeSwitch');
 document.documentElement.classList.toggle('dark',dark);
 button.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true">'+(dark?'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>':'<path d="M21 13a9 9 0 0 1-10-10 9 9 0 1 0 10 10Z"/>')+'</svg>';
 button.title=dark?'Açık moda geç':'Koyu moda geç';button.setAttribute('aria-pressed',String(dark));
 if(persist)try{localStorage.setItem('kent.theme',dark?'dark':'light')}catch{}
}
let themeSetting;
try{themeSetting=localStorage.getItem('kent.theme')}catch{}
setTheme(themeSetting?themeSetting==='dark':matchMedia('(prefers-color-scheme: dark)').matches,false);
function act(a,b){
 if(a==='nodes'){setTool('node');return}
 if(a==='armSelect'){selectId(+b.dataset.i);return}
 if(a==='doneNodes'){selectId(0);return}
 if(a==='separatePair'){releasePair(sel());return}
 if(a==='theme'){setTheme(!document.documentElement.classList.contains('dark'));return}
 if(a==='sim'){gatePick=null;inSim?sim.exit():sim.enter();return}
 if(inSim&&sim.action(a,b))return;
 const k=b?.dataset.key,i=+(b?.dataset.i||0);
 if(gateAction(a,i)||shapeAction(a,k,i)||streetAct(a,k,i)||medAct(a,k,i))return;
 switch(a){
  case 'lines':setTool('lines');break;
  case 'serviceNew':setTool(k);break;
  case 'openService':openService(i);break;
  case 'stationOn':{
   const id=sel()?.k==='metro'?selected:sel()?.track;
   setTool('stop');if(tool==='stop'){targetMetro=id;inspector();preview()}break
  }
  case 'doneStops':finish();break;
  case 'busFrom':{
   const id=sel()?.id||lastBusStop;
   setTool('bus');if(tool==='bus'&&stopRoots.has(id)){pts=[id];inspector();preview()}break
  }
  case 'moreStops':{
   waitingLine={fields:clone(defaults.bus),via:pts.slice(),editingBus};
   setTool('busStop');break
  }
  case 'reroute':rerouteBus();break;
  case 'busPick':busPick=k;inspector(true);preview();break;
  case 'busInsert':insertVia=insertVia===i?-1:i;inspector(true);preview();break;
  case 'loopBus':if(pts.length>=2&&pts[0]!==pts.at(-1)){pts.push(pts[0]);insertVia=-1;inspector(true);preview()}break;
  case 'clearVia':insertVia=-1;pts=[];inspector(true);preview();break;
  case 'viaRemove':insertVia=-1;pts.splice(i,1);while(isBusMark(pts[0]))pts.shift();pts=pts.filter((id,n,a)=>!n||id!==a[n-1]);inspector(true);preview();break;
  case 'focus':focusObject();break;
  case 'in':zoomAt(1.4);break;case 'out':zoomAt(1/1.4);break;case 'fit':fit();break;
  case 'tools':main.classList.remove('showright');main.classList.toggle('showleft');break;
  case 'props':main.classList.remove('showleft');main.classList.toggle('showright');break;
  case 'properties':case 'layers':if(a==='layers'&&tool==='stamp')selectId(selected);tab=a;inspector();preview();break;
  case 'photo':case 'plan':togglePhoto(a==='photo');break;
  case 'snap':case 'grid':edit(()=>doc[a]=!doc[a]);toast((a==='snap'?'Yakalama':'Izgara')+(doc[a]?' açık':' kapalı'));break;
  case 'lock':case 'vis':{
   let field=a==='lock'?'lock':'vis';
   edit(()=>{let layer=doc.layers[k];layer[field]=!layer[field];
    if((!layer.vis||layer.lock)&&(layerFor[tool]===k||layerFor[sel()?.k]===k)){
     extend=null;selected=0;pts=[];tool='select';cursor=null;vertex=pocketIndex=-1;v.style.cursor='default'
    }
    if(k==='image'&&!layer.vis)photoMode=false
   });break}
  case 'step':{let o=tool==='select'?sel():defaults[tool];updateProp(k,clamp(o[k]+Number(b.dataset.d),1,6));break}
  case 'prop':updateProp(k,b.dataset.v);break;
  case 'extendA':case 'extendB':beginExtend(a==='extendA');break;
  case 'sameStyle':repeatStyle();break;
  case 'preset':{
   const old=defaults.road.lw;
   Object.assign(defaults.road,clone(templates.road),{lw:old,dir:i===3?1:0,f:i===1?1:2,b:i===1?1:2,median:i===2?'grass':'none',mw:old*.6});inspector(true);preview();break}
  case 'glyph':brush=k;inspector(true);preview();break;
  case 'brush':enterBrush();break;
  case 'endstamp':selectId(selected);break;
  case 'wipe':{let o=sel();if(o)edit(()=>{o.manualArrows=[];o.pockets.forEach(t=>delete t.manualArrows)});break}
  case 'taperOpen':{
   const t=taperSet.find(t=>taperKey(t)===k);
   if(t){setTool('taper');chooseTaper(t)}break
  }
  case 'tapSide':taperChange('side',+b.dataset.v);break;
  case 'tapDefault':resetMerge();break;
  case 'tapDelete':chooseTaper(taperSelected(),true);break;
  case 'taperReset':taperPlan=null;inspector();preview();break;
  case 'taperSplit':if(taperPlan)splitRoad(taperPlan.p,taperPlan);break;
  case 'unround':applyCorner(matchCorner(cornerPick),true);break;
  case 'addParking':setTool('parking',selected);break;
  case 'addMinibus':setTool('minibus',selected);break;
  case 'bayExtend':extendBay(+k);break;
  case 'bayRepeat':{
   const t=sel()?.pockets?.[pocketIndex];
   if(isBay(t)){
    const {kind,at,...style}=t;
    bayStyle[kind]=style;setTool(kind)
   }
   break
  }
  case 'bayDefault':if(bayKind(tool)){bayStyle[tool]={};inspector(true);preview()}break;
  case 'addPocket':setTool('pocket',selected);break;
  case 'pchoose':pocketIndex=pocketIndex===i?-1:i;vertex=-1;inspector(!isBay(sel()?.pockets?.[pocketIndex]));preview();break;
  case 'pdelete':edit(()=>{sel().pockets.splice(i,1);pocketIndex=-1});break;
  case 'pback':pocketIndex=-1;inspector();preview();break;
  case 'joinSel':setTool('join',selected);break;
  case 'joinReset':setTool('join');break;
  case 'splitSel':setTool('split',selected);break;
  case 'startRoad':setTool('road');break;
  case 'undo':case 'back':undo();break;case 'redo':undo(true);break;
  case 'finish':finish();break;case 'cancel':cancel();break;
  case 'duplicate':duplicate();break;case 'delete':removeSelected();break;
  case 'clearMeasure':setTool('measure');break;
  case 'scale':setTool('scale');break;case 'calibrate':calibrate();break;case 'unscale':edit(()=>doc.scale=0);break;
  case 'save':saveProject();break;case 'file':fileDialog();break;
  case 'load':case 'bg':closeDialog();$(a==='load'?'fileInput':'bgInput').click();break;
  case 'restore':case 'prior':loadJson(a==='prior'?priorDraft:localStorage.getItem(DRAFT));break;
  case 'help':helpDialog();break;case 'close':closeDialog();break;
  case 'export':exportDialog();break;case 'png':case 'svg':exportPlan(a);break;
  case 'rename':renameDialog();break;case 'setName':{let name=$('newname').value.trim();closeDialog();if(name)edit(()=>doc.name=name);break}
  case 'new':newDialog();break;
  case 'makeBlank':if(confirmReplace()){let dim=k=>Math.round(num(modal.querySelector('[data-prop="'+k+'"]').value,32,20000,1000));loadDoc(newDoc(dim('blankW'),dim('blankH'),$('newname').value.trim()||'Yeni plan'))}break;
  case 'signedDemo':if(confirmReplace())loadDoc(parseDoc(clone(SIGNED_DEMO)));break;
  case 'opsDemo':if(confirmReplace())loadDoc(parseDoc(clone(OPS_DEMO)));break;
  case 'lanesDemo':if(confirmReplace())loadDoc(parseDoc(clone(LANES_DEMO)));break;
  case 'changeDemo':if(confirmReplace())loadDoc(parseDoc(clone(CHANGE_DEMO)));break;
  case 'flareDemo':if(confirmReplace())loadDoc(parseDoc(clone(FLARE_DEMO)));break;
  case 'gateDemo':if(confirmReplace())loadDoc(parseDoc(clone(GATE_DEMO)));break;
  case 'parkDemo':if(confirmReplace())loadDoc(parseDoc(clone(PARK_DEMO)));break;
  case 'streetDemo':if(confirmReplace())loadDoc(parseDoc(STREET_DEMO));break;
  case 'rideDemo':if(confirmReplace()){loadDoc(parseDoc(TRANSIT_DEMO));setTool('lines')}break;
  case 'splitDemo':if(confirmReplace()){loadDoc(splitDemo());selectId(forks[0]?.trunk.o.id||0)}break;
  case 'demo':case 'home':if(confirmReplace())loadDoc(a==='demo'?demoDoc():homeDoc());break
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 if(b.dataset.tool)setTool(b.dataset.tool);else if(b.dataset.act)act(b.dataset.act,b)
});
$('inspector').oninput=e=>{let el=e.target;
 if(el.id==='taperSlide'){
  const t=taperSelected(),val=+el.value;
  if(t?.rec){
   $('inspector').querySelector('[data-prop=taperLen]').value=val;
   $('overlay').innerHTML=lengthGuide(t,val);$('taperMeasure').textContent=valLen(Math.min(t.wide.L,val))
  }
  return
 }
 if(el.id==='radiusSlide'){
  const c=matchCorner(cornerPick),val=+el.value;
  $('inspector').querySelector('[data-prop=cornerRadius]').value=val;
  if(c?.record){$('overlay').innerHTML=cornerArt(c,val,true)}
  return
 }
 if(el.id==='opacity'){
 const n=+el.value;$('alpha').textContent='%'+n;$('photo').setAttribute('opacity',n/100);
 if(photoMode)togglePhoto(false);$('photo').setAttribute('opacity',n/100)
}};
$('inspector').onchange=e=>{
 const el=e.target;if(el.id==='taperSlide'){const val=+el.value;taperDraft=null;taperChange('len',val);return}if(el.id==='radiusSlide'){updateProp('cornerRadius',+el.value);return}if(el.id==='opacity'){edit(()=>{doc.opacity=+el.value;doc.layers.image.vis=true;photoMode=false});return}
 let k=el.dataset.prop;if(!k)return;
 let val=el.type==='checkbox'?el.checked:el.value;
 if(el.type==='number'){if(!el.value||!Number.isFinite(+val)){inspector(true);return}val=clamp(+val,+el.min,+el.max);if(el.step==='1'||!el.hasAttribute('step'))val=Math.round(val)}
 updateProp(k,val)
};
for(let k of ['fileInput','bgInput'])$(k).onchange=e=>{let file=e.target.files[0];e.target.value='';readFile(file)};
window.ondragover=e=>{e.preventDefault();$('stage').classList.add('drag')};
window.ondragleave=()=>$('stage').classList.remove('drag');
window.ondrop=e=>{e.preventDefault();$('stage').classList.remove('drag');if(!modal.open)readFile(e.dataTransfer.files[0])};
window.onkeydown=e=>{
 const k=e.key.toLowerCase(),typing=['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName);
 if(modal.open&&$('plateQuery')){if(k==='enter'&&e.target.id==='plateQuery'){e.preventDefault();document.querySelector('#plateShelf button')?.click()}return}
 if(modal.open){if(k==='enter'&&typing){e.preventDefault();modal.querySelector('.primary')?.click()}return}
 if(typing){
  if(k==='enter'||k==='escape'){e.preventDefault();e.target.blur()}
  if((e.metaKey||e.ctrlKey)&&k==='s'){e.preventDefault();e.target.blur();saveProject()}
  return
 }
 if(e.shiftKey&&k==='s'&&!e.ctrlKey&&!e.metaKey){e.preventDefault();act('sim');return}
 if(inSim){sim.key(e,k);return}
 if(drag&&k!=='escape')return;
 if(e.ctrlKey||e.metaKey){
  let a=({o:'load',s:'save',d:'duplicate',z:e.shiftKey?'redo':'undo',y:'redo'})[k];
  if(a){e.preventDefault();act(a)}return
 }
 if(k===' '){space=true;e.preventDefault();v.style.cursor='grab';return}
 if(k==='escape'){main.classList.remove('showleft','showright');cancel();return}
 if(gatePicking()&&['backspace','delete','enter'].includes(k)){e.preventDefault();return}
 if(k==='enter'){e.preventDefault();finish();return}
 if(k==='backspace'||k==='delete'){e.preventDefault();if(tool==='shapeEdit'){shapeErase();return}if(tool==='medEdit'){medDelete();return}if(pts.length)undo();else if(tool==='select'&&!photoMode)removeSelected();return}
 if(e.altKey||e.repeat)return;
 if(e.shiftKey&&['b','y','n','g'].includes(k)){e.preventDefault();setTool(({g:'lot',b:'building',y:'service',n:'poi'})[k]);return}
 if(e.shiftKey&&k==='t'){e.preventDefault();setTool('pole');return}
 if(e.shiftKey&&k==='a'){e.preventDefault();setTool('apron');return}
 if(e.shiftKey&&['l','k','r'].includes(k)){e.preventDefault();setTool(({l:'guide',k:'bump',r:'medEdit'})[k]);return}
 if(e.shiftKey&&['h','d','o'].includes(k)){e.preventDefault();setTool(({h:'lines',d:'busStop',o:'bus'})[k]);return}
 if(e.shiftKey&&(k==='p'||k==='m')){e.preventDefault();setTool(k==='p'?'parking':'minibus');return}
 if(k==='f'&&e.shiftKey){focusObject();return}
 if(Object.hasOwn(shortcuts,k))setTool(shortcuts[k]);
 else if(k==='ı')setTool('stop');
 else{const a=({f:'fit',g:'grid',s:'snap','?':'help','+':'in','-':'out'})[k];if(a)act(a)}
};
window.onkeyup=e=>{if(e.code==='Space'){space=false;if(!drag)v.style.cursor=tool==='select'?'default':tool==='pan'?'grab':'crosshair'}};
window.onblur=()=>{space=false;touches.clear();pinch=null;endDrag(true)};
window.onbeforeunload=e=>{if(dirty&&!draftSaved)saveDraft();if(dirty||pts.length){e.preventDefault();e.returnValue=''}};
$('toolbox').innerHTML=groups.map(([t,...arr])=>cap(t)+arr.map(k=>'<button data-tool="'+k+'" title="'+info(k)+' ('+tools[k][1]+')">'+icon(k)+info(k)+'<kbd>'+tools[k][1]+'</kbd></button>').join('')).join('');
all('[data-ico]').forEach(el=>{el.insertAdjacentHTML('afterbegin',icon(el.dataset.ico));if(el.title)el.setAttribute('aria-label',el.title)});
$('defs').innerHTML=defs;
try{priorDraft=localStorage.getItem(DRAFT)}catch{}
loadDoc(doc);
if(priorDraft)toast('Kayıtlı bir taslağın var. Proje menüsünden açabilirsin.',4400);
new ResizeObserver(()=>inSim?sim.resize():fit()).observe(v);
