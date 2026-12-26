(cfg={})=>{
 const d=newDoc(4300,1350,'Sahil • Merkez • Kampüs');d.unit='m';d.scale=1;
 const add=(k,p,v={})=>{const o=item(k,p,{...clone(templates[k]),...v});d.items.push(o);return o};
 const road=add('road',[[45,700],[4255,700]],{s:false,lw:3.5,dir:0,name:'Sahil Bulvarı'});
 for(const [x,name,use] of [[150,'Sahil Evleri','home'],[1090,'Kıyı Meydanı','shop'],[2100,'Çarşı','shop'],[3190,'Gar','work'],[4150,'Üniversite','work']]){
  add('poi',[[x,765]],{name,use})
 }
 function bus(x,code,names,tone){
  const via=x.map((pos,i)=>add('busStop',[[pos,700]],{rid:road.id,at:(pos-45)/4210,side:1,name:names[i]}).id);
  const name=names[0]+' – '+names[2];
  add('bus',[[x[0],700],[x[2],700]],{headway:5,code,name,via:[...via,via[0]],tone,capacity:40})
 }
 bus([135,580,1050],'12A',['Sahil','Park','Kıyı Meydanı'],'#1675c8');
 bus([3250,3780,4180],'8K',['Gar','Kütüphane','Kampüs'],'#187856');
 const m=add('metro',[[1020,550],[3280,550]],{s:false,code:'M1',name:'Meydan – Gar',headway:4,capacity:260,tone:'#c63768'});
 [0,.25,.5,.75,1].forEach((at,i)=>add('stop',[[1020+at*2260,550]],{track:m.id,at,name:['Meydan','Belediye','Çarşı','Müze','Gar Meydanı'][i]}));
 d.simulation={rules:[],region:{polygon:[],automatic:false,rate:2000,seed:73,transit:true,changes:2,transferWalk:220,...cfg}};
 loadDoc(parseDoc(d));sim.enter();return JSON.stringify(doc)
}
