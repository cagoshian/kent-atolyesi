"""Closing the last space in a parking return or a short street refuge."""
import json
from audit_harness import install_audit
from harness import APP, ROOT, browser_session
from parking_matrix import RUN

with browser_session('short_returns') as h:
    api = 'return {neighbourhoodDemo,'
    src = APP.read_text(encoding='utf-8')
    assert src.count(api) == 1
    src = src.replace(api, api+'regionalExit,makePath,shortLotReturn,')
    h.p.route('**/returns.html', lambda r: r.fulfill(body=src, content_type='text/html'))
    h.p.goto('http://localhost/returns.html')
    h.E("""()=>{
      const check=(valid,msg)=>{if(!valid)throw Error(msg)};
      const v=()=>({out:[]}), start=v(),split=v(),end=v();
      const out={exit:{entries:[start]}},into={entry:{entries:[end]}};
      const gates=[{port:out,exit:true},{port:into,enter:true}];
      start.out.push({L:52,b:split});split.out.push({L:9,b:end});
      end.out.push({L:1,b:start});
      check(!sim.shortLotReturn(out,gates),'long or reverse only');
      start.out.push({L:5,b:split});
      check(sim.shortLotReturn(out,gates),'shorter parallel link');
      gates[1].enter=false;
      check(!sim.shortLotReturn(out,gates),'entry disabled');

      const road={},row={g:road,line:16};
      const r={way:sim.makePath([[0,0],[50,0]]),px:1,L:50,len:4.25,gates:[],streets:[row]};
      const g={leave:10,last:0,e:{move:{b:{g:road}}}};
      const c={r},leader={r,body:sim.bodyAt(r,14),v:5,s:14};
      const blocked=()=>sim.regionalExit({cars:[c,leader]},c,g,[]);
      check(blocked()===leader,'moving leader in single refuge');
      row.line=29;
      check(!blocked(),'long receiving lane');
      row.line=16;leader.body=sim.bodyAt(r,27);
      check(!blocked(),'leader cleared the refuge')
    }""")
    assert not h.errors

    install_audit(h)
    plan = json.loads((ROOT/'assets/examples/Kapilar.json').read_text(encoding='utf-8'))
    h.E('p=>{loadDoc(parseDoc(p));doc.simulation.driving="normal";sim.enter()}', plan)
    d = h.E(RUN, ['normal', 1, 1200, 100, 18000, 1800])
    assert d['done'] == d['total'] > 45 and d['maxStop'] < 1800, (d['done'], d['pending'])
    assert not (d['contacts'] or d['audit']['failures'] or d['active'] or d['queued'] or h.errors)
