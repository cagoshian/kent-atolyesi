() => {
 const d=newDoc(360,244,'Kepirtepe · Park denemesi');d.unit='m';d.scale=1;d.snap=true;
 let n=1;
 function put(k,p,attr){const a={...clone(templates[k]),...attr,k,p,id:n++};d.items.push(a);return a}
 function rect(x,y,X,Y){return [[x,y],[X,y],[X,Y],[x,Y]]}
 function road(p,name,attr){return put('road',p,{lw:3.6,outline:true,arrows:false,name,walk:1.6,...attr})}
 function bay(side,len,at){return {kind:'parking',side,len,at,w:2.65,taper:3.6,count:0,paint:true}}
 function house(x,y,w,h,name,use='home',weight=4){
  put('building',rect(x,y,x+w,y+h),{name,weight,use,tone:use==='home'?'#dbb99a':use==='shop'?'#a7c5d1':'#aec3b7'})
 }
 put('grass',rect(0,0,360,244),{fill:'custom',tone:'#d5e6cd',alpha:98});
 put('grass',rect(44,48,316,196),{fill:'paving',alpha:58});
 put('grass',rect(197,59,305,105),{fill:'park',alpha:70});
 put('grass',rect(56,136,160,186),{fill:'grass',alpha:50});
 road([[40,43],[180,43],[320,43]],'Çınar Caddesi',{lw:3.85,curbPark:'right',parkPct:35});
 road([[40,201],[180,201],[320,201]],'İstasyon Caddesi',{pockets:[bay(1,45,.21),bay(-1,53,.74)]});
 road([[40,43],[40,120],[40,201]],'Bahçe Sokak');
 road([[180,43],[180,120],[180,201]],'Okul Sokak');
 road([[320,43],[320,120],[320,201]],'Sahil Sokak');
 road([[40,120],[180,120],[320,120]],'Cumhuriyet Caddesi',{lw:3.7,pockets:[bay(-1,41,.77)]});
 put('lot',[[66,111],[119,111],[119,82],[109,72],[66,72]],{name:'Çarşı',occupancy:34,gate:1});
 put('lot',rect(206,133,245,157),{name:'Kent',occupancy:22,gate:1});
 for(let i=0;i<4;i++)house(56+i*71,12,42,18,'Konut '+(i+1),'home',6);
 house(132,67,32,37,'Pasaj','shop',12);
 house(248,69,36,23,'Kütüphane','public',5);
 house(77,145,53,33,'Okul','school',6);
 house(262,137,34,40,'Ofis','work',9);
 house(82,218,33,17,'Fırın','shop',6);
 house(211,214,45,22,'Konut 5');
 put('poi',[[133,97]],{name:'Market',use:'shop',weight:7,w:4});
 put('poi',[[247,97]],{name:'Koru',weight:5,w:5,use:'leisure'});
 d.simulation={rules:[],stud:0,region:sim.regionSettings({rate:650,automatic:false,seed:84}),driving:'normal'};
 loadDoc(parseDoc(d));bakeNetwork();redraw();return JSON.stringify(doc)
}
