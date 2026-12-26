// Surface polygons are independent items. They can close gaps between roads
// without introducing phantom intersections in the bus graph.
const curbNames={white:'Beyaz',yellow:'Sarı / beyaz',black:'Sarı / siyah',none:'Yok'};
const apronNames={asphalt:'Asfalt',grass:'Çim ada',concrete:'Beton ada',hatch:'Tarama'};
function curbStripe(d,w,style){
 if(!w||!['yellow','black'].includes(style))return '';
 const dash=Math.max(.15,w*3.6);
 return (style==='black'?path(d,'#242d33',w):'')+path(d,'#f6c73d',w,'stroke-dasharray="'+dash+' '+dash+'"')
}
function hubIsland(o){
 const r=o.w/2-Math.min(o.w*.475,o.ring),c=o.p[0],w=o.curb==='none'?0:Math.min(o.w*.038,r*.4);
 const a=along(c,[1,0],r),b=along(c,[-1,0],r),arc='A'+r+' '+r+' 0 0 1 ';
 return circle(c,r,medColors[o.kind],light,w)+curbStripe('M'+pair(a)+arc+pair(b)+arc+pair(a)+'Z',w,o.curb)
}
function roundedArea(pts,r){
 if(pts.length<3||r<.0001)return polygon(pts);
 let d='';
 for(let i=0;i<pts.length;i++){
  const p=pts[i],a=pts[(i+pts.length-1)%pts.length],b=pts[(i+1)%pts.length];
  const du=unit(delta(a,p)),dv=unit(delta(b,p));
  const h=Math.min(.48*dist(a,p),.48*dist(b,p),r/Math.max(.06,Math.tan(.5*Math.acos(clamp(dot(du,dv),-1,1)))));
  const start=pair(along(p,du,h)),end=pair(along(p,dv,h));
  d+=(i?'L':'M')+start+'Q'+pair(p)+' '+end
 }
 return d+'Z'
}
function apronArt(o,k,paths){
 const road=o.kind==='asphalt',w=o.curb==='none'?0:o.rim,r=o.walk||0;
 if(road?!['margin','walk','body','cover'].includes(k):k!=='island')return '';
 const d=road?paths?.get(o)||apronJoinPath(o):roundedArea(o.p,o.radius),interior=col=>'<path d="'+d+'" fill="'+col+'"/>';
 if(road){
  if(k==='cover')return o.hidePaint?interior(pavement):'';
  if(k==='margin')return w?path(d,light,(r+w)*2)+curbStripe(d,(r+w)*2,o.curb):'';
  if(k==='walk')return r?path(d,'#c8c6be',r*2):'';
  return interior(pavement)
 }
 let skin=o.kind==='grass'?'#91c984':'#c8c7bf',pattern='';
 if(o.kind==='hatch'){
  const id='paintArea'+(o.id||'Draft'),n=o.spacing;
  pattern='<defs><pattern id="'+id+'" width="'+n+'" height="'+n+'" patternUnits="userSpaceOnUse" patternTransform="rotate('+o.angle+')"><path d="M0 0V'+n+'M'+n+' 0V'+n+'" stroke="#fffdf1" stroke-width="'+n*.31+'"/></pattern></defs>';
  skin='url(#'+id+')'
 }
 return pattern+interior(skin)+(w?path(d,light,w)+curbStripe(d,w,o.curb):'')
}
function apronPanel(o,editing){
 const asphalt=o.kind==='asphalt',hatch=o.kind==='hatch';
 const colors={asphalt:pavement,grass:'#91c984',concrete:'#c8c7bf',hatch:pavement};
 const picker='<div class="surfaceGrid">'+Object.entries(apronNames).map(([k,t])=>'<button data-act="prop" data-key="kind" data-v="'+k+'" class="'+(k===o.kind?'on':'')+'"><svg viewBox="0 0 66 34"><path d="M6 25L22 7Q25 3 32 5L57 18Q65 25 55 28L11 30Q3 30 6 25Z" fill="'+colors[k]+'" stroke="white" stroke-width="2"/>'+(k==='hatch'?path('M12 26 24 10M20 27 35 8M30 26 41 12M39 26 48 16M48 25 54 20',light,2.3):'')+'</svg>'+esc(t)+'</button>').join('')+'</div>';
 const instructions=editing?'Köşeleri sürükle. Kenara çift tıklayarak nokta ekle.':'Çevreyi en az üç noktayla çiz. İlk noktaya tıkla veya Enter ile kapat. Alt ile yakalamayı bırak.';
 let s=heading('Asfalt ve ada',badge(editing?valLen(area(o.p),2):'Yeni'))+picker+tip(instructions);
 s+=number('radius','Köşe yuvarlama',o.radius,0,5000,.25);
 if(hatch)s+=flex(number('angle','Tarama açısı',o.angle,-360,360,5,'°'),number('spacing','Aralık',o.spacing,.1,500,.25));
 if(asphalt)s+=check('hidePaint','Alttaki çizgileri ört',o.hidePaint)+walkPanel(o,false);
 s+=choice('curb','Bordür',o.curb,curbNames);
 if(o.curb!=='none')s+=number('rim','Bordür kalınlığı',o.rim,0,500,.1);
 s+=levelField(o)+nameField(o);
 return sect(s)+sect((editing?metricRoad('Yola bağlı köşe',o.ties?.filter(Boolean).length||0):'')+tip(asphalt?'Köşeler yol kenarlarına ve kavşak ağızlarına bağlanır. Araçlar mevcut bağlantılardaki dönüşlerde ek asfaltı kullanır.':'Araçlar adanın iki tarafını da kontrol eder. Araç gövdesi sığmazsa geçiş kapanır.')+tip('Bir köşeyi ayırmak için Alt tuşunu basılı tutarak sürükle.'))
}
// Some approaches stop on the rim of a roundabout. Continue their sides
// virtually to find editable corners even when the raw lines never cross.
function circleReach(g,e){
 if(g.o.level!==0||g.forkArms)return null;
 const s=endS(g,e),p=at(g,s),t=unit(delta(p,at(g,endS(g,e,Math.min(g.L*.1,g.o.lw*.12)))));
 for(const o of visible)if(o.k==='circle'&&o.ring>0){
  if(g.o.pins?.[e]?.circle&&g.o.pins[e].circle!==o.id)continue;
  const c=o.p[0],r=o.w/2,D=dist(c,p),h=dot(t,delta(c,p));
  if(D>r*1.045+.01||D<r*.12||h<.12*D)continue;
  return {o,p:along(p,t,h),n:frame(g,s).n,s:e?g.L+h:-h}
 }
 return null
}
function edgeFrames(g){
 const list=pathFrames(g).slice(),prev=circleReach(g,0),next=circleReach(g,1);
 if(prev)list.unshift(prev);if(next)list.push(next);
 return list
}
function ringNear(o,pad=0){
 const c=o.p[0],r=o.w/2;
 return roads.filter(g=>g.o.k==='road'&&g.o.level===0&&transitionProject(g,c).dist<=r+g.o.lw+pad)
}
function editedRing(o){
 const near=ringNear(o),c=o.p[0],r=o.w/2;
 const affected=o.walk>0||near.some(g=>g.profiles||g.o.walkSide||g.o.outline===false)||
  doc.corners.some(m=>m.reachA&&near.some(g=>g.o.id===m.a)&&near.some(g=>g.o.id===m.b))||
  visible.some(a=>a.k==='apron'&&!a.level&&a.kind==='asphalt'&&(inside(c,a.p)||project(geoms.get(a.id),c).dist<=r+a.walk));
 if(!affected&&(!o.ring||!near.length))return null;
 const rim=near.some(g=>roadMargin(g.o)>0)?o.w*.035:0;
 let under=(o.walk?circle(c,r+rim*.5+o.walk,'#c8c6be'):'')+circle(c,r+rim*.5,rim?light:pavement),top='',links={margin:'',walk:'',bike:'',body:''};
 for(const g of near)for(const e of [0,1]){
  const hit=circleReach(g,e);
  if(hit?.o!==o)continue;
  const h=endS(g,e),a=frame(g,h);
  for(const k of ['margin','walk','bike','body']){
   const pad=d=>forkPad(g,h,k,d);
   if(k!=='body'&&![-1,1].some(d=>pad(d)>0))continue;
   const edge=d=>outer(g,d,h)+d*pad(d);
   const pts=[offset(a,edge(-1)),offset(hit,edge(-1)),offset(hit,edge(1)),offset(a,edge(1))];
   links[k]+=fill(pts,forkColors[k])
  }
 }
 top=circle(c,r-rim*.5,pavement)+hubIsland(o);
 if(ringWays.has(o.id))ringWays.get(o.id).outer=r-rim*.5;
 return {under,top,links}
}
// This is an editable practice plan, independent of the user's city plan.
function shapeDemo(){
 const d=newDoc(940,560,'Kurtuluş · Kavşak denemesi');
 const add=(k,p,opts={})=>{const o=item(k,p,{...clone(templates[k]),...opts});d.items.push(o);return o};
 const plot=(p,tone)=>add('grass',p,{fill:'custom',tone});
 plot([[0,0],[940,0],[940,560],[0,560]],'#c1d7b1');
 plot([[0,0],[163,0],[163,178],[118,229],[0,229]],'#e2decb');
 plot([[0,316],[114,316],[163,365],[163,560],[0,560]],'#e2decb');
 plot([[443,0],[940,0],[940,81],[552,145],[475,119]],'#e6e0ce');
 plot([[431,409],[940,325],[940,560],[431,560]],'#e7dec9');
 const common={lw:22,f:2,b:2,median:'concrete',mw:12,walk:10,line:false};
 const a=add('road',[[260,0],[260,560]],{...common,arrows:false});
 const b=add('road',[[260,275],[456,275],[940,194]],{...common,arrows:true,curb:'yellow',
  edgeNodes:[{side:-1,at:.425,off:12,span:74,smooth:true}],
  pockets:[{at:.745,side:-1,flow:1,len:158,taper:69,uturn:true,gap:59}]
 });
 add('circle',[[260,275]],{w:122,ring:41,walk:10,curb:'yellow'});
 d.corners.push({a:a.id,b:b.id,da:-1,db:-1,u:.4,v:.073,r:85,reachA:148,reachB:151,curve:.375},
 {a:a.id,b:b.id,da:-1,db:1,u:.58,v:.073,r:54,reachA:82,reachB:115,curve:.59});
 add('apron',[[322,177],[355,213],[322,213]],{kind:'grass',curb:'yellow',rim:3.5,radius:6});
 for(const x of [232,288])add('cross',[[x,414]],{w:43,depth:16,angle:90,align:false});
 const post=(road,t,side,angle,types,w,gap)=>add('sign',[[0,0]],{rid:road.id,at:t,side,angle,face:'free',mount:'outside',w,gap,stack:types.map(faceData)});
 post(a,.813,1,0,[{type:'ringWarn'},{type:'limit',speed:30}],32,15);
 post(b,.51,-1,0,[{type:'yield'},{type:'round'}],28,15);
 post(a,.181,1,0,[{type:'right'},{type:'markerBYR',size:88}],25,15);
 return d
}
