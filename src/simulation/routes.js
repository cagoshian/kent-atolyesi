// Shortest paths on the directed lane graph, in either direction. Reverse
// search follows incoming edges only, so it cannot invent a reverse turn.
function laneTree(routing,place,reverse=false){
 const trees=routing.trees,key=2*place.id+Number(reverse);
 if(trees.has(key)){
  const t=trees.get(key);
  trees.delete(key);trees.set(key,t);return t
 }
 const best=new Float64Array(routing.size).fill(Infinity),prev=[];
 const {heap,push,pop}=lanePriorityQueue();
 for(const v of place.entries){
  const fee=place.front&&v!==place.front?(reverse?5:1.8):0;
  best[v.id]=fee;push(v,fee)
 }
 while(heap.length){
  const [v,cost]=pop();
  if(cost>best[v.id])continue;
  for(const e of (reverse?v.incoming:v.out)){
   const u=reverse?e.a:e.b,next=cost+e.cost;
   if(next>=best[u.id])continue;
   best[u.id]=next;prev[u.id]=e;push(u,next)
  }
 }
 const tree={best,prev};
 if(trees.size>=24)trees.delete(trees.keys().next().value);
 trees.set(key,tree);return tree
}

// Generate alternatives only when a trip is requested or previewed. Join
// shortest prefixes and suffixes through a different allowed arm movement.
// The same street reached via a different lane is not another itinerary.
function routeChoices(net,origin,base,dest=base.target){
 if(base.alternatives)return [base,...base.alternatives];
 const {routing}=net,more=base.alternatives=[];
 if(!routing.turns.length)return [base];
 const f=laneTree(routing,origin),r=laneTree(routing,base.target,true);
 const used=new Set(base.route.map(e=>e.via).filter(Boolean));
 const candidates=[],limit=Math.min(base.cost*2.5+9,base.cost+100);
 for(const e of routing.turns){
  if(used.has(e.via))continue;
  const cost=f.best[e.a.id]+e.cost+r.best[e.b.id];
  if(cost<=limit)candidates.push({e,cost})
 }
 candidates.sort((a,b)=>a.cost-b.cost);
 const seen=new Set();
 const signed=!!net.guideTargets?.has(dest.key);
 for(const {e,cost} of candidates){
  const route=[];
  for(let u=e.a;f.prev[u.id];u=f.prev[u.id].a)route.push(f.prev[u.id]);
  route.reverse();route.push(e);
  for(let u=e.b;r.prev[u.id];u=r.prev[u.id].b)route.push(r.prev[u.id]);
  const visited=new Set([route[0].a]),turns=new Set(),keys=[];
  let bad=false,L=0,gates=0;
  for(const q of route){
   // Exclude circuits and paths that drive past the destination first.
   if(visited.has(q.b)||origin.entries.includes(q.b)||base.target.entries.includes(q.a)){bad=true;break}
   visited.add(q.b);L+=q.L;
   if(q.move){
    const x=q.move;
    if(turns.has(x.j)||x.a.arm===x.b.arm&&!used.has(q.via)){bad=true;break}
    turns.add(x.j);keys.push(q.via);
    if(needsPermit(q))gates++
   }
  }
  if(bad||L<7||L>base.L*2.7+40)continue;
  const key=keys.join('|');
  if(seen.has(key))continue;
  seen.add(key);
  more.push({target:base.target,route,cost,L,gates});
  if(more.length===(signed?18:2))break
 }
 if(signed&&more.length>2){
  const helped=more.find(t=>guideMatch(t.route,dest));
  more.splice(2);
  if(helped&&!more.includes(helped))more[1]=helped
 }
 const choices=[base,...more];
 choices.forEach((t,i)=>{t.routeNo=i+1;t.routeCount=choices.length});
 return choices
}

// Choose once at departure, before joining the spawning queue. Keep trip
// generation on a separate random stream for repeatable traffic demand.
function chooseRoute(d,origin,base,dest=base.target){
 const choices=routeChoices(d.net,origin,base,dest);
 if(choices.length===1)return base;
 return weighted(routeWeights(d.net,choices,base,dest,d.cars,d.flow),d.routeRandom).choice
}
// Share the same calculation with the preview, without advancing the trip
// random stream or treating past journey counts as future probabilities.
function routeWeights(net,choices,base,dest,cars,flow=null){
 const delay=new Map();
 for(const c of cars)if(c.still>=8){
  const e=roadSection(c.r,c.s).e;
  delay.set(e,(delay.get(e)||0)+1.7)
 }
 const items=choices.map(choice=>{
  let wait=0;
  for(const e of choice.route)wait+=delay.get(e)||0;
  let pressure=0;
  if(flow)for(const e of choice.route)if(e.move)pressure+=flow.delay.get(e.a)||0;
  const penalty=(choice.cost-base.cost+Math.min(wait,35)+Math.min(pressure,125))/Math.max(12,base.cost);
  const matches=net.guideTargets?.has(dest.key)?guideMatch(choice.route,dest):0;
  const raw=(choice===base?1:.78)*Math.exp(-2.1*penalty);
  const weight=raw*(matches?Math.min(3.5,2.5+.4*(matches-1)):1);
  return {choice,weight,raw,matches}
 });
 return items
}
function directionPreview(d,options,v){
 if(!d.net.guideTargets.has(v.target.key))return '';
 const rows=routeWeights(d.net,options,options[0],v.target,[]);
 const row=rows.find(x=>x.choice===v);
 if(!row||!rows.some(x=>x.matches))return '';
 const ratio=k=>'%'+(100*row[k]/rows.reduce((s,x)=>s+x[k],0)).toLocaleString('tr-TR',{maximumFractionDigits:1});
 const status=row.matches?'Tabelayla uyumlu':'Alternatif yön';
 return metric('Yönlendirme',status)+(options.length>1?
    metric('Tabela etkisi kapalı',ratio('raw'))+metric('Tabela etkisi açık',ratio('weight'))+
    tip('Aynı rotalar için boş yoldaki tahmini seçim payı. Trafik ve park yeri seçimi sonucu değiştirebilir.'):'')
}
