const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)), num=(x,a,b,d=a)=>Number.isFinite(+x)?clamp(+x,a,b):d, round=(v,n=2)=>+v.toFixed(n), fnum=n=>round(n).toLocaleString('tr-TR'), one=(v,arr,d=arr[0])=>arr.includes(v)?v:d, validColor=(s,d)=>/^#[0-9a-f]{6}$/i.test(String(s))?String(s):d;
const clone=o=>structuredClone(o), info=k=>tools[k]?.[0]||'', pointTool=k=>['poi','circle','stop','busStop','cross','sign','guide','bump','text'].includes(k), roadLike=o=>o?.k==='road'||o?.k==='dirt';
const shortcuts=Object.fromEntries(Object.keys(tools).filter(k=>tools[k][1]).map(k=>[tools[k][1].toLowerCase(),k]));
const isLayer=(k)=>Object.hasOwn(layerFor,k);
const newLayers=()=>Object.fromEntries(Object.keys(layerInfo).map(k=>[k,{vis:k!=='notes',lock:false}]));
const startDefaults=()=>({
 apron:{k:'apron',name:'',kind:'asphalt',radius:3,curb:'white',rim:.55,angle:42,spacing:2.3,level:0,hidePaint:true,walk:0},
 lot:{k:'lot',name:'',gate:0,layout:'auto',occupancy:35},
 building:{k:'building',name:'',use:'home',weight:5,tone:'#cbbdae'},
 poi:{k:'poi',name:'',use:'shop',weight:5,w:6,tone:'#078863'},
 road:{k:'road',name:'',service:false,curbPark:'none',parkPct:65,walkSide:0,outline:false,edgeNodes:[],curb:'white',dir:0,f:1,b:1,lw:3,median:'none',mw:1.6,s:true,level:0,mark:'dash',line:true,walk:0,bike:0,arrows:true,arrowMode:'auto',laneLines:true,manualArrows:[],arrowsF:[],arrowsB:[],pockets:[]},
 dirt:{k:'dirt',name:'',w:4,s:true,tracks:true,tone:'#bd8b56',level:0,dir:0,arrows:true},
 pocket:{uturn:false,side:1,flow:1,len:26,taper:10},
 grass:{k:'grass',name:'',fill:'grass',tone:'#8ecb84',alpha:90},
 median:{k:'median',filled:false,radius:0,rim:.16,curb:'white',w:2,kind:'grass',s:true},circle:{k:'circle',walk:0,curb:'white',w:20,kind:'grass',ring:4},
 cross:{k:'cross',w:8,depth:3,angle:0,kind:'cross',align:true},
 sign:{k:'sign',type:'stop',speed:50,grade:10,w:12,angle:0,rid:0,at:.5,side:0,mount:'road',face:'auto',gap:0,caption:'',note:'',arrow:'r',subs:[]},
 guide:{k:'guide',w:35,angle:0,rid:0,at:.5,side:0,mount:'outside',face:'auto',gap:0,rows:['white','blue','brown'].map(color=>({text:'Kepirtepe',arrow:'r',color}))},
 bump:{k:'bump',w:12,depth:5,angle:0,rid:0,at:.5,model:'zebra',autoDepth:true,span:'all',ratio:100},
 text:{k:'text',name:'Yeni yazı',w:8,tone:'#1a3743',angle:0},
 metro:{k:'metro',name:'',code:'M1',headway:5,capacity:750,w:4,tone:'#cd2858',s:true,style:'color'},
 bus:{k:'bus',name:'',code:'1',tone:'#1965cb',headway:15,capacity:70,w:3,via:[],strict:false},
 busStop:{k:'busStop',name:'Durak',w:9,iconPct:0,rid:0,at:0,side:1},
 stop:{k:'stop',name:'İstasyon',track:0,at:0,tone:'#cd2858',w:10,angle:0}
});
const templates=startDefaults(),defaults=startDefaults();
const buildingUses={neighborhood:'Mahalle',suburb:'Banliyö',home:'Konut',work:'İş yeri',shop:'Mağaza / AVM',school:'Okul',hub:'Aktarma',public:'Kamu binası',leisure:'Sosyal tesis'};
const laneOptions={auto:'Otomatik · serbest',straight:'Yalnız ileri',right:'Yalnız sağ',left:'Yalnız sol',bothR:'İleri ve sağ',bothL:'İleri ve sol',sides:'Sağ ve sol',all:'İleri, sol ve sağ',uturn:'U dönüşü',none:'Ok yok'};
let extend=null;
const newDoc=(W,H,name='Yeni plan')=>({version:2,W,H,name,src:'',fileName:'',items:[],opacity:65,city:false,layers:newLayers(),scale:0,unit:'stud',gridSize:10,grid:false,snap:true,labels:true,showArrows:true,showLaneLines:true,showBusLines:false,busStopPct:100,corners:[],tapers:[]});
let uid=0;
function item(k,p,attr={}){return {...clone(defaults[k]),...attr,k,p:clone(p),id:++uid}}
function parseObj(q,old){
 if(!q||!Object.hasOwn(defaults,q.k)||q.k==='pocket'||!Array.isArray(q.p)||q.p.length>5000||q.p.length<(pointTool(q.k)?1:closedArea(q.k)?3:2)||q.p.some(v=>!Array.isArray(v)||v.length!==2||v.some(n=>!Number.isFinite(n)||Math.abs(n)>1e6)))throw Error('Geçersiz çizim veya nokta.');
 let k=q.k,o=item(k,q.p,clone(templates[k]));const max={gate:5000,occupancy:100,weight:30,parkPct:100,radius:5000,rim:500,spacing:500,w:5000,lw:2500,mw:1000,walk:500,bike:500,depth:1000,ring:1000,angle:360,speed:200,f:6,b:6,level:1,alpha:100};
 const min={weight:1,parkPct:0,spacing:.1,w:.1,lw:.1,mw:.1,depth:.1,angle:-360,speed:5,f:1,b:1,level:-1};
 for(let key of Object.keys(o)){
  if(!Object.hasOwn(q,key))continue;
  if(key in max&&Object.hasOwn(max,key)){o[key]=num(q[key],min[key]??0,max[key],o[key]);if(['b','f','level','speed'].includes(key))o[key]=Math.round(o[key])}
  else if(typeof o[key]==='boolean'&&typeof q[key]==='boolean')o[key]=q[key];
  else if(key==='layout')o.layout=one(q.layout,['auto','along','across']);
  else if(key==='use')o.use=one(q.use,Object.keys(buildingUses));
  else if(key==='curbPark')o.curbPark=one(q.curbPark,['none','left','right','both']);
  else if(key==='tone')o[key]=validColor(q[key],o[key]);
  else if(key==='name')o[key]=String(q[key]).slice(0,90);
  else if(key==='dir')o.dir=one(q.dir,[0,1,-1]);
  else if(key==='style')o.style=one(q.style,['color','rail','tunnel']);
  else if(key==='walkSide')o.walkSide=one(q.walkSide,[0,-1,1]);
  else if(key==='curb')o.curb=one(q.curb,['white','yellow','black','none']);
  else if(key==='kind')o.kind=one(q.kind,k==='apron'?['asphalt','grass','concrete','hatch']:k==='cross'?['cross','stop','yield']:Object.keys(surface));
  else if(key==='type')o.type=one(q.type,Object.keys(signs));
  else if(key==='median')o.median=one(q.median,['none',...Object.keys(surface)]);
  else if(key==='mark')o.mark=one(q.mark,['dash','solid','double','none']);
  else if(key==='fill')o.fill=one(q.fill,Object.keys(fills));
 }
 if(k==='lot'&&Array.isArray(q.gates))o.gates=readLotGates(q.gates,q.p.length);
 if(o.k==='median'&&o.filled){
  if(!sim.polygonValid(o.p))throw Error('Geçersiz refüj sınırı.');
  o.s=false
 }
 readTopology(o,q);readApron(o,q);
 if(roadLike(o)&&Array.isArray(q.junctionVertices)){
  const keep=[...new Set(q.junctionVertices.filter(i=>Number.isInteger(i)&&i>0&&i<o.p.length-1))];
  if(keep.length)o.junctionVertices=keep
 }
 if(k==='road'){
  if(!Object.hasOwn(q,'outline'))o.outline=true;
  o.edgeNodes=readEdgeNodes(q.edgeNodes);
  o.arrowMode=q.arrowMode==='manual'?'manual':'auto';
  o.manualArrows=readArrows(q.manualArrows);
  for(let prop of ['arrowsF','arrowsB']){
   if(!old&&Array.isArray(q[prop]))o[prop]=q[prop].slice(0,6).map(v=>one(v,Object.keys(laneOptions)))
  }
  if(old){o.lw=num(q.w,.2,5000,6)/2;o.mark=q.l?'dash':'none';o.line=false}
  if(!old&&Array.isArray(q.pockets))o.pockets=q.pockets.filter(t=>t&&typeof t==='object').slice(0,5000).map(t=>isBay(t)?readBay(t):({at:num(t.at,0,1),flow:o.dir||one(t.flow,[1,-1]),side:one(t.side,[1,-1]),len:num(t.len,.1,50000,20),taper:num(t.taper,0,50000,8),...(t.uturn&&t.side===-1?{uturn:true,gap:num(t.gap,.1,50000,o.lw*2.5)}:{}),...(Array.isArray(t.manualArrows)?{manualArrows:readArrows(t.manualArrows)}:{})}));
 }
 if(old&&k==='circle')o.ring=o.w*.28;
 if(old&&k==='stop')o.name='';
 if(old&&k==='metro')o.name='';
 return o
}
function parseDoc(j){
 if(![1,2].includes(j?.version)||![j.W,j.H].every(n=>Number.isInteger(n)&&n>0&&n<=100000)||!Array.isArray(j.items)||j.items.length>10000||typeof j.src!=='string'||(j.src&&!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(j.src)))throw Error('Bu dosya bir Kent Atölyesi projesi olarak okunamadı.');
 let old=j.version===1,city=j.W===BASE.W&&j.H===BASE.H&&(j.src===BASE.src||j.city===true),d=newDoc(j.W,j.H,String(j.name||(city?'Ada kenti':'Şehir planı')).slice(0,72));
 Object.assign(d,{src:j.src,fileName:String(j.fileName||'').slice(0,150),city,opacity:num(j.opacity,0,100,50),items:j.items.map(q=>parseObj(q,old)),scale:num(j.scale,0,1e8),unit:one(j.unit,['stud','m']),gridSize:num(j.gridSize,1,2000,10)});
 // Preserve valid project identifiers, including links between tracks,
 // roads, stops and routes. Old unnumbered plans receive fresh identifiers.
 const sourceIds=j.items.map(o=>o.id);
 if(sourceIds.every(id=>Number.isSafeInteger(id)&&id>0&&id<1e10)&&new Set(sourceIds).size===sourceIds.length){
  d.items.forEach((o,i)=>o.id=sourceIds[i]);
  for(const o of d.items)uid=Math.max(uid,o.id,o.dual||0,o.axis||0,o.pins?.[0]?.n||0,o.pins?.[1]?.n||0)
 }
 if(Array.isArray(j.tapers)){
  const ids=new Map(j.items.map((o,i)=>[o.id,d.items[i].id]));
  for(const t of j.tapers.slice(0,d.items.length)){
   if(!t||!ids.has(t.a)||!ids.has(t.b)||t.a===t.b)continue;
   d.tapers.push({a:ids.get(t.a),ea:t.ea===1?1:0,b:ids.get(t.b),eb:t.eb===1?1:0,side:one(t.side,[0,-1,1]),len:num(t.len,.1,50000,24),auto:t.auto===true,off:t.off===true})
  }
 }
 if(Array.isArray(j.corners)){
  const ids=new Map(j.items.map((o,i)=>[o.id,d.items[i].id]));
  for(const c of j.corners){
   if(!c||!ids.has(c.a)||!ids.has(c.b)||c.a===c.b)continue;
   d.corners.push({a:ids.get(c.a),b:ids.get(c.b),da:one(c.da,[-1,1]),db:one(c.db,[-1,1]),u:num(c.u,0,1),v:num(c.v,0,1),r:num(c.r,.1,2000),...(c.reachA>0&&c.reachB>0?{reachA:num(c.reachA,.01,50000),reachB:num(c.reachB,.01,50000),curve:num(c.curve,0,.9,.55)}:{})})
  }
 }
 for(let k of ['grid','snap','labels','showArrows','showLaneLines','showBusLines'])if(typeof j[k]==='boolean')d[k]=j[k];
 if(Number.isFinite(j.busStopPct))d.busStopPct=Math.round(clamp(j.busStopPct,10,200));
 for(let k in d.layers)for(let p of ['vis','lock'])if(typeof j.layers?.[k]?.[p]==='boolean')d.layers[k][p]=j.layers[k][p];
 if(j.network===1){d.network=1;separateDualPins(d.items)}
 d.stationLinks=j.stationLinks===true;readServiceIds(d,j);readFixtures(d,j);readIslands(d,j);readRoadTest(d,j.simulation);
 return d
}
function homeDoc(){const d=parseDoc(BASE);d.opacity=18;return d}
function demoDoc(){
 const d=newDoc(840,590,'Örnek kavşak');
 function put(k,p,a={}){d.items.push(item(k,p,{...clone(templates[k]),...a}))}
 put('grass',[[6,6],[361,6],[361,225],[315,248],[6,248]],{fill:'park'});
 put('grass',[[512,350],[830,350],[830,574],[512,574]],{fill:'grass'});
 put('grass',[[489,12],[820,12],[820,210],[700,210],[700,160],[489,160]],{fill:'earth'});
 put('dirt',[[840,52],[750,90],[693,114],[571,118],[431,118]],{w:16});
 put('road',[[0,295],[430,295],[840,295]],{lw:16,f:2,b:2,median:'grass',mw:12,walk:6,pockets:[{at:401/840,side:1,flow:1,len:147,taper:54},{at:462/840,side:-1,flow:-1,len:142,taper:49}]});
 put('road',[[430,0],[430,295],[430,590]],{lw:16,walk:5,pockets:[{at:241/590,side:-1,flow:1,len:112,taper:50}]});
 put('road',[[0,507],[430,507]],{dir:-1,f:2,b:2,lw:15,bike:7,walk:5});
 put('cross',[[430,353]],{w:32,depth:13,angle:90});
 put('cross',[[376,317]],{w:32,depth:10});
 put('cross',[[376,273]],{w:32,depth:10});
 put('sign',[[475,359]],{type:'light',w:26});
 put('sign',[[383,468]],{type:'parking',w:22});
 put('median',[[535,388],[738,388],[793,443]],{w:12,kind:'grass'});
 put('metro',[[67,449],[273,449],[316,425],[661,425],[791,554]],{w:6,name:''});
 put('stop',[[181,449]],{w:19,name:'Batı'});
 put('stop',[[587,425]],{w:19,name:'Park'});
 put('text',[[167,114]],{name:'Kent parkı',tone:'#347147',w:15});
 put('text',[[678,60]],{name:'Tarla yolu',tone:'#895b32',w:13});
 put('text',[[145,576]],{name:'Tek yön',tone:'#334e65',w:13});
 put('text',[[75,228]],{name:'2 + 2 bulvar',tone:'#355763',w:13});
 return d
}
let inSim=false;
let doc=homeDoc(),tool='select',tab='layers',selected=0,pocketIndex=-1,vertex=-1,pts=[],cursor=null,snapped=false,drag=null,space=false,photoMode=false;
let undoList=[],redoList=[],dirty=false,z=1,tx=0,ty=0,modeAfterScale='select',draftTimer=0,toastTimer=0,lastLink=null;
const sel=()=>doc.items.find(o=>o.id===selected),canSee=k=>inSim&&(k==='ways'||k==='island')||doc.layers[k]?.vis,locked=k=>doc.layers[k]?.lock;
const objActive=o=>o&&canSee(layerFor[o.k])&&!locked(layerFor[o.k]);
const valLen=(l,power=1)=>fnum(l*Math.pow(doc.scale||1,power))+' '+(doc.scale?doc.unit:'px')+(power===2?'²':'');
const separate=(road)=>road.k==='road'&&road.dir===0&&road.median!=='none'?road.mw:0;
const lanes=(o,d)=>(o.dir&&o.dir!==d)?0:(d>0?o.f:o.b);
const width=o=>o.k==='road'?(lanes(o,1)+lanes(o,-1))*o.lw+separate(o):o.w;
function toast(s,ms=2600){clearTimeout(toastTimer);$('feedback').textContent=s;toastTimer=setTimeout(()=>$('feedback').textContent='',ms)}
function snapshot(){return {...doc,simulation:doc.simulation&&clone(doc.simulation),items:clone(doc.items),corners:clone(doc.corners),tapers:clone(doc.tapers),layers:clone(doc.layers)}}
function historyPush(before=snapshot()){undoList.push(before);if(undoList.length>75)undoList.shift();redoList=[]}
function changed(){dirty=true;setStatus('Değiştirildi',true);scheduleDraft();buttons()}
function edit(fn,keep=true){historyPush();fn();changed();redraw(keep)}
function undo(forward=false){
 gatePick=null;
 if(drag)return;
 if(extend&&pts.length<=1){cancel();return}
 if(pts.length){if(!forward)pts.pop();if(pts.length<2)pickedMeasure=false;if(tool==='bus')inspector(true);preview();return}
 const a=forward?redoList:undoList,b=forward?undoList:redoList;
 if(!a.length)return;
 b.push(snapshot());doc=a.pop();selected=sel()?.id||0;pocketIndex=vertex=-1;
 if(!objActive(sel()))selected=0;
 if(tool==='taper')taperPlan=null;
 if(tool==='medEdit')medPick=null;
 if(tool==='shapeEdit')shapePick=null;
 if(tool==='stamp'&&(!sel()||!sel().arrows||sel().arrowMode!=='manual'||!doc.showArrows)){tool='select';v.style.cursor='default'}
 if((tool==='node'||tool==='corner'||tool==='shapeEdit'||tool==='taper'||tool==='join')&&(!canSee('ways')||locked('ways'))){tool='select';cornerPick=null;v.style.cursor='default'}
 changed();redraw(false)
}
function setStatus(s,warn=false){$('state').textContent=s;$('state').classList.toggle('unsaved',warn)}
const appTitle=document.title.replace(/ · Şehir planı$/,'');
function buttons(){
 $('docTitle').textContent=doc.name;document.title=doc.name+' · '+appTitle;
 for(let [k,disabled] of Object.entries({undo:!undoList.length&&!pts.length,redo:!redoList.length||!!pts.length,photo:!doc.src})){document.querySelector('[data-act="'+k+'"]').disabled=disabled}
 for(let [k,on] of Object.entries({photo:photoMode,plan:!photoMode,grid:doc.grid,snap:doc.snap,properties:tab==='properties',layers:tab==='layers'}))document.querySelector('[data-act="'+k+'"]').classList.toggle('on',on);
 all('[data-tool]').forEach(b=>b.classList.toggle('on',b.dataset.tool===(tool==='road'&&defaults.road.service?'service':tool)))
}
