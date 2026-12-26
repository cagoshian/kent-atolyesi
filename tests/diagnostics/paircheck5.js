({mode,back=false,changes=2})=>{
 const d=newDoc(4400,440,'Test');d.unit='m';d.scale=1;
 const add=(k,p,v={})=>{const o=item(k,p,{...clone(templates[k]),...v});d.items.push(o);return o};
 const r=add('road',[[0,240],[4400,240]],{s:false,lw:3.5,dir:0});
 add('poi',[[130,226]],{name:'A',use:'home'});add('poi',[[4270,236]],{name:'B',use:'work'});
 const busstop=(x,name)=>add('busStop',[[x,240]],{name,at:x/4400,side:1,rid:r.id});
 const st=[busstop(130,'A'),busstop(2200,'X'),busstop(4270,'B')];
 for(const i of [0,1]){
  const x0=st[i].at*4400,x1=st[i+1].at*4400;
  const kind=mode[i];
  if(kind==='b'){
   const via=[st[i].id,st[i+1].id];if(back&&i>0)via.reverse();
   add('bus',[[x0,240],[x1,240]],{via,headway:2,code:'B'+i,capacity:2})
  }else{
   const m=add('metro',[[x0,210],[x1,210]],{headway:2,code:'M'+i,s:false,capacity:2});
   for(const at of [0,1])add('stop',[[at?x1:x0,210]],{track:m.id,at,name:st[i+at].name})
  }
 }
 d.simulation={rules:[],region:{transferWalk:80,changes,seed:42,rate:2800,automatic:false}};
 loadDoc(parseDoc(d));sim.enter();
 const D=sim.newDistrict([],sim.regionSettings(doc.simulation.region)),svc=D.net.service;
 const od=D.net.origins.map(o=>svc.options(o,o.options[0]).choices.map(q=>q.legs.map(l=>l.line.o.code).join('>')));
 for(let t=0;t<1300;t++)sim.tickRegion(D);
 const p=D.riders,rs=[...p.lines.values()];
 const v=rs.every(r=>r.n===r.stops.reduce((a,b)=>a+b.on,0)&&r.n===r.stops.reduce((a,b)=>a+b.off,0)&&r.peak>0&&r.peak<=r.n);
 return {od,n:p.changed,m:p.transfers,r:p.bus+p.metro,v,peak:rs.map(r=>r.peak),err:D.failed}
}
