"""L010: split native scrollbar engines, scoped tokens, no shell padding."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread
import importlib.util,sys,re
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location("ui",root/"ui.test.py")
u=importlib.util.module_from_spec(spec);spec.loader.exec_module(u)
dest=Path(sys.argv[1]) if len(sys.argv)>1 else None
if dest: dest.mkdir(parents=True,exist_ok=True)
srv=ThreadingHTTPServer(("127.0.0.1",0),partial(u.Handler,directory=str(root)));Thread(target=srv.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{srv.server_port}/";errors=[]
css_dir=root/'assets'/'css'
standard_sites=[p.name for p in css_dir.glob('*.css') if re.search(r'(?m)\bscrollbar-(width|color)\s*:',p.read_text(encoding='utf-8'))]
assert standard_sites==['ts-scrollbar.css'],standard_sites
source=(css_dir/'ts-scrollbar.css').read_text(encoding='utf-8')
assert re.search(r':where\(html\.ts-moz-env, html\.ts-moz-env \*\)\s*\{\s*scrollbar-width: var\(--ts-sb-moz-width, auto\)',source)
try:
 with sync_playwright() as pw:
  for engine in ('chromium','firefox','webkit'):
   b=getattr(pw,engine).launch(**({'ignore_default_args':['--hide-scrollbars']} if engine=='chromium' else {}))
   c=b.new_context(viewport={'width':390,'height':550},has_touch=False)
   c.route("**/*",lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
   pg=c.new_page();pg.add_init_script(u.MOCK);pg.goto(url+'?examples=1');pg.wait_for_function("document.querySelector('#quickList').options.length>=7")
   pg.locator('#openQueue').click();pg.wait_for_timeout(250)
   for theme in ('carbon','arctic','pulse'):
    pg.locator('#skin').evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('change'))}",theme)
    pg.wait_for_timeout(100)
    data=pg.evaluate("""()=>{
     const root=document.documentElement,drawer=document.querySelector('#drawer'),rows=document.querySelector('#rows');
     const e=document.createElement('div');e.style.cssText='width:100px;height:100px;overflow:scroll;--ts-sb-size:17px;--ts-sb-border-w:2px;--ts-sb-thumb:linear-gradient(red,blue);--ts-sb-moz-width:thin;--ts-sb-moz-thumb:rgb(255,0,0);--ts-sb-moz-track:rgb(0,0,255)';
     e.innerHTML='<div style="width:200px;height:200px"></div>';drawer.append(e);
     const get=x=>{const s=getComputedStyle(x),sb=getComputedStyle(x,'::-webkit-scrollbar'),thumb=getComputedStyle(x,'::-webkit-scrollbar-thumb');return {width:s.scrollbarWidth,color:s.scrollbarColor,size:s.getPropertyValue('--ts-sb-size').trim(),pseudo:sb.width,thumb:thumb.backgroundImage,border:thumb.borderTopWidth,gutter:x.offsetWidth-x.clientWidth}};
     const result={rowsMode:getComputedStyle(rows).getPropertyValue('--ts-sb-moz-width').trim(),moz:root.classList.contains('ts-moz-env'),web:CSS.supports('selector(::-webkit-scrollbar)'),mozSupport:CSS.supports('-moz-appearance','none'),root:get(root),rows:get(rows),local:get(e),modalSize:getComputedStyle(document.querySelector('#appearance .ts-modal__body')).getPropertyValue('--ts-sb-size').trim(),padding:getComputedStyle(document.querySelector('#appearance .ts-modal__body')).padding,overflow:getComputedStyle(document.querySelector('#appearance .ts-modal__body')).overflowY};
     e.style.setProperty('scrollbar-width','thin','important');result.forcedWidth=getComputedStyle(e).scrollbarWidth;
     e.scrollLeft=40;e.scrollTop=40;result.scroll=e.scrollTop>0&&e.scrollLeft>0;e.remove();return result
    }""")
    def check(ok,msg):
     if not ok: errors.append((engine,theme,msg))
    check(data['moz']==(engine=='firefox'),'Gecko-only class')
    check(data['padding']=='0px' and data['overflow']=='auto' and data['modalSize']=='6px','flush modal body with auto overflow')
    check(data['scroll'],'both scroll axes operate')
    if engine=='firefox':
     check(data['rowsMode']=='thin' and data['rows']['color']!='auto','Gecko fallback')
     check(data['rows']['width']=='thin' or (data['rows']['width']=='none' and data['forcedWidth']=='none'),'Gecko width or headless suppression')
     check((data['local']['width']=='thin' or data['forcedWidth']=='none') and '255, 0, 0' in data['local']['color'] and '0, 0, 255' in data['local']['color'],'local standard colors')
    else:
     check(data['root']['width']=='auto' and data['rows']['width']=='auto' and data['rows']['color'] in ('auto',None),'no standard override')
     check(data['rows']['pseudo']=='6px' and data['root']['pseudo']=='10px','global 10 / sidebar 6')
     check(data['local']['pseudo']=='17px' and 'linear-gradient' in data['local']['thumb'] and data['local']['border']=='2px' and data['rows']['gutter']==6 and data['local']['gutter']==17,'custom local tokens and measured gutter')
     check('linear-gradient' in data['rows']['thumb'],'gradient scrollbar')
    print(engine,theme,data,flush=True)
    if dest: pg.screenshot(path=str(dest/f'{engine}-{theme}-drawer.png'))
   c.close();b.close()
finally:srv.shutdown()
assert not errors,errors
