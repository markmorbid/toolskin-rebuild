"""Global vs theme preferences, single-open settings and idle header paint."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread
import importlib.util, sys
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('ui',root/'ui.test.py')
u=importlib.util.module_from_spec(spec);spec.loader.exec_module(u)
dest=Path(sys.argv[1]);dest.mkdir(parents=True,exist_ok=True)
srv=ThreadingHTTPServer(('127.0.0.1',0),partial(u.Handler,directory=str(root)));Thread(target=srv.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{srv.server_port}/'
try:
 with sync_playwright() as pw:
  for engine in ('chromium','firefox','webkit'):
   browser=getattr(pw,engine).launch()
   for width,height in ((390,844),(320,480),(1440,900)):
    c=browser.new_context(viewport={'width':width,'height':height},has_touch=width<500)
    c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
    pg=c.new_page();pg.add_init_script(u.MOCK);pg.goto(url+'?examples=1');pg.wait_for_function("document.querySelector('#quickList').options.length>=7")
    def setval(id,v):
     pg.locator('#'+id).evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}",v)
    def show(group):
     e=pg.locator('#'+group)
     if e.get_attribute('open') is None:e.locator('summary').click()
     assert pg.locator('#appearance details[open]').count()==1
    def idle(locator):
     pg.mouse.move(0,0);pg.wait_for_timeout(240)
     s=locator.evaluate("e=>({bg:getComputedStyle(e).backgroundColor,left:getComputedStyle(e).borderLeftWidth,right:getComputedStyle(e).borderRightWidth,top:getComputedStyle(e).borderTopWidth,bottom:getComputedStyle(e).borderBottomWidth})")
     assert s['bg']=='rgba(0, 0, 0, 0)',(engine,width,s)
     assert s['right']=='0px' and s['top']=='0px' and s['bottom']=='0px',s
    for theme in ('carbon','arctic','pulse'):
     pg.locator('#skin').select_option(theme);idle(pg.locator('#settings'))
     pg.locator('#settings').click();idle(pg.locator('#done'))
     pg.locator('#done').focus();pg.keyboard.press('Tab');pg.keyboard.press('Shift+Tab');idle(pg.locator('#done'))
     if width==390 and engine=='chromium':
      pg.locator('#done').evaluate('e=>e.blur()');pg.mouse.move(0,0);pg.wait_for_timeout(260);pg.screenshot(path=str(dest/f'{theme}-categories.png'))
     show('globalAppearance')
     before=pg.locator('#settings').evaluate("e=>e.offsetHeight")
     setval('uiScale','110');setval('fontScale','110');setval('spacing','110');setval('radius','75');setval('width','840')
     assert pg.locator('#settings').evaluate("e=>e.offsetHeight")>before or theme!='carbon'
     badge=pg.locator('#uiScaleValue').evaluate("""e=>{
       const s=getComputedStyle(e), x=parseFloat(s.paddingInlineStart)
       return [x/parseFloat(s.fontSize),parseFloat(s.paddingBlockStart)/x]
     }""")
     assert abs(badge[0]-.65)<.01 and abs(badge[1]-.6)<.01,badge
     show('globalControls');setval('preset','minimal')
     setval('accent','#e26b32');show('themeAppearance');setval('panelColor','#414159')
     if width==390 and engine=='chromium':
      pg.mouse.move(0,0);pg.wait_for_timeout(400);pg.screenshot(path=str(dest/f'{theme}-theme.png'))
     for action in ('resetTheme','reset'):
      reset=pg.locator('#'+action)
      assert reset.locator('svg.icon-reset[aria-hidden=true]').count()==1
      assert reset.evaluate("""e=>e.matches('.ts-btn.ts-btn-danger') &&
        getComputedStyle(e).backgroundColor!=='rgba(0, 0, 0, 0)' && e.scrollWidth<=e.clientWidth+1"""),action
     show('metadata');assert pg.locator('#apiKey').is_visible()
     show('globalAppearance')
     assert pg.locator('#appearance .ts-modal__body').evaluate("e=>e.scrollWidth<=e.clientWidth+1")
     if width==390 and engine=='chromium':
      pg.locator('#appearance .ts-modal__body').evaluate("e=>e.scrollTop=0");pg.mouse.move(0,0);pg.wait_for_timeout(400);pg.screenshot(path=str(dest/f'{theme}-global.png'))
     pg.locator('#done').click()
     nextskin={'carbon':'arctic','arctic':'pulse','pulse':'carbon'}[theme]
     pg.locator('#skin').select_option(nextskin)
     assert pg.locator('#width').input_value()=='840'
     assert pg.locator('#uiScale').input_value()=='110'
     assert pg.locator('#preset').input_value()=='minimal'
     pg.locator('#skin').select_option(theme);assert pg.locator('#accent').input_value()=='#e26b32'
     pg.locator('#settings').click();pg.once('dialog',lambda d:d.accept());pg.locator('#reset').click();assert pg.locator('#accent').input_value()!='#e26b32' and pg.locator('#uiScale').input_value()=='100' and pg.locator('#panelColor').input_value()=='#414159'
     show('themeAppearance');pg.locator('#resetTheme').click();assert pg.locator('#panelColor').input_value()!='#414159'
     pg.locator('#done').click()
     pg.locator('#openQueue').click();idle(pg.locator('#dismiss'));idle(pg.locator('#dock'));pg.locator('#dismiss').click()
     print(engine,width,theme,'PASS',flush=True)
    c.close()
   browser.close()
finally:srv.shutdown()
