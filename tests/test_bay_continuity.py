"""Both sides of a road split must agree on which kerb is open."""
from pathlib import Path
from harness import browser_session

with browser_session(Path(__file__).stem) as h:
    E = h.E
    options = """
      const style={dir:1,f:1,b:1,lw:4,median:'none',s:false};
      const t={kind:'parking',side:1,at:.75,len:40,w:2.5,taper:5,count:0,paint:true};
    """
    def ends():
        return E("""()=>roads.filter(g=>g.o.pockets.length).map(g=>{
          const t=g.o.pockets[0];return [bayRatio(g,t,0),bayRatio(g,t,g.L)]
        })""")

    h.setup(options + """
      road([[10,75],[90,75]],{...style,pockets:[t]});
      road([[170,75],[90,75]],{...style,dir:-1});
      road([[90,75],[90,20]],{...style,dir:0,lw:2});
    """)
    E('()=>selectId(roads[0].o.id,0)')
    h.act('bayExtend')
    assert ends() == [[0,1],[0,1]], ends()
    assert E('roads[1].o.pockets[0].side===-1')
    h.key('Control+z')
    assert ends() == [[0,0]]
    E('()=>selectId(roads[0].o.id,0)')
    h.act('bayExtend')
    h.roundtrip()
    assert ends() == [[0,1],[0,1]]
    E('()=>selectId(roads[1].o.id,0)')
    h.setting('p.continuous',False)
    h.roundtrip()
    assert ends() == [[0,0],[0,0]]
    E("""()=>{roads[1].o.pockets[0].continuous=true;roads[2].o.p[1][1]=140;render()}""")
    assert ends() == [[0,0],[0,0]]
    h.setup(options + """
      road([[10,75],[170,75]],{...style,pockets:[{...t,kind:'minibus',at:.5,len:70}]});
    """)
    E('()=>splitRoad([90,75],null,false)')
    assert ends() == [[0,1],[1,0]], ends()
    h.roundtrip()
    assert ends() == [[0,1],[1,0]]
    E('()=>{roads[1].o.pockets[0].kind="parking";render()}')
    assert ends() == [[0,0],[0,0]]
    h.setup(options + """
      const g=road([[10,75],[170,75]],{...style,pockets:[{...t,len:80,at:.5,count:12}]});
      const b=road([[90,75],[90,20]],{...style,dir:0,lw:2});
      bakeNetwork(new Set([b.id]));
    """)
    assert ends() == [[0,1],[1,0]], ends()
    assert E('roads.flatMap(g=>g.o.pockets).reduce((n,t)=>n+t.count,0)') == 12
    assert not h.errors
