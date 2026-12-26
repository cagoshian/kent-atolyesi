(scenario)=>{const d=newDoc(120,120,scenario);
d.unit="m";d.scale=1;d.snap=false;
const add=(k,p,v={})=>{const o=item(k,p,{...clone(templates[k]),...v});d.items.push(o);return o};
const road=(p,opt={})=>add('road',p,{lw:3.5,dir:1,outline:true,arrows:false,...opt});
const post=(g,at,type,face='ab')=>add('sign',[[0,0]],{stack:[faceData({type})],face,at,side:1,mount:"outside",rid:g.id,w:3});
if(scenario==="near"){
 const a=road([[60,4],[60,115]],{dir:0,f:2,b:2});
 road([[6,55],[60,55]],{dir:0});road([[60,61],[115,61]],{dir:0});
 road([[33,116],[60,65]],{dir:1});
}else if(scenario==="banR"||scenario==="rev"){
 road([[10,50],[110,50]],{dir:0});
 const a=road([[60,110],[60,50]],{dir:0});post(a,.59,"banR",scenario==="rev"?"ba":"ab")
}else if(scenario==="noU"){
 const a=road([[5,80],[63,60]],{f:2});post(a,.64,'noU');road([[63,60],[5,50]],{f:2});road([[63,60],[111,61]],{dir:0});
}else if(scenario==="compact"){
 const a=road([[42,8],[42,114]],{lw:6.2}),b=road([[70,111],[70,8]],{lw:6.2});
 road([[70,77],[65,62],[54,55]],{lw:6.2});road([[54,55],[42,51]],{lw:6.2});road([[54,55],[42,63]],{lw:6.2});
}else if(scenario==="tiny"){
 const a=road([[39,8],[39,114]],{lw:7.8}),b=road([[62,111],[62,8]],{lw:7.8});
 road([[62,69],[58,58],[51,55]],{lw:7.8});road([[51,55],[39,49]],{lw:7.8});road([[51,55],[39,63]],{lw:7.8});
}else{
 const a=road([[42,8],[42,114]],{lw:6.2}),b=road([[70,111],[70,8]],{lw:6.2});
 road([[70,77],[65,62],[42,51]],{lw:6.2});road([[58,58.7],[42,63]],{lw:6.2})
}
loadDoc(d);
return roadLinks.map(({a,b,s,t})=>[a.o.id,b.o.id,round(s),round(t)])}
