"""Shared isolated browser for editor and simulation regression tests."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from contextlib import contextmanager
from types import SimpleNamespace
import os

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / 'dist/index.html'
FIXTURES = ROOT / 'tests/fixtures'

@contextmanager
def browser_session(name):
 artifacts = ROOT / 'test-results' / name
 artifacts.mkdir(parents=True, exist_ok=True)
 with sync_playwright() as pw:
  b=pw.chromium.launch(**({'executable_path': os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {}))
  p=b.new_page(viewport={'width':1440,'height':900},accept_downloads=True,offline=True)
  errors=[]
  p.on('pageerror',lambda e: (errors.append(e.stack),print(e.stack)))
  p.on('console',lambda e:print('console',e.type,e.text[:180]) if e.type in ('error','warning') else None)
  def dialog(d):
   if d.type=='alert':errors.append(d.message)
   print('dialog',d.message)
   d.accept()
  p.on('dialog',dialog)
  p.set_default_timeout(25000)
  p.goto(APP.as_uri());p.wait_for_timeout(200)
  E=p.evaluate;key=p.keyboard.press
  def point(x,y):
   return E('([a,b])=>[a*z+tx+v.getBoundingClientRect().left,b*z+ty+v.getBoundingClientRect().top]',[x,y])
  def click(x,y):
   p.mouse.click(*point(x,y))
  def drag(a,b):
   p.mouse.move(*point(*a));p.mouse.down();p.mouse.move(*point(*b),steps=6);p.mouse.up()
  def tool(k):p.locator('[data-tool="'+k+'"]').click()
  def act(k,extra=''):p.locator('[data-act="'+k+'"]'+extra).first.click()
  def step(k,d=1):act('step','[data-key="'+k+'"][data-d="'+str(d)+'"]')
  def prop(k,v):act('prop','[data-key="'+k+'"][data-v="'+str(v)+'"]')
  def setting(k,v):
   el=p.locator('[data-prop="'+k+'"]')
   tp=el.evaluate('e=>e.type')
   if tp=='select-one':el.select_option(str(v))
   elif tp=='checkbox':el.set_checked(v)
   else:
    el.fill(str(v));el.press('Enter')
  def draw(k,pts):
   tool(k)
   for po in pts: click(*po)
   if len(pts)>1:key('Enter')
   assert E('sel()?.k')==k,(k,E('[tool,pts,sel()?.k]'))
  def dl(k,f):
   with p.expect_download(timeout=6000) as d:act(k)
   d.value.save_as(f)

  def snap(name):
   p.wait_for_timeout(160);p.screenshot(path=str(artifacts/(name+'.png')))
  def example(**opts):
   return E((FIXTURES/'cases.js').read_text(),opts)
  def scene(name,x=0,y=0,w=270,h=320,scale=.15,ratio=2.15):
   p.evaluate("""({x,y,w,h,scale,ratio})=>{
     z=ratio/scale;
     tx=0.5*v.clientWidth-w*ratio/2-x*ratio;ty=0.5*(v.clientHeight-32)-h*ratio/2-y*ratio;
     camera()
   }""",dict(x=x,y=y,w=w,h=h,scale=scale,ratio=ratio))
   x0,y0=point(x*scale,y*scale)
   p.screenshot(path=str(artifacts/(name+'.png')),clip={'x':x0,'y':y0,'width':w*ratio,'height':h*ratio})
  def sa(k,i=None,which=0):
   p.locator('[data-sim="'+k+'"]'+('' if i==None else '[data-i="'+str(i)+'"]')+':visible').nth(which).click(timeout=4500)
  def jump():
   sa("jump")
   p.locator('[data-sim=pauseJump]').wait_for(state='detached',timeout=30000)
  def state():
   return E('()=>{const d=sim.district;return d&&[d.net.origins.length,d.net.places.length,d.zone.length,d.clock,d.total,d.done,d.queued,d.cars.length,d.fast,d.holds,d.passes,d.failed]}')
  p.set_default_timeout(6000)
  def fresh():
   E("""()=>{const d=newDoc(200,155,'Yeni ağ'); d.scale=1; d.unit='m';Object.assign(mainStyle,clone(templates.road));loadDoc(d)}""")
  def graph():
   return E("""()=>[roads.length,[...jointTable.values()].map(q=>[q.arms.length,q.p.map(x=>Math.round(x*10)/10)]),roadLinks.length,doc.items.filter(o=>o.k==='median').map(o=>geoms.get(o.id).isle.runs.length)]""")
  p.set_default_timeout(8000)
  def setup(code):
   fresh()
   E("""()=>{const make=(k,p,opts={})=>{const q=item(k,p,{...clone(templates[k]),...opts});doc.items.push(q);return q};
   const div={f:2,b:2,lw:3,mw:2,median:'grass',outline:true};
   const road=(p,opts={})=>make("road",p,{...div,...opts}); doc.network=1;doc.snap=true;
   """+code+""";render();preview()}""")
  def roundtrip():
   E("()=>loadDoc(parseDoc(JSON.parse(JSON.stringify(doc))))")
  def take(name):
   p.wait_for_timeout(120)
   b=p.locator("#canvas").bounding_box()
   p.screenshot(path=str(artifacts/(name+'.png')),clip=b)

  yield SimpleNamespace(p=p,E=E,key=key,point=point,click=click,drag=drag,tool=tool,act=act,step=step,prop=prop,setting=setting,draw=draw,dl=dl,snap=snap,example=example,scene=scene,sa=sa,jump=jump,state=state,fresh=fresh,graph=graph,setup=setup,roundtrip=roundtrip,take=take,errors=errors)
  b.close()
