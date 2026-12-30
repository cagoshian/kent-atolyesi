"""Regression for the stock island city, junction 13, seed 12.

Place in tests/ and run npm test -- junction_preentry. The test uses the
built-in map. To compare two builds, pass --html to this script directly.
"""
import argparse
from pathlib import Path

from harness import APP, browser_session


def run(html):
    with browser_session('junction_preentry') as h:
        if html.resolve() != APP.resolve():
            h.p.goto(html.resolve().as_uri(), timeout=60000)
        result = h.E("""()=>{
          doc.simulation={rules:[],...doc.simulation,driving:'aggressive'};
          sim.enter();
          const cfg=sim.regionSettings({...doc.simulation.region,rate:7200,seed:12,parkShare:25});
          const d=sim.newDistrict([],cfg);
          let peak=0, last=0;
          for(let tick=0;tick<18000;tick++){
            if(tick===6000)d.arrivals=false;
            const done=d.done;
            sim.tickRegion(d);
            if(d.failed||d.clock!==tick+1)throw Error(d.failed||'simulation stopped');
            if(d.done!==done)last=d.clock;
            for(const c of d.cars){
              peak=Math.max(peak,c.still);
              for(const q of c.near||d.cars){
                if(c.id<q.id&&sim.overlaps(c.body,q.body,.001))
                  throw Error('contact '+c.id+' / '+q.id+' at tick '+d.clock)
              }
            }
            if(!d.arrivals&&d.done===d.total)break
          }
          return {rate:d.rate,total:d.total,done:d.done,active:d.cars.length,
            queued:d.queued,pending:[...d.cycles.keys()],violations:d.violations,
            lastSeconds:last/10,maxStopSeconds:peak/10}
        }""")
        print(result, flush=True)
        assert not h.errors, h.errors
        assert result['rate'] == 7200 and result['total'] == 1221, result
        assert result['violations'] == 0, result
        assert result['done'] == result['total'], result
        assert result['active'] == result['queued'] == 0, result
        assert not result['pending'], result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--html', type=Path, default=APP)
    run(parser.parse_args().html)
