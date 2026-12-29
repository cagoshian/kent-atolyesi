"""Local metre-space traces, cut at the seven cars' departure aisles.
Expose private simulation functions in this browser page only.
"""
import json
from harness import APP, FIXTURES, browser_session

with browser_session('lot_recovery') as h:
    api = 'makePath,driver,resolveGridlock,parkingAccess,canLeaveSlot,regionalMotion,preventContact,backPlan,'
    html = APP.read_text(encoding='utf8').replace('return {neighbourhoodDemo,','return {'+api+'neighbourhoodDemo,')
    h.p.route('**/replay.html', lambda route: route.fulfill(body=html,content_type='text/html'))
    h.p.goto('http://localhost/replay.html')
    paths = json.loads((FIXTURES/'aisle-paths.json').read_text())
    results = h.E("""data=>{
 const lot={},ports=[0,1,2].map(()=>({lot,door:{terminal:true}}));
 function create(d,id,station){
  const f=data[id],port=ports[id===88?1:id===33||id===59?0:2];
  const way=sim.makePath(f.points),L=way.L,from=f.start;
  const r={way,L,px:1,len:4.25,wid:1.78,reverse:Math.max(0,f.reverse-from),leave:{port},
    sections:[{start:0,end:L,level:0,e:{yieldAt:f.end-from}}],parkOut:f.end-from,parkIn:Infinity,
    effects:[],posted:[],rows:[],gates:[],streets:[],a:{},b:{},limits:[2.4],ds:L+1};
  r.outbound={port,lot,out:true,from:0,to:r.parkOut,line:r.parkOut,gate:f.gate-from,
    blocks:f.blocks.map(([a,b])=>({from:Math.max(0,a-from),to:b-from})),landing:r.reverse+1.25,pairs:new WeakMap()};
  const s=(station??f.stuck)-from,body=sim.bodyAt(r,s);
  return sim.driver(d,{id,r,s,body,section:r.sections[0],v:0,still:0,idx:0,blockedBy:0})
 }
 function trial(entries,restore=false,chain=false){
  const d={clock:0,cfg:{seed:1},fast:true,stats:{cycles:0,stalled:0,backups:0,cleared:0},log:[],
    holds:0,ops:{slots:[]},parking:{spaces:[],flows:new Map()},px:1};
  d.cars=entries.map(e=>create(d,...e));
  if(chain){
    const back=create(d,59,data[59].stuck-4.55);back.id=60;d.cars.push(back)
  }
  const cleared=[],backed=[],seen=new Set();
  for(;d.clock<1100&&d.cars.length;d.clock++){
    sim.resolveGridlock(d);sim.parkingAccess(d);
    for(const c of d.cars){
     c.reason='';c.blockedBy=0;
     sim.regionalMotion(d,c)
    }
    sim.preventContact(d);
    for(const c of d.cars){
     if(c.nextS<c.s&&!seen.has(c.id)){backed.push(c.id);seen.add(c.id)}
     if(c.nextS<c.s-.116)throw Error('reverse step too large');
     c.s=c.nextS;c.body=c.nextBody;c.v=c.nextV;c.still=c.v<1/3.6?c.still+1:0;
     for(const t of d.cars)if(t.id<c.id&&sim.overlaps(t.nextBody,c.body,.06))throw Error('contact')
    }
    d.cars=d.cars.filter(c=>{
     if(c.s<c.r.parkOut+1)return true;
     cleared.push(c.id);return false
    })
  }
  return {cleared,backed,left:d.cars.map(c=>[c.id,c.blockedBy,c.reason,c.s]),restore}
 }
 const q={cars:[],parking:{spaces:[]},cfg:{seed:42},clock:200};
 q.cars.push(create(q,86,21.52));
 const admission=sim.canLeaveSlot(q,create(q,101,0).r,{created:1});
 // A parked car 4.6 m behind the follower leaves no reversing room.
 const follower=create(q,59),front=create(q,33),target=sim.bodyAt(follower.r,follower.s-4.6);
 q.cars=[front,follower];
 q.parking.spaces=[{car:{},slot:{p:target.p,u:[target.u,target.v],port:{g:{o:{level:0}}}}}];
 q.px=1;
 if(sim.backPlan(q,follower,1.2,new Map(),lot))throw Error('reversed into a stall');
 q.parking.spaces=[];
 if(sim.backPlan(q,follower,follower.s,new Map(),lot))throw Error('reversed across a release');
 if(!sim.backPlan(q,follower,1.2,new Map(),lot))throw Error('free escape rejected');
 // The leader's tail sweeps through this point even though both bodies
 // are currently clear. The rear must stop before occupying the point.
 const a=create(q,33,56.25),b=create(q,59,62);
 q.cars=[a,b];q.parking.flows=new Map();
 sim.parkingAccess(q);
 if(b.aisleLimit>=data[59].stuck-data[59].start)throw Error('tail sweep not protected');
 return {admission,oncoming:trial([[86],[101]],true),follow:trial([[33,54.87],[59,61.51]]),pair:trial([[33],[59]],true),
   chain:trial([[33],[59]],true,true),crossing:trial([[88,13.16020830862277],[76],[106]]),
   trapped:trial([[88],[76],[106]],true)}
}""",paths)
    print(results,flush=True)
    assert not h.errors
    assert not results.pop('admission'), 'opposing traffic after a hairpin'
    for name,case in results.items():
        assert not case['left'], (name,case)
        if not case['restore']:
            assert not case['backed'], (name,case)
    assert results['chain']['backed'][:2]==[60,59]
    assert results['pair']['cleared']==[33,59]
    assert results['trapped']['backed']==[106]
    assert results['oncoming']['backed']==[101]
