"""Conflicts, storage and the downstream stop on two close junctions."""
from pathlib import Path
from harness import browser_session

with browser_session(Path(__file__).stem) as h:
    h.setup("""
      const style={f:1,b:1,lw:3.5,dir:0,median:'none',s:false};
      road([[5,75],[82,75]],style);
      road([[82,75],[98,75]],style);
      road([[98,75],[195,75]],style);
      road([[82,75],[82,135]],style);
      road([[98,75],[98,15]],style);
      for(const p of [[18,75],[183,75],[82,124],[98,21]])make('poi',[p]);
    """)
    result=h.E("""()=>{
      sim.enter();
      const cfg=sim.nodes.map(j=>{
        const plan=sim.presetFlow(j);
        for(const row of plan.entries)row.control=j.p[0]>90?'stop':'priority';
        return plan
      });
      sim.exit();doc.simulation={rules:[],flows:cfg,driving:'normal'};sim.enter();
      const d=sim.newDistrict([],sim.regionSettings({automatic:false,rate:1550,seed:42,parkShare:0}));
      const seen=new Set(),served=new Set();
      let checks=0;
      for(let i=0;i<8500;i++){
        if(i===2200)d.arrivals=false;
        sim.tickRegion(d);
        if(d.failed)throw Error(d.failed);
        for(const c of d.cars){
          for(const t of d.cars)if(c.id<t.id&&sim.overlaps(c.body,t.body,.001))throw Error('contact');
          const g=c.r.gates[c.idx],next=c.r.gates[c.idx+1];
          if(!g)continue;
          if(g.mustStop!==(g.control==='stop'))throw Error('inherited stop');
          if(c.dynLine!=null&&(g.linkedFrom||g.mustStop||c.dynLine+c.r.len/2>=g.leave))throw Error('unsafe waiting point');
          if(next&&g.last>c.idx&&!g.mustStop&&next.mustStop){
            seen.add(c.id);
            if(c.reason==='DUR'&&c.s<g.line+.01)throw Error('premature stop');
          }
          if(c.stopCount>0&&c.stopGate&&c.v<.2&&Math.abs(c.s-c.stopGate.line)<.2)checks++;
          if(c.servedStop&&seen.has(c.id))served.add(c.id)
        }
        if(!d.arrivals&&!d.cars.length&&!d.queued)break
      }
      sim.exit();return [seen.size,served.size,checks,d.done,d.total,d.violations]
    }""")
    print(result)
    assert result[0]==result[1]>0 and result[2]>=9*result[0]
    assert result[3]==result[4]>0 and result[5]==0 and not h.errors

    # Start the same linked movement with only half a second of green
    # on the downstream signal. The car should wait clear of both turns.
    result=h.E("""()=>{
      sim.enter();
      const flows=sim.nodes.map(j=>{
        const plan=sim.presetFlow(j);
        plan.lights=j.p[0]>90;
        for(const row of plan.entries)row.control='priority';
        return plan
      });
      sim.exit();doc.simulation={rules:[],flows,driving:'normal'};sim.enter();
      const cfg=sim.regionSettings({automatic:false,rate:900,seed:42,parkShare:0});
      const live=sim.newDistrict([],cfg);
      let driver;
      for(let k=0;k<1800&&!driver;k++){
        sim.tickRegion(live);
        driver=live.cars.find(c=>c.idx===0&&c.r.gates[0]?.last>0&&c.r.gates[1]?.e.lights)
      }
      if(!driver)throw Error('no linked signal');
      const [g,h]=driver.r.gates;
      const arm=h.e.lights.indexOf(h.e.move.a.arm);
      const d=sim.newDistrict([],cfg,live.net);
      d.arrivals=false;d.total=1;
      d.clock=arm*170+145;
      const body=sim.bodyAt(driver.r,g.line);
      const c={...driver,s:g.line,v:0,body,previous:body,permit:false,ready:null,still:0};
      d.cars=[c];
      let early=false,redInside=false;
      for(let i=0;i<1000&&d.cars.length;i++){
        sim.tickRegion(d);
        if(d.failed)throw Error(d.failed);
        if(i<5&&(c.permit||c.s>g.line+.01))early=true;
        if(c.s>g.line+.01&&c.s<=h.line+.01&&c.still>1&&c.reason==='Kırmızı ışık')redInside=true
      }
      sim.exit();return [early,redInside,d.done,d.violations]
    }""")
    print(result)
    assert result==[False,False,1,0] and not h.errors

    h.setup("""
      const style={f:1,b:1,lw:3.5,dir:0,median:'none',s:false};
      road([[5,75],[100,75]],style);road([[100,75],[195,75]],style);
      road([[100,75],[100,15]],{...style,service:true});
      for(const p of [[18,75],[183,75],[100,23]])make('poi',[p]);
    """)
    result=h.E("""()=>{
      sim.enter();
      const cfg=sim.regionSettings({automatic:false,seed:42,rate:1800,parkShare:0});
      const d=sim.newDistrict([],cfg);
      let tested=false,service=0;
      for(let i=0;i<4600;i++){
        if(i===1700)d.arrivals=false;
        sim.tickRegion(d);
        for(const c of d.cars){
          const g=c.r.gates[c.idx];
          if(!g)continue;
          if(g.e.move.a.g.o.service){
            service++;
            if(c.dynLine!=null||g.refuges.length)throw Error('advanced out of driveway')
          }
          if(tested||!g.e.monitored||!g.e.continuous||c.r.L-g.leave<10)continue;
          // A stopped car filling the receiving lane must prevent a new
          // through grant even on a three-arm priority road.
          const probe=sim.newDistrict([],cfg,d.net);
          const pose=s=>{const body=sim.bodyAt(c.r,s);return {...c,s,body,previous:body,v:0,still:2,permit:false}};
          const head=pose(g.line),tail=pose(g.leave+3);
          tail.id=9001;tail.idx++;tail.r={...c.r,L:tail.s};
          probe.cars=[head,tail];probe.arrivals=false;probe.total=2;
          sim.tickRegion(probe);
          if(head.permit||head.s>g.line+.001||head.blockedBy!==tail.id||head.reason!=='Çıkış dolu')
            throw Error('blocked box '+head.reason);
          for(let k=0;k<300&&probe.cars.length;k++)sim.tickRegion(probe);
          if(probe.failed||probe.done!==2)throw Error('outlet failed to reopen');
          tested=true
        }
        if(!d.arrivals&&!d.cars.length&&!d.queued)break
      }
      sim.exit();return [tested,service,d.done,d.total,d.failed,d.violations]
    }""")
    print(result)
    assert result[0] and result[1]>0 and result[2]==result[3]>0
    assert result[4:]==['',0] and not h.errors

    h.setup("""
      const style={f:1,b:1,lw:3.5,dir:0,median:'none',s:false};
      road([[5,75],[100,75]],style);road([[100,75],[195,75]],style);
      const wide={...style,f:2,b:2,lw:3.75,mw:4,median:'grass'};
      road([[100,75],[100,15]],wide);road([[100,75],[100,145]],wide);
      for(const p of [[18,77],[18,73],[183,73],[183,77],[94,132],[106,132],[94,18],[106,18]])make('poi',[p]);
    """)
    result=h.E("""()=>{
      sim.enter();
      const j=sim.nodes[0],f=sim.prepareFlow(j,sim.presetFlow(j,'high'));
      const moves=new Set();
      for(let i=0;i<6500;i++){
        if(i===2100)f.arrivals=false;
        sim.tickFlow(f);
        for(const c of f.cars){
          if(c.dynLine==null)continue;
          if(c.permit||c.s>c.dynLine+.001||c.line.control==='stop')throw Error('invalid hold');
          for(const [q,z] of c.r.conflicts)
            if(c.r.a!==q.a&&c.dynLine>=z.from)throw Error('in conflict');
          if(c.s>c.r.line+.1)moves.add(c.id)
        }
        if(!f.arrivals&&!f.outside&&!f.cars.length)break
      }
      return [moves.size,f.total,f.done,f.failed,f.violations]
    }""")
    print(result)
    assert result[0]>0 and result[1]==result[2]>0 and result[3:]==['',0] and not h.errors

    result=h.E("""()=>{
      const d=sim.newDistrict([],sim.regionSettings({automatic:false,rate:2600,seed:42,parkShare:0}));
      const lines=new Map(),advanced=new Set();
      for(let i=0;i<7000;i++){
        if(i===2100)d.arrivals=false;
        sim.tickRegion(d);
        for(const c of d.cars){
          const g=c.r.gates[c.idx];
          if(!g)continue;
          if(!lines.has(g))lines.set(g,g.line);
          if(g.line!==lines.get(g))throw Error('modified shared route');
          if(c.dynLine==null)continue;
          if(c.permit||!g.refuges.includes(c.dynLine)||c.s>c.dynLine+.001)throw Error('unsafe advance');
          for(const [q,z] of g.e.zones)
            if(g.e.a!==q.a&&c.dynLine>=g.enter+z.from&&c.dynLine<=g.enter+z.to)throw Error('waiting inside crossing');
          if(c.s>g.line+.1)advanced.add(c.id)
        }
        if(!d.arrivals&&!d.cars.length&&!d.queued)break
      }
      sim.exit();
      return [advanced.size,d.done,d.total,d.failed,d.violations]
    }""")
    print(result)
    assert result[0]>0 and result[1]==result[2]>0 and result[3:]==['',0] and not h.errors

    h.setup("""
      const style={f:1,b:1,lw:3.5,dir:0,median:'none',s:false};
      const a=road([[5,75],[82,75]],style);
      road([[82,75],[98,75]],style);
      const b=road([[98,75],[195,75]],style);
      road([[82,75],[82,135]],style);road([[98,75],[98,15]],style);
      const start=make('busStop',[],{rid:a.id,side:1,at:.5});
      const end=make('busStop',[],{rid:b.id,side:1,at:.5});
      make('bus',[],{via:[start.id,end.id],headway:1});
      for(const p of [[18,75],[183,75],[82,124],[98,21]])make('poi',[p]);
    """)
    result=h.E("""()=>{
      doc.simulation={rules:[],driving:'aggressive'};sim.enter();
      const d=sim.newDistrict([],sim.regionSettings({automatic:false,rate:1200,seed:5,parkShare:0}));
      const bus=d.ops.runs[0];
      if(!bus)throw Error(d.net.ops.warnings.join());
      if(bus.r.len<=6||bus.r.gates[0].last!==1)throw Error('missing linked bus route');
      for(let i=0;i<7000;i++){
        if(i===2400)d.arrivals=false;
        sim.tickRegion(d);
        for(const c of d.cars)if(c.bus){
          if(c.dynLine!=null)throw Error('bus in car-sized refuge');
          for(const t of d.cars)if(c!==t&&sim.overlaps(c.body,t.body,.001))throw Error('bus contact')
        }
        if(!d.arrivals&&!d.cars.length&&!d.queued)break
      }
      return [bus.started,d.ops.finished,d.done,d.total,d.failed,d.violations]
    }""")
    print(result)
    assert result[0]==result[1]>=2 and result[2]==result[3]>0
    assert result[4:]==['',0] and not h.errors
