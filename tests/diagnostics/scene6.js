(opts={})=>{
 if(inSim)sim.exit();
 const d=newDoc(340,220,'Kent içi seferler');d.unit='m';d.scale=1;
 const add=(k,p,v={})=>{const o=item(k,p,{...clone(templates[k]),...v});d.items.push(o);return o};
 const road=(p,v={})=>add('road',p,{lw:3.5,dir:1,s:false,...v});
 const poi=(x,y,name,use='home')=>add('poi',[[x,y]],{name,use,w:5});
 const post=(g,type,side,at=.82)=>add('sign',[[0,0]],{rid:g.id,at,side,face:'auto',mount:'outside',w:4,gap:.3,stack:[faceData({type})]});
 const stop=(r,at,name)=>add('busStop',[[0,0]],{name,w:4,side:r.dir||1,rid:r.id,at});
 const bus=(seq,strict=false)=>add('bus',[[1,1],[2,2]],{code:'12A',name:'Merkez',headway:opts.freq||2,order:seq,via:onlyCalls(seq),strict,tone:'#007e8e',capacity:28});
 if(opts.controls){
  const p=[[160,211],[160,103]],rev=opts.rev?-1:1;
  const r=road(rev<0?p.reverse():p,{name:'Güney',dir:rev,f:2,b:2});
  road([[160,103],[28,103]],{name:'Batı',dir:0});road([[160,103],[160,8]],{name:'Kuzey',dir:0});road([[160,103],[325,103]],{name:'Doğu'});
  if(opts.controls!==3)post(r,'stop',-rev,rev===1?.82:.18);
  if(opts.controls!==1)post(r,'yield',rev,rev===1?.82:.18);
  if(opts.manual){r.arrowMode='manual';r.manualArrows=[{type:'left',flow:rev,at:rev===1?.71:.29,lane:0},{type:'bothR',flow:rev,at:rev===1?.71:.29,lane:1}]}
  if(opts.custom)r[rev===1?'arrowsF':'arrowsB']=['straight','right'];
  poi(168,201,'Evler');poi(36,109,'Batı','work');poi(310,109,'Doğu','work');poi(165,15,'Kuzey','work')
 }else if(opts.loop){
  const a=road([[60,60],[270,60]],{name:'Kuzey'}),b=road([[270,60],[270,155]],{name:'Doğu'}),c=road([[270,155],[60,155]],{name:'Güney'}),e=road([[60,155],[60,60]],{name:'Batı'});
  const i=stop(a,.4,'A'),j=stop(c,.4,'B');
  bus([i.id,{rid:b.id,at:.5},j.id,{rid:e.id,at:.5},i.id],true);
 }else if(!opts.railonly){
  const r=road([[8,128],[332,128]],{f:opts.lanes||1,name:'İstasyon Cd.',pockets:opts.bay?[{kind:'minibus',at:.5,side:1,w:3.3,len:32,taper:8}]:[]});
  const stops=[stop(r,.12,'Gar'),stop(r,.5,'Belediye'),stop(r,.88,'Sahil')];
  bus([stops[0].id,{rid:r.id,at:.32},stops[1].id,stops[2].id],true);
  if(!opts.zero){poi(20,139,'Evler');poi(320,139,'İş yeri','work')}
 }
 if(opts.rail||opts.railonly){
  const m=add('metro',[[15,61],[160,61],[200,83],[325,83]],{code:'M2',tone:'#913bab',headway:2,w:3});
  for(const [i,n] of ['Evler','Merkez','İstasyon'].entries())add('stop',[[20,45]],{track:m.id,at:i/2,name:n,w:5})
 }
 d.simulation={rules:[],driving:opts.fast?'aggressive':'normal',region:{automatic:false,transit:false,rate:opts.rate||570,seed:42}};
 loadDoc(parseDoc(d));sim.enter();return {doc:JSON.stringify(doc),routes:[...lineRoutes.values()].map(r=>r.error||[r.w,r.path.length]),nodes:sim.nodes.length}
}
