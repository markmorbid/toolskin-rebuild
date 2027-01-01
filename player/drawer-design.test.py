"""L008: constrained text and responsive drawer composition, real DOM."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread
import importlib.util,sys
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location("ui",root/"ui.test.py")
u=importlib.util.module_from_spec(spec);spec.loader.exec_module(u)
dest=Path(sys.argv[1]) if len(sys.argv)>1 else None
if dest: dest.mkdir(parents=True,exist_ok=True)
srv=ThreadingHTTPServer(("127.0.0.1",0),partial(u.Handler,directory=str(root)));Thread(target=srv.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{srv.server_port}/"; errors=[]
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch()
  for width,height in [(320,480),(390,844),(1440,900)]:
   c=b.new_context(viewport={"width":width,"height":height},has_touch=width<500)
   c.route("**/*",lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
   pg=c.new_page();pg.add_init_script(u.MOCK);pg.goto(url+'?examples=1');pg.wait_for_function("document.querySelector('#quickList').options.length>=7")
   for skin in ("carbon","arctic","pulse"):
    pg.locator("#skin").select_option(skin);pg.locator("#openQueue").click();pg.wait_for_timeout(350)
    data=pg.evaluate("""() => {
      const get=s=>document.querySelector(s), info=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {x:r.x,y:r.y,w:r.width,h:r.height,b:r.bottom,white:s.whiteSpace,bg:s.backgroundColor,flow:s.textOverflow,sw:e.scrollWidth,cw:e.clientWidth}};
      const n=get('#drawer .name'), sel=get('#lists'), selected=sel.querySelector('selectedcontent');
      return {drawer:info(get('#drawer')),nav:info(get('#drawer nav')),buttons:[...get('#drawer nav').querySelectorAll('button:not([hidden])')].filter(e=>e.offsetWidth).map(info),title:info(n),author:info(get('#drawer .author')),select:info(sel),selected:selected?info(selected):null,footer:info(get('#drawer footer')),rows:info(get('#rows')),search:info(get('#filter')),browse:info(get('#browse')),tools:info(get('#playlistTools')),stripe:getComputedStyle(get('.row[aria-current=true]')).boxShadow}
    }""")
    def check(ok,label):
     if not ok: errors.append((width,skin,label))
    check(data["title"]["white"]=="nowrap" and data["title"]["flow"]=="ellipsis","track title single line")
    check(data["author"]["white"]=="nowrap","artist single line")
    check(data["selected"] and data["selected"]["white"]=="nowrap" and data["selected"]["flow"]=="ellipsis" and data["selected"]["h"]>0 and pg.locator("#lists selectedcontent").inner_text()==pg.locator("#lists").evaluate("e=>e.selectedOptions[0].textContent"),"selectedcontent truncates")
    check(data["nav"]["bg"] in ("rgba(0, 0, 0, 0)","transparent"),"nav no stray background")
    check(data["stripe"]=="none","no arbitrary selected stripe")
    check(all(abs(i["y"]-data["buttons"][0]["y"])<1 and abs(i["h"]-data["buttons"][0]["h"])<1 for i in data["buttons"]),"toolbar one aligned row")
    check(data["footer"]["b"]<=height+1 and data["rows"]["b"]<=data["footer"]["y"]+1,"visible footer, scrollable rows")
    if width==320: check(data["drawer"]["w"]>=300,"compact drawer uses available width")
    check(data["drawer"]["sw"]<=data["drawer"]["cw"]+1,"no horizontal overflow")
    if dest: pg.mouse.move(1,1);pg.screenshot(path=str(dest/f"{width}-{skin}-drawer.png"))
    if width==320 and skin=="carbon":
     sel=pg.locator("#lists")
     old=sel.input_value()
     sel.select_option(index=1)
     check(sel.locator("selectedcontent").inner_text()==sel.evaluate("e=>e.selectedOptions[0].textContent"),"changed native selection label")
     sel.select_option(old)
     long=sel.evaluate("""async e=>{const {prepareSelect}=await import("/assets/js/forms.js?v=20261226-anti-default3");const v=e.value,o=new Option('Nombre de playlist extremadamente largo para verificar el truncado sin cambiar de alto','__test');e.add(o);e.value='__test';prepareSelect(e);const l=e.querySelector('selectedcontent'),h=l.getBoundingClientRect().height,result={text:l.textContent,scroll:l.scrollWidth,width:l.clientWidth,height:h};e.value=v;o.remove();prepareSelect(e);return result}""")
     check(long["text"].startswith("Nombre de playlist") and long["scroll"]>long["width"] and long["height"]<25,"real long label is ellipsized in one line")
    pg.locator("#dismiss").click();pg.wait_for_timeout(250)
    print(width,skin,data,flush=True)
   c.close()
  b.close()
finally:srv.shutdown()
assert not errors,errors
