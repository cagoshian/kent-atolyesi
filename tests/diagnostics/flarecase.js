(opts={})=>{
 const d=newDoc(240,166,'Genişletilmiş kavşak girişi');d.unit='m';d.scale=1;
 const add=(k,p,v={})=>{const o=item(k,p,{...clone(templates[k]),...v});d.items.push(o);return o};
 const road=(p,v={})=>add('road',p,{s:false,lw:3.5,dir:1,...v});
 const extent=opts.len||112,wide=opts.wide??2.6,side=opts.side||1,rev=opts.reverse?-1:1;
 const edits=[0,Math.min(extent*.7,12)].map(n=>({at:rev===1?1-n/extent:n/extent,off:wide,side:side*rev,span:10,smooth:true}));
 const stem=[[120,38+extent],[120,38]];
 if(opts.join)road([[120,156],[120,38+extent]],{name:'Bağlantı'});
 const r=road(rev===1?stem:stem.reverse(),{edgeNodes:opts.apron?[]:edits,dir:opts.twoway?0:rev,name:'Çarşı Yolu'});
 road([[120,38],[10,38]],{name:'Sahil Yolu',dir:opts.cross?0:1});
 road([[120,38],[230,38]],{name:'İstasyon Yolu',dir:opts.cross?0:1});
 if(opts.apron)add('apron',[[119,38],[125,38],[124,51],[119,62]],{kind:'asphalt'});
 if(opts.block)add('apron',[[121.55,40],[124.35,40],[124.35,53],[121.55,53]],{kind:'grass',radius:0});
 for(const [x,y,name,use] of [[115,38+extent-5,'Çarşı','home'],[22,32,'Sahil','work'],[215,32,'İstasyon','work']])add('poi',[[x,y]],{name,use});
 d.simulation={rules:[],driving:opts.normal?'normal':'aggressive',region:{polygon:[],automatic:false,rate:1600,seed:73,transit:true}};
 loadDoc(parseDoc(d));sim.enter();
 return JSON.stringify(doc)
}
