// Map objects, quick edit feedback and curb occupation.
function buildingPanel(o,editing){
 const isHome=o.k==='building';
 return sect(heading(isHome?'Bina':'İlgi noktası',badge(editing&&isHome?valLen(area(o.p),2):editing?'Seçili':'Yeni'))+
  nameField(o)+choice('use','Kullanım',o.use,buildingUses)+number('weight','Yolculuk ağırlığı',o.weight,1,30,1,'/ 30')+
  (isHome?'':number('w','Simge boyutu',o.w,.2,500,.25))+color(o.tone))+
  sect(cap('Ulaşım')+tip(isHome?'En az üç köşe çizip Enter ile kapat. Araçlar en yakın uygun cepheye gelir. İçeriye POI koyarak kullanılacak duvarı belirleyebilirsin.':'Bir binanın içine koyarsan, bu noktaya en yakın duvar yol erişimini belirler. Yüksek ağırlık daha sık yolculuk üretir.'))
}
function buildingArt(o){
 const d=polygon(o.p),w=Math.max(.025,Math.sqrt(Math.abs(area(o.p)))*.022);
 return '<path d="'+d+'" fill="#1f3239" opacity=".16" transform="translate('+w+' '+w*1.8+')"/><path d="'+d+'" fill="'+o.tone+'" stroke="#766f65" stroke-width="'+w+'" stroke-linejoin="round"/>'+line(o.p.slice(0,2),'#ffffffaa',w*.86)
}
function parkingPanel(o){
 const names={none:'Yok',left:'Sol',right:'Sağ',both:'İki taraf'};
 const W=width(o)*mapScale(),space=W-(o.curbPark==='both'?4:o.curbPark==='none'?0:2);
 const active=o.id&&geoms.get(o.id);
 return sect(cap('Yol kullanımı')+check('service','İç yol · düşük hız',o.service)+(o.service?tip('Temel hız 15 km/sa. Garaj ve tesis bağlantıları için dar, düşük öncelikli yol.'):'')+
 seg('curbPark','Yol kenarı parkı',o.curbPark,Object.entries(names))+
 (o.curbPark!=='none'?number('parkPct','İlk doluluk',o.parkPct,0,100,5,'%')+
 tip('Sağ ve sol A → B yönüne göredir. Park yerleri mevcut asfalttan ayrılır. Kavşaklar, geçitler ve yasaklı kenarlar boş kalır.')+
 (space<2.03?note('Geçiş için yer yok. Genişlet veya tek kenarı seç.'):active&&!active.park?note('Bu kesimde geçişi açık bırakacak uygun park yeri yok.'): (active?metricRoad('Park kapasitesi',active.park.slots.length+' araç'):'')+metricRoad('Kalan genişlik','≈ '+fnum(space)+' m')+tip(!o.dir&&space<4.08?'Dar kesimde karşılaşan araçlar boşluklarda yol verir.':!o.dir&&space<5.18?'Araçlar karşılaşırken yavaşlar.':'Park eden araçların yanından geçilebilir.')):''))
}
function metricRoad(k,s){return '<div class="spread"><small>'+k+'</small><b>'+s+'</b></div>'}
function mapScale(){
 const conv=doc.scale?(doc.unit==='m'?doc.scale:doc.simulation?.stud>0?doc.scale/doc.simulation.stud:0):0;
 if(conv)return conv;
 const refs=[...new Map(roads.filter(g=>g.o.k==='road'&&!g.o.service).map(g=>[g.o.dual||axisOf(g.o),g.o.lw])).values()].sort((a,b)=>a-b);
 const base=refs[Math.floor((refs.length-1)/2)]||roads.find(g=>g.o.service)?.o.lw/.77||3;
 return 3.5/base
}
let freeSplit=false;
function splitSnap(p,hit){
 let best=11/z;
 for(const g of roads){
  const o=g.o;
  if(!objActive(o)||selected&&selected!==o.id||o.p.length<3)continue;
  const pad=best+(o.s?2.3*width(o):0);
  if(p[0]<g.xmin-pad||p[0]>g.xmax+pad||p[1]<g.ymin-pad||p[1]>g.ymax+pad)continue;
  for(let i=1;i<o.p.length-1;i++){
   const q=o.p[i];
   if(dist(p,q)>best+width(o)*1.5)continue;
   const d=Math.min(dist(p,q),dist(p,controlPos(o,i)));
   if(d<best){
    best=d;hit={g,o,p:q.slice(),owner:i-1,s:project(g,q).s,vertex:i,dist:d}
   }
  }
 }
 return hit
}
function dragOutline(d,o){
 if(d.previewFrame)return;
 d.previewFrame=requestAnimationFrame(()=>{
  d.previewFrame=0;
  if(drag!==d)return;
  const g=shape(o),w=width(o)||1;
  let s='';
  if(roadLike(o)){
   initRoad(g);const frames=pathFrames(g);
   s='<g opacity=".88">'+band(frames,x=>outerForDrag(g,-1,x),x=>outerForDrag(g,1,x),o.k==='road'?pavement:o.tone)+'</g>'
  }else if(o.filled)s='<g opacity=".7">'+filledMedianArt(o)+'</g>';
  else if(closedArea(o.k))s='<g opacity=".6">'+fill(o.p,o.tone||'#339f86')+'</g>';
  s+=line(g.samples,'#fff',2.8/z)+line(g.samples,'#07846b',1.6/z);
  s+=o.p.map((p,i)=>dotHandle(p,i===d.i,'#06765a')).join('');
  if(d.type==='vertex'&&laneGuide&&(roadLike(o)||o.k==='median'&&laneGuide.kind==='medianGap'))s+=laneMarkers(laneGuide);
  if(d.type==='vertex'&&apronGuide&&o.k==='apron')s+=dotHandle(apronGuide.p,true,'#eb8011',5);
  $('overlay').innerHTML=s
 })
}
function outerForDrag(g,sign,s){return g.o.k==='road'?outer(g,sign,s):sign*width(g.o)/2}
function trafficFaces(o){return Array.isArray(o.stack)?o.stack:[o]}
function facesFlow(g,o,d){
 if(o.face==='ab'||o.face==='ba')return d===(o.face==='ab'?1:-1);
 if(o.face==='auto'&&o.mount!=='median')return d===(g.o.dir||o.side||1);
 const theta=streetBasis(g,o.at*g.L).theta+d*90;
 return Math.cos((o.angle-theta)*Math.PI/180)>.42
}
function parkingBan(g,side,s,stand=false){
 const d=g.o.dir||side;
 g.parkRules??=new Map();
 if(!g.parkRules.has(side))g.parkRules.set(side,(g.signs||[]).filter(o=>(!o.side||o.side===side)&&facesFlow(g,o,d)).sort((a,b)=>d*(b.at-a.at)));
 for(const p of g.parkRules.get(side)){
  if((s-p.at*g.L)*d<0)continue;
  const f=trafficFaces(p).find(x=>['noPark','noStand','endBan','parking'].includes(x.type));
  if(f)return f.type==='noStand'||!stand&&f.type==='noPark'
 }
 return false
}
function setupParking(){
 const px=mapScale();
 for(const g of roads){
  const o=g.o;
  g.park=null;
  // A narrow, unmarked two-way access has one usable vehicle track.
  const span=width(o)*px;
  g.singleTrack=o.k==='road'&&o.service&&!o.dir&&o.f===1&&o.b===1&&o.mark==='none'&&
   !separate(o)&&(!o.curbPark||o.curbPark==='none')&&span>=2.03&&span<4.08;
  if(!o.curbPark||o.curbPark==='none'||o.k!=='road')continue;
  const left=['left','both'].includes(o.curbPark),right=['right','both'].includes(o.curbPark);
  const w=width(o)*px,clear=w-(left+right)*2;
  if(clear<2.03||separate(o)&&Math.min(o.lw*o.f*px-(right?2:0),o.lw*o.b*px-(left?2:0))<2.03)continue;
  const blocks=[0,g.L].map(s=>[s,Math.min(17.4,Math.max(6,g.L*px*.27))]);
  for(const t of roadLinks){
   if(t.a===g||t.b===g)blocks.push([t.a===g?t.s:t.t,Math.max(15.6,width((t.a===g?t.b:t.a).o)*px*.63+12.2)])
  }
  for(const a of doc.items){
   if(a.k==='cross'){const p=project(g,a.p[0]);if(p.dist<width(o)*.61)blocks.push([p.s,4+a.depth*.5*px])}
   if((a.k==='bump'||a.k==='busStop')&&a.rid===o.id)blocks.push([a.at*g.L,5]);
   if(a.k==='circle'&&!o.level){const p=project(g,a.p[0]);if(p.dist<=a.w*.5)blocks.push([p.s,a.w*px*.5+15.6])}
  }
  const slots=[],refuges=[],N=Math.floor(g.L*px/6.25);
  if(N<2)continue;
  const pitch=g.L/N,run=clamp(Math.round(o.parkPct/15),1,6);
  const pocket=!o.dir&&!separate(o)&&clear<4.08;
  for(let i=0;i<N;i++){
   const s=(i+.5)*pitch;
   if(blocks.some(([u,r])=>Math.abs(s-u)*px<r+2.2)||o.pockets.some(t=>pocketRatio(g,t,s)>.001))continue;
   if(pocket&&i%(run+3)>=run)continue;

   const f=frame(g,s);
   if(dot(unit(frame(g,s-2.3/px).n),unit(frame(g,s+2.3/px).n))<.935)continue;
   for(const side of [-1,1]){
    if(!(side<0?left:right)||parkingBan(g,side,s)||g.driveways?.some(t=>side===t.side&&Math.abs(s-t.s)*px<5.5))continue;
    const edge=outer(g,side,s),p=at(g,s,edge-side*1.05/px);
    slots.push({s,side,p,angle:streetBasis(g,s).theta+((o.dir||side)<0?180:0),edge})
   }
  }
  if(!slots.length)continue;
  seedSpaces(slots,o.parkPct,o.id);
  const centers=[...new Set(slots.map(t=>t.s))];
  for(let i=1;i<centers.length;i++)if((centers[i]-centers[i-1])*px>15)refuges.push((centers[i]+centers[i-1])/2);
  g.park={left,right,w,clear,slots,px,pocket,refuges,centers}
 }
}
function parkedArt(g){
 const a=g.park;
 if(!a)return '';
 const paint=['#92aab9','#e2ddd3','#a75445','#4d7394','#b3c1bd','#596978'];
 return a.slots.filter(q=>q.initial).map(({s,p,angle},i)=>local(p,angle,1/a.px,
  '<rect x="-2.12" y="-.89" width="4.24" height="1.78" rx=".38" fill="'+paint[(i+g.o.id)%paint.length]+'" stroke="#20333d" stroke-width=".1"/><rect x="-1.5" y="-.73" width="2.7" height="1.46" rx=".31" fill="#264052"/><rect x="-1" y="-.65" width="1.55" height="1.3" rx=".2" fill="'+paint[(i+g.o.id)%paint.length]+'"/><path d="M1.95-.66v.35m0 .62v.35" stroke="#fff" stroke-width=".19"/>')).join('')
}

