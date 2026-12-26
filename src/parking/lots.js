// The packing grid is in metres in a coordinate system tied to the entrance.
// Each rectangle must fit completely, including a concave cut through its side.
function lotFits(poly){
 const edges=poly.map((p,i)=>[p,poly[(i+1)%poly.length]]);
 return function(x,y,w,h){
  const l=x-w*.5+.0001,r=x+w*.5-.0001,t=y-h*.5+.0001,b=y+h*.5-.0001;
  if(!inside([x,y],poly))return false;
  for(const [[a,c],[d,e]] of edges){
   if(Math.max(a,d)<=l||Math.min(a,d)>=r||Math.max(c,e)<=t||Math.min(c,e)>=b)continue;
   if(a===d||c===e)return false;
   if(Math.max(0,Math.min((l-a)/(d-a),(r-a)/(d-a)),Math.min((t-c)/(e-c),(b-c)/(e-c)))<
      Math.min(1,Math.max((l-a)/(d-a),(r-a)/(d-a)),Math.max((t-c)/(e-c),(b-c)/(e-c))))return false
  }
  return true
 }
}
function packLot(o,px,c,selected){
 const supplied=selected.some(a=>a.g&&!a.overlap),forced=Array.isArray(o.gates);
 const P=o.p,sign=Math.sign(P.reduce((a,p,i)=>a+cross2(p,P[(i+1)%P.length]),0));
 const empty={slots:[],boundary:P,px,area:area(P)*px*px,tracks:[],lines:[]};
 if(!sign||empty.area<22)return empty;
 if(empty.area>180000||P.length>600)return {...empty,large:true};
 const edges=P.map((p,i)=>({p,i,q:P[(i+1)%P.length],len:dist(p,P[(i+1)%P.length])*px}))
  .filter(t=>t.len>=4.4&&(supplied?selected.some(v=>v.i===t.i):forced||!o.gate||o.gate>P.length||t.i+1===o.gate)).sort((a,b)=>b.len-a.len).slice(0,16);
 let best=null;
 for(const {p,i,q,len} of edges){
  const u=unit(delta(q,p)),n=[-u[1]*sign,u[0]*sign],poly=P.map(a=>[dot(delta(a,p),u)*px,dot(delta(a,p),n)*px]);
  const fits=lotFits(poly),D=Math.max(...poly.map(a=>a[1]));
  const w=2.5,h=5,b=5.6,step=h*2+b;
  if(D<2.5)continue;
  const to=(x,y)=>along(along(p,u,x/px),n,y/px);
  const candidates=supplied?selected.filter(r=>r.i===i&&r.g&&!r.overlap).map(r=>r.at*len):[len/2,2.85,len-2.85,7.85,len-7.85,len*.3,len*.7].filter(x=>x>2.18&&x<len-2.18);
  for(const x of new Set(candidates.map(x=>round(x,4)))){
   if(!fits(x,1.2,4.3,2.4))continue;
   const gate=to(x,0),door=supplied?selected.find(t=>t.i===i&&t.g&&!t.overlap&&Math.abs(t.at*len-x)<.001):forced?null:closestSideGate(c,i,x);
   if(best?.door&&!door)continue;
   const start=door?door.edge:gate;
   function test(across,y0,crossLane){
    let slots=[],lines=[],tracks=[];
    function row(x1,y1,dir,horizontal,via){
     const point=(a,v)=>horizontal?[x1+dir*a,y1+v]:[x1+v,y1+dir*a];
     const box=(a,v,width,height)=>fits(...point(a,v),horizontal?width:height,horizontal?height:width);
     let end=0;
     for(let j=0;j<5000&&slots.length<5000;j++){
      const t=(j+.5)*w;
      if(!box(t,0,w,b))break;
      end=t+w/2;
      for(const side of [-1,1]){
       const off=(b+h)/2*side;
       if(slots.length>=5000||!box(t,off,w,h))continue;
       const mouth=to(...point(t,0)),c=to(...point(t,off)),theta=ang(mouth,c);
       const border=[[t-w/2,b/2*side],[t-w/2,(b/2+h)*side],[t+w/2,(b/2+h)*side],[t+w/2,b/2*side]].map(([a,v])=>to(...point(a,v)));
       slots.push({p:c,angle:theta,via:[...via,mouth],border})
      }
     }
     if(end>0){
      const finish=to(...point(end,0)),route=[gate,...via,to(x1,y1),finish];
      lines.push([to(x1,y1),finish]);
      for(let k=1;k<route.length;k++)if(dist(route[k-1],route[k])*px>.0001)tracks.push([route[k-1],route[k]])
     }
    }
    if(across){
     if(crossLane&&!fits(x,b/2,b,b))return;
     row(x,y0,1,false,[]);
     if(crossLane)for(const dir of [-1,1]){
      for(let j=1;j<=360&&slots.length<5000;j++){
       const X=x+dir*step*j;
       if(!fits(X-dir*step/2,b/2,step+b,b))break;
       const a=to(x,b/2),e=to(X,b/2);
       row(X,b,1,false,[a,e]);lines.push([a,e])
      }
     }
    }else for(let y=y0;y+b/2<=D+.001&&slots.length<5000;y+=step){
     if(!fits(x,(y+b/2)/2,4.4,y+b/2))break;
     const at=to(x,y);
     for(const dir of [-1,1])row(x+dir*2.2,y,dir,true,[at]);
     lines.push([gate,at])
    }
    const score=slots.length-((door?.score||0)*.18)-Math.abs(x-len/2)/len*.35;
    if(slots.length&&(!best||door&&!best.door||score>best.score))best={...empty,i,gate,door,start,n,slots,lines,tracks,score,across,large:slots.length>=5000}
   }
   if(o.layout!=='along'){test(true,0,false);if(len>20)test(true,b,true)}
   if(o.layout!=='across'){test(false,b/2,false);test(false,b/2+h,false)}
  }
 }
 return best||empty
}
function buildLot(o,px,obstacles){
 const c=lotContext(o,px,obstacles),preferred=findLotGates(c);
 let t=packLot(o,px,c,preferred);
 if(!t.slots.length&&preferred.length){
  // A gate by a skew corner might not be a good origin for the grid.
  // In that case build the rows first and open a passage to their aisle.
  t=packLot({...o,gates:[],gate:0},px,c,[])
 }
 t.doors=preferred.length?preferred:(t.door?[t.door]:[]);
 t.doors.forEach((r,i)=>r.number=i+1);
 linkAisles(t,t.doors);
 return t
}
// Retain computed rows while unrelated properties, labels or signs change.
// A cache entry never owns a reference to a previous road graph.
const packCache=new WeakMap();
function prepareLots(){
 const lots=doc.items.filter(o=>o.k==='lot');if(!lots.length)return;
 const px=mapScale(),obstacles=gateObstacles();
 const stamp=JSON.stringify([px,roads.map(g=>g.o),doc.tapers,doc.items.filter(o=>o.k==='sign'),obstacles.map(o=>[o.id,o.k,o.p,o.w,o.level])]);
 for(const o of lots){
  let cached=packCache.get(o);
  const config=JSON.stringify([o.gate,o.layout,o.gates]);
  if(!cached||cached.stamp!==stamp||cached.config!==config){
   const {doors,door,...shape}=buildLot(o,px,obstacles);
   const list=doors.map(r=>({...r,g:r.g?.o.id}));
   cached={stamp,config,shape,doors:list,primary:doors.indexOf(door)};
   packCache.set(o,cached)
  }
  const doors=cached.doors.map(r=>({...r,g:geoms.get(r.g)}));
  const lot=geoms.get(o.id).lot={...cached.shape,doors,door:doors[cached.primary]};
  if(lot.slots.length)for(const r of doors)if(r.g&&r.use!=='off')(r.g.driveways??=[]).push(r)
 }
}
function lotArt(o,t){
 if(!t)return '';
 const px=t.px,r=t.doors.find(q=>q.g&&q.use!=='off');
 let h=fill(o.p,'#617483','stroke="#f5f3e8" stroke-width="'+.26/px+'" stroke-linejoin="round"');
 if(!t.gate)return h;
 h+=path(t.slots.map(a=>dpath(a.border)).join(''),'#ecf5f3',.115/px);
 const q=t.gate,n=t.n,p=along(q,n,3.3/px);
 h+=local(p,0,1/px,'<rect x="-1.25" y="-1.25" width="2.5" height="2.5" fill="'+(r?'#14659a':'#b6661e')+'" rx=".45" stroke="white" stroke-width=".13"/><path d="M-.39.78V-.7H.1a.48.45 0 010 .9h-.49" stroke="white" stroke-width=".34" fill="none"/>');
 if(o.name&&doc.labels)h+=textAt(along(q,n,5.65/px),o.name,'#23475d',1.65/px);
 return h
}
function gatePath(r,px){
 if(!r.g||r.overlap)return '';
 const n=r.n,dir=r.terminal?endDir(r.g,r.end):unit(frame(r.g,r.s).n).map(v=>v*r.side);
 const edge=along(r.edge,dir,-.42/px),mouth=along(r.gate,n,.25/px);
 const both=r.use==='both',near=r.terminal?Math.min(width(r.g.o),6.4/px):((both?5.4:3.75)/px);
 const w=gateWidth(r,px)/px;
 const side=(p,v,s)=>along(p,[-v[1],v[0]],s);
 const a=side(edge,dir,-near*.5),b=side(edge,dir,near*.5),c=side(mouth,n,w*.5),d=side(mouth,n,-w*.5);
 let h=fill([a,b,c,d],'#617483')+line([a,d],'#f8fbf6',.18/px)+line([b,c],'#f8fbf6',.18/px);
 if(r.use==='off')return h+line([d,c],'#ffffff',.49/px)+line([d,c],'#c74330',.42/px,'stroke-dasharray="'+.59/px+' '+.46/px+'"');
 const u=r.gap>2?unit(delta(r.gate,r.edge)):n;
 const mid=r.gap>2?mix(r.edge,r.gate,1-Math.min(.5,2.6/r.gap)):along(r.gate,n,.57/px);
 const glyph='<path fill="#fff" d="M-1.03-.15H.13V-.51L1.1 0 .13.51V.15H-1.03Z"/>';
 if(both&&r.gap>3)h+=line([edge,mouth],'#d5dbdc',.10/px,'stroke-dasharray="'+1.4/px+' '+1.05/px+'"');
 for(const s of [1,-1])if(both||r.use===(s>0?'in':'out')){
  h+=local(side(mid,u,both?s*.93/px:0),ang([0,0],u)+(s<0?180:0),1/px,glyph)
 }
 return h
}
function lotMouth(o){
 const t=geoms.get(o.id)?.lot;
 return t?.slots.length?t.doors.map(r=>gatePath(r,t.px)).join(''):''
}

