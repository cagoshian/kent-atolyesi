(options={})=>{
 const {shared=1,reverse=0,rotation=0,divided=0,kerb=0,traffic='split',mask=0,insert=[0,1,2],scale=.15,angle=null,circle=true,manual=false,paint=true,curved=false,lanesA=1,lanesB=1,joint=[153,115],keyPoints=false,short=false,deltaY=0,skew=0,wide=0,touch=0,odd=0,background=true}=options;
 const d=newDoc(270*scale,350*scale,'Ayrım denemesi');
 d.W=Math.ceil(d.W);d.H=Math.ceil(d.H);
 const a=rotation*Math.PI/180,vec=p=>[(p[0]*Math.cos(a)-p[1]*Math.sin(a)),(p[1]*Math.cos(a)+p[0]*Math.sin(a))];
 const shift=rotation?[d.W*.5,d.H*.5]:joint.map(t=>t*scale);
 const pt=p=>along(shift,vec(delta(p,joint)),scale);
 const add=(k,p,attr={})=>item(k,p,{...clone(templates[k]),...attr});
 const mid=joint,signA=1,signB=traffic==='twoway'?-1:1;
 const bases=angle===null?[[195,-42],[75,275],[173,273]]:[[mid[0],-32],...[1,-1].map(k=>along(mid,[-k*Math.sin(angle*Math.PI/180),Math.cos(angle*Math.PI/180)],short?78:160))];
 const ax=normal(unit(delta(mid,bases[0])));
 const sep=(divided?12:0);
 const lane=30;
 const root=(k)=>along(along(mid,ax,((k===1?1:-1)*(lane*(k===1?lanesB:lanesA)+sep)*.5)*(1-shared)),normal(ax),deltaY);
 const opts={k:'road',lw:lane*scale,s:true,level:0,walk:kerb*5*scale,bike:kerb*4*scale,arrows:true,arrowMode:manual?'manual':'auto',line:paint};
 const main={...opts,dir:traffic==='twoway'||traffic==='dual'?0:1,f:traffic==='twoway'||traffic==='dual'?lanesA:lanesA+lanesB,b:lanesB,median:divided?'grass':'none',mw:sep*scale};
 const roadsIn=[0,1,2].map(i=>{
   const style=i?{...opts,lw:(lane+wide*(i===1?1:-1))*scale,dir:i===1?signA:signB,f:i===1?lanesA:lanesB,b:i===1?lanesA:lanesB}:main;
   if(i===1)style.level=skew;
   let points=i===0?[bases[0],mid]:[root(i),bases[i]];
   if(curved)points.splice(1,0,along(mix(...points,.56),[1,0],i===0?14:i===1?-9:9));
   if(touch&&i===1)points[0]=mid;
   if(odd&&i===2)points[0]=root(1);
   if(reverse){style.dir*=-1;if(style.dir)[style.f,style.b]=[style.b,style.f]}
   if(mask&(1<<i)){points.reverse();[style.f,style.b]=[style.b,style.f];style.dir*=-1}
   return add('road',points.map(pt),style)
 });
 if(background)d.items.push(add('grass',[[0,0],[d.W,0],[d.W,d.H],[0,d.H]],{fill:'custom',tone:'#b3c9b3',alpha:100}));
 for(const i of insert)d.items.push(roadsIn[i]);
 if(circle)d.items.push(add('circle',[pt([134,304])],{w:155*scale,ring:46*scale,kind:'grass'}));
 loadDoc(d);
 return {t:taperSet.map(t=>[t.ea,t.eb,!!t.rec]),links:roadLinks.map(j=>[j.a.o.id,j.ea,j.b.o.id,j.eb]),runs:roads.map(g=>g.runs),v:typeof forks!=='undefined'?forks.length:0}
}
