"""L005: verify wrapper/picker independence, configurable weights, checkmark spacing and brand container."""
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
  for width,height in [(1440,900),(700,800),(390,844),(320,640)]:
   c=b.new_context(viewport={"width":width,"height":height},has_touch=width<500)
   c.route("**/*",lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
   pg=c.new_page();pg.add_init_script(u.MOCK);pg.goto(url+'?examples=1');pg.wait_for_function("document.querySelector('#quickList').options.length>=7")
   for skin in ("carbon","arctic","pulse"):
    pg.locator("#skin").select_option(skin)
    pg.wait_for_timeout(250)
    select=pg.locator("#quickList")
    if not pg.evaluate("CSS.supports('appearance','base-select')"): raise AssertionError("base-select required")
    idle=select.evaluate("""e=>{const g=getComputedStyle;return {control:g(e).borderRadius,weight:g(e).fontWeight,arrow:g(e,'::picker-icon').rotate,picker:g(e,'::picker(select)').borderRadius}}""")
    brand=pg.evaluate("""()=>{const h=document.querySelector('main > header'),b=h.querySelector('.ts-brand'),r=h.getBoundingClientRect();return {exists:!!b,icon:!!h.querySelector('svg.brand')&&h.querySelector('svg.brand').getBoundingClientRect().width>0,name:!!b?.querySelector('strong')&&b.querySelector('strong').getBoundingClientRect().width>0,system:!!b?.querySelector('small')&&b.querySelector('small').getBoundingClientRect().width>0,container:b?getComputedStyle(b).containerName:'none',width:b?.getBoundingClientRect().width||0,fit:[...h.children].filter(x=>x.getBoundingClientRect().width>0).every(x=>x.getBoundingClientRect().right<=r.right+1 && x.getBoundingClientRect().left>=r.left-1)}}""")
    select.click();pg.wait_for_function("document.querySelector('#quickList').matches(':open')")
    pg.wait_for_function("getComputedStyle(document.querySelector('#quickList'),'::picker-icon').rotate==='90deg'",timeout=2000)
    actual=select.evaluate("""e=>{const g=getComputedStyle, a=e.selectedOptions[0],b=[...e.options].find(o=>!o.selected), mark=g(b,'::checkmark');return {picker:g(e,'::picker(select)').borderRadius,selected:g(a).fontWeight,unselected:g(b).fontWeight,margin:mark.marginInlineEnd,padding:mark.paddingInlineEnd,arrow:g(e,'::picker-icon').rotate}}""")
    print(width,skin,idle,actual,brand,flush=True)
    def require(condition,label):
     if not condition: errors.append((width,skin,label))
    require(idle['control']=='0px' and float(actual['picker'].removesuffix("px"))>0,"independent picker radius")
    require(idle['weight']=='400' and actual['unselected']=='400' and actual['selected']=='700',"weight default/checked")
    require(actual['margin']=='0px' and actual['padding']=='0px',"checkmark end inset")
    require(idle['arrow']=='0deg' and actual['arrow']=='90deg',"arrow angles")
    require(brand['exists'] and brand['icon'] and brand['fit'] and brand['container']=='ts-brand',"brand containment")
    if width<=390: require(not brand['name'] and not brand['system'],"compact brand icon only")
    if width>=1440: require(brand['name'] and brand['system'],"wide brand text")
    if dest: pg.screenshot(path=str(dest/f'{width}-{skin}-picker.png'))
    pg.keyboard.press("Escape"); pg.wait_for_function("!document.querySelector('#quickList').matches(':open')")
    pg.wait_for_function("getComputedStyle(document.querySelector('#quickList'),'::picker-icon').rotate==='0deg'",timeout=2000)
    pg.mouse.move(1,1)
    select.evaluate("e=>e.blur()")
    if dest: pg.screenshot(path=str(dest/f'{width}-{skin}-idle.png'))
    # Set picker radius and option weights at the instance scope, not CSS properties.
    v=select.evaluate("""e=>{const g=getComputedStyle; e.style.setProperty('--ts-select-picker-radius','13px');e.style.setProperty('--ts-select-fw','500');e.style.setProperty('--ts-option-fw','500');e.style.setProperty('--ts-option-fw-checked','600');const r={picker:g(e,'::picker(select)').borderRadius,control:g(e).borderRadius,select:g(e).fontWeight,option:g([...e.options].find(o=>!o.selected)).fontWeight,checked:g(e.selectedOptions[0]).fontWeight};for(const t of ['--ts-select-picker-radius','--ts-select-fw','--ts-option-fw','--ts-option-fw-checked'])e.style.removeProperty(t);return r}""")
    require(v['picker']=='13px' and v['control']=='0px' and v['select']=='500' and v['option']=='500' and v['checked']=='600',"scoped token control")
   c.close()
  b.close()
finally:srv.shutdown()
assert not errors,errors

