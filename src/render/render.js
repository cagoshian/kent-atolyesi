const path=(d,col,w,extra='')=>d?'<path d="'+d+'" fill="none" stroke="'+col+'" stroke-width="'+round(w,4)+'" stroke-linejoin="round" '+extra+'/>':'';
const line=(pts,col,w,extra='')=>path(dpath(pts),col,w,extra);
const fill=(pts,col,extra='')=>pts.length>2?'<path d="'+polygon(pts)+'" fill="'+col+'" '+extra+'/>':'';
const circle=(p,r,bg,fg='none',w=0,extra='')=>'<circle cx="'+round(p[0],3)+'" cy="'+round(p[1],3)+'" r="'+round(r,4)+'" fill="'+bg+'" stroke="'+fg+'" stroke-width="'+round(w,4)+'" '+extra+'/>';
const textAt=(p,s,col,size,angle=0,anchor='middle',bg='#fff',weight=700)=>'<text transform="translate('+pair(p)+') rotate('+round(angle)+')" y="'+round(size*.34)+'" font-family="Inter, sans-serif" font-weight="'+weight+'" font-size="'+round(size,3)+'" text-anchor="'+anchor+'" fill="'+col+'" stroke="'+bg+'" stroke-linejoin="round" stroke-width="'+round(size*.23)+'" paint-order="stroke">'+esc(s)+'</text>';
const local=(p,angle,scale,inner)=>'<g transform="translate('+pair(p)+') rotate('+round(angle)+') scale('+round(scale,5)+')">'+inner+'</g>';
const defs='<pattern id="lawn" width="13" height="12" patternUnits="userSpaceOnUse"><rect width="13" height="12" fill="#a4d697"/><circle fill="#79ba77" cx="3" cy="4" r=".9"/><circle fill="#83c481" cx="10" cy="9" r=".7"/></pattern><pattern id="hatch" width="3" height="3" patternTransform="rotate(40)" patternUnits="userSpaceOnUse"><rect width="3" height="3" fill="#637482"/><path d="M1 0v3" stroke="#fffef1" stroke-width="1.1"/></pattern>';
const pavement='#455563',light='#fffefa',medColors={grass:'#8bc77e',concrete:'#c6cccb',paint:'url(#hatch)'};
function landMap(){
 if(!doc.city||!canSee('coast'))return '';
 const d=coastData.join(' ');
 let coast=path(d,'#b0dce8',33)+path(d,'#a5d4e1',15)+
 '<path d="'+d+'" fill-rule="evenodd" fill="#fcf7eb" stroke="#92bdcb" stroke-width="1"/>';
 coast+='<path d="M518 240L536 199L622 195L628 249L589 248L568 262Z M647 200L782 198L847 212L884 245L890 290L877 322L705 314L669 302L651 273Z M514 260L567 275L619 269L609 299L562 315L515 314Z M172 476L236 470L219 556L199 546L149 509Z M45 125L58 111L78 112L92 132L90 165L62 183L49 161Z M270 387L284 306L337 278L369 334L308 395Z M274 493L306 466L326 477L311 569L288 643L268 636Z" fill="#c3e2bb"/><path fill="#e8e5df" d="M535 413L590 386L650 365L710 362L805 346L870 382L871 633Q867 672 812 680L657 677L574 676L537 589L589 561Z M155 202L279 204L304 237L298 307L245 352L156 344Z"/><path fill="#a3d596" d="M743 581L766 573L784 613L760 622Z"/><rect x="158" y="201" width="14" height="139" fill="#859ba8"/><path d="M165 204V338" stroke="white" stroke-dasharray="4 4" fill="none"/>';
 return coast
}
function annotations(){
 if(!doc.city)return '';
 let s='';
 if(canSee('tags'))for(const [x,y,k,name] of [[195,313,'plane','Havalimanı'],[728,623,'city','Kent merkezi'],[948,466,'port','Liman']]){
  const w=33+name.length*5.8;
  s+='<g transform="translate('+(x-w/2)+' '+(y-11)+')"><rect width="'+w+'" height="22" rx="7" fill="#ffffff" fill-opacity=".94" stroke="#395b671f"/>'+local([5,4],0,.58,'<path d="'+icons[k]+'" stroke="#21655e" stroke-width="2" fill="none" stroke-linejoin="round"/>')+textAt([24,11],name,'#204d48',10,0,'start','none')+'</g>'
 }
 if(canSee('notes'))s+=unknown.map(([x,y,t],i)=>'<g class="question" data-qi="'+i+'"><title>'+esc(t)+'</title>'+circle([x,y],9,'#bb550d','#fff',1.6)+textAt([x,y],'?','#fff',13,0,'middle','none')+'</g>').join('');
 return s
}
const bgColor=()=>doc.city&&canSee('coast')?'#bce3ec':'#faf9f4';
function backdrop(){
 let {W,H}=doc, c=bgColor(),im=$('photo');
 $('paper').innerHTML='<rect width="'+W+'" height="'+H+'" fill="'+c+'"/>';
 $('base').innerHTML=landMap();$('annotation').innerHTML=annotations();
 $('stage').style.background=doc.city&&canSee('coast')?c:'#dfe9e8';
 if(doc.src){if(im.getAttribute('href')!==doc.src)im.setAttribute('href',doc.src)}else im.removeAttribute('href');
 im.setAttribute('width',W);im.setAttribute('height',H);
 im.setAttribute('opacity',photoMode?1:canSee('image')?doc.opacity/100:0);
 for(const k of ['grid','base','scene','annotation','overlay'])$(k).style.display=photoMode?'none':'';
 gridRender()
}
function gridInterval(){let n=doc.gridSize;while(n*z<8)n*=2;return n}
function gridRender(){
 let n=gridInterval();
 $('grid').innerHTML=doc.grid?'<pattern id="mesh" width="'+n+'" height="'+n+'" patternUnits="userSpaceOnUse"><path d="M'+n+' 0H0V'+n+'" fill="none" stroke="#22626a" stroke-width="'+1/z+'" opacity=".38"/></pattern><rect width="'+doc.W+'" height="'+doc.H+'" fill="url(#mesh)"/>':''
}
function arrowAt(g,s,w,flow,size,turn=0,col=light){
 const p=at(g,s,w),a=ang(at(g,s-.1),at(g,s+.1))+(flow<0?180:0);
 let d=turn?'M-1.1 0H.05Q.43 0 .43 .38V.95M.05 .56L.43 .95 .81 .56':'M-1.05 0H.86M.31-.4L.86 0 .31 .4';
 return local(p,a,size,'<path d="'+d+'" transform="scale(1 '+(turn||1)+')" stroke="'+col+'" stroke-width=".2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>')
}
function laneArrow(g,s,dir,i) {
 let o=g.o, type=(dir===1?o.arrowsF:o.arrowsB)[i]||'straight';
 if(type==='none')return '';
 let w=laneMid(g,dir,i,s);
 if(type==='auto'||type==='straight')return arrowAt(g,s,w,dir,o.lw*.59);
 const p=at(g,s,w),a=ang(at(g,s-.1),at(g,s+.1))+(dir<0?180:0);
 if(type==='all'||type==='uturn')return local(p,a+90,o.lw*.41,arrowGlyph(type,light));
 let art='M-1.45 0H.15';
 if(type==='bothR'||type==='bothL')art+='H1.24M.75-.38 1.24 0 .75 .38';
 for(let right of [true,false]){
  if(type!=='sides'&&(right?!['bothR','right'].includes(type):!['bothL','left'].includes(type)))continue;
  art+=right?'M-.4 0Q.1 0 .1 .48V.91M-.28.5 .1.91 .48.5':'M-.4 0Q.1 0 .1-.48V-.91M-.28-.5 .1-.91 .48-.5'
 }
 return local(p,a,o.lw*.44,path(art,light,.23,'stroke-linecap="round"'))
}
function band(fr,a,b,color){return fill([...offList(fr,a),...offList(fr,b).reverse()],color)}
function strip(fr,w,col,thick,more=''){return line(offList(fr,w),col,thick,more)}
// Keep the normal arrow spacing, but measure the approach up to the
// roundabout rim, which is painted over the road later.
function arrowIntervals(g,start,end){
 let spans=[[start,end]];
 if(g.o.level!==0)return spans;
 for(const o of visible){
  if(o.k!=='circle')continue;
  const c=o.p[0],r=o.w/2;
  if(c[0]<g.xmin-r||c[0]>g.xmax+r||c[1]<g.ymin-r||c[1]>g.ymax+r)continue;
  // For a split approach the drawn bend can enter the circle before
  // the original straight segment. Keep arrow intervals in road stations.
  const segments=g.forkArms?(g.bentSegments??=g.drawFrames.slice(1).map((b,i)=>{
   const a=g.drawFrames[i];
   return {s:a.s,ds:b.s-a.s,p:a.p,v:delta(b.p,a.p),l:dist(a.p,b.p)}
  })):g.segments;
  for(const e of segments){
   const ds=e.ds??e.l;
   if(e.s>=end||e.s+ds<=start||e.l<1e-8)continue;
   const v=delta(c,e.p),x=dot(v,e.v)/e.l,d2=r*r-dot(v,v)+x*x;
   if(d2<=0)continue;
   const h=Math.sqrt(d2),lo=e.s+Math.max(0,x-h)*(ds/e.l),hi=e.s+Math.min(e.l,x+h)*(ds/e.l);
   if(hi<=lo)continue;
   const next=[];
   for(const [a,b] of spans){
    if(hi<=a||lo>=b)next.push([a,b]);
    else{if(a<lo)next.push([a,lo]);if(b>hi)next.push([hi,b])}
   }
   spans=next
  }
 }
 return spans
}
function roadArt(g,joins=null,shortPaint=null){
 const o=g.o,w=width(o),fr=pathFrames(g),data={bottom:'',body:'',marks:'',arrows:''};
 if(o.k==='dirt'){
  data.bottom=line(g.samples,'#faefd5',w*1.14,'stroke-linecap="round"');
  data.body=line(g.samples,o.tone,w,'stroke-linecap="round"');
  if(o.tracks)for(let dir of [-1,1])data.marks+=strip(fr,w*.23*dir,'#f8dfad',w*.135,'stroke-opacity=".85"');
  if(o.dir&&o.arrows&&doc.showArrows)for(const [x,y] of g.runs)for(const [a,b] of arrowIntervals(g,x,y))if(b-a>1.2*w)data.arrows+=arrowAt(g,(a+b)/2,0,o.dir,Math.min(w*.56,(b-a)*.32));
  return data
 }
 const stripes=o.laneLines&&doc.showLaneLines,auto=o.arrows&&o.arrowMode!=='manual'&&doc.showArrows;
 const lw=o.lw,pw=Math.max(.08,lw*.068);
 drawRoadSurface(data,g,fr);
 const dash='stroke-dasharray="'+round(lw*1.17,3)+' '+round(lw*.84,3)+'"';
 // Leave half a gap on each side of a continued lane divider so
 // splitting a road cannot leave two short, nearly touching dashes.
 function divider(fs,x,pattern){
  if(!pattern||!fs.length||!g.sharedEnds)return strip(fs,x,light,pw,pattern);
  const a=g.sharedEnds[0]&&fs[0].s<.01,b=g.sharedEnds[1]&&fs.at(-1).s>g.L-.01;
  if(!a&&!b)return strip(fs,x,light,pw,pattern);
  let p=offList(fs,x),len=0;
  for(let i=1;i<p.length;i++)len+=dist(p[i-1],p[i]);
  if(len<.001)return '';
  const cycle=lw*2.01,t=a&&b?len/Math.max(1,Math.round(len/cycle)):cycle;
  const on=t*1.17/2.01,off=t-on,phase=(t-off/2-(a?0:len%t)+t)%t;
  return line(p,light,pw,'stroke-dasharray="'+round(on,5)+' '+round(off,5)+'" stroke-dashoffset="'+round(phase,5)+'"')
 }
 if(o.line&&g.clipEdges)for(const d of [-1,1]){
  let from=0;
  for(const [lo,hi] of joins?.get?.(o.id+'/'+d)||[]){
   if(lo>from)data.marks+=edgeInk(g,d,pathFrames(g,from,lo),pw,shortPaint,data);
   from=Math.max(from,hi)
  }
  if(from<g.L)data.marks+=edgeInk(g,d,pathFrames(g,from,g.L),pw,shortPaint,data)
 }
 for(let [start,end] of g.runs){
  const fs=pathFrames(g,start,end),arrowSpans=auto?arrowIntervals(g,...paintRange(g,start,end,0,0,true)):[];
  if(o.line&&!g.clipEdges)for(let d of [-1,1]){
   const gaps=joins?.get?.(o.id+'/'+d)||[];
   const stripe=(a,b)=>{
    if(b-a<.0001)return;
    const edge=g.forkArms?forkStripe(g,d,a,b):a===start&&b===end?fs:pathFrames(g,a,b);
    data.marks+=strip(edge,s=>outer(g,d,s)+d*(g.forkArms?forkPad(g,s,'marks'):-pw*1.35),'#fcfded',pw*.85)
   };
   let from=start;
   for(const [lo,hi] of gaps){
    if(lo>=end||hi<=from)continue;
    stripe(from,lo);from=Math.max(from,hi)
   }
   stripe(from,end)
  }
  if(!o.dir&&!g.isle){
   const marked=g.joins?pathFrames(g,...paintRange(g,start,end)):fs;
   if(stripes&&o.mark==='double')for(const q of [-1,1])data.marks+=strip(marked,s=>medianPos(g,s)+q*pw*1.3,light,pw);
   else if(stripes&&o.mark!=='none')data.marks+=divider(marked,s=>medianPos(g,s),o.mark==='dash'?dash:'')
  }
  for(let d of [-1,1]){
   let n=lanes(o,d);if(!n)continue;
   if(stripes)for(let i=1;i<n;i++)data.marks+=divider(g.joins?pathFrames(g,...paintRange(g,start,end,d,i)):fs,s=>laneDivider(g,d,i,s),dash);
   for(const [a,b] of arrowSpans){
    const gap=b-a;if(gap<=lw*2.2)continue;
    const freq=Math.max(lw*12,doc.city?52:32),count=Math.min(100,Math.max(1,Math.floor(gap/freq)));
    for(let j=0;j<count;j++){
     let s=a+(j+.5)*gap/count;
     if(g.forkArms&&count===1)s=forkArrowStation(g,s,a,b);
     for(let i=0;i<n;i++)data.arrows+=laneArrow(g,s,d,i)
    }
   }
  }
 }
 for(let t of o.pockets){
  if(isBay(t)){data.marks+=bayPaint(g,t);continue}
  let {full,end,begin,len,tap}=pocketSpan(g,t),dir=t.flow,sign=extraSide(o,t);if(!len)continue;
  const lo=Math.min(full,end),hi=Math.max(full,end);
  const sep=t.side===-1&&!o.dir?s=>laneEdge(g,dir,0,s):s=>sign*roadW(g,s)/2;
  let fragments=g.runs.map(([a,b])=>[Math.max(lo,a),Math.min(hi,b)]).filter(([a,b])=>b>a);
  if(stripes)for(let [a,b] of fragments)data.marks+=strip(pathFrames(g,a,b),sep,light,pw*1.24,'stroke-dasharray="'+(lw*.55)+' '+(lw*.38)+'"');
  if(!auto)continue;
  let run=(fragments.length?fragments:[[lo,hi]]).flatMap(([a,b])=>arrowIntervals(g,a,b)).sort((a,b)=>(b[1]-b[0])-(a[1]-a[0]))[0];
  if(!run)continue;
  const size=Math.min(lw*.45,(run[1]-run[0])*.4);
  if(auto&&size>0){let s=(run[0]+run[1])/2;data.arrows+=t.uturn?local(at(g,s,pocketCenter(g,t,s)),ang(at(g,s-.05),at(g,s+.05))+(dir<0?270:90),size*.9,arrowGlyph('uturn',light)):arrowAt(g,s,pocketCenter(g,t,s),dir,size,t.side)}
 }
 if(doc.showArrows&&o.arrows&&o.arrowMode==='manual')data.arrows+=stampList(g).map(q=>stampArt(q)).join('');
 return data
}
function objArt(o){
 let p=o.p[0],w=o.w,g=geoms.get(o.id);
 switch(o.k){
  case 'lot':return lotArt(o,g?.lot);
  case 'building':return buildingArt(o);
  case 'poi':return circle(o.p[0],o.w*.48,o.tone,'white',o.w*.085)+circle(o.p[0],o.w*.16,'white');
  case 'grass':return '<g opacity="'+o.alpha/100+'">'+fill(o.p,({grass:'#98cf88',park:'url(#lawn)',water:'#9fd7e9',paving:'#d1d1cc',earth:'#e1bb87',building:'#c8bbaf',custom:o.tone})[o.fill],'stroke="#243e3726" stroke-width=".5"')+'</g>';
  case 'median':return o.filled?filledMedianArt(o):line(g.samples,'#fffef4',w*1.16,'stroke-linecap="round"')+line(g.samples,medColors[o.kind],w,'stroke-linecap="round"');
  case 'circle':return roundabout(o);
  case 'bus':return g&&!(tool==='bus'&&editingBus===o.id)?busArt(o,g):'';
  case 'busStop':return drawBusStop(o);
  case 'metro':{let pp=g.samples;
   if(o.style==='rail')return line(pp,'#fff',w*1.45)+line(pp,'#56504c',w*1.25,'stroke-dasharray="'+(w*.18)+' '+(w*.5)+'"')+[-1,1].map(d=>strip(pathFrames(g),w*.32*d,o.tone,w*.2)).join('');
   return line(pp,'#fff',w*1.55,'stroke-linecap="round"')+line(pp,o.tone,w,o.style==='tunnel'?'stroke-dasharray="'+w*2+' '+w+'"':'stroke-linecap="round"')}
  case 'stop':return circle(p,w*.56,'white')+circle(p,w*.39,'#fff',o.tone,w*.21);
  case 'cross':{
   let a='',n=clamp(Math.round(w/o.depth*2.3),3,60),u=w/n;
   if(o.kind==='cross')for(let j=0;j<n;j++)a+='<rect x="'+(-o.depth/2)+'" y="'+(-w/2+(j+.2)*u)+'" width="'+o.depth+'" height="'+u*.57+'" fill="#fffef6"/>';
   else if(o.kind==='yield')for(let j=0;j<n;j++){let y=-w/2+(j+.5)*u;a+=fill([[0,y-u*.4],[o.depth*.55,y],[0,y+u*.4]],light)}
   else a=path('M0 '+(-w/2)+'V'+(w/2),light,o.depth);
   return local(p,o.angle,1,a)}
  case 'sign':case 'guide':case 'bump':return streetArt(o);
  case 'text':return textAt(p,o.name,o.tone,w,o.angle)
 }
 return ''
}
function labelArt(o){
 if(isService(o))return doc.labels&&!(tool==='bus'&&editingBus===o.id)?rideLabel(o):'';
 if(o.k==='busStop')return doc.labels&&o.name?busStopName(o):'';
 if(!doc.labels||!o.name||o.k==='text')return '';
 if(o.k==='poi')return textAt([o.p[0][0],o.p[0][1]-o.w*.83],o.name,'#135440',o.w*.66);
 if(o.k==='stop')return local(o.p[0],o.angle,1,textAt([o.w*.8,-o.w*.66],o.name,'#3e3446',o.w*.8,0,'start'));
 if(o.k==='lot')return '';
 if(closedArea(o.k)){let p=o.p.reduce((s,q)=>[s[0]+q[0]/o.p.length,s[1]+q[1]/o.p.length],[0,0]);return textAt(p,o.name,'#416557',o.k==='building'?clamp(Math.sqrt(area(o.p))*.14,.8,7):7)}
 const g=geoms.get(o.id);if(!g)return '';
 let s=g.L*.5,a=ang(at(g,s-1),at(g,s+1));if(a>90)a-=180;if(a<-90)a+=180;
 return textAt(at(g,s,-width(o)*.5-5),o.name,o.tone||'#283e49',clamp(width(o)*.84,5,12),a)
}
function drawingLayers(){
 rideBoxes=[];let out=[];
 const by=k=>visible.filter(o=>o.k===k).map(objArt).join('');
 out.push(['Alanlar',by('grass')+by('lot')+by('building')]);
 if(by('poi'))out.push(['İlgi noktaları',by('poi')]);
 for(let n of [-1,0,1]){
  const onLevel=roads.filter(g=>g.o.level===n);
  // Dirt tracks, surface and arrows share a paint pass below every paved
  // carriageway at this elevation. Keep bridges and tunnels independent.
  const dirt=onLevel.filter(g=>g.o.k==='dirt').map(roadArt);
  const shapes=visible.filter(o=>o.k==='apron'&&o.level===n);
  const paths=new Map(),joins=new Map();mouthGaps(joins,n);
  for(const o of shapes)if(o.kind==='asphalt')paths.set(o,apronJoinPath(o,joins));
  for(const spans of joins.values())spans.sort((a,b)=>a[0]-b[0]);
  const fragments=[];
  const parts=onLevel.filter(g=>g.o.k!=='dirt').map(g=>roadArt(g,joins,fragments)),links=junctions.filter(j=>j.a.o.level===n&&!j.mouth);
  if(fragments.length>=3)cleanPaintLoops(fragments);
  if(!onLevel.length&&n!==0&&!shapes.length)continue;
  let prefix=['Tünel','Zemin','Köprü'][n+1];
  let shell=n<0?'<g opacity=".62">':'',end=n<0?'</g>':'';
  for(let [s,k] of [['Kaldırım ve kenarlar','bottom'],['Yol kaplaması','body'],['Yatay işaretler ve refüj','marks'],['Yön okları','arrows']]){
   if(k==='arrows'){
    let c=cornerSet.filter(c=>c.record&&!c.face&&c.a.o.level===n).map(c=>cornerArt(c,c.record.r)).join('');
    if(c)out.push([prefix+' · Yuvarlatılmış köşeler',shell+c+end])
   }
   const seams=k==='arrows'?'':taperSet.filter(t=>t.rec&&t.wide.o.level===n).map(t=>taperSeam(t,k)).join('');
   // Draw every outside edge first, then all sidewalks and bike paths.
   // This keeps a join's outline from showing through a neighboring sidewalk.
   const stages=k==='bottom'?['margin','walk','bike']:[k];
   const forkParts=canSee('ways')?forks.filter(f=>f.trunk.o.level===n):[];
   const under=n===0&&k==='bottom'?[...forkRings.values()].map(r=>r.under).join(''):'';
   const earth=k==='bottom'?dirt.map(d=>d.bottom).join(''):k==='body'?dirt.map(d=>d.body+'<g data-dirt-ink="">'+d.marks+d.arrows+'</g>').join(''):'';
   const paint=under+earth+stages.map(stage=>(n===0?[...forkRings.values()].map(r=>r.links?.[stage]||'').join(''):'')+shapes.map(o=>apronArt(o,stage,paths)).join('')+parts.map(p=>p[stage]??(stage==='margin'?p.bottom:'')).join('')+links.map(j=>contactArt(j,stage)).join('')+forkParts.map(f=>f.art[stage]||'').join('')).join('');
   const infill=k==='arrows'?shapes.map(o=>apronArt(o,'cover',paths)).join(''):'';
   const drives=n===0&&k==='marks'&&canSee('ways')?visible.filter(o=>o.k==='lot').map(lotMouth).join(''):'';
   out.push([prefix+' · '+s,shell+paint+seams+infill+drives+end])
  }
  const cars=onLevel.map(parkedArt).join('');if(cars)out.push([prefix+' · Park etmiş araçlar',shell+'<g class="planCars">'+cars+'</g>'+end]);
  const medArt=islandArt(n);
  if(medArt)out.push([prefix+' · Orta refüjler',shell+medArt+end]);
  if(n===0)out.push(['Kavşak adaları',by('circle')]);
  if(shapes.some(o=>o.kind!=='asphalt'))out.push([prefix+' · Ayırıcı adalar',shell+shapes.map(o=>apronArt(o,'island')).join('')+end])
 }
 out.push(['Refüjler',islandArt('loose')],['Kasisler',by('bump')],['Geçitler',by('cross')],['Otobüs hatları',by('bus')],['Raylı sistem',by('metro')+by('stop')],['Otobüs durakları',by('busStop')],['Levhalar',by('sign')],['Yönlendirme tabelaları',by('guide')],['Yazılar',visible.map(labelArt).join('')+by('text')]);
 return out
}
function render(){rebuild();$('scene').innerHTML=drawingLayers().filter(l=>!inSim||l[0]!=='Yazılar').map(l=>l[1]).join('')}
