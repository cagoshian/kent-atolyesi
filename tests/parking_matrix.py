"""Long-running load test. Pass a local project path, never embed the city in CI."""
import argparse
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from harness import browser_session, APP

RUN = """([mode,seed,rate])=>{
 const start=performance.now();
 const cfg=sim.regionSettings({...doc.simulation.region,seed,rate});
 const d=sim.newDistrict([],cfg,window.stressNet);
 window.stressNet=d.net;
 const setupMs=performance.now()-start;
 let last=0,maxStop=0,stopper=null,peakQueue=0,contacts=0;
 const waits={entry:0,exit:0},cycles=new Map();
 for(let tick=0;tick<18000;tick++){
   if(tick===6000)d.arrivals=false;
   const n=d.done;
   sim.tickRegion(d);
   if(d.failed||d.clock!==tick+1)throw Error(d.failed||'stopped clock');
   peakQueue=Math.max(peakQueue,d.queued);
   if(d.done>n)last=d.clock;
   for(const c of d.cars){
     if(c.still>maxStop){maxStop=c.still;stopper=[c.id,c.reason,c.blockedBy]}
     if(c.still&&c.r.outbound&&c.s<c.r.parkOut)waits.exit=Math.max(waits.exit,c.still);
     if(c.still&&c.r.inbound&&(c.s>=c.r.inbound.line-.1||c.reason==='Otopark girişi'))
       waits.entry=Math.max(waits.entry,c.still);
     for(const t of c.near||d.cars){
       if(t.id>=c.id||Math.abs(t.body.x-c.body.x)>10||Math.abs(t.body.y-c.body.y)>10)continue;
       if(sim.overlaps(c.body,t.body,.001))contacts++;
     }
   }
   if(d.clock%10===0)for(const [key,r] of d.cycles||[]){
     const age=d.clock-r.since;
     if(age>=(cycles.get(key)||0))cycles.set(key,age)
   }
   if(!d.arrivals&&d.done===d.total)break;
 }
 const stuck=d.cars.filter(c=>c.still>=600).map(c=>[c.id,c.reason,c.blockedBy,c.still,c.r.gates[c.idx]?.e.move.j.id,c.body.p]);
 return {mode,seed,rate:d.rate,ticks:d.clock,total:d.total,done:d.done,last,active:d.cars.length,
   queued:d.queued,peakQueue,contacts,violations:d.violations,maxStop,stopper,waits,stats:d.stats,
   cycles:[...cycles],pending:[...d.cycles?.keys()||[]],stuck,setupMs,runMs:performance.now()-start-setupMs};
}"""


def batch(job):
    args, mode, seeds, rates = job
    with browser_session('parking_matrix') as h:
        if args.html != APP:
            h.p.goto(args.html.resolve().as_uri())
        if args.neighbourhood:
            h.E('()=>loadDoc(sim.neighbourhoodDemo())')
        elif args.city:
            h.E('city=>loadDoc(parseDoc(city))', json.loads(args.city.read_text(encoding='utf-8')))
        h.E('mode=>{doc.simulation={rules:[],...doc.simulation,driving:mode};sim.enter()}', mode)
        for seed in seeds:
            for rate in rates:
                result = h.E(RUN, [mode,seed,rate])
                if h.errors:
                    raise RuntimeError(h.errors)
                print(json.dumps(result,ensure_ascii=False), flush=True)


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    selection=parser.add_mutually_exclusive_group()
    selection.add_argument('city',nargs='?',type=Path,help='project JSON, omit for the default city')
    selection.add_argument('--neighbourhood',action='store_true')
    parser.add_argument('--html',type=Path,default=APP)
    parser.add_argument('--seeds',nargs='+',type=int,default=[1,42,5,2,3,4,6,7,8,9])
    parser.add_argument('--rates',nargs='+',type=int,default=[0,3600,7200,10000])
    parser.add_argument('--modes',nargs='+',choices=['normal','aggressive'],default=['aggressive','normal'])
    parser.add_argument('--jobs',type=int,default=2)
    args=parser.parse_args()
    if args.jobs<1:
        parser.error('jobs must be positive')
    lanes=min(len(args.seeds),max(1,args.jobs//len(args.modes)))
    with ThreadPoolExecutor(args.jobs) as pool:
        list(pool.map(batch,[(args,m,args.seeds[k::lanes],args.rates)
                             for k in range(lanes) for m in args.modes]))
