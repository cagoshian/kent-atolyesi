"""Conflicting merge orders and folded inside kerb paths under high demand."""
from harness import APP, browser_session

with browser_session('road_clearance') as h:
    api = 'makePath,driver,regionalMotion,preventContact,approachCurb,'
    html = APP.read_text(encoding='utf8').replace('return {neighbourhoodDemo,','return {'+api+'neighbourhoodDemo,')
    h.p.route('**/clearance.html', lambda r: r.fulfill(body=html, content_type='text/html'))
    h.p.goto('http://localhost/clearance.html')
    results = h.E("""()=>{
      const d={clock:10,cfg:{seed:4},fast:true,ops:{slots:[]},parking:{spaces:[],merging:[],flows:new Map()},px:1};
      const road={},b={};
      function create(id,change,pts){
        const way=sim.makePath(pts),L=way.L,section={start:0,end:L,level:0,e:{change,b,road,d:1}};
        const r={way,L,px:1,len:4.25,wid:1.78,sections:[section],parkOut:0,parkIn:Infinity,
          effects:[],posted:[],rows:[],gates:[],streets:[],limits:[8],ds:L+1};
        return sim.driver(d,{id,r,s:0,v:0,body:sim.bodyAt(r,0),section,still:0,idx:0,blockedBy:0})
      }
      // The car with the nose in front has the longer remaining path.
      const forward=create(98,false,[[0,0],[15.5,0]]);
      const changing=create(280,true,[[.35,2.65],[2.35,2.65],[9,0],[15.5,0]]);
      if(changing.r.L<=forward.r.L)throw Error('invalid fixture');
      d.cars=[changing,forward];
      for(const c of d.cars)sim.regionalMotion(d,c);
      sim.preventContact(d);
      function pull(length){
        const ps=Array.from({length:33},(_,i)=>[i*.4,0]);
        for(let i=1;i<=length;i++)ps.push([12.8,i*.4]);
        const g=shape({p:[[0,0],[12.8,0],[12.8,9]],k:'road',dir:1,lw:4.8,f:1,b:0,pockets:[]});
        sim.approachCurb(ps,[{e:{road:g,d:1},start:0,end:12.8+length*.4}],1);
        for(let i=1;i<ps.length;i++){
          const axis=i<=32?0:1;
          if(ps[i][axis]-ps[i-1][axis]<.095)throw Error('folded pull-over')
        }
        return 12.8-ps.at(-1)[0]
      }
      return [forward.nextS,changing.nextS,changing.blockedBy,pull(12),pull(4)]
    }""")
    print(results)
    assert results[0]>0 and results[1:3]==[0,98]
    assert 0<results[3]<.55 and results[4]==0 and not h.errors
