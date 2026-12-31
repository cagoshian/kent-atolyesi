"""Independent observations of real crossings plus deliberately broken snapshots."""
import json
from audit_harness import install_audit
from harness import ROOT, browser_session
from parking_matrix import RUN

with browser_session('traffic_audit') as h:
    install_audit(h)
    faults = h.E("""()=>{
      const a=newAudit(),j={id:1},out={},arm={},plan=[arm,{}];
      function car(id){
        const g={line:3,enter:5,last:0,e:{move:{j,a:{arm}},control:'stop',a:{},b:out,lights:plan}};
        return {id,s:2.95,nextS:3.1,v:2,idx:0,born:0,created:0,permit:true,r:{gates:[g]},
          nextBody:{x:1,y:2,u:1,v:0}}
      }
      const d={clock:150,queues:new Map(),cars:[car(1),car(2)],total:2,queued:0,done:0,
        parking:{spaces:[{slot:{id:1},car:{serial:1},hold:2}],occupied:1,held:1}};
      a.step(d);
      const lane={d:-1,g:{o:{dir:1,id:1}}};
      a.movement(d.cars[0],{j,a:lane,b:lane,mark:{type:'left'},turn:'through',rule:{on:false}});
      d.total++;d.cars[0].blockedBy=2;d.cars[1].blockedBy=1;
      d.cars.forEach(c=>c.still=80);
      return a.report(d)
    }""")
    assert {'red','stop','arrow','forbidden','oneWay','sharedExit','contact','capacity',
            'parking','accounting'} <= faults['counts'].keys(), faults
    assert faults['cycles'] == ['1,2']
    # Two close intersections. One has rotating lights, the other mandatory stops.
    h.setup("""
      const style={f:1,b:1,lw:3.5,dir:0,median:'none',s:false};
      for(const path of [[[5,75],[82,75]],[[82,75],[98,75]],[[98,75],[195,75]],
                         [[82,75],[82,135]],[[98,75],[98,15]]])road(path,style);
      for(const p of [[18,75],[183,75],[82,124],[98,21]])make('poi',[p]);
    """)
    h.E("""()=>{
      sim.enter();
      const flows=sim.nodes.map(j=>{
        const plan=sim.presetFlow(j);
        plan.lights=j.p[0]<90;
        for(const row of plan.entries)row.control=plan.lights?'priority':'stop';
        return plan
      });
      sim.exit();doc.simulation={rules:[],flows,driving:'normal'};sim.enter()
    }""")
    result=h.E(RUN,['normal',42,800,0,6000,1300])
    a=result['audit']
    print(a,flush=True)
    assert not a['failures'] and not a['cycles'], a
    assert result['total']==result['done']==a['checks']['finishes']>0
    assert min(a['checks'][k] for k in ['lights','stops','claims','bodyPairs'])>0
    assert not h.errors

    # This network actually uses lane arrows. An empty counter would
    # silently miss a change to the way road sections are identified.
    city=json.loads((ROOT/'assets/examples/Seritler.json').read_text(encoding='utf-8'))
    h.E('''city=>{
      sim.exit();loadDoc(parseDoc(city));doc.simulation.driving='normal';sim.enter();
      delete window.stressNet
    }''',city)
    lanes=h.E(RUN,['normal',23,1000,None,9000,1800])
    assert lanes['done']==lanes['total']>0 and not lanes['audit']['failures'],lanes['audit']
    assert min(lanes['audit']['checks'][key] for key in ['arrows','oneWay','stops'])>0
    assert not h.errors
