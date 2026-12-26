// Approach controls are relative to the driver's direction, including reverse carriageways.
function laneSigns(l){
 const h=localSigns(l.arm);
 if(!h.split)return h;
 const n=count(l.g,l.d),side=l.i===-1?-1:l.i===-2?1:Math.sign(l.i-(n-1)/2);
 const rule=side?h.sides.get(side):[...h.sides.values()].includes('stop')?'stop':'yield';
 return {...h,rule,all:h.all.filter(t=>!['yield','giveWay','stop'].includes(t)||(rule==='stop'?t==='stop':t!=='stop'))}
}
function approachLabel(source,auto=false){
 if(!source.sign.split||!auto&&source.e.control!=='auto')return controls[source.control];
 return source.lanes.map(({l})=>(l.pocket?(l.i===-1?'Sol cep':'Sağ cep'):'Ş'+(l.i+1))+' '+controls[laneSigns(l).rule]).join(' · ')
}
const arrowTurns={straight:['through'],left:['left'],right:['right'],bothR:['through','right'],bothL:['through','left'],sides:['left','right'],all:['left','through','right'],uturn:['uturn']};
function laneInstruction(l){
 if(Object.hasOwn(l,'instruction'))return l.instruction;
 l.instruction=null;
 if(continuousJoint(l.arm.j)||l.arm.j.arms.length===2&&l.arm.j.type==='seam')return null;
 let a=l.arm;
 const seen=new Set();
 while(a&&!seen.has(a)){
  seen.add(a);
  const g=a.g,d=-a.step,o=g.o;
  let type;
  if(o.k==='road'&&o.arrows){
   if(o.arrowMode==='manual'){
    const stamps=stampList(g).filter(q=>q.pocket===(l.pocket||null)&&q.stamp.flow===d&&(l.pocket||q.stamp.lane===l.i)
     &&(a.s-q.s)*d>=-.001&&(a.s-q.s)*d<=a.free+.001);
    type=stamps.sort((x,y)=>(y.s-x.s)*d)[0]?.stamp.type
   }else if(!l.pocket)type=(d>0?o.arrowsF:o.arrowsB)?.[l.i];
   if(arrowTurns[type])return l.instruction={type,options:arrowTurns[type]};
   if(type==='none')break
  }
  if(l.pocket||!continuousJoint(a.near?.j))break;
  const next=a.near.j.arms.find(t=>t!==a.near&&count(t.g,-t.step)===count(g,d));
  if(!next)break;
  a=next
 }
 return null
}
function directedTurn(x){
 if(x.turn==='merge')return 'through';
 if(x.turn!=='fork')return x.turn;
 const a=x.a,b=x.b,dir=cross2(a.v,b.v);
 if(Math.abs(dir)>.14)return dir>0?'right':'left';
 const side=cross2(a.v,delta(b.p,a.p));
 return Math.abs(side)<x.j.lw*.35?'through':side>0?'right':'left'
}
function arrowTarget(x,turn){
 const {a,b}=x;
 if(turn==='uturn'||a.pocket||x.j.fork)return false;
 return b.i===(turn==='left'?0:turn==='right'?count(b.g,b.d)-1:Math.min(a.i,count(b.g,b.d)-1))
}
// Once a conflicting approach has required a stop, do not undo that decision
// when the other driver leaves. First complete a stop, then request a gap.
function mayRoll(f,c,g){
 if(!f.fast||c.fullStop||g&&g.last!==c.idx||laneSigns(g?g.e.move.a:c.r.a).rule!=='stop')return false;
 const r=c.r,line=g?g.line:r.line;
 if(line-c.s>requestRange(c,'stop')+6)return false;
 let busy=false;
 for(const t of f.cars){
  if(c===t)continue;
  if(!g){
   if(t.r.a.arm===r.a.arm)continue;
   const zone=r.conflicts.get(t.r);
   if(!zone&&f.j.ring||t.s>(zone?.until??t.r.leave+2.5))continue;
   if(t.permit||t.r.line-t.s<Math.max(11,t.v*3.7)){busy=true;break}
  }else{
   for(let k=Math.max(0,t.idx-1);k<Math.min(t.r.gates.length,t.idx+3);k++){
    const h=t.r.gates[k];
    if(h.e.move.j!==g.e.move.j||h.e.move.a.arm===g.e.move.a.arm||g.e.move.j.ring&&!g.e.hit.has(h.e))continue;
    if(t.s<h.leave+h.e.release&&h.line-t.s<Math.max(11,t.v*3.7)){busy=true;break}
   }
   if(busy)break
  }
 }
 if(busy)c.fullStop=true;
 return !busy
}

// A destination sign applies to the next junction seen after actually passing
// its roadside position. A route that starts downstream cannot earn a bonus.
function guideMatch(route,target){
 if(!target?.key)return 0;
 let seen=new Set(),matches=0;
 for(const e of route){
  if(e.road?.guides?.length){
   const g=e.road;
   const s0=transitionProject(g,e.way.pts[0]).s,s1=transitionProject(g,last(e.way.pts)).s;
   for(const o of g.guides)if(facesFlow(g,o,e.d)&&(o.at*g.L-s0)*e.d>=-.01&&(s1-o.at*g.L)*e.d>=-.01)seen.add(o)
  }
  const x=e.move;
  if(!x||x.j.passThrough||continuousJoint(x.j))continue;
  // The last few metres of the approach are part of the turn curve.
  for(const o of x.a.g.guides||[]){
   const gap=(x.a.arm.s-o.at*x.a.g.L)*x.a.d;
   if(gap>=-.01&&gap<=x.a.arm.reach+.01&&facesFlow(x.a.g,o,x.a.d))seen.add(o)
  }
  const turn=directedTurn(x);
  const mapping={l:'left',ul:'left',dl:'left',r:'right',ur:'right',dr:'right',u:'through',d:'uturn'};
  for(const o of seen)if(o.rows.some(t=>t.dest===target.key&&mapping[t.arrow]===turn)){matches++;break}
  seen.clear()
 }
 return matches
}