// On tight one-way splits a centreline-based gap can be several metres
// off. Intersect the actual paint paths with adjacent carriageway ribbons.
function prepareShortLinks(){
 const eligible=g=>g.o.k==='road'&&!g.joins;
 const sameY=(a,b)=>a.forkEnds?.some(x=>x&&b.forkEnds?.some(y=>y?.fork===x.fork));
 const compact=g=>g.L<=width(g.o)*6.75;
 for(const {a,b} of roadLinks){
  if(a.o.level!==b.o.level||!eligible(a)||!eligible(b)||sameY(a,b))continue;
  const joint=a.o.pins?.some(p=>p?.n&&jointTable.get(p.n)?.arms.length>2)||b.o.pins?.some(p=>p?.n&&jointTable.get(p.n)?.arms.length>2);
  if(compact(a)||compact(b)||joint){a.clipEdges=true;b.clipEdges=true}
 }
 for(const {a,b} of roadLinks)for(const [g,h] of [[a,b],[b,a]]){
  if(!g.clipEdges||g.o.level!==h.o.level||h.o.k!=='road'||sameY(g,h))continue;
  (g.neighbors??=new Set()).add(h)
 }
 // A tiny intermediate segment can terminate before the two outside
 // edges meet. Clip across that segment without adding a traffic movement.
 for(const mid of roads)if(mid.neighbors&&mid.L<width(mid.o)*1.2){
  const arms=[...mid.neighbors].filter(g=>g.clipEdges&&g.neighbors);
  for(const g of arms)for(const h of arms)if(h!==g&&!sameY(g,h)){
   const pad=(width(g.o)+width(h.o))*.5;
   if(g.xmin-pad>h.xmax||g.xmax+pad<h.xmin||g.ymin-pad>h.ymax||g.ymax+pad<h.ymin)continue;
   g.neighbors.add(h)
  }
 }
}
// At tight Y connections three inset edge markings can enclose a tiny
// phantom island, even when the actual carriageways overlap. Keep open
// strokes and designed islands. Remove only complete, sub-lane loops.
function cleanPaintLoops(short){
 const byPoint=new Map();
 for(const e of short)for(const p of [e.a,e.b]){
  const list=byPoint.get(p)||[];list.push(e);byPoint.set(p,list)
 }
 const other=(e,key)=>{
  const arr=byPoint.get(key);
  return arr?.length===2?arr.find(t=>t!==e):null
 };
 for(const e of short){
  if(e.used)continue;
  const f=other(e,e.a),g=other(e,e.b);
  if(!f||!g||f===g||f.used||g.used)continue;
  const c=f.a===e.a?f.b:f.a;
  if(c!==(g.a===e.b?g.b:g.a))continue;
  const loop=[e,f,g],verts=loop.flatMap(t=>t.pts);
  const w=Math.min(...loop.map(t=>t.road.o.lw));
  const hull=roadHull(verts);
  if(hull.length<3||area(hull)>.26*w*w)continue;
  // Paint under every explicit median, kerb, marking and user-drawn island.
  e.owner.body+=fill(hull,pavement);
  for(const part of loop){
   part.owner.marks=part.owner.marks.replace(part.stroke,'');part.used=true
  }
 }
}
function edgeInk(g,dir,fs,pw,short,owner){
 if(g.forkArms&&fs.length)fs=forkStripe(g,dir,fs[0].s,fs.at(-1).s);
 if(fs.length<2)return '';
 const pts=mouthTrace(g,dir,fs,offList(fs,s=>outer(g,dir,s)+dir*(g.forkArms?forkPad(g,s,'marks'):-pw*1.35)),'ink');
 if(!g.clipEdges)return line(pts,'#fcfded',pw*.85);
 const shapes=[...g.neighbors].map(h=>{
  if(!h.inkHull){
   const t=pathFrames(h),inset=Math.max(.08,h.o.lw*.068)*1.35;
   const gap=s=>h.forkArms?-forkPad(h,s,'marks'):inset;
   const side=d=>mouthTrace(h,d,t,offList(t,s=>outer(h,d,s)-d*gap(s)),'ink');
   h.inkHull=side(-1).concat(mouthBridge(h,1),side(1).reverse(),mouthBridge(h,0))
  }
  return h.inkHull
 });
 let run=[],svg='',length=0;
 const flush=()=>{
  if(run.length>1&&length>pw*4.2){
   const stroke=line(run,'#fcfded',pw*.85,'stroke-linecap="round"');
   svg+=stroke;
   if(short&&length<g.o.lw*.96)short.push({owner,road:g,stroke,a:pair(run[0]),b:pair(run.at(-1)),pts:run})
  }
  run=[];length=0
 };
 for(let i=1;i<pts.length;i++){
  const a=pts[i-1],b=pts[i],v=delta(b,a),cuts=[0,1];
  for(const hull of shapes)for(let k=0;k<hull.length;k++){
   const c=hull[k],dv=delta(c,a),w=delta(hull[(k+1)%hull.length],c),den=cross2(v,w);
   if(Math.abs(den)<1e-10)continue;
   const s=cross2(dv,w)/den,t=cross2(dv,v)/den;
   if(s>0&&s<1&&t>=0&&t<=1)cuts.push(s)
  }
  cuts.sort((a,b)=>a-b);
  for(let j=1;j<cuts.length;j++){
   const u=cuts[j-1],t=cuts[j];if(t-u<1e-7)continue;
   const mid=mix(a,b,(u+t)*.5);
   if(shapes.some(r=>inside(mid,r))){flush();continue}
   if(!run.length)run.push(mix(a,b,u));
   run.push(mix(a,b,t));length+=dist(a,b)*(t-u)
  }
 }
 flush();return svg
}

