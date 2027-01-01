"""L006 native modal harness: common anatomy, scroll boundaries and light dismiss."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread
import importlib.util, sys
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location("ui",root/"ui.test.py")
u=importlib.util.module_from_spec(spec);spec.loader.exec_module(u)
dest=Path(sys.argv[1]) if len(sys.argv)>1 else None
if dest: dest.mkdir(parents=True,exist_ok=True)
srv=ThreadingHTTPServer(("127.0.0.1",0),partial(u.Handler,directory=str(root)));Thread(target=srv.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{srv.server_port}/"
errors=[]
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch()
  for width,height in [(1440,900),(390,844),(320,480)]:
   c=b.new_context(viewport={"width":width,"height":height},has_touch=width<500)
   c.route("**/*",lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
   pg=c.new_page();pg.add_init_script(u.MOCK);pg.goto(url+'?examples=1');pg.wait_for_function("document.querySelector('#quickList').options.length>=7")
   for skin in ("carbon","arctic","pulse"):
    pg.locator("#skin").select_option(skin)
    for name in ("drawer","editor","library","appearance"):
     # open through the actual user controls (drawer is also the parent of editor/library).
     if name=="drawer": pg.locator("#openQueue").click()
     elif name=="editor": pg.locator("#openQueue").click(); pg.wait_for_timeout(250);pg.locator("#add").click()
     elif name=="library": pg.locator("#openQueue").click();pg.wait_for_timeout(250);pg.locator("#files").click()
     else: pg.locator("#settings").click()
     modal=pg.locator("#"+name);pg.wait_for_timeout(260)
     result=modal.evaluate("""e=>{const h=e.querySelector(':scope > .ts-modal__header'),b=e.querySelector(':scope > .ts-modal__body'),f=e.querySelector(':scope > .ts-modal__footer');const r=e.getBoundingClientRect(),s=getComputedStyle;return {h:!!h,b:!!b,f:!!f,common:e.classList.contains('ts-modal'),open:e.open,scroll:b?s(b).overflowY:'',outer:s(e).overflowY,footer:f?f.getBoundingClientRect().bottom:0,head:h?h.getBoundingClientRect().top:0,bottom:r.bottom,top:r.top,hasTitle:!!e.getAttribute('aria-labelledby'),closedby:e.getAttribute('closedby')}}""")
     def check(cond,label):
      if not cond: errors.append((width,skin,name,label))
     check(result['h'] and result['b'] and result['f'] and result['common'] and result['hasTitle'],"direct common slots")
     check(result['scroll'] in ('auto','scroll') and result['outer']=='hidden',"body scroll, outer fixed")
     check(0<=result['head'] and result['footer']<=min(height,result['bottom'])+1,"chrome visible")
     if result['b']:
      modal.locator(':scope > .ts-modal__body').evaluate("e=>{const div=document.createElement('div');div.id='test-tall';div.style.height='1200px';div.style.flexShrink='0';e.appendChild(div);e.scrollTop=0}")
      visible=modal.locator(':scope > .ts-modal__footer').bounding_box()
      scroll=modal.locator(':scope > .ts-modal__body').evaluate("e=>{e.scrollTop=e.scrollHeight;return e.scrollTop}")
      check(scroll>0,"body actually scrolls")
      after=modal.locator(':scope > .ts-modal__footer').bounding_box()
      check(abs(visible['y']-after['y'])<1,"footer stable under overflow")
      modal.locator("#test-tall").evaluate("e=>e.remove()")
      modal.locator(':scope > .ts-modal__body').evaluate("e=>e.scrollTop=0")
      if name=="library":
       columns=modal.evaluate("e=>{e.style.setProperty('--ts-modal-content-columns','repeat(2,minmax(0,1fr))');const b=e.querySelector('.ts-modal__body');const n=getComputedStyle(b).gridTemplateColumns.split(' ').length;e.style.removeProperty('--ts-modal-content-columns');return n}")
       check(columns==2,"layout columns via scoped token")
     if dest: pg.screenshot(path=str(dest/f"{width}-{skin}-{name}.png"))
     # Click an actual empty header area, not a control, should not dismiss.
     r=modal.bounding_box();pg.mouse.click(r['x']+min(25,r['width']/6),r['y']+15)
     check(modal.evaluate("e=>e.open"),"inside stays open")
     # Backdrop click must close just top modal.
     if r['x']>2: x=1; y=min(height-2,r['y']+20)
     else: x=width-1;y=1
     pg.mouse.click(x,y);pg.wait_for_timeout(220)
     check(not modal.evaluate("e=>e.open"),"backdrop closes")
     # Cleanup if baseline fails; keep all cases observable.
     if modal.evaluate("e=>e.open"): modal.evaluate("e=>e.close()")
     if name in ("editor","library"):
      check(pg.locator("#drawer").evaluate("e=>e.open"),"underlying drawer preserved")
      pg.locator("#drawer").evaluate("e=>e.close()")
     pg.wait_for_timeout(220)
    # Explicit opt-out must not close from backdrop, then restore behavior.
    app=pg.locator("#appearance")
    app.evaluate("e=>{e.setAttribute('closedby','closerequest');e.showModal()}")
    pg.wait_for_timeout(80);pg.mouse.click(1,1)
    if not app.evaluate("e=>e.open"):errors.append((width,skin,"appearance","opt-out"))
    app.evaluate("e=>{if(e.open)e.close();e.setAttribute('closedby','any')}")
    print(width,skin,"modal cases",flush=True)
   c.close()
  b.close()
finally:srv.shutdown()
assert not errors,errors

