"""Regression for native and compatibility backdrop behavior in the three engines."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread
import importlib.util
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location("ui",root/"ui.test.py");u=importlib.util.module_from_spec(spec);spec.loader.exec_module(u)
srv=ThreadingHTTPServer(("127.0.0.1",0),partial(u.Handler,directory=str(root)));Thread(target=srv.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{srv.server_port}/"
try:
 with sync_playwright() as pw:
  for engine in ('chromium','firefox','webkit'):
   b=getattr(pw,engine).launch()
   c=b.new_context(viewport={'width':390,'height':844});c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
   p=c.new_page();p.add_init_script(u.MOCK);p.goto(url+'?examples=1');p.wait_for_function("document.querySelector('#quickList').options.length>=7")
   p.locator('#settings').click(); modal=p.locator('#appearance');assert modal.evaluate('e=>e.open')
   native=p.evaluate("'closedBy' in HTMLDialogElement.prototype")
   r=modal.bounding_box()
   p.mouse.move(r['x']+10,r['y']+10);p.mouse.down();p.mouse.move(1,1,steps=3);p.mouse.up()
   assert modal.evaluate('e=>e.open'),(engine,'drag out closed')
   p.mouse.click(1,1);assert not modal.evaluate('e=>e.open'),(engine,'outside failed')
   modal.evaluate("e=>{e.setAttribute('closedby','closerequest');e.showModal()}")
   p.mouse.click(1,1);assert modal.evaluate('e=>e.open'),(engine,'optout failed')
   p.keyboard.press('Escape');assert not modal.evaluate('e=>e.open'),(engine,'Escape failed')
   print("PASS",engine,"native closedBy:",native,"drag-out preserved, click closes, opt-out, Escape",flush=True)
   b.close()
finally:srv.shutdown()

