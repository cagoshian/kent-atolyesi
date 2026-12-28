"""Admission times, starvation and free asphalt on a shared approach."""
from pathlib import Path
from harness import browser_session

with browser_session(Path(__file__).stem) as h:
    h.setup("""
      const style={f:1,b:1,lw:3.5,dir:0,median:'none',s:false};
      for(const [name,p] of Object.entries({
        W:[[5,75],[82,75]],M:[[82,75],[98,75]],E:[[98,75],[195,75]],
        S:[[82,75],[82,135]],N:[[98,75],[98,15]]
      }))road(p,{...style,name});
      for(const p of [[18,75],[183,75],[82,124],[98,21]])make('poi',[p]);
    """)
    report=h.E("""()=>{
      sim.enter();
      const plans=sim.nodes.map(j=>{
        const plan=sim.presetFlow(j);
        for(const row of plan.entries)row.control=j.p[0]>90?'stop':'priority';
        return plan
      });
      sim.exit();doc.simulation={rules:[],flows:plans,driving:'normal'};sim.enter();
      const cfg=sim.regionSettings({automatic:false,rate:1550,seed:42,parkShare:0});
      const live=sim.newDistrict([],cfg),routes=new Map();
      for(let i=0;i<1800;i++){
        sim.tickRegion(live);
        for(const c of live.cars){
          const gs=c.r.gates;
          if(gs.length){
            const name=gs[0].e.move.a.g.o.name+gs.map(g=>g.e.move.b.g.o.name).join('');
            if(!routes.has(name))routes.set(name,{...c})
          }
        }
      }
      const car=(name,offset=0,v=0,still=0,permit=false)=>{
        const base=routes.get(name),g=base.r.gates[0],s=g.line+offset,body=sim.bodyAt(base.r,s);
        return {...base,s,still,ready:still?500-still:null,permit,stopped:15,servedStop:permit?g:null,
                idx:0,body,previous:body,dynLine:null,reason:'',blockedBy:0,v,planTick:-1}
      };
      function probe(cars,reverse=false){
        const d=sim.newDistrict([],cfg,live.net);
        d.clock=500;d.arrivals=false;d.cars=reverse?cars.slice().reverse():cars;d.total=cars.length;
        const head=cars[0];
        if(head.r.gates[0].last!==1)throw Error('expected two linked junctions');
        sim.tickRegion(d);
        const snapshot=[d.stats.windows,d.stats.yields,cars.map(c=>c.permit)];
        let order=[],served=false;
        for(let i=0;i<500&&d.cars.length;i++){
          for(const a of d.cars){
            if(a.permit&&!order.includes(a.id))order.push(a.id);
            for(const b of d.cars)if(a!==b&&sim.overlaps(a.body,b.body,.001))throw Error('contact')
          }
          if(head.servedStop===head.r.gates[1])served=true;
          sim.tickRegion(d)
        }
        if(d.done!==cars.length||d.violations||d.failed||!served)throw Error('incomplete or missed stop');
        if(snapshot[1]&&order.indexOf(head.id)>order.indexOf(cars[2].id))throw Error('overtook old request');
        return snapshot
      }
      // West -> north needs both junctions. South -> west is moving
      // through the first. North -> east competes only at the second.
      const busy=(wait,reverse=false)=>probe([car('WMN',0,0,wait),car('SW',5,2,0,true),car('NE')],reverse);
      // The committed car at the second node either clears in time
      // or stops. Only the first case permits a concurrent start.
      const cross=speed=>probe([car('WMN'),car('EMW',8,speed,speed?0:5,true)]);
      // The next driver can also clear first if the existing grant
      // is still far away. The owner must still serve the second stop.
      function ahead(speed){
        const owner=car('WMN',-5,speed,0,true),entrant=car('NE');
        owner.accel=.15;entrant.accel=.293;
        return probe([owner,entrant])
      }
      const result=[busy(160),busy(1),cross(5),cross(0),ahead(0),ahead(4)];
      if(JSON.stringify(busy(160,true))!==JSON.stringify(result[0]))throw Error('order-dependent request');
      sim.exit();return result
    }""")
    print(report)
    assert report == [[0,1,[False,True,False]], [0,0,[False,True,True]],
                      [1,0,[True,True]], [0,0,[False,True]],
                      [1,0,[True,True]], [0,0,[True,False]]] and not h.errors

    h.setup("""
      const a={f:1,b:1,dir:1,lw:3.5,median:'none',s:false};
      road([[5,75],[100,75]],{...a,lw:5.4});
      road([[100,75],[195,75]],a);
      road([[100,75],[100,140]],a);
      road([[100,75],[100,8]],a);
      for(const p of [[14,75],[180,75],[100,124],[100,21]])make('poi',[p]);
    """)
    h.roundtrip()
    report=h.E("""()=>{
      doc.simulation={rules:[],driving:'aggressive'};sim.enter();
      const cfg=sim.regionSettings({automatic:false,seed:42,rate:900,parkShare:0});
      const live=sim.newDistrict([],cfg),drivers=new Map();
      for(let i=0;i<2000&&drivers.size<3;i++){
        sim.tickRegion(live);
        for(const c of live.cars){
          const g=c.r.gates[0];
          if(g)drivers.set(g.e.move.turn,{...c})
        }
      }
      const car=(turn,delta=0)=>{
        const c=drivers.get(turn),g=c.r.gates[0],s=delta?g.enter-g.e.a.branch.L-delta:g.line;
        const body=sim.bodyAt(c.r,s);
        return {...c,s,body,previous:body,still:delta?0:30,v:delta?3:0,permit:false,idx:0,
                ready:null,planTick:-1,yieldUntil:delta?0:90}
      };
      function run(both,same=false){
        const d=sim.newDistrict([],cfg,live.net),a=car(same?'through':'right'),b=car('through',2);
        if(same)a.id=b.id+1;
        const old=b.r,g=old.gates[0];
        if(g.e.channel!==a.r.gates[0].e.channel)throw Error('unexpected fork');
        d.cars=[a,b];if(both)d.cars.push(car('left'));
        d.arrivals=false;d.total=d.cars.length;
        let passed=false;
        for(let i=0;i<450&&d.cars.length;i++){
          sim.tickRegion(d);
          if(i<90&&b.permit&&!a.permit)passed=true;
          if(b.r.gates[0].e.move!==g.e.move||b.r.target!==old.target)throw Error('route changed');
          for(const x of d.cars)for(const t of d.cars)if(t!==x&&sim.overlaps(x.body,t.body,.001))throw Error('contact')
        }
        if(d.failed||d.violations||d.total!==d.done)throw Error('fork did not empty');
        return [d.stats.switches,passed,old===b.r]
      }
      const result=[run(false),run(true),run(false,true)];
      // The single-junction view must obey the same physical split.
      const j=sim.nodes[0],f=sim.prepareFlow(j,sim.presetFlow(j));
      const through=f.routes.find(r=>r.x.turn==='through'),right=f.routes.find(r=>r.x.turn==='right');
      const pair=[right,through].map((r,i)=>{
        const s=i?r.fork-2:r.line,body=sim.bodyAt(r,s);
        return {id:i+1,r,s,body,previous:body,still:i?0:20,v:i?3:0,permit:false,stopped:0,created:0,stopTicks:0,start:0,
                line:f.lines.find(l=>l.l===r.a),events:[],factor:1,gap:5.6,brakeRate:3,accel:.2,headway:1,ready:0}
      });
      f.cars=pair;f.total=2;f.arrivals=false;f.closed.add(right.b.arm.idx);
      let pass=false;
      for(let i=0;i<400&&f.cars.length;i++){
        if(i===105)f.closed.clear();
        sim.tickFlow(f);
        if(i<105&&pair[1].permit)pass=true;
      }
      result.push([f.switches,pass,f.failed,f.done,f.violations]);
      sim.exit();doc.simulation={rules:[],driving:'normal'};sim.enter();
      result.push(sim.newDistrict([],cfg).net.flares);
      return result
    }""")
    print(report)
    assert report == [[1,True,False],[0,False,True],[0,False,True],[1,True,'',2,0],0] and not h.errors
