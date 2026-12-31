"""Measure the same cars from outside the engine and check the UI and reset."""
from harness import browser_session

with browser_session('tripstats') as h:
    h.E("""()=>{loadDoc(parseDoc(clone(PARK_DEMO)));sim.enter()}""")
    h.sa('city')
    report=h.E("""()=>{
      const d=sim.district,waits=[],stops=new Map();
      let moving=0,stopped=0,queue=0,done=0;
      for(let k=0;k<8000;k++){
        if(k===2400)d.arrivals=false;
        sim.tickRegion(d);
        if(d.failed)throw Error(d.failed);
        for(const c of d.cars)if(!c.bus){
          if(c.born===k)waits.push(c.born-c.created);
          if(c.v<1/3.6)stops.set(c.id,(stops.get(c.id)||0)+1)
        }
        for(const q of d.recent.slice(0,d.done-done)){
          if(q.queue+q.stopped+q.moving!==Math.round(q.time*10))throw Error('trip total');
          if(Math.abs(q.stopped-(stops.get(q.id)||0))>1)throw Error('stopped time');
          queue+=q.queue;stopped+=q.stopped;moving+=q.moving
        }
        done=d.done;
        if(!d.arrivals&&d.total===d.done)break
      }
      const t=d.times;
      if(t.stopped!==stopped||t.queue!==queue||t.moving!==moving||queue+stopped+moving!==Math.round(d.elapsed*10))throw Error('total');
      if(t.started!==waits.length||Math.max(...waits)!==t.longest||t.wait!==waits.reduce((s,n)=>s+n,0))throw Error('starts');
      return [d.done,d.total,t.started,t.moving,t.stopped,t.wait]
    }""")
    print(report)
    assert report[0]==report[1]==report[2]>0 and min(report[3:5])>0
    h.sa('results')
    body=h.p.locator('#dialog').inner_text()
    assert 'Kalkış öncesi' in body and 'Yolda duruş' in body and 'Müdahale edilen bekleme halkası' in body
    assert 'NaN' not in body and 'undefined' not in body
    h.p.locator('#dialog details').evaluate_all('(items)=>items.forEach(e=>e.open=true)')
    assert h.E('''()=>{const box=document.querySelector('#dialog .fxReport');
      return box.scrollWidth<=box.clientWidth+1 && !!box.querySelector('details .rgLog')}''')
    h.E('()=>closeDialog()')
    # A source with no departures must still be visible, including when
    # several sources share the same queue. Opening the report is read-only.
    h.E('''()=>{
      const d=sim.district;
      d.queues.set({},[{origin:{name:'Durak <A>'},created:d.clock-800},
                       {origin:{name:'Meydan'},created:d.clock-400}]);
      d.queued=2
    }''')
    h.sa('results')
    details=h.p.locator('#dialog .fxReport details').first
    details.locator('summary').click()
    text=details.inner_text()
    assert 'Durak <A>' in text and 'Meydan' in text and '1 dk 20,0 sn' in text
    assert h.E('sim.district.queued===2')
    h.E('()=>closeDialog()')
    h.sa('restart')
    assert h.E('sim.district.times.started===0 && sim.district.times.sources.size===0')
    assert not h.errors
