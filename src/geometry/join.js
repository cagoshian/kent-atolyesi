// An end-to-end connection is different from an intersection, a nearby
// centerline, or the side of a wide road. Use the same contacts as the map.
function joinOptions(first){
 const out=[];
 if(!roadLike(first)||!objActive(first))return out;
 const g=geoms.get(first.id);
 for(const j of roadLinks){
  if(j.ea<0||j.eb<0||j.a!==g&&j.b!==g)continue;
  const [h,e,f]=j.a===g?[j.b,j.ea,j.eb]:[j.a,j.eb,j.ea];
  if(h.o.k!==first.k||h.o.level!==first.level||!objActive(h.o))continue;
  const p=endPoint(g,e),gap=dist(p,endPoint(h,f));
  const tol=Math.max(.035,Math.min(.45,.08*Math.min(first.lw||1,h.o.lw||1)));
  if(gap>tol&&!followsTaper(g,endS(g,e),h,endS(h,f)))continue;
  if(dot(endDir(g,e),endDir(h,f))>.99999)continue;
  out.push({g,h,e,f,p})
 }
 return out
}
function joinHit(p,first,options){
 if(!p)return null;
 let best=null,min=Infinity;
 for(const g of roads){
  if(!objActive(g.o)||g.o===first)continue;
  const q=transitionProject(g,p);
  const margin=g.o.k==='road'?Math.abs(outer(g,q.off<0?-1:1,q.s))+g.o.walk+g.o.bike:width(g.o)/2;
  if(q.dist>margin+6/z||q.dist>min+.001)continue;
  const link=options.filter(j=>j.h===g).sort((a,b)=>dist(a.p,p)-dist(b.p,p))[0];
  if(best?.link&&!link&&q.dist>min-.001)continue;
  min=q.dist;best={g,link}
 }
 return best
}
function joinIssue(o,hit){
 if(!hit)return 'Bir yolun üzerine tıkla.';
 if(!o||hit.link)return '';
 if(o.k!==hit.g.o.k)return 'Asfalt yol ile tarla yolu ayrı kalmalı. Aynı türden iki yol seç.';
 if(o.level!==hit.g.o.level)return 'Yollar farklı kotlarda. Aynı kottaki iki yolu seç.';
 return 'İki yolun uçları buluşmalı. Gerekirse Yakalama’yı açıp uçları birbirine sürükle.'
}
function joinPanel(o){
 let body=heading('Yolları birleştir',badge(o?'2 / 2':'1 / 2'));
 if(!o)body+=tip('Önce ayarlarını korumak istediğin yola tıkla. Aynı türde ve aynı kotta olan iki yolun uçları birbirine değmeli.');
 else{
  const g=geoms.get(o.id),count=new Set(joinOptions(o).map(j=>j.h)).size;
  body+='<div class="card"><b>'+esc(o.name||info(o.k))+'</b> · '+valLen(g.L)+'</div>';
  body+=count?tip('Yeşil yolun ucuna bağlı '+(count===1?'turuncu yola':'turuncu yollardan birine')+' tıkla.'):note('Bu yolun uçlarında uygun bir yol yok. Yakalama’yı açıp yol uçlarını birbirine sürükleyebilirsin.');
  body+=btn('joinReset','İlk yolu değiştir','undo','full')
 }
 return sect(body+btn('cancel','Vazgeç','close','full'))+sect(tip('Ayarlar farklıysa ilk yolun ayarlarını uygulamadan önce onay istenir. Ctrl + Z ile birleştirmeyi geri alabilirsin.'))
}
function joinPreview(o,p){
 const options=joinOptions(o),hit=joinHit(p,o,options);
 function trace(g,col,active=false){
  const pts=g.drawLine||g.samples;
  return line(pts,col,Math.max(width(g.o),6/z),'opacity=".28"')+
   line(pts,'#fff',(active?5:3.6)/z,'stroke-linecap="round"')+
   line(pts,col,(active?3.3:2)/z,'stroke-linecap="round"')
 }
 if(!o)return {h:hit?trace(hit.g,'#008261',true):''};
 let h=trace(geoms.get(o.id),'#008261',true);
 for(const g of new Set(options.map(j=>j.h)))h+=trace(g,hit?.g===g?'#c64f09':'#f58a14',hit?.g===g);
 for(const j of options)h+=dotHandle(j.p,true,'#008261',5);
 let msg=!options.length?'Uç uca bağlı bir yol bulunamadı. Esc ile seçime dön.':'';
 if(hit)msg=joinIssue(o,hit)||'Birleştirmek için tıkla. Ortak nokta düzenlenebilir kalır.';
 return {h,msg}
}
function placeJoin(p){
 const o=sel(),hit=joinHit(p,o,joinOptions(o)),issue=joinIssue(o,hit);
 if(issue){toast(issue);return}
 if(!o){selected=hit.g.o.id;cursor=null;tab='properties';inspector();preview();return}
 const plan=planRoadJoin(hit.link);
 if(plan.error){toast(plan.error,4300);return}
 const impacted=joinRouteIssues(plan);
 if(!plan.changes.length&&!impacted.length){applyRoadJoin(plan);return}
 const {merged,changes}=plan;
 let body='';
 if(changes.length){
  body+=tip('İlk yolun aşağıdaki ayarları ikinci parçaya da uygulanacak.')+
   '<div class="card">'+esc(changes.join(' · '))+'</div>';
  if(merged.name)body+=tip('Birleşen yolun adı <b>'+esc(merged.name)+'</b> olacak.');
  if(changes.includes('Trafik yönü'))body+=tip('İkinci parçanın trafik yönü değişecek.')
 }
 if(impacted.length)body+=note('<b>'+impacted.map(esc).join(', ')+'</b> için duraklar arasında kesintisiz bir otobüs güzergâhı kalmayacak. Duraklar ve hat bilgileri korunacak.');
 body+=flex(btn('close','Vazgeç'),btn('acceptJoin','Birleştir','join','primary'));
 openDialog(impacted.length?'Otobüs bağlantısı kesilecek':'Yol ayarları farklı',body);
 modal.querySelector('[data-act="acceptJoin"]').onclick=()=>{closeDialog();applyRoadJoin(plan)}
}
// Compare settings after expressing both sections in the first road's
// direction. Reversed digitization alone does not change the traffic flow.
function joinChanges(a,b,sign){
 const changes=[];
 const diff=(name,...keys)=>{if(keys.some(k=>a[k]!==b[k]))changes.push(name)};
 if(a.name&&b.name&&a.name!==b.name)changes.push('Yol adı');
 if(a.dir!==sign*b.dir)changes.push('Trafik yönü');
 diff('Virajları yumuşatma','s');
 if(a.k==='dirt'){
  diff('Yol genişliği','w');diff('Yol görünümü','tone','tracks','arrows');return changes
 }
 const dirs=[1,-1];
 if(dirs.some(d=>lanes(a,d)!==lanes(b,d*sign)))changes.push('Şerit düzeni');
 diff('Şerit genişliği','lw');
 diff('İç yol','service');
 const other=sign<0?({left:'right',right:'left'})[b.curbPark]||b.curbPark:b.curbPark;
 if(a.curbPark!==other||a.curbPark!=='none'&&a.parkPct!==b.parkPct)changes.push('Yol kenarı parkı');
 if(separate(a)!==separate(b)||separate(a)&&a.median!==b.median)changes.push('Orta refüj');
 if(a.walk!==b.walk||a.walk&&a.walkSide!==b.walkSide*sign||a.bike!==b.bike||a.outline!==b.outline||a.curb!==b.curb)changes.push('Kaldırım, bordür ve bisiklet yolu');
 diff('Çizgiler','line','laneLines',...(!a.dir&&!separate(a)?['mark']:[]));
 const glyphs=(o,d)=>Array.from({length:lanes(o,d)},(_,i)=>(d>0?o.arrowsF:o.arrowsB)[i]||'auto').join(',');
 if(a.arrows!==b.arrows||a.arrowMode!==b.arrowMode||a.arrows&&a.arrowMode==='auto'&&dirs.some(d=>glyphs(a,d)!==glyphs(b,d*sign)))changes.push('Yön okları');
 return changes
}
// A fillet at a three-way junction can bypass the third arm altogether.
// Retain that vertex on the centerline, even when smoothing is enabled.
// Reindex by point identity across splits, extensions and reversed pieces.
function junctionPoints(...sources){
 return new Set(sources.flatMap(o=>(o.junctionVertices||[]).map(i=>o.p[i])))
}
function retainJunctions(target,points){
 const keep=[];
 if(points.size)for(let i=1;i<target.p.length-1;i++)if(points.has(target.p[i]))keep.push(i);
 if(keep.length)target.junctionVertices=keep;
 else delete target.junctionVertices
}
// Keep the first ID and its A→B orientation. Only the second series of
// vertices may need reversing. The common point remains an editable vertex.
function planRoadJoin({g,h,e,f,p}){
 const a=g.o,b=h.o,sign=e===f?-1:1;
 if(a.p.length+b.p.length-1>5000)return {error:'Birleşen yol 5.000 nokta sınırını aşıyor.'};
 const other=sign<0?b.p.slice().reverse():b.p;
 const merged=clone(a);
 merged.p=e?[...a.p,...other.slice(1)]:[...other.slice(0,-1),...a.p];
 merged.name=a.name||b.name;
 const index=(e?a.p:other).length-1;
 if(dist(p,merged.p[index-1])<.00001||dist(p,merged.p[index+1])<.00001)return {error:'Birleşim noktasında üst üste gelen yol noktaları var.'};
 const keep=junctionPoints(a,b);
 const branch=roadLinks.some(j=>{
  if([g,h].includes(j.a)&&[g,h].includes(j.b))return false;
  return (j.a===g&&j.ea===e)||(j.b===g&&j.eb===e)||(j.a===h&&j.ea===f)||(j.b===h&&j.eb===f)
 });
 if(branch&&doc.network)return {error:'Bu noktaya başka bir yol bağlı. Önce bağlı kolu ayır.'};
 if(branch)keep.add(merged.p[index]);
 retainJunctions(merged,keep);
 const whole=shape(merged);
 // Match anchors only to their original segment, even on a hairpin. This
 // leaves distant stops fixed if rounding at the new vertex shortens a bend.
 const bySegment=Array.from({length:merged.p.length-1},()=>[]);
 for(const s of whole.segments)bySegment[s.owner].push(s);
 const joint=project({segments:bySegment[index-1].concat(bySegment[index])},p).s/whole.L;
 if(!(joint>0&&joint<1))return {error:'Bu yol uçları birleştirilemiyor.'};
 function position(src,t){
  const rev=src===h&&sign<0,left=src===(e?g:h),lo=left?0:joint,hi=left?joint:1;
  const u=rev?1-t:t;
  if(u<=.0000001)return lo;
  if(u>=.9999999)return hi;
  const s=src.L*t,i=src.segments[indexAt(src,s)].owner;
  const slot=(left?0:index)+(rev?src.o.p.length-2-i:i);
  const from=frameBase(src,s).p;
  const near=project({segments:bySegment[slot]},from);
  return near.s===undefined?lo+u*(hi-lo):clamp(near.s/whole.L,lo,hi)
 }
 if(a.k==='road'){
  merged.pockets=[];merged.manualArrows=[];
  merged.edgeNodes=joinedEdges(g,h,sign,position,joint);
  if(a.forkMed||b.forkMed){
   merged.forkMed=[false,false];
   for(const [src,x] of [[g,1-e],[h,1-f]])merged.forkMed[position(src,x)>.5?1:0]=!!src.o.forkMed?.[x]
  }
  const cuts=[],nodes=[];
  for(const r of [g,h]){
   const d=r===h?sign:1;
   for(const t of r.o.pockets){
    const sp=pocketSpan(r,t);
    const m={...t,len:sp.len,at:position(r,isBay(t)?sp.mid/r.L:t.at)};
    if(isBay(t))m.side*=d;
    else{
     m.flow*=d;
     if(a.dir&&m.flow!==a.dir)return {error:'Bir dönüş cebi ilk yolun yönüne ters kalıyor. Önce trafik yönlerini eşleştir.'};
     if(t.manualArrows)m.manualArrows=t.manualArrows.map(x=>({...x,flow:x.flow*d}))
    }
    merged.pockets.push(m)
   }
   for(const t of r.o.manualArrows){
    const flow=d*t.flow;
    if(t.lane<lanes(r.o,t.flow)&&t.lane>=lanes(a,flow))return {error:'İkinci yolda bir okun ait olduğu şerit ilk yolda yok. Önce şeritleri eşleştir.'};
    merged.manualArrows.push({...t,flow,at:position(r,t.at)})
   }
   for(const t of r.o.medCuts||[])cuts.push({...t,at:position(r,t.at)});
   for(const t of r.o.medNodes||[]){
    const at=position(r,t.at);
    if(r===h&&Math.abs(at-joint)<1e-7&&nodes.some(m=>Math.abs(m.at-joint)<1e-7))continue;
    nodes.push({...t,at,off:t.off*d})
   }
  }
  if(cuts.length)merged.medCuts=cuts;
  if(nodes.length){
   // Keep the original endpoint of a custom median profile from getting
   // stretched over the other section. Split-generated twins become one.
   if(separate(a)&&!nodes.some(m=>Math.abs(m.at-joint)<1e-7))nodes.push({at:joint,w:a.mw,off:0});
   merged.medNodes=nodes.sort((x,y)=>x.at-y.at)
  }
  if(merged.pockets.length>5000||cuts.length>2000||nodes.length>2000)return {error:'Birleşen yolda proje sınırından fazla cep veya refüj noktası var.'};
  if(merged.pockets.length&&pocketsConflict(merged))return {error:'Birleşince cepler çakışıyor. Önce ceplerden birini kısalt veya taşı.'}
 }
 const changes=joinChanges(a,b,sign);
 if(doc.corners.some(c=>c.a===a.id&&c.b===b.id||c.a===b.id&&c.b===a.id))changes.push('Birleşim köşesinin yerine yolun viraj ayarı');
 return {g,h,e,f,sign,position,merged,changes}
}
// Use the actual directed route graph to check for a newly broken service.
// No changes are recorded until an optional confirmation is accepted.
function joinRouteIssues(plan){
 const valid=doc.items.filter(o=>o.k==='bus'&&lineRoutes.has(o.id)&&!lineRoutes.get(o.id).error);
 if(!valid.length)return [];
 const original=doc;
 try{
  doc=snapshot();writeRoadJoin(doc,plan);rebuild();
  return valid.filter(o=>lineRoutes.get(o.id)?.error).map(o=>o.code||o.name||info(o.k))
 }finally{doc=original;rebuild()}
}
function writeRoadJoin(d,{g,h,e,f,sign,position,merged}){
 const a=g.o,b=h.o;
 const parent=id=>id===a.id?g:id===b.id?h:null;
 remapAprons(d,(id,u)=>{const r=parent(id);return r&&[a.id,position(r,u),r===h?sign:1]});
 if(a.pins||b.pins){merged.pins=[null,null];merged.pins[1-e]=a.pins?.[1-e]||null;merged.pins[e]=b.pins?.[1-f]||null}
 for(const t of [...d.items,...busMarks(d)]){
  if(!onRoadObject(t)&&!isBusMark(t))continue;
  const r=parent(t.rid);if(!r)continue;
  t.at=position(r,t.at);t.rid=a.id;
  if(r===h&&sign<0){
   if(t.side)t.side*=-1;
   if(t.face==='ab'||t.face==='ba')t.face=t.face==='ab'?'ba':'ab';
   if(t.span==='left'||t.span==='right')t.span=t.span==='left'?'right':'left'
  }
 }
 remapRoadTest(d,v=>{const r=parent(v.id);if(!r)return;v.at=position(r,v.at);v.id=a.id;if(r===h&&sign<0)v.step*=-1});
 // Only external ends can carry a transition after the join.
 d.tapers=d.tapers.filter(t=>{
  for(const k of ['a','b']){
   const r=parent(t[k]),end='e'+k;if(!r)continue;
   if(t[end]===(r===g?e:f))return false;
   t[k]=a.id;if(r===h&&sign<0)t[end]=1-t[end]
  }
  return t.a!==t.b
 });
 d.items[d.items.findIndex(o=>o.id===a.id)]=merged;
 d.items.splice(d.items.findIndex(o=>o.id===b.id),1);
 const order=new Map(d.items.map((o,i)=>[o.id,i]));
 for(const o of d.items)if(o.ties)for(const t of o.ties)if(t?.peer&&order.get(t.id)>order.get(t.peer)){
  [t.id,t.peer]=[t.peer,t.id];[t.at,t.peerAt]=[t.peerAt,t.at];[t.side,t.peerSide]=[t.peerSide,t.side];
  if(t.part)t.part=3-t.part
 }
 d.corners=d.corners.filter(c=>{
  if(!parent(c.a)&&!parent(c.b))return true;
  for(const [k,u] of [['a','u'],['b','v']]){
   const r=parent(c[k]);if(!r)continue;
   c[k]=a.id;c[u]=position(r,c[u]);if(r===h)c['d'+k]*=sign
  }
  if(c.a===c.b)return false;
  // getCorners enumerates pairs in document order.
  if(order.get(c.a)>order.get(c.b)){
   [c.a,c.b]=[c.b,c.a];[c.u,c.v]=[c.v,c.u];[c.da,c.db]=[c.db,c.da];if(c.reachA)[c.reachA,c.reachB]=[c.reachB,c.reachA]
  }
  return true
 });
}
function applyRoadJoin(plan){
 const a=plan.g.o,b=plan.h.o;
 if(tool!=='join'||sel()!==a||!doc.items.includes(b)||!objActive(a)||!objActive(b))return;
 historyPush();writeRoadJoin(doc,plan);
 changed();render();selectId(a.id);toast('İki yol tek parça oldu. Ctrl + Z ile geri alabilirsin.')
}
