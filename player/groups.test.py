"""Compare the actual native field and grouped surface at rest and during interaction."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from runpy import run_path
from threading import Thread
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
ui=run_path(str(root/'ui.test.py'))
read="""el=>{
 const s=getComputedStyle(el)
 return [s.backgroundColor,s.borderColor,s.borderWidth,s.borderRadius,s.color,s.opacity]
}"""
with ThreadingHTTPServer(('127.0.0.1',0),partial(ui['Handler'],directory=str(root))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch()
    url=f'http://127.0.0.1:{server.server_port}/'
    p=browser.new_page()
    p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
    p.goto(url+'?examples=1')
    p.wait_for_selector('main:not([inert])')
    p.evaluate("""()=>{
      const host=document.createElement('aside')
      host.style='position:fixed;inset:0 auto auto 0;width:280px;z-index:10'
      host.innerHTML='<select class="ts-ui-select_css"><option>A</option><option>B</option></select><label class="choice"><select class="ts-ui-select_css"><option>A</option><option>B</option></select></label><input class="ts-input"><label class="search"><input class="ts-input"></label>'
      document.body.append(host)
    }""")
    for theme in ['carbon','arctic','pulse']:
        p.locator('#skin').select_option(theme)
        for kind in ['input','select']:
            a=p.locator('aside > '+kind)
            b=p.locator('aside label > '+kind)
            group=b.locator('..')
            for state in ['idle','hover','focus','disabled']:
                def get(el, surface):
                    p.mouse.move(900,10)
                    if state=='hover':el.hover()
                    elif state=='focus':el.focus()
                    elif state=='disabled':el.evaluate('e=>e.disabled=true')
                    p.wait_for_timeout(320)
                    result=surface.evaluate(read)
                    if el==b:
                        inner=b.evaluate(read)
                        assert inner[0]=='rgba(0, 0, 0, 0)' and inner[2:4]==['0px','0px'] and inner[4]==result[4],inner
                    el.evaluate('e=>{e.blur();e.disabled=false}')
                    return result
                actual=get(b,group)
                expected=get(a,a)
                assert actual==expected,(theme,kind,state,actual,expected)
            if kind=='select':
                b.click()
                p.wait_for_timeout(320)
                assert b.evaluate("e=>e.matches(':open') && parseFloat(getComputedStyle(e,'::picker(select)').borderRadius)>0")
                assert group.evaluate("e=>e.matches(':has(select:open)')")
                p.keyboard.press('End')
                p.keyboard.press('Enter')
                assert b.input_value()=='B'
                b.evaluate('e=>{e.selectedIndex=0;e.blur()}')
            print('PASS',theme,kind,flush=True)
    browser.close()
    server.shutdown()
