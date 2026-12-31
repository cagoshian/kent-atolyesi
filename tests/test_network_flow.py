"""Directed loop admission, shared service exit, route costs and retreat feedback."""
from harness import APP, browser_session


with browser_session('network_flow') as h:
    api = ('indexLandings,spawnReserved,fillsCircuit,circulationLoops,networkPressure,loopBlock,checkRecoveries,'
           'serviceOffers,serviceHold,estimateDemand,routeWeights,confirmRetreat,retreatTraffic,sameRetreat,')
    src = APP.read_text(encoding='utf-8').replace(
        'return {neighbourhoodDemo,', 'return {' + api + 'neighbourhoodDemo,')
    h.p.route('**/flow.html', lambda r: r.fulfill(body=src, content_type='text/html'))
    h.p.goto('http://localhost/flow.html', timeout=60000)
    result = h.E("""()=>{
      function ok(value,msg){if(!value)throw Error(msg)}
      const node=id=>({id,out:[]}),v=[0,1,2,3].map(node),exit=node(10);
      const arm=service=>({g:{o:{service}}});
      function turn(a,b,j){
        const e={a,b,move:{j,a:arm(false),b:arm(false)},cost:2,control:'priority'};
        a.out.push(e);return e
      }
      const gates=v.map((a,i)=>{
        const b=node(20+i),m=node(30+i);
        // A mid-block address splits the road, not its storage.
        b.out.push({a:b,b:m,L:4});m.out.push({a:m,b:v[(i+1)%4],L:6});
        return {e:turn(a,b,{id:i}),line:12,last:0}
      });
      const edges=gates.map(g=>g.e);
      const first=gates[0],net={loops:sim.circulationLoops(edges)};
      const loop=net.loops.get(v[0])[0];
      ok(loop.space===4&&loop.keys.size===4,'directed ring capacity');
      const last=edges[3].b.out.pop();
      ok(!sim.circulationLoops(edges).size,'open chain');
      edges[3].b.out.push(last);
      const road=turn(node(40),exit,first.e.move.j),service=turn(node(41),exit,first.e.move.j);
      service.move.a=arm(true);
      const car=(id,g)=>({id,ready:10,still:185,s:12,idx:0,r:{gates:[g,first]}});
      const entrant=car(5,{e:road,line:12,last:0});
      const side=car(6,{e:service,line:12,last:0});
      const d={clock:200,net,stats:{},cars:gates.slice(0,3).map((g,i)=>car(i+1,g))};
      const book={waiting:new Map()},g=entrant.r.gates[0];
      entrant.ready=150;
      const source={gates:[first]};
      ok(sim.fillsCircuit(d,source),'no extra start inside a full loop');
      ok(!sim.fillsCircuit(d,entrant.r),'unrelated start at same junction');
      // A reserved approach includes the untravelled section between a
      // moving grant holder and its gate. It does not extend behind it.
      const holder={permit:true,s:4,idx:0,r:{len:4.25,L:100,gates:[
        {e:road,last:0,enter:21,leave:34,landing:{level:0,x:40,y:0}}]}};
      const ahead={first:{level:1,x:10,y:0},gates:[{e:road,enter:8,line:4}]};
      const committed={cars:[holder]};
      sim.indexLandings(committed);
      ok(sim.spawnReserved(committed,ahead),'no start ahead of a grant holder');
      ahead.gates[0].enter=23;
      ok(!sim.spawnReserved(committed,ahead),'release a start behind it');
      holder.s=22;ahead.gates[0].enter=8;
      sim.indexLandings(committed);
      ok(!sim.spawnReserved(committed,ahead),'reservation expires');
      sim.networkPressure(d);
      ok(sim.loopBlock(d,entrant,g,book)===d.cars[0],'last receiving slot');
      ok(!sim.loopBlock(d,d.cars[1],gates[1],book),'circulating vehicle');
      g.e.lights={};ok(!sim.loopBlock(d,entrant,g,book),'signal');delete g.e.lights;
      book.waiting.set(1,[5]);
      ok(!sim.loopBlock(d,entrant,g,book),'never block an escape');
      book.waiting.clear();
      d.cars.splice(1);sim.networkPressure(d);
      ok(!sim.fillsCircuit(d,source),'release after the loop drains');
      ok(!sim.loopBlock(d,entrant,g,book),'release metering');
      const sg=side.r.gates[0];
      const offers=()=>sim.serviceOffers(d,[{c:side,g:sg}]);
      const hold=()=>sim.serviceHold(offers(),entrant,g,book);
      ok(hold()===side,'old service queue head');
      side.still=179;ok(!hold(),'young service queue');side.still=200;
      sg.e.lights={};ok(!hold(),'signal precedence');delete sg.e.lights;
      book.waiting.set(6,[5]);ok(!hold(),'service depends on feeder');book.waiting.clear();
      entrant.dynLine=14;ok(!hold(),'partial grant');entrant.dynLine=null;
      side.permit=true;ok(!hold(),'one invitation');side.permit=false;
      g.e.b=node(70);ok(!hold(),'different outlet');g.e.b=exit;
      const base={cost:10,route:[road]},alt={cost:12,route:[first.e]};
      const weights=flow=>sim.routeWeights(net,[base,alt],base,{},[],flow);
      const free=weights(),busy=weights({delay:new Map([[road.a,45]])});
      ok(free[0].weight>free[1].weight&&busy[0].weight<busy[1].weight,'live route preference');
      const demand=other=>sim.estimateDemand([{weight:1,options:[
        {weight:1,route:[road]},{weight:1,route:[other]}]}],{size:40});
      ok(demand(road)<demand(first.e),'load concentrated into one lane');
      const winner=d.cars[0];
      winner.body={x:10,y:0};
      const peer={id:6,idx:0,s:20,body:{x:14,y:0}};
      const behind={id:8,body:{x:18,y:0}};
      d.cars.push(peer,behind);
      const action={target:18.8};
      const trial={idx:0,from:12,peer:6,other:20,peerIdx:0,until:200,action,
                   traffic:sim.retreatTraffic(d,winner,peer)};
      peer.retreat=action;
      const check=()=>{
        d.recoveries=new Map([[1,{...trial}]]);
        sim.checkRecoveries(d);
        ok(!winner.failedRetreats,'unfinished attempt banned');
      };
      // A proposed step cancelled by the final collision check never happened.
      peer.nextS=peer.s;
      sim.confirmRetreat(peer,120);check();
      ok(d.stats.unstartedRetreats===1,'did not move');
      peer.nextS=19.7;
      sim.confirmRetreat(peer,121);check();
      ok(d.stats.interruptedRetreats===1,'moved without reaching the target');
      peer.nextS=action.target;
      sim.confirmRetreat(peer,130);
      ok(action.end===168,'target confirmed');
      d.recoveries=new Map([[1,trial]]);
      d.cars[0].s=13.2;
      sim.checkRecoveries(d);
      ok(d.stats.failedRetreats===1&&d.cars[0].failedRetreats.get(6)===trial,'no net progress');
      winner.s=12;
      ok(sim.sameRetreat(d,winner,peer),'unchanged joint blockage');
      behind.body.x+=.1;
      ok(sim.sameRetreat(d,winner,peer),'ignore small jitter');
      behind.body.x+=2;
      ok(!sim.sameRetreat(d,winner,peer),'rear space opened');
      winner.failedRetreats.set(peer.id,trial);
      d.cars.pop();
      ok(!sim.sameRetreat(d,winner,peer),'neighbour left');
      d.recoveries.set(1,trial);d.cars[0].idx=1;sim.checkRecoveries(d);
      ok(!d.recoveries.size&&d.stats.failedRetreats===1,'gate cleared');
      return [loop.space,demand(road),demand(first.e)]
    }""")
    print(result)
    assert not h.errors, h.errors
