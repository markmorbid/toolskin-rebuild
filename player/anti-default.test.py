"""L007: default-free native controls, scalable groups, aligned modal chrome."""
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
fixture='''<dialog id="controlFixture" class="ts-modal ts-modal--lg" closedby="any"><header class="ts-modal__header"><strong class="ts-modal__title">Control de inputs</strong></header><div class="ts-modal__body"><div class="ts-form-column-group"><section class="ts-form-column"><p class="ts-group-title-label">Checkboxes</p><div class="ts-checkbox-group"><label class="ts-checkbox-container"><input id="plainCheck" type="checkbox" checked> Activado</label><label class="ts-checkbox-row"><input id="plainOff" type="checkbox"> Inactivo</label><label><input id="plainDisabled" type="checkbox" disabled> Deshabilitado</label></div></section><section class="ts-form-column"><p class="ts-group-title-label">Radio buttons</p><div class="ts-radio-group ts-radio-group--compact"><label class="ts-radio-item"><input type="radio" name="demoRadio" id="radioA" checked> Opción A</label><label class="ts-radio-item"><input type="radio" name="demoRadio" id="radioB"> Opción B</label></div></section></div><label class="ts-checkbox--lg"><input type="checkbox" id="largeCheck" checked> Tamaño grande</label></div><footer class="ts-modal__footer"><button class="ts-btn" id="fixtureClose">Cerrar</button></footer></dialog>'''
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
    def check(cond,label):
     if not cond: errors.append((width,skin,label))
    pg.locator("#skin").select_option(skin);pg.locator("#settings").click()
    group=pg.locator("#globalControls");
    if group.get_attribute("open") is None: group.locator("summary").click()
    wave=pg.locator("#coverView"); size=wave.evaluate("e=>{const s=getComputedStyle(e);return {w:e.offsetWidth,h:e.offsetHeight,a:s.appearance,mark:e.nextElementSibling.className}}")
    check(size['w']>=20 and size['h']>=20 and size['a']=='none' and size['mark']=='ts-toggle__knob',"real checkbox custom size")
    old=wave.is_checked()
    label=pg.locator("label[for=coverView]")
    label.click()
    if label.locator('.setting-title span:last-child').evaluate("e=>e.offsetWidth<=1"):
     check(wave.is_checked()==old and pg.locator('.ts-tooltip').inner_text()=='Modo portada',"compact label explains without toggling")
     wave.click()
     check(wave.is_checked()!=old,"direct switch hit")
     wave.click()
    else:
     check(wave.is_checked()!=old,"label hit")
     label.click()
    pg.wait_for_timeout(260); pg.mouse.move(1,1); wave.evaluate("e=>e.blur()")
    if dest: pg.screenshot(path=str(dest/f"{width}-{skin}-appearance.png"))
    pg.locator("#done").click()
    pg.locator("#openQueue").click();pg.wait_for_timeout(250);pg.locator("#files").click();pg.wait_for_timeout(150)
    file=pg.locator("#upload").evaluate("""e=>{const s=getComputedStyle(e),b=getComputedStyle(e,'::file-selector-button');return {font:s.fontFamily,pseudo:b.fontFamily,bg:b.backgroundColor,token:b.getPropertyValue('--ts-btn-bg').trim(),height:e.offsetHeight,buttonH:parseFloat(b.height)}}""")
    check(file['font']==file['pseudo'] and bool(file['token']) and file['buttonH']>=30,"file button token paint and type")
    check(pg.locator('.ts-file__button').is_visible() and pg.locator('#upload-name').inner_text()=='Sin archivo', 'enhanced localized file slots')
    wrapper=pg.locator('.ts-file').bounding_box(); chooser=pg.locator('#upload').bounding_box()
    check(abs(wrapper['height']-chooser['height'])<=2 and abs(wrapper['width']-chooser['width'])<=2, "native chooser fills localized wrapper")
    a=pg.locator("#examples").bounding_box(); z=pg.locator("#download").bounding_box()
    row=abs(a['y']-z['y'])<1 and abs(a['height']-z['height'])<1
    stack=abs(a['x']-z['x'])<1 and abs(a['width']-z['width'])<1
    check(row or stack,"footer aligned rows or full-width stack")
    header=pg.locator("#library .ts-modal__header").bounding_box();close=pg.locator("#exit").bounding_box()
    check(abs(close['y']-header['y'])<1 and abs(close['height']-header['height'])<=2,"close fills header height")
    if dest: pg.screenshot(path=str(dest/f"{width}-{skin}-library.png"))
    if width==390 and skin=='arctic':
     pg.locator('#upload').set_input_files({'name':'prueba.json','mimeType':'application/json','buffer':b'{}'})
     pg.wait_for_function("document.querySelector('#upload').files.length===0 && document.querySelector('#upload-name').textContent==='Sin archivo'")
    pg.locator("#exit").click();pg.locator("#dismiss").click();pg.wait_for_timeout(240)
    pg.evaluate("markup=>{document.body.insertAdjacentHTML('beforeend',markup);document.querySelector('#controlFixture').showModal()}",fixture)
    f=pg.locator("#controlFixture");q=pg.locator("#plainCheck");r=pg.locator("#radioA")
    dims=q.evaluate("""e=>{const s=getComputedStyle(e),box=e.getBoundingClientRect();return {w:box.width,h:box.height,a:s.appearance,mark:getComputedStyle(e,'::before').clipPath}}""")
    rd=r.evaluate("e=>({r:getComputedStyle(e).borderRadius,w:e.offsetWidth,a:getComputedStyle(e).appearance})")
    check(dims['a']=='none' and dims['w']>=20 and dims['mark']!='none' and rd['r']=='9999px' and rd['a']=='none',"classless checkbox/radio")
    check(pg.locator("#largeCheck").bounding_box()['width']>dims['w'],"size preset")
    before=q.evaluate("e=>e.offsetWidth");after=q.evaluate("""e=>{e.parentElement.style.setProperty('--ts-checkbox-size','32px');const result=e.offsetWidth;e.parentElement.style.removeProperty('--ts-checkbox-size');return result}""")
    check(after==32 and before!=after,"scoped sizing")
    pg.locator("#radioB").click();pg.wait_for_timeout(260);check(pg.locator("#radioB").is_checked() and not r.is_checked(),"radio exclusivity")
    marks=pg.locator('#radioA').evaluate("e=>[getComputedStyle(e,'::before').transform,getComputedStyle(document.querySelector('#radioB'),'::before').transform]")
    check(marks[0]!=marks[1] and '0, 0, 0, 0' in marks[0], 'unchecked mark visually hidden')
    check(pg.locator("#plainDisabled").is_disabled(),"disabled")
    check(f.evaluate("e=>e.scrollWidth<=e.clientWidth+1"),"fixture no horizontal overflow")
    columns=pg.locator(".ts-form-column").evaluate_all("es=>es.map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width}})")
    check((abs(columns[0]["y"]-columns[1]["y"])<1 if width>=1440 else abs(columns[0]["x"]-columns[1]["x"])<1),"flex columns responsive")
    if dest: pg.screenshot(path=str(dest/f"{width}-{skin}-groups.png"))
    f.evaluate("e=>{e.close();e.remove()}")
    print(width,skin,size,file,"row",row,"stack",stack,flush=True)
   c.close()
  b.close()
finally:srv.shutdown()
assert not errors,errors
