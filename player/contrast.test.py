"""Rendered Toolskin state swaps, HSL boundary and WCAG sRGB luminance."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import importlib.util
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location("ui",root/"ui.test.py")
ui=importlib.util.module_from_spec(spec)
spec.loader.exec_module(ui)
paint="""e=>{
  const s=getComputedStyle(e), ctx=document.createElement('canvas').getContext('2d')
  function read(c) {
    ctx.clearRect(0,0,1,1)
    ctx.fillStyle=c
    ctx.fillRect(0,0,1,1)
    return [...ctx.getImageData(0,0,1,1).data]
  }
  const knob=e.querySelector('.ts-toggle__knob')
  const ink=knob ? getComputedStyle(knob).backgroundColor : s.color
  const icon=e.querySelector('svg')
  if(icon && getComputedStyle(icon).color!==ink) throw Error('SVG diverged')
  return [read(ink), read(s.backgroundColor)]
}"""
def check(element,white=None):
    ink,bg=element.evaluate(paint)
    assert bg[3]==255,(element,bg)
    if white is not None:
        assert ink==[255 if white else 0]*3+[255],(element,ink,bg)
    def linear(c):
        c/=255
        return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
    def light(rgb):
        return .05+sum(k*linear(c) for k,c in zip((.2126,.7152,.0722),rgb))
    alpha=ink[3]/255
    fg=[round(i*alpha+b*(1-alpha)) for i,b in zip(ink,bg)]
    ratio=light(fg)/light(bg)
    ratio=max(ratio,1/ratio)
    assert ratio>=4.5,(element,ink,bg,ratio)
    return bg[:3],round(ratio,3)

with ThreadingHTTPServer(('127.0.0.1',0),partial(ui.Handler,directory=str(root))) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/'
    for engine in (pw.chromium,pw.firefox,pw.webkit):
        b=engine.launch()
        p=b.new_page()
        p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
        p.add_init_script(ui.MOCK)
        p.goto(url+'?examples=1')
        p.wait_for_function("document.querySelector('#quickList').options.length>=7")
        p.add_style_tag(content='* {transition:none!important}')
        q=p.locator
        for skin in ('carbon','arctic','pulse'):
            q('#skin').select_option(skin)
            p.mouse.move(0,0)
            q('#settings').click()
            if not q('#metadata').evaluate('e=>e.open'): q('#metadata summary').click()
            summary=q('#metadata summary')
            p.mouse.move(0,0)
            print(engine.name,skin,check(summary,skin!='pulse'),flush=True)
            print('idle',check(q('#themeAppearance summary')),flush=True)
            # Exercise all swaps with the export fixture enabled, without sending the form.
            for name in ('#saveGlobal','#reset'):
                btn=q(name)
                btn.evaluate("e=>e.disabled=false")
                print(name,check(btn,True),flush=True)
                btn.hover()
                check(btn,True)
                p.mouse.down()
                check(btn,True)
                p.mouse.move(0,0)
                p.mouse.up()
            q('#done').click()
            q('#advanced').evaluate("e=>e.closest('dialog').showModal()")
            print('advanced idle',check(q('#advanced summary')),flush=True)
            primary=q('#playlist-form + footer .ts-btn-primary')
            check(primary,skin!='pulse')
            primary.hover()
            check(primary,skin!='pulse')
            p.mouse.down()
            check(primary,skin!='pulse')
            p.mouse.move(0,0)
            p.mouse.up()
            q('#advanced').evaluate('e=>e.open=true')
            check(q('#advanced summary'),skin!='pulse')
            q('#advanced').evaluate("e=>{e.open=false;e.closest('dialog').close()}")
        q('.ts-toggle input').first.evaluate('e=>e.checked=true')
        for color,white in [('#ff702e',True),('#f00',True),('#fff',False),('#ffeeee',False),
                            ('#989898',True),('#999999',False),('#9a9a9a',False),('#3333ff',False),
                            ('#ff702e40',True)]:
            q('html').evaluate("(e,x)=>e.style.setProperty('--ts-accent',x)",color)
            print(color,check(q('#applyColor'),white),flush=True)
            q('#settings').click()
            q('#globalControls').evaluate('e=>e.open=true')
            check(q('.ts-toggle').first,white)
            q('#done').click()
            check(q('#queuePlay'),white)
            if engine==pw.chromium:
                q('#quickList').click()
                check(q('#quickList option:checked'),white or color in ("#3333ff","#999999","#9a9a9a"))
                p.keyboard.press('Escape')
            assert q('html').evaluate("e=>e.style.getPropertyValue('--ts-accent')")==color
        b.close()
