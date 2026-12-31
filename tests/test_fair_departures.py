"""Fairness must never take a committed row or skip a blocked manoeuvre twice per tick."""
from harness import APP, browser_session

with browser_session('fair_departures') as h:
    api = 'desiredV,tripCounters,makePath,regionArrivals,originTurn,canStartStreet,streetTraffic,departurePressure,sharedStart,regionalExit,'
    html = APP.read_text(encoding='utf8').replace('return {neighbourhoodDemo,','return {'+api+'neighbourhoodDemo,')
    h.p.route('**/queues.html', lambda r: r.fulfill(body=html, content_type='text/html'))
    h.p.goto('http://localhost/queues.html', timeout=60000)
    result = h.E("""()=>{
      function check(ok,name){if(!ok)throw Error(name)}
      function road(pts){
        const way=sim.makePath(pts),L=way.L;
        const r={way,L,px:1,len:4.25,wid:1.78,sections:[{start:0,end:L,level:0,e:{}}],
          parkOut:0,parkIn:Infinity,effects:[],rows:[],gates:[],streets:[],limits:[8],ds:L+1};
        r.first=sim.bodyAt(r,0);
        return r
      }
      const district=()=>({times:sim.tripCounters(),cfg:{seed:1},net:{origins:[{}]},clock:501,busy:new Set(),backlog:new Map(),
        cars:[],queues:new Map(),ops:{slots:[]},landings:{links:new Set(),out:[]},
        parking:{merging:[]},stats:{},queued:0});
      const a={},b={},j={},main={a,move:{j}},branch={a,move:{j}};
      const route=road([[0,0],[55,0]]),other=road([[0,0],[0,55]]);
      const job=(id,e,r,created=0)=>({id,created,origin:{name:'Test'},choice:{route:[e],path:r}});
      const d=district(),head=job(1,main,route);
      d.queues.set(a,[head,job(2,main,route),job(3,branch,other),job(4,branch,other),job(5,branch,other)]);
      d.queued=5;
      route.gates=[{line:45,e:main}];d.busy.add(j);d.backlog.set(j,6);
      for(let n=0;n<3;n++){
        sim.regionArrivals(d);
        if(n<2)check(d.cars[0]?.id===3+n,'independent movement');
        d.cars=[];d.clock+=10
      }
      check(d.queued===3&&d.queues.get(a)[0]===head&&head.skips===2,'bounded bypass');
      d.backlog.set(j,1);
      check(!sim.departurePressure(d,route,{created:d.clock-1}),'young queue');
      const keyA={},waiting={still:160,waitAt:10,r:{streets:[{line:10,keys:[keyA]}]}};
      route.streets=[{keys:[keyA]}];d.cars=[waiting];
      check(sim.departurePressure(d,route,head)===false,'do not overfill a queued narrow section');
      waiting.still=5;
      check(sim.departurePressure(d,route,head)!==false,'brief pause leaves an opening');
      waiting.still=160;route.streets=[{keys:[{}]}];
      check(sim.departurePressure(d,route,head)!==false,'unrelated section remains open');
      route.streets=[];d.cars=[];
      sim.regionArrivals(d);
      check(d.cars[0]?.id===1&&d.stats.metered===1,'remote queue relief');
      check(sim.departurePressure(d,route,head)===false,'cooldown');
      d.clock+=400;route.gates[0].line=3;
      check(sim.departurePressure(d,route,head)===false,'local spillback');
      route.gates=[];
      const fair=district();
      fair.queues.set(b,[job(7,branch,other,130)]);fair.queues.set(a,[job(6,main,route,30)]);
      fair.queued=2;sim.regionArrivals(fair);
      check(fair.cars.length===1&&fair.cars[0].id===6,'oldest feasible request');

      // A distant tail cannot permanently suppress an empty local street.
      const remote=district(),local=road([[0,0],[120,0]]),section={};
      const narrow={line:0,exit:40,dir:1,keys:[keyA],g:section};
      local.streets=[narrow];local.gates=[{line:65,e:main}];
      remote.dispatch={meter:new Map()};remote.busy.add(j);remote.backlog.set(j,6);
      const release=()=>sim.departurePressure(remote,local,head);
      remote.clock=599;
      check(release()===false,'ordinary pressure before a minute');
      remote.clock=600;
      check(release()?.[0]===local.gates[0],'metered opening on an empty street');
      remote.dispatch.meter.set(j,900);
      check(release()===false,'shared meter limits extra departures');
      remote.dispatch.meter.clear();
      const car={r:local,idx:1,s:15,v:5,accel:1,factor:1,events:[]};
      remote.cars=[car];
      check(release()===false,'same-direction traffic still occupies the street');
      remote.cars=[];local.gates[0].line=12;
      check(release()===false,'insufficient local storage');
      local.gates[0].line=65;section.singleTrack=true;
      check(release()===false,'service track excluded');
      section.singleTrack=false;
      local.posted=[];local.rows=[{key:keyA,narrow:true,start:10,end:40}];
      check(sim.desiredV(car)===3.7,'unreserved row');
      car.street=narrow;
      check(sim.desiredV(car)===4.95,'reserved section');
      check(sim.desiredV(car,36)===3.7,'refuge approach');
      car.bus=true;
      check(sim.desiredV(car)===3.7,'bus keeps its cap');
      car.bus=false;local.parkIn=19;
      check(sim.desiredV(car)===3.7,'parking approach');
      local.parkIn=Infinity;local.rows[0].key={};
      check(sim.desiredV(car)===3.7,'reservation never applies to the next row');

      const street=district(),opposite=road([[33,0],[-20,0]]),key={},g={};
      const row=(r,line,dir)=>({keys:[key],g,line,exit:20,dir,end:21,out:sim.bodyAt(r,21),rank:0,capacity:1});
      const t=row(route,0,1),v=row(opposite,2,-1);
      route.streets=[t];opposite.streets=[v];
      const q={r:opposite,id:8,s:0,v:0,body:opposite.first,idx:0,brakeRate:3};
      street.queues.set(a,[head]);street.queued=1;street.cars=[q];
      q.permit=true;sim.regionArrivals(street);
      check(street.queued===1,'existing junction permit');
      q.permit=false;q.v=6;sim.regionArrivals(street);
      check(street.queued===1,'braking distance');
      q.v=0;q.street=v;sim.regionArrivals(street);
      check(street.queued===1,'occupied row');
      q.street=null;
      check(!sim.canStartStreet(street,route),'ordinary priority');
      sim.regionArrivals(street);
      check(street.queued===0&&street.cars[1].street===t,'next safe turn');
      check(!sim.originTurn(street,route,head),'no consecutive claims');
      street.cars=[q];sim.streetTraffic(street);
      check(q.street===v&&!street.dispatch.turns.size,'return priority');

      // Following an aligned leader is safe only beyond the last refuge.
      const long={...t,exit:40,end:41,out:sim.bodyAt(route,41),finalRow:true};
      const leader={...long};
      route.streets=[long];
      const front={r:{...route,streets:[leader]},id:20,s:20,v:2,street:leader,body:sim.bodyAt(route,20)};
      street.cars=[front];
      const follow=()=>sim.canStartStreet(street,route,sim.originTurn(street,route,head));
      check(follow(),'safe following clearance');
      leader.finalRow=false;
      check(!follow(),'one-car refuge');
      leader.finalRow=true;front.followedRow=true;
      check(!follow(),'no third car');
      front.followedRow=false;front.v=0;
      check(!follow(),'stopped leader');

      // An active driver will stop directly past the junction entrance
      // to a lot. A follower must fit behind the tail, even at speed.
      const exit={e:{b,move:{b:{g}}},leave:20,last:0},follower={r:route};
      const inbound={line:23},moving={r:{...route,inbound},s:15,v:5,body:sim.bodyAt(route,15)};
      const owner=[{c:moving,g:exit}];
      const landing=()=>sim.regionalExit({cars:[moving]},follower,exit,owner);
      check(landing()===moving,'no storage between crossing and lot');
      inbound.line=43;
      check(!landing(),'sufficient storage');
      owner.length=0;moving.s=21;moving.body=sim.bodyAt(route,21);
      inbound.line=23;
      check(landing()===moving,'nearby stop after the permit expires');
      inbound.line=43;
      check(!landing(),'moving leader without a nearby stop');

      // Reusing the same geometry must not reuse the owner's old position.
      const x={s:0,r:route},y={s:0,r:road([[7,-10],[7,30]])};
      const gate={line:0,enter:10},peer={line:0,enter:10};
      const from=()=>sim.sharedStart(x,gate,y,peer,{from:0},{to:12});
      const early=from();
      y.s=20;
      check(early<5&&from()>9,'pre-entry geometry after clearance');
      y.s=0;x.s=6;
      check(from()===6,'inside the shared patch');
      return [early,street.stats.originTurns,d.stats.alternateStarts]
    }""")
    print(result)
    assert not h.errors
