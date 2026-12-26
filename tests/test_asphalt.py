"""Asphalt boundaries must not fold when a straight road meets a curved one twice."""
from pathlib import Path
from harness import browser_session

with browser_session(Path(__file__).stem) as h:
    E = h.E
    h.setup("""
    const style={dir:1,f:1,lw:4,outline:false,s:false,median:'none'};
    road([[15,64],[40,64],[66,74],[124,74],[150,64],[177,64]],style);
    road([[15,60],[177,60]],style);
    // A deck above the fill must never capture its edges.
    road([[15,60],[177,60]],{...style,level:1});
    """)
    E("""()=>{
      const g=roads[0],ps=offList(pathFrames(g),s=>outer(g,-1,s)).slice(1,-1);
      ps.reverse();
      doc.items.push(item('apron',ps,{radius:0,curb:'none',hidePaint:true}));
      render()
    }""")
    check = """()=>{
      const o=doc.items.at(-1),before=JSON.stringify(o),joins=new Map();
      const path=apronJoinPath(o,joins),surface=new Path2D(path);
      const ctx=document.createElement('canvas').getContext('2d');
      const hits=[[42,62.2],[90,63],[90,70],[145,63]].map(p=>ctx.isPointInPath(surface,...p));
      const [arc,flat,deck]=doc.items;
      const a=joins.get(arc.id+'/'+(arc.p[0][0]<arc.p.at(-1)[0]?-1:1));
      const b=joins.get(flat.id+'/'+(flat.p[0][0]<flat.p.at(-1)[0]?1:-1));
      return hits.every(Boolean)&&!ctx.isPointInPath(surface,90,80)&&
        a?.length===3&&b?.length===1&&joins.size===2&&before===JSON.stringify(o)&&
        drawingLayers().some(([key,svg])=>key==='Zemin · Yol kaplaması'&&svg.includes(path))
    }"""
    for _ in range(2):
        for _ in range(2):
            assert E(check)
            E("()=>roads.reverse()")
            assert E(check)
            E("()=>{doc.items.at(-1).p.reverse();render()}")
        E("()=>{for(const g of roads)g.o.p.reverse();render()}")
        h.roundtrip()
    assert E("""()=>{
      sim.compile();
      const net=sim.regionNetwork([],sim.regionSettings({}));
      return net.clear([90,67],[1,0],0)&&!net.clear([90,67],[1,0],1)
    }""")
    # A rounded free edge retains its quadratic arc. An unrelated deck
    # directly underneath or above this piece cannot cut its edge paint.
    E("""()=>{
      const o=doc.items.at(-1);
      o.p=[[35,62],[130,62],[120,91],[35,91]];o.radius=2;render()
    }""")
    assert E("""()=>{
      const o=doc.items.at(-1),cuts=new Map(),d=apronJoinPath(o,cuts);
      return d.includes('Q')&&cuts.has(doc.items[1].id+'/1')&&!cuts.has(doc.items[2].id+'/1')
    }""")
    assert E("""()=>{
      const o={...doc.items.at(-1),level:-1},cuts=new Map();
      return apronJoinPath(o,cuts)===roundedArea(o.p,o.radius)&&!cuts.size
    }""")
    # Reject a crossing even when most signed area is still present.
    assert E("""()=>{
      const square=[[0,0],[10,0],[10,10],[0,10]];
      const pinch=[[0,0],[10,0],[10,10],[6,10],[4,7],[5,10],[6,7],[4,10],[0,10]];
      return apronOutlineValid(square,200)&&!apronOutlineValid(pinch,200)&&
        !apronOutlineValid(square,-200)&&!apronOutlineValid(square,500)
    }""")
    # Extremely narrow patches can have all points snapped to one line.
    # Fall back before changing the caller's stripe cuts.
    h.setup("""
    road([[15,60],[170,60]],{dir:1,f:1,lw:4,median:'none'});
    make('apron',[[40,62],[70,62],[70,62.08],[40,62.08]],{radius:0})
    """)
    assert E("""()=>{
      const o=doc.items.at(-1),cuts=new Map([['prior',[[0,1]]]]);
      const d=apronJoinPath(o,cuts);
      return d===polygon(o.p)&&cuts.size===1&&cuts.has('prior')
    }""")
    assert not h.errors