// Every legal centre is retained. Occupancy is a starting state, never capacity.
function seedSpaces(slots,pct,seed){
 const n=slots.length;
 if(!n)return;
 let step=1;
 const gcd=(a,b)=>b?gcd(b,a%b):a;
 for(let i=Math.max(1,Math.round(.618*n));i>1;i--)if(gcd(n,i)===1){step=i;break}
 const used=Math.round(n*pct/100);
 for(let i=0;i<n;i++)slots[(i*step+seed)%n].initial=i<used
}
function baySpaces(g,t,px){
 if(t.kind!=='parking'||t.w*px<1.82)return [];
 const sp=baySpan(g,t),n=bayCount(sp,t),pitch=(sp.exit-sp.full)/n;
 const list=[],d=g.o.dir||t.side;
 const stride=Math.max(1,Math.ceil(4.95/(pitch*px)));
 if(stride>n)return [];
 for(let i=0;i+stride<=n;i+=stride){
  const s=sp.full+(i+stride*.5)*pitch;
  if(parkingBan(g,t.side,s)||dot(unit(frame(g,s-2/px).n),unit(frame(g,s+2/px).n))<.91)continue;
  const p=bayPoint(g,t,s);
  if(doc.items.some(o=>o.k==='cross'&&dist(p,o.p[0])<=o.w/2+2.5/px||['busStop','bump'].includes(o.k)&&o.rid===g.o.id&&Math.abs(o.at*g.L-s)*px<4))continue;
  list.push({s,side:t.side,p,angle:ang(bayPoint(g,t,s-1/px),bayPoint(g,t,s+1/px))+(d<0?180:0)})
 }
 seedSpaces(list,t.occupancy??30,g.o.id);
 return list
}
