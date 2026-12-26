// Road furniture uses stable road IDs and a normalized distance on the road.
// Both the drawing and hit tests use the same local frame.
function streetItem(k){return ['sign','guide','bump'].includes(k)}
function onRoadObject(t){return t.k==='busStop'||streetItem(t.k)}
function readFixtures(d,j){
 const ids=new Map(j.items.map((a,i)=>[a.id,d.items[i]]).filter(([id])=>id!=null));
 const short=x=>String(x??'').slice(0,90);
 for(let [i,o] of d.items.entries()){
  if(!streetItem(o.k))continue;
  const q=j.items[i],g=ids.get(q.rid);
  o.rid=roadLike(g)||o.k==='sign'&&q.mount==='median'&&g?.k==='median'?g.id:0;o.at=num(q.at,0,1,.5);
  if(o.k==='bump'){
   o.model=one(q.model,['zebra','striped','rubber','metal']);o.span=one(q.span,['all','left','right']);
   o.ratio=num(q.ratio,5,100,100);o.autoDepth=q.autoDepth!==false;continue
  }
  o.side=q.side===-1?-1:1;
  o.face=one(q.face,['auto','ab','ba','free'],'free');
  o.mount=o.k==='sign'&&q.mount==='median'?'median':one(q.mount,['road','edge','outside'],'edge');
  if(o.mount==='median'&&Number.isFinite(q.forkAt))o.forkAt=clamp(q.forkAt,0,1);
  o.gap=num(q.gap,0,500,0);
  const row=t=>({text:short(t.text),arrow:one(t.arrow,Object.keys(panelArrows))});
  if(o.k==='guide'){
   let a=Array.isArray(q.rows)?q.rows.filter(Boolean).slice(0,6):[];
   if(a.length)o.rows=a.map(t=>({...row(t),dest:readGuideTarget(t.dest,ids),color:one(t.color,Object.keys(panels))}))
  }else{
   if(Array.isArray(q.stack))o.stack=q.stack.filter(Boolean).slice(0,12).map(faceData);
   o.caption=short(q.caption);o.note=short(q.note);o.grade=num(q.grade,1,100,10);
   o.arrow=one(q.arrow,Object.keys(panelArrows));
   o.subs=Array.isArray(q.subs)?q.subs.filter(Boolean).slice(0,5).map(t=>({...row(t),kind:one(t.kind,Object.keys(panelKinds))})):[]
  }
 }
}
const bumps={zebra:'Yükseltilmiş yaya geçidi',striped:'Siyah-beyaz kasis',rubber:'Modüler kauçuk kasis',metal:'Metal titreşim bandı'};
const normAngle=a=>(a%360+360)%360;
function signFace(o,draw=true){
 if(o.stack)return postFace(o,draw);
 const g=o.k==='guide',spec=g?null:signBook[o.type]||signBook.stop;
 const width=g?286:spec.width,height=g?o.rows.length*66-5:spec.height,scale=o.w/(g?286:100);
 let art=draw?(g?o.rows.map((t,i)=>artKit.tr(artKit.guideRow(t,284,60),0,(i-(o.rows.length-1)*.5)*66)).join(''):spec.art(o)):'';
 let h=height,w=width;
 if(!g)for(const t of o.subs){
  const wh=t.kind==='hump'||t.kind==='series'?78:t.kind==='text'?72:38;
  w=Math.max(w,110);if(draw)art+=artKit.tr(smallPanel(t,109,wh),0,h-height/2+5+wh/2);
  h+=wh+5
 }
 return {w:w*scale,h:h*scale,art:draw?artKit.tr(art,0,(height-h)*scale/2,0,scale):''}
}
function streetBasis(g,s){
 let n=unit(frame(g,s).n);
 return {n,theta:Math.atan2(-n[0],n[1])*180/Math.PI,p:at(g,s)}
}
function bumpRanges(g,s,o){
 const w=roadRadius(g,s),mid=g.o.k==='road'&&!g.o.dir?medianPos(g,s):0,m=g.isle?.runs.some(([a,b])=>a<=s&&s<=b)?medianSize(g,s)/2:0;
 const parts=o.span==='left'?[[-w,mid-m]]:o.span==='right'?[[mid+m,w]]:m>.001?[[-w,mid-m],[mid+m,w]]:[[-w,w]];
 return parts.filter(([a,b])=>b-a>.001).map(([a,b])=>[(a+b)/2,(b-a)*o.ratio/100])
}
function attachStreet(o,g){
 const s=o.at*g.L,{n,theta,p}=streetBasis(g,s),lw=g.o.lw||g.o.w;
 if(o.k==='bump'){
  o.angle=round(normAngle(theta+90),5);
  if(o.autoDepth)o.depth=round(clamp(lw*({zebra:1.22,striped:.67,rubber:.29,metal:.24})[o.model],.1,1000),5);
  const parts=bumpRanges(g,s,o);
  if(!parts.length)return;
  const lo=parts[0][0]-parts[0][1]/2,hi=parts.at(-1)[0]+parts.at(-1)[1]/2;
  o.p=[along(p,n,(lo+hi)/2)];o.w=hi-lo;return
 }
 if(o.mount==='median'){
  const anchor=postAnchor(g,o);
  if(anchor){
   o.p=[anchor.p];
   const dir=o.face==='auto'?o.side||1:o.face==='ab'?1:-1;
   if(o.face!=='free')o.angle=round(normAngle(anchor.theta+dir*90),5);
   return
  }
  if(g.o.k==='median')return
 }
 const d=o.side;
 const towards=o.face==='auto'?g.o.dir||d:o.face==='ab'?1:-1;
 if(o.face!=='free')o.angle=round(normAngle(theta+towards*90),5);
 const f=signFace(o,false),v=(o.angle-theta)*Math.PI/180;
 const support=Math.abs(Math.cos(v))*f.h/2+Math.abs(Math.sin(v))*f.w/2;
 const edge=g.o.k==='road'?Math.abs(outer(g,d,s))+rimAt(g,s,'bike'):g.o.w/2;
 const road=g.o.k==='road'&&g.profiles?Math.abs(outer(g,d,s)):roadRadius(g,s);
 let y=o.mount==='road'?Math.max(road*.45,road-lw*.5):(o.mount==='edge'||o.mount==='median')?edge:edge+support+Math.min(o.w*.16,lw*.58);
 y+=o.gap;
 o.p=[along(p,n,d*y)]
}
function rebuildStreet(){
 for(const o of doc.items)if(streetItem(o.k)){
  const g=geoms.get(o.rid);if(roadLike(g?.o)||o.mount==='median'&&g?.o.k==='median')attachStreet(o,g)
 }
}
function proposeStreet(o,p,moving=false){
 if(o.k==='sign'&&(moving&&o.stack||o.mount==='median')){
  const hit=medianProposal(o,p,!moving);
  if(hit||!moving)return hit;
  if(o.mount==='median'){
   const g=geoms.get(o.rid),q=g?.isle&&medProject(g,p);
   if(q&&q.dist<medSample(g,q.s).w*.5+Math.min(5/z,(g.o.lw||g.o.w)*.2))return null;
   o={...o,mount:'edge',forkAt:null}
  }
 }
 let best=null;
 for(let g of roads){
  const q=transitionProject(g,p);
  if(!Number.isFinite(q.dist))continue;
  const d=Math.abs(q.off)<.001?o.side||g.o.dir||1:Math.sign(q.off);
  let edge=g.o.k==='road'?Math.abs(outer(g,d,q.s))+walkWidth(g.o,d)+g.o.bike:g.o.w*.5;
  const lim=Math.max(12/z,edge*.22)+(moving&&o.rid===g.o.id?o.w+Number(o.gap||0):0);
  if(q.dist>edge+lim)continue;
  const score=q.dist/Math.max(1,edge)+(g.o.id===o.rid&&moving?-.07:0);
  if(best&&score>best.score)continue;
  const a={...o,rid:g.o.id,at:clamp(q.s/g.L,0,1)};
  if(o.k!=='bump')a.side=moving?Math.abs(q.off)<Math.min(edge*.25,3/z)?o.side:d:o.side||d;
  attachStreet(a,g);best={g,s:q.s,a,score}
 }
 return best
}
function bumpDrawing(model,w,h){
 const {rect,solid,tr}=artKit;
 const k='#171f2b',white='#fcfcf8',yellow='#ffc22a';
 const a=-w/2,b=-h/2;
 let z=rect(a,b,w,h,k,Math.min(w,h)*.04);
 if(model==='zebra'){
  const count=clamp(Math.round(w/(h*.42)),2,70),u=w/count;
  for(let i=0;i<count;i++){
   let x=a+(i+.5)*u,v=u*.63;
   z+=rect(x-v/2,b+h*.23,v,h*.54,white);
   for(let d of [-1,1])z+=tr(solid('M-.5 .5H.5L0-.5Z',white),x,d*h*.37,d===1?180:0,v*.91,h*.16)
  }
 }else if(model==='striped'){
  const count=clamp(2*Math.round(w/(h*.61))+1,5,85),u=w/count;
  z=rect(a,b,w,h,k,h*.08);
  for(let i=1;i<count;i+=2)z+=rect(a+i*u,b,u,h,white);
  for(let i=0;i<8;i++)for(let d of [-1,1]){
   let alpha=.25*(1-i/8);
   z+=rect(a,d===1?h/2-(i+1)*h*.04:b+i*h*.04,w,h*.041,'rgba(18,27,40,'+alpha+')')
  }
 }else if(model==='rubber'){
  let n=clamp(Math.round(w/(h*1.35)),1,48),u=w/n;
  for(let i=0;i<n;i++){
   const x=a+i*u;
   z+=rect(x+.012*u,b+.025*h,u*.976,h*.95,'#10161e',h*.12,'#44505d',.028*h);
   for(let xx of [.24,.76])for(let d of [-1,1])z+=rect(x+u*(xx-.127),d*h*.239-h*.107,.254*u,.214*h,yellow,.035*h);
   z+=rect(x+.04*u,-h*.08,u*.92,h*.16,'#303845',.05*h)
  }
 }else{
  z=rect(a,b,w,h,'#788598',h*.038,'#e0e7f0',.04*h)+rect(a+h*.06,b+h*.09,Math.max(.01,w-h*.12),.82*h,'#464f5e');
  const n=clamp(Math.round(w/(h*.34)),3,125),u=w/n;
  for(let i=0;i<n;i++)z+=rect(a+u*(i+.35),b+h*.14,u*.31,.72*h,'#d0d7e2',.015*h)
 }
 return z
}
function fixtureBox(o){
 if(o.k==='bump')return {w:o.w,h:o.depth};
 return signFace(o,false)
}
function streetArt(o){
 const p=o.p[0],g=geoms.get(o.rid);
 if(o.k==='bump'){
  if(!roadLike(g?.o))return local(p,o.angle,1,bumpDrawing(o.model,o.w,o.depth));
  const s=g.L*o.at,{n,p:q}=streetBasis(g,s);
  return bumpRanges(g,s,o).map(([y,w])=>local(along(q,n,y),o.angle,1,bumpDrawing(o.model,w,o.depth))).join('')
 }
 const f=signFace(o);let post='';
 if(roadLike(g?.o)&&o.mount!=='road'&&o.mount!=='median'){
  const s=g.L*o.at,u=Math.min(o.w*.048,(g.o.lw||g.o.w)*.15),a=roadAnchor(g,s,o.side);
  post=line([a,p],'white',u*1.6)+line([a,p],'#405667',u)+circle(a,u*1.4,'#405667','#fff',u*.4)
 }
 const l=Math.min(f.w,f.h)*.13,y=f.h/2+1.05*l;
 const nose=roadLike(g?.o)||g?.o.k==='median'?fill([[-l,y-l],[l,y-l],[0,y]],'#203949','stroke="#fff" stroke-width="'+l*.18+'" stroke-linejoin="round"'):'';
 return post+local(p,o.angle,1,f.art+nose)
}
function rotatePoint(p,angle,x,y){
 let a=angle*Math.PI/180;
 return [p[0]+x*Math.cos(a)-y*Math.sin(a),p[1]+x*Math.sin(a)+y*Math.cos(a)]
}
function spinHandle(o){return rotatePoint(o.p[0],o.angle,0,fixtureBox(o).h*.5+Math.max(o.w*.22,24/z))}
function streetOverlay(o,ghost=false){
 const p=o.p[0],f=fixtureBox(o),g=geoms.get(o.rid),h=f.h/2,w=f.w/2;
 let s='';
 if(roadLike(g?.o)||g?.o.k==='median'){
  const loc=o.mount==='median'?p:at(g,o.at*g.L);
  if(o.mount==='median'){
   if(Math.min(dist(p,at(g,0)),dist(p,at(g,g.L)))>Math.max(w,h)+20/z)s+=endFlags(g.o)
  }else s+=endFlags(g.o)+line([loc,p],'#007b60',1.4/z,'stroke-dasharray="'+4/z+' '+2/z+'"')+dotHandle(loc,true,'#08775b',3.4)
 }
 if(ghost)return s+'<g opacity=".88">'+streetArt(o)+'</g>';
 s+=local(p,o.angle,1,'<rect x="'+(-w-3/z)+'" y="'+(-h-3/z)+'" width="'+(2*w+6/z)+'" height="'+(2*h+6/z)+'" rx="'+4/z+'" fill="none" stroke="#078260" stroke-width="'+1.5/z+'" stroke-dasharray="'+5/z+' '+3/z+'"/>');
 if(o.k!=='bump'){
  let q=spinHandle(o);
  s+=line([rotatePoint(p,o.angle,0,h+3/z),q],'#db7907',1.5/z)+dotHandle(q,true,'#e47911',6.5)
 }
 return s
}
function inFixture(o,p){
 const q=rotatePoint([0,0],-o.angle,...delta(p,o.p[0])),f=fixtureBox(o);
 return Math.abs(q[0])<=f.w*.5+3/z&&Math.abs(q[1])<=f.h*.5+3/z
}
function readGuideTarget(key,ids){
 const m=/^(point|house|user)([0-9]{1,16})$/.exec(String(key||''));
 if(!m)return '';
 if(m[1]==='user')return m[0];
 const o=ids.get(+m[2]);
 return o?.k===(m[1]==='point'?'poi':'building')?m[1]+o.id:''
}
function guidePlaces(){
 const p={};
 for(const o of doc.items)if(o.k==='poi'||o.k==='building'){
  p[(o.k==='poi'?'point':'house')+o.id]={name:o.name||(o.k==='poi'?'POI ':'Bina ')+o.id,kind:buildingUses[o.use]||'POI'}
 }
 for(const [i,o] of (doc.simulation?.region?.pois||[]).entries())p[o.key||'user'+i]={name:o.name,kind:buildingUses[o.kind]||'POI'};
 return p
}
function guideField(key,t){
 const opts={'':'Bağlantı yok'},places=guidePlaces();
 for(const [id,p] of Object.entries(places).sort((a,b)=>a[1].name.localeCompare(b[1].name,'tr')))opts[id]=p.name+' · '+p.kind;
 if(t.dest&&!places[t.dest])opts[t.dest]='Hedef silinmiş';
 return choice(key+'dest','Bağlı POI',t.dest||'',opts)
}
