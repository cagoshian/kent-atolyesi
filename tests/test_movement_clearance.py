"""Gate geometry and outlet reservations independent of vehicle IDs or seeds."""
from harness import APP, browser_session


with browser_session('movement_clearance') as h:
    api = 'refineStop,sharedOutlet,fitsGap,makePath,'
    src = APP.read_text(encoding='utf-8').replace(
        'return {neighbourhoodDemo,', 'return {' + api + 'neighbourhoodDemo,')
    h.p.route('**/movement.html', lambda r: r.fulfill(body=src, content_type='text/html'))
    h.p.goto('http://localhost/movement.html')
    result = h.E("""()=>{
      const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
      const out={arm:{idx:3}};
      const a={a:{},b:out},b={a:{},b:out};
      assert(sim.sharedOutlet(a,b),'two approaches to one lane');
      assert(!sim.sharedOutlet(a,{...b,b:{arm:out.arm}}),'different lanes on one road');
      assert(!sim.sharedOutlet(a,a),'same queue');
      const f={fast:true,j:{},closed:new Set()};
      assert(!sim.fitsGap(f,{r:a},{r:b}),'standalone merge uses a forecast');

      // A car on the horizontal approach has to wait upstream of a turning body.
      const way=sim.makePath([[0,0],[30,0]]);
      const path={start:0,length:30,end:30,route:{way,px:1}};
      const turn={x:26.6,y:0,u:0,v:1};
      const blocked=u=>sim.overlaps(sim.bodyAt(path.route,30-u),turn,.32);
      const stop=sim.refineStop(6.48,[path],[[turn]]);
      assert(blocked(6.48)&&!blocked(stop)&&blocked(stop-.101),'check the final pose');
      assert(sim.refineStop(8,[path],[[turn]])===8,'keep an already safe position');
      assert(sim.refineStop(6.48,[{...path,end:6.5}],[[turn]])===6.5,'respect approach limit');
      return stop
    }""")
    print(result)
    assert not h.errors, h.errors
