({ban,fast=false,seed=42,rate=960,one=false,lanes=1,reverse=false,midOnly=false,walk=false,flat=false})=>{
 const d=newDoc(350,240);d.unit='m';d.scale=1;
 const add=(k,p,v={})=>{const o=item(k,p,{...clone(templates[k]),...v});d.items.push(o);return o};
 const road=(name,p,v={})=>add('road',p,{lw:3.5,name,...v});
 const a=road('Ana cadde',[[2,120],[348,120]],{dir:one?1:0,f:lanes});
 if(!flat){
  road('Batı yolu',[[92,15],[92,222]]);
  road('Doğu yolu',[[254,15],[254,222]]);
  if(!midOnly)for(const [y,name] of [[65,'Kuzey'],[175,'Güney']])road(name,[[55,y],[289,y]],{dir:reverse?-1:one?1:0,f:lanes});
 }
 if(ban)add('sign',[[0,0]],{rid:a.id,at:.19,side:1,face:'ab',stack:[faceData({type:ban})]});
 if(walk){add('cross',[[130,120]],{w:9,depth:3,align:false});add('bump',[[0,0]],{rid:a.id,at:.735,model:'rubber',depth:1})}
 add('poi',[[16,130]],{name:'Batı meydanı'});add('poi',[[330,130]],{name:'Stadyum'});
 d.simulation={driving:fast?'aggressive':'normal',rules:[],stud:0,hatch:false,region:sim.regionSettings({rate,seed,polygon:[[100,42],[226,42],[226,190],[100,190]]})};
 loadDoc(d);sim.enter();
 return sim.nodes.map(j=>[j.type,j.moves.filter(sim.allowed).length])
}
