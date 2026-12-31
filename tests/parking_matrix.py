"""Long-running load test. Pass a local project path, never embed the city in CI."""
import argparse
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from harness import browser_session, APP

RUN = """([mode,seed,rate,share=null,limit=18000,arrivalTicks=6000])=>{
 const start=performance.now();
 const cfg=sim.regionSettings({...doc.simulation.region,seed,rate,...(share==null?{}:{parkShare:share})});
 const d=sim.newDistrict([],cfg,window.stressNet);
 window.stressNet=d.net;
 const setupMs=performance.now()-start;
 let last=0,maxStop=0,stopper=null,peakQueue=0,contacts=0;
 const waits={entry:0,exit:0},cycles=new Map();
 const delays=[],stops=new Set(),maxima=new Map(),sourceStats=new Map(),samples=[];
 function record(id,name,delay,started){
   if(!sourceStats.has(name))sourceStats.set(name,{started:0,queued:0,max:0,oldest:0,sum:0});
   const o=sourceStats.get(name);
   if(started){o.started++;o.sum+=delay;delays.push(delay)}
   else o.queued++;
   if(o.max<delay){o.max=delay;o.oldest=id}
 }
 for(let tick=0;tick<limit;tick++){
   if(tick===arrivalTicks)d.arrivals=false;
   const n=d.done;
   sim.tickRegion(d);
   if(d.failed||d.clock!==tick+1)throw Error(d.failed||'stopped clock');
   peakQueue=Math.max(peakQueue,d.queued);
   if(d.done>n)last=d.clock;
   for(const c of d.cars){
     if(!c.bus&&c.born===tick)record(c.id,c.r.origin.name,tick-c.created,true);
     if(c.still>=600)stops.add(c.id);
     if(c.still>=1800)maxima.set(c.id,c.still);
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
   if(d.clock%6000===0||d.clock===arrivalTicks){
     const sources=new Map();
     for(const q of d.queues.values())for(const job of q){
       const name=job.origin.name;
       sources.set(name,(sources.get(name)||0)+1)
     }
     samples.push({tick:d.clock,total:d.total,done:d.done,active:d.cars.length,queued:d.queued,
       still60:d.cars.filter(c=>c.still>=600).length,byOrigin:Object.fromEntries(sources)})
   }
   if(!d.arrivals&&d.done===d.total&&(!window.auditOf||!d.cars.length&&!d.ops.trains.length))break;
 }
 for(const q of d.queues.values())for(const j of q)record(j.id,j.origin.name,d.clock-j.created,false);
 delays.sort((x,y)=>x-y);
 const sources=[...sourceStats].map(([name,data])=>({name,...data})).sort((x,y)=>y.max-x.max);
 const departures={started:delays.length,p95:delays[Math.ceil(.95*delays.length)-1]??0,
   max:delays.at(-1)??0,over60:delays.filter(x=>x>=600).length,over180:delays.filter(x=>x>=1800).length,sources};
 const stuck=d.cars.filter(c=>c.still>=600).map(c=>[c.id,c.reason,c.blockedBy,c.still,c.r.gates[c.idx]?.e.move.j.id,c.body.p]);
 return {audit:window.auditOf?.(d).report(d),mode,seed,rate:d.rate,arrivalTicks,ticks:d.clock,total:d.total,done:d.done,last,active:d.cars.length,trains:d.ops.trains.length,
   parkShare:cfg.parkShare,departures,samples,stops60:stops.size,stops180:[...maxima],
   queued:d.queued,peakQueue,contacts,violations:d.violations,maxStop,stopper,waits,stats:d.stats,
   cycles:[...cycles],pending:[...d.cycles?.keys()||[]],stuck,setupMs,runMs:performance.now()-start-setupMs};
}"""


def batch(job):
    args, mode, seeds, rates = job
    with browser_session('parking_matrix') as h:
        if args.audit:
            from audit_harness import install_audit
            install_audit(h, args.html)
        elif args.html != APP:
            h.p.goto(args.html.resolve().as_uri())
        if args.neighbourhood:
            h.E('()=>loadDoc(sim.neighbourhoodDemo())')
        elif args.city:
            h.E('city=>loadDoc(parseDoc(city))', json.loads(args.city.read_text(encoding='utf-8')))
        h.E('mode=>{doc.simulation={rules:[],...doc.simulation,driving:mode};sim.enter()}', mode)
        for seed in seeds:
            for rate in rates:
                result = h.E(RUN, [mode,seed,rate,args.park_share,args.minutes*600,args.demand_minutes*600])
                if h.errors:
                    raise RuntimeError(h.errors)
                print(json.dumps(result,ensure_ascii=False), flush=True)
                if args.audit and (result['audit']['failures'] or result['done']!=result['total']
                                   or result['active'] or result['trains']):
                    raise AssertionError((mode,seed,rate,result['audit']['failures'],result['done'],result['total'],
                                          result['active'],result['trains']))


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    selection=parser.add_mutually_exclusive_group()
    selection.add_argument('city',nargs='?',type=Path,help='project JSON, omit for the default city')
    selection.add_argument('--neighbourhood',action='store_true')
    parser.add_argument('--audit',action='store_true',help='observe actual traffic events independently and fail on errors or unfinished trips')
    parser.add_argument('--html',type=Path,default=APP)
    parser.add_argument('--seeds',nargs='+',type=int,default=[1,42,5,2,3,4,6,7,8,9])
    parser.add_argument('--rates',nargs='+',type=int,default=[0,3600,7200,10000])
    parser.add_argument('--modes',nargs='+',choices=['normal','aggressive'],default=['aggressive','normal'])
    parser.add_argument('--park-share',type=int,help='override parking share (0 to 100)')
    parser.add_argument('--demand-minutes',type=int,default=10,help='minutes with new trip demand')
    parser.add_argument('--minutes',type=int,default=30,help='simulation limit including arrivals')
    parser.add_argument('--jobs',type=int,default=2)
    args=parser.parse_args()
    if (args.park_share is not None and not 0<=args.park_share<=100) or not 1<=args.demand_minutes<=args.minutes:
        parser.error('parking share must be 0..100 and 1 <= demand minutes <= duration')
    if args.jobs<1:
        parser.error('jobs must be positive')
    lanes=min(len(args.seeds),max(1,args.jobs//len(args.modes)))
    with ThreadPoolExecutor(args.jobs) as pool:
        list(pool.map(batch,[(args,m,args.seeds[k::lanes],args.rates)
                             for k in range(lanes) for m in args.modes]))
