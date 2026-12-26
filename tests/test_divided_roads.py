from harness import browser_session, FIXTURES
import json
from pathlib import Path

with browser_session(Path(__file__).stem) as h:
 p = h.p
 E = h.E
 key = h.key
 click = h.click
 tool = h.tool
 act = h.act
 setting = h.setting
 fresh = h.fresh
 errors = h.errors
 fresh()
 tool('road')
 setting('median','grass')
 assert not p.locator('[data-prop="splitDirections"]').is_checked()
 def roads0():
  return E("doc.items.map(o=>[o.k,o.dir,o.median])")
 click(20,32);click(174,32);key("Enter")
 print(roads0())
 assert roads0()==[['road',0,'grass']]
 tool('road')
 setting('splitDirections',True)
 click(20,107);click(174,107);key("Enter")
 print(roads0())
 assert len(roads0())==4 and {o[1] for o in roads0()[1:]}=={1,-1,None}
 saved=roads0()
 E('()=>loadDoc(parseDoc(JSON.parse(JSON.stringify(doc))))')
 assert saved==roads0()
 E("()=>selectId(doc.items[0].id)")
 act('separatePair')
 assert len(roads0())==6
 key('Control+z')
 assert saved==roads0()
 assert not errors
 print("ok")
