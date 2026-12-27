"""A car joining the kerb lane must leave room for the leader's rear corner."""
from harness import browser_session
from pathlib import Path

with browser_session(Path(__file__).stem) as h:
    h.setup("""
      road([[10,70],[190,70]],{dir:1,f:2,lw:3.5,median:'none',s:false});
      for(const x of [20,170])make('poi',[[x,73]]);
    """)
    result=h.E("""()=>{
      doc.simulation={rules:[],driving:'aggressive'};
      sim.enter();
      const cfg=sim.regionSettings({automatic:false,rate:900,seed:42,parkShare:0});
      const live=sim.newDistrict([],cfg);
      for(let k=0;k<200&&!live.cars.length;k++)sim.tickRegion(live);
      if(!live.cars.length)throw Error('missing driver');
      const driver=live.cars[0],base=driver.r;
      // Replay the two relative paths independently of the map and demand.
      function run(merge,reverse){
        const d=sim.newDistrict([],cfg,live.net);
        d.arrivals=false;d.total=2;
        function place(id,pts,v){
          let L=0;
          const lens=pts.map((p,i)=>i?L+=dist(pts[i-1],p):0);
          const e={...base.sections[0].e,change:id===2};
          const r={...base,way:{pts,lens,L},L,px:1,sections:[{start:0,end:L,e,level:e.level}]};
          const body=sim.bodyAt(r,0);
          return {...driver,id,r,body,previous:body,s:0,v,reason:'',blockedBy:0}
        }
        const a=place(1,[[42,74],[80,74]],2);
        const b=place(2,[[40,71.4],[53,merge?74:71.4],[110,merge?74:71.4]],5);
        d.cars=reverse?[b,a]:[a,b];
        let early=false;
        for(let i=0;i<300&&d.cars.length;i++){
          sim.tickRegion(d);
          if(d.failed)throw Error(d.failed);
          if(i===0)early=b.blockedBy===a.id;
          if(d.cars.length===2&&sim.overlaps(a.body,b.body,.06))throw Error('contact')
        }
        return [early,d.done,d.stats.stalled]
      }
      const results=[run(true,false),run(true,true),run(false,false)];
      sim.exit();return results
    }""")
    print(result,flush=True)
    assert result==[[True,2,0],[True,2,0],[False,2,0]] and not h.errors
