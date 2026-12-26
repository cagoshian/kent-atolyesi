// Drag only invalidates local artwork. The committed network, routing and
// intersections are rebuilt by endDrag once, also after Esc or pointercancel.
function mergeStillValid(){rebuild();return !!taperSelected()?.rec?.auto}
function lengthGuide(t,length){
 const g=t.wide,s=endS(g,t.ea,Math.min(length,g.L)),p=at(g,s);
 return line([p,taperAnchor(t)],'#008568',2/z)+line([-1,1].map(d=>at(g,s,outer(g,d,s))),'#e57416',2/z)+dotHandle(p,true,'#e57416',6)
}
function editFeedback(d){
 if(d.previewFrame)return;
 d.previewFrame=requestAnimationFrame(()=>{
  d.previewFrame=0;if(d!==drag)return;
  const o=sel(),g=geoms.get(o?.id),emerald='#008769',orange='#dc7215';
  let h='';
  if(d.type==='shapeGrip'){
   const c=shapeCorner(),m=shapeNode();
   if(c?.record){
    const f=cornerForm(c,c.record);
    h=cornerArt(c,c.record.r)+line([f.p,c.q,f.end],'#187abc',1.5/z)+line(f.outline(0,0),orange,2.2/z)+dotHandle(f.p,true,'#187abc',5)+dotHandle(f.end,true,'#187abc',5)+dotHandle(f.center,true,orange,6)
   }else if(m){
    const v={...g,extra:g.extra.slice(),all:null};initEdges(v);
    const fr=pathFrames(v),s=m.at*v.L,point=nodeCoord(v,m);
    h='<g opacity=".55">'+band(fr,x=>outer(v,-1,x),x=>outer(v,1,x),pavement)+'</g>';
    const edge=x=>outer(v,m.side,x);
    h+=strip(fr,edge,light,4/z)+strip(fr,edge,emerald,2/z)+line([at(v,s,edge(s)-m.off*m.side),point],emerald,2/z);
    h+=o.edgeNodes.map(a=>dotHandle(nodeCoord(v,a),a===m,emerald,a===m?6:4)).join('')+textAt([point[0],point[1]-15/z],(m.off>0?'+':'')+valLen(m.off),emerald,12/z)
   }
  }else if(d.type==='medGrip'){
   const a=medActive();if(!a)return;
   if(medMode==='node'){
    const v=a.g,k=v.isle.knots=(v.o.medNodes||[]).map(m=>({s:v.L*m.at,dw:m.w-medBase(v,m.at*v.L).w,off:m.off})).sort((x,y)=>x.s-y.s);
    if(k[0]?.s>0)k.unshift({s:0,dw:0,off:0});
    if(k.at(-1)?.s<v.L)k.push({s:v.L,dw:0,off:0});
    const f=Array.from({length:65},(_,i)=>frame(v,i*v.L/64));
    h=band(f,x=>medianPos(v,x)-medianSize(v,x)/2,x=>medianPos(v,x)+medianSize(v,x)/2,'#80d7a6b8')
   }else h=line(medGripPositions().map(t=>t.p),pavement,medianSize(a.g,a.s));
   h+=medOverlay()
  }else if(d.type==='taperGrip')h=lengthGuide(taperSelected(),d.len);
  else if(d.type==='stampMove'){
   const a=stampList(geoms.get(d.id)).find(q=>q.stamp===d.hit.stamp);
   if(a)h=circle(a.p,Math.max(7/z,a.size*1.4),emerald)+stampArt(a)
  }else if(d.span||d.type==='pocket'){
   const t=o.pockets[d.i];
   if(isBay(t))h=fill(bayBox(g,t),pavement)+bayPaint(g,t);
   h+=spanPreview(g,t)
  }else if(o){
   h=objArt(o)+(streetItem(o.k)?streetOverlay(o):circle(o.p[0],o.w*.6+4/z,'none',emerald,2/z))
  }
  $('overlay').innerHTML=h
 })
}
