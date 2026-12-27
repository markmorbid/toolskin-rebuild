"""L015. Render actual CSS in Chromium, block external requests and never play media."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import runpy
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
ui = runpy.run_path(str(root / 'ui.test.py'))
dest = ui['CAPTURES']
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(ui['Handler'], directory=str(root)))
url = f'http://127.0.0.1:{server.server_port}/'
Thread(target=server.serve_forever, daemon=True).start()

SCOPES = """() => {
  const host = document.createElement('div')
  document.body.append(host)
  for (const [radius,pad,dr,dp] of [[15,23,2,3],[9,11,4,6]]) {
    const scope = document.createElement('div')
    scope.style.cssText = '--ts-card-radius:'+radius+'px;--ts-card-pad:'+pad+'px;--ts-radius-nest-reduction:'+dr+'px;--ts-pd-nest-reduction:'+dp+'px'
    scope.innerHTML='<div class="ts-ui-panel"><div class="ts-card"><div class="ts-panel"></div></div></div>'
    host.append(scope)
  }
  const read = () => [...host.querySelectorAll('[class]')].map(el=>{
    const s=getComputedStyle(el)
    return [parseFloat(s.borderRadius),parseFloat(s.getPropertyValue('--ts-nest-pad')),parseFloat(s.padding)]
  })
  const before = read()
  host.firstChild.style.setProperty('--ts-card-radius','18px')
  const after = read()
  host.remove()
  return {before,after}
}"""

PAINT = """e=>{
  const s=getComputedStyle(e), icon=e.querySelector('svg'), g=getComputedStyle(icon)
  const c=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
  function luminance(color) {
    c.fillStyle=getComputedStyle(document.querySelector('main')).getPropertyValue('--ts-bg-1')
    c.fillRect(0,0,1,1)
    c.fillStyle=s.backgroundColor
    c.fillRect(0,0,1,1)
    c.fillStyle=color
    c.fillRect(0,0,1,1)
    const [r,g,b]=[...c.getImageData(0,0,1,1).data].map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
    return .2126*r+.7152*g+.0722*b+.05
  }
  const ratio=luminance(g.color)/luminance(s.backgroundColor)
  return {bg:s.backgroundColor,fg:s.color,icon:g.color,stroke:g.stroke,fill:g.fill,
    contrast:Math.max(ratio,1/ratio),focus:e.matches(':focus-visible') && s.outlineStyle!=='none',
    opacity:Number(s.opacity),hover:e.matches(':hover')}
}"""

def check(page, width, theme, preset):
    page.evaluate("v=>document.documentElement.dataset.controls=v",preset)
    page.mouse.move(0,0)
    button = page.locator('#shuffle')
    button.evaluate("e=>{e.blur();e.setAttribute('aria-pressed','false')}")
    rest = button.evaluate(PAINT)
    button.hover()
    hover = button.evaluate(PAINT)
    button.evaluate("e=>e.setAttribute('aria-pressed','true')")
    pressed = button.evaluate(PAINT)
    assert pressed['hover'] and pressed['contrast'] >= 3, pressed
    page.mouse.move(0,0)
    assert pressed['fg'] == button.evaluate(PAINT)['fg']
    button.evaluate("e=>e.setAttribute('aria-pressed','false')")
    page.keyboard.press('Tab')
    button.focus()
    focus = button.evaluate(PAINT)
    assert focus['focus'], focus
    button.evaluate("e=>e.disabled=true")
    disabled = button.evaluate(PAINT)
    assert disabled['opacity'] < rest['opacity'] and disabled['bg']==rest['bg']
    button.evaluate("e=>e.disabled=false")
    states = [rest,hover,pressed,focus,disabled]
    for x in states:
        assert x['contrast'] >= 3 and x['icon']==x['fg']==x['stroke'] and x['fill']=='none', x
    play = page.locator('#play').evaluate(PAINT)
    assert play['fill']==play['fg'] and play['stroke']=='none',play
    assert page.evaluate('document.documentElement.scrollWidth')==width
    if preset=='classic':
        assert '128deg' in page.locator('.console').evaluate('e=>getComputedStyle(e).backgroundImage')
        button.evaluate("e=>{e.style.setProperty('--ts-btn-bg-active','white');e.setAttribute('aria-pressed','true')}")
        assert button.evaluate(PAINT)['contrast']>15
        button.evaluate("e=>{e.style.removeProperty('--ts-btn-bg-active');e.setAttribute('aria-pressed','false')}")
    if dest:
        page.locator('main').screenshot(path=dest/f'{width}-{theme}-{preset}.png')
    print(width,theme,preset,[round(s['contrast'],2) for s in states],flush=True)

try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        page=browser.new_page()
        page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
        page.goto(url+'?lab=1')
        page.wait_for_function("document.querySelector('#quickList').options.length>=7")
        page.add_style_tag(content=':root {--ts-dur-fast:0s;--ts-dur-base:0s}')
        data=page.evaluate(SCOPES)
        assert data['before']==[[15,23,0],[13,20,20],[11,17,0],[9,11,0],[5,5,5],[1,0,0]],data
        assert data['after']==[[18,23,0],[16,20,20],[14,17,0]]+data['before'][3:],data
        for width in (320,390,1440):
            page.set_viewport_size({'width':width,'height':900})
            for theme in ('carbon','arctic','pulse'):
                page.locator('#skin').select_option(theme)
                settings=page.locator('#settings')
                settings.hover()
                assert settings.evaluate("""e=>{const s=getComputedStyle(e);return s.backgroundColor==='rgba(0, 0, 0, 0)' && s.borderWidth==='0px 0px 0px 1px'}""")
                page.locator('#skin').click()
                assert page.locator('#skin option:checked').evaluate("""e=>{
                    const s=getComputedStyle(e),probe=document.createElement('i')
                    probe.style.background='var(--ts-this-bg-dark)'; e.append(probe)
                    const ok=s.backgroundColor===getComputedStyle(probe).backgroundColor && s.fontWeight==='700'
                    probe.remove();return ok
                }""")
                page.keyboard.press('Escape')
                for preset in ('classic','studio','compact','minimal'):
                    check(page,width,theme,preset)
        browser.close()
finally:
    server.shutdown()
