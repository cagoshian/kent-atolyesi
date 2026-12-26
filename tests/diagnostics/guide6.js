(opts={})=>{
 if(inSim)sim.exit();
 const d=newDoc(360,220,'Yönlendirme ve otobüs güzergâhı');d.unit='m';d.scale=1;
 const add=(k,p,v={})=>{const o=item(k,p,{...clone(templates[k]),...v});d.items.push(o);return o};
 const road=(p,name,v={})=>add('road',p,{lw:3.5,dir:1,s:false,name,...v});
 const a=road([[9,95],[95,95]],'Yaklaşım'),b=road([[95,95],[260,95]],'Ana yol'),c=road([[260,95],[350,95]],'Çıkış'),
  e=road([[95,95],[95,140]],'Güney 1'),f=road([[95,140],[260,140]],'Güney 2'),h=road([[260,140],[260,95]],'Güney 3');
 if(opts.ban)a.arrowsF=['straight'];
 const source=add('poi',[[28,103]],{name:'İstasyon',use:'neighborhood'}),target=add('poi',[[325,103]],{name:'Kurtuluş',use:'suburb'});
 const guide=add('guide',[[40,81]],{rid:a.id,at:.69,side:1,face:opts.reverse?'ba':'ab',mount:'outside',w:12,rows:[{text:'Kurtuluş',color:'blue',arrow:opts.turn||'r',dest:opts.off?'':'point'+target.id}]});
 const dep=add('busStop',[[35,95]],{name:'Başlangıç',rid:a.id,side:1,at:.35,w:3.6});
 const arr=add('busStop',[[302,95]],{name:'Varış',rid:c.id,side:1,at:.55,w:3.6});
 if(opts.bus)add('bus',[[35,95],[302,95]],{code:'B2',name:'Güney',via:[dep.id,arr.id],order:[dep.id,...(opts.direct?[]:opts.only?[f]:[e,f,h]).map(o=>({rid:o.id,at:.5})),arr.id],strict:opts.strict,headway:2,tone:'#ba4d16'});
 d.simulation={rules:[],driving:'normal',region:{automatic:false,transit:false,rate:1100,seed:42}};
 loadDoc(parseDoc(d));if(!opts.edit)sim.enter();return {doc:JSON.stringify(doc),ed:[...lineRoutes.values()].map(r=>r.error||r.path.map(x=>[...x])),ids:[a.id,b.id,c.id,e.id,f.id,h.id,source.id,target.id,guide.id,dep.id,arr.id]}
}
