"""An opposing exit crosses the feeder BEFORE the flare in the stock island city."""
from harness import browser_session

with browser_session('flare_clearance') as h:
    results=h.E("""()=>{
      doc.simulation={rules:[],driving:'aggressive'};
      sim.enter();
      let net;
      return [42,7].map(seed=>{
        const d=sim.newDistrict([],sim.regionSettings({seed,rate:3600}),net);
        net=d.net;
        const tails=[...d.net.crossings.values()].flat().filter(e=>
          e.a.branch && e.a.stopBack>e.a.branch.L+1);
        if(!tails.length)throw Error('approach scan ended at the fork');
        let peak=0;
        for(let i=0;i<18000;i++){
          if(i===6000)d.arrivals=false;
          sim.tickRegion(d);
          if(d.failed)throw Error(d.failed);
          for(const c of d.cars){
            peak=Math.max(peak,c.still);
            for(const t of c.near||d.cars)
              if(c.id<t.id&&sim.overlaps(c.body,t.body,.001))throw Error('contact')
          }
          if(!d.arrivals&&d.done===d.total)break
        }
        return [tails.length,d.done,d.total,d.violations,d.stats.stalled,peak]
      })
    }""")
    print(results)
    for result,total in zip(results,[601,615]):
        assert result[1]==result[2]==total and result[3:5]==[0,0] and not h.errors