// A freestanding median can carry a pole shared with a nearby carriageway.
// Match the face to a parallel road only when both are close and level.
function indexRoadSigns(){
 for(const g of roads){g.guides=[];g.signs=[];g.plates=new Map();g.parkRules=new Map()}
 for(const o of doc.items)if(o.k==='guide')geoms.get(o.rid)?.guides?.push(o);
 for(const o of doc.items)if(o.k==='sign'){
  const g=geoms.get(o.rid);
  if(g&&roadLike(g.o)){g.signs.push(o);continue}
  if(g?.o.k!=='median')continue;
  let winner=null;
  for(const h of roads){
   if(h.o.level!==0)continue;
   const q=transitionProject(h,o.p[0]),theta=streetBasis(h,q.s).theta;
   const score=Math.cos((o.angle-theta-90)*Math.PI/180);
   if(Math.abs(score)<.62||h.o.dir&&h.o.dir*score<0)continue;
   const reach=q.dist-width(h.o)*.5-g.o.w*.5;
   if(reach>(h.o.lw||h.o.w)*.72||winner&&winner.gap<=reach)continue;
   winner={h,gap:reach,copy:{...o,face:'free',at:q.s/h.L,side:q.off>=0?1:-1}}
  }
  if(winner)winner.h.signs.push(winner.copy)
 }
}
