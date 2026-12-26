let shapePick=null;
function shapeCorner(){return shapePick?.key?matchCorner(shapePick.key):null}
function shapeNode(){return shapePick?.kind==='point'?sel()?.edgeNodes?.[shapePick.i]:null}
function shapeEdgePoint(g,side,s){return at(g,s,outer(g,side,s))}
function nodeCoord(g,m){return shapeEdgePoint(g,m.side,g.L*m.at)}
function shapeEdgeNear(p,max,level=null){
 let best=null;
 for(const g of roads){
  if(g.o.k!=='road'||!objActive(g.o)||level!=null&&g.o.level!==level)continue;
  const pad=max+width(g.o)+g.o.lw*2+(g.edgePad||0);
  if(p[0]<g.xmin-pad||p[0]>g.xmax+pad||p[1]<g.ymin-pad||p[1]>g.ymax+pad)continue;
  if(!g.pickEdges){
   const frames=pathFrames(g);
   g.pickEdges=[-1,1].map(side=>({side,frames,ps:offList(frames,s=>outer(g,side,s))}))
  }
  for(const {side,frames,ps} of g.pickEdges)for(let i=1;i<ps.length;i++){
   const a=ps[i-1],v=delta(ps[i],a),t=clamp(dot(v,delta(p,a))/(dot(v,v)||1),0,1);
   const q=along(a,v,t),d=dist(q,p);
   if(d>max)continue;
   const s=frames[i-1].s+t*(frames[i].s-frames[i-1].s);
   if(!mouthVisible(g,side,s))continue;
   best={kind:'edge',g,side,s,p:q};max=d
  }
 }
 return best
}
function shapeTarget(p){
 const g=geoms.get(selected),c=shapeCorner(),hit=(q,r=9)=>dist(q,p)<r/z;
 if(c?.record?.reachA){
  const t=cornerForm(c,c.record);
  if(hit(t.center))return {kind:'corner',c};
  if(hit(t.p))return {kind:'reachA',c};
  if(hit(t.end))return {kind:'reachB',c}
 }
 if(g?.o.edgeNodes?.length)for(const [i,m] of g.o.edgeNodes.entries())if(hit(nodeCoord(g,m)))return {kind:'point',i,g};
 let found=null,score=11/z;
 for(const v of cornerSet){
  const d=dist(cornerLocation(v),p);
  if(d<score){found={kind:'corner',c:v};score=d}
 }
 if(found)return found;
 for(const road of roads)if(road!==g&&road.o.edgeNodes?.length)for(const [i,m] of road.o.edgeNodes.entries())if(hit(nodeCoord(road,m),7))return {kind:'point',g:road,i};
 return shapeEdgeNear(p,10/z)
}
function shapeOverlay(){
 let h='',g=geoms.get(selected),c=shapeCorner(),hover=cursor&&!drag?shapeTarget(cursor):null;
 if(!g&&hover?.g)g=hover.g;
 const green='#007f68',orange='#d46713',blue='#176cb2';
 function dash(points,color){
  return line(points,'#fff',3.6/z,'opacity=".75"')+line(points,color,1.85/z,'stroke-dasharray="'+6/z+' '+3/z+'"')
 }
 if(g?.o.k==='road'){
  for(const d of [-1,1]){
   let start=0;
   const draw=(a,b)=>{
    if(b<=a+1e-6)return;
    const fr=pathFrames(g,a,b),edge=mouthTrace(g,d,fr,offList(fr,s=>outer(g,d,s)),'body');
    if(edge.length>1)h+=dash(edge,green)
   };
   for(const [a,b] of (g.mouthCuts?.[d]||[]).slice().sort((u,v)=>u[0]-v[0])){
    draw(start,a);start=Math.max(start,b)
   }
   draw(start,g.L)
  }
  h+=endFlags(g.o);
  for(const m of g.o.edgeNodes||[]){
   const point=nodeCoord(g,m),active=m===shapeNode();
   if(active){
    const s=m.at*g.L,p=at(g,s,outer(g,m.side,s)-m.side*edgeShift(g,m.side,s));
    h+=line([p,point],green,1.6/z)+dotHandle(p,true,green,3);
    if(drag?.changed)h+=textAt([point[0],point[1]-14/z],(m.off>0?'+':'')+valLen(m.off),green,12/z)
   }
   h+=dotHandle(point,active,green,active?6.3:5)
  }
 }
 if(c?.b.ring||hover?.c?.b.ring){
  const r=(c?.b.ring||hover.c.b.ring);
  h+=circle(r.c,r.outer,'none',green,1.35/z,'stroke-dasharray="'+4/z+' '+4/z+'" opacity=".65"')
 }
 for(const v of cornerSet){
  const p=cornerLocation(v),active=c===v;
  if(active&&v.record?.reachA){
   const f=cornerForm(v,v.record);
   h+=dash([f.p,v.q,f.end],blue)+line(f.outline(0,0),orange,2.2/z)+dotHandle(f.p,true,blue,6)+dotHandle(f.end,true,blue,6);
   h+=textAt([f.p[0],f.p[1]-11/z],'1',blue,11/z)+textAt([f.end[0],f.end[1]-11/z],'2',blue,11/z)
  }
  const fill=v.record||hover?.c===v?orange:'#fff';
  h+=local(p,45,1/z,'<rect x="-5" y="-5" width="10" height="10" rx="1.6" fill="'+fill+'" stroke="'+(fill===orange?'#fff':orange)+'" stroke-width="2"/>')
 }
 if(hover?.kind==='edge')h+=dotHandle(hover.p,true,green,5.2);
 return h
}
function newCornerRecord(c){
 if(!c.record&&c.auto)return {...c.auto};
 const a=c.armA,b=c.armB,r=c.record?.r||Math.min(a.lw,b.lw)*1.8;
 const fit=c.record&&fitCorner(c,r);
 return {...c.key,r,curve:.55,reachA:fit?armTrack(a,fit.p):Math.min(armLength(a)*.84,r),reachB:fit?armTrack(b,fit.end):Math.min(armLength(b)*.84,r)}
}
function shapeDown(e,p){
 if(locked('ways'))return;
 tab='properties';
 const target=shapeTarget(p);
 if(!target){
  const g=nearest(p,o=>o.k==='road'&&objActive(o));
  selected=g&&g.dist<=width(g.o)/2+(g.g.edgePad||0)+10/z?g.o.id:0;
  shapePick=null;inspector();preview();return
 }
 startDrag(e,p,'shapeGrip');
 const d=drag;d.before=snapshot();d.hit=target.kind;
 if(target.c){
  const c=target.c;selected=0;shapePick={kind:'corner',key:c.key};
  if(!c.record?.reachA){
   const rec=newCornerRecord(c);
   if(c.record)Object.assign(c.record,rec);else{doc.corners.push(rec);c.record=rec}
   d.changed=true
  }
  d.original=clone(c.record);
  d.center=cornerForm(c,c.record).center;
  d.fresh=!!d.changed&&!c.auto
 }else{
  const {g,side,s}=target;selected=g.o.id;
  let i=target.i;
  if(i==null){
   const nodes=g.o.edgeNodes??=[];
   if(nodes.length>=2000){toast('Bu yolda nokta sınırına ulaşıldı.');drag=null;return}
   const at=s/g.L;
   nodes.push({at,side,span:g.o.lw*3,off:edgeShift(g,side,s),smooth:true});
   i=nodes.length-1;d.changed=true
  }
  shapePick={kind:'point',i};d.original=clone(g.o.edgeNodes[i]);d.offset=delta(nodeCoord(g,d.original),p)
 }
 if(d.changed&&shapeNode())initEdges(geoms.get(selected));
 cursor=null;inspector();preview()
}
function shapeDrag(d,p,e){
 const c=shapeCorner(),m=shapeNode();
 if(c?.record?.reachA){
  const v=c.record;
  if(d.hit==='reachA'||d.hit==='reachB'){
   const a=d.hit==='reachA'?c.armA:c.armB;
   v[d.hit]=clamp(armTrack(a,p),Math.min(.05,armLength(a)),armLength(a))
  }else{
   const axis=unit(delta(d.center,c.q)),base=Math.max(.001,dist(d.center,c.q));
   const ratio=Math.max(.01,(dot(delta(p,d.start),axis)+(d.fresh?0:base))/base);
   for(const [k,a] of [['reachA',c.armA],['reachB',c.armB]])v[k]=clamp(d.original[k]*ratio,Math.min(.05,armLength(a)),armLength(a))
  }
 }else if(m){
  const g=geoms.get(selected),q=along(p,d.offset,1);
  let s=e.shiftKey?d.original.at*g.L:transitionProject(g,q).s;
  const snap=Math.min(4/z,g.L*.025);
  if(!e.shiftKey&&doc.snap&&!e.altKey){if(s<snap)s=0;if(s>g.L-snap)s=g.L}
  const f=frame(g,s);
  m.at=clamp(s/g.L,0,1);
  const off=dot(delta(q,f.p),f.n)*m.side/(dot(f.n,f.n)||1)-roadW(g,s)/2-pocketSum(g,m.side,s);
  m.off=clamp(off,...edgeLimits(g.o));
  if(doc.snap&&!e.altKey&&Math.abs(m.off)*z<2.5)m.off=0
 }else return;
 d.changed=true;editFeedback(d)
}
function shapeErase(p){
 if(tool!=='shapeEdit'||locked('ways'))return;
 const hit=p?shapeTarget(p):null;
 if(p&&!hit)return;
 const c=hit?hit.c:shapeCorner();
 if(c?.record)edit(()=>{doc.corners.splice(doc.corners.indexOf(c.record),1);shapePick=null});
 else if(hit?hit.kind==='point':!!shapeNode()){
  const o=hit?.g.o||sel(),i=hit?.i??shapePick.i;
  edit(()=>{o.edgeNodes.splice(i,1);shapePick=null})
 }
}
function walkPanel(o,sides=true){
 let s=check('walkOn','Kaldırım',o.walk>0);
 if(o.walk){
  if(sides)s+=seg('walkSide','A → B yönüne göre',o.walkSide||0,[[-1,'Sol'],[0,'İki taraf'],[1,'Sağ']]);
  s+=number('walk','Kaldırım genişliği',o.walk,.1,500,.25)
 }
 return s
}
function shapePanel(){
 const o=sel(),m=shapeNode(),c=shapeCorner(),r=c?.record;
 let s=sect(heading('Asfalt düzenle',badge('E'))+'<div class="edgeLegend"><i></i>Kenar noktası<i></i>Kavşak köşesi</div>'+tip('Yol kenarını veya turuncu köşeyi sürükle. Açılı yan yolların kavisleri otomatik oluşur. Sağ tıkla köşeyi sıfırla.'));
 if(r?.reachA){
  const opts=[['Pah',0],['Yumuşak',.55],['Dar',.78]].map(([t,x])=>btn('shapeCurve',t,'','mini '+(Math.abs(r.curve-x)<.001?'on':''),'data-key="'+x+'"'));
  s+=sect(heading('Kavşak ağzı')+tip('İki mavi noktayı birbirinden bağımsız sürükle. Turuncu tutamaç iki kolu birlikte ayarlar.')+
    number('shapeRadius','Yuvarlama yarıçapı',round(r.r,2),.01,Math.max(.01,c.limit),.25)+
    flex(number('reachA','1. kol',r.reachA,.01,Math.max(.01,armLength(c.armA)),.25),number('reachB','2. kol',r.reachB,.01,Math.max(.01,armLength(c.armB)),.25))+
    '<div class="segments shapeModes">'+opts.join('')+'</div>'+number('curve','Kavis',r.curve*100,0,90,1,'%')+
    btn('shapeClear','Köşeyi sıfırla','undo','full'))
 }else if(o?.k==='road'){
  if(m)s+=sect(heading('Kenar noktası',badge(m.side<0?'Sol · A → B':'Sağ · A → B'))+
   flex(number('edgeOff','Dışa kaydır',m.off,...edgeLimits(o),.25),number('edgeSpan','Geçiş boyu',m.span,.01,50000,.25))+
   number('edgeAt','A ucundan konum',m.at*100,0,100,.1,'%')+seg('edgeSmooth','Geçiş',+m.smooth,[[1,'Yumuşak'],[0,'Düz']])+
   tip('İçe çekmek için negatif değer gir. Shift tuşuyla boyuna konumu sabitle.')+flex(btn('shapeMirror','Aynala','copy'),btn('shapeClear','Noktayı sil','trash','danger')));
  s+=sect(heading(o.name||'Yol kenarı',badge((o.edgeNodes?.length||0)+' nokta'))+walkPanel(o)+check('outline','Beyaz dış kontur',o.outline)+
    ((o.edgeNodes?.length||0)>0?btn('shapeReset','İki kenarı sıfırla','undo','full'):''))
 }else s+=sect(cap('Elle düzenleme')+tip('Kaldırım eklemek veya sınırı görmek için bir yol seç. Sağ tık bir noktayı siler. Ctrl + Z son işlemi geri alır.'));
 return s+sect(btn('shapeDraw','Asfalt veya ada çiz','apron','full')+btn('shapeDemo','Kavşak örneğini aç','demo','full'))
}
function shapeUpdate(k,v){
 if(['walkOn','walk','walkSide','outline'].includes(k)){
  const o=['select','shapeEdit'].includes(tool)?sel():defaults[tool];
  if(!o||!['road','apron','circle'].includes(o.k))return false;
  const work=()=>{
   if(k==='walkOn')o.walk=v?round(clamp((o.lw||(o.k==='circle'?o.w*.14:3))*.56,.1,500)):0;
   else o[k]=k==='outline'?!!v:+v
  };
  if(o.id)edit(work);else{work();inspector(true);preview()}
  return true
 }
 if(tool!=='shapeEdit')return false;
 const m=shapeNode(),r=shapeCorner()?.record;
 if(m&&['edgeAt','edgeOff','edgeSpan','edgeSmooth'].includes(k)){
  edit(()=>{if(k==='edgeAt')m.at=clamp(+v/100,0,1);else if(k==='edgeOff')m.off=+v;else if(k==='edgeSpan')m.span=+v;else m.smooth=!!+v});return true
 }
 if(r&&k==='shapeRadius'){
  const c=shapeCorner(),q=fitCorner(c,+v);
  if(!q){toast('Bu köşede yarıçap sığmıyor. İki kolu ayrı ayarla.');inspector(true);return true}
  edit(()=>Object.assign(r,{r:q.R,curve:.55,reachA:armTrack(c.armA,q.p),reachB:armTrack(c.armB,q.end)}));return true
 }
 if(r&&['reachA','reachB','curve'].includes(k)){edit(()=>r[k]=k==='curve'?+v/100:+v);return true}
 return false
}
function shapeAction(a,k,i){
 if(a==='shapeOpen'){setTool('shapeEdit',selected);return true}
 if(a==='shapeDraw'){setTool('apron');return true}
 if(a==='shapeDemo'){if(confirmReplace()){loadDoc(shapeDemo());setTool('shapeEdit')}return true}
 if(tool!=='shapeEdit')return false;
 const m=shapeNode(),r=shapeCorner()?.record;
 if(a==='shapeClear'){shapeErase();return true}
 if(a==='shapeCurve'&&r){edit(()=>r.curve=+k);return true}
 if(a==='shapeMirror'&&m){
  const nodes=sel().edgeNodes;
  edit(()=>{
   const i=nodes.findIndex(p=>p.side===-m.side&&Math.abs(p.at-m.at)<.00001);
   nodes[i<0?nodes.length:i]={...m,side:-m.side}
  });return true
 }
 if(a==='shapeReset'&&sel()){edit(()=>{sel().edgeNodes=[];shapePick=null});return true}
 return false
}
