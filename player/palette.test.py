"""Check live Toolskin paint bindings, mobile layouts and saved recipes without playback."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from runpy import run_path
from threading import Thread
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent
ui=run_path(str(root/'ui.test.py'))

def test(browser,url,width,theme):
    p=browser.new_page(viewport=dict(width=width,height=640 if width==320 else 850),has_touch=width<700,ignore_https_errors=True)
    p.set_default_timeout(12000)
    errors=[]
    p.on('pageerror',lambda exc:errors.append(str(exc)))
    p.add_init_script(ui['MOCK'])
    def route(r):
        if r.request.url.endswith('/library.json'):
            r.fulfill(json=[dict(name='Pruebas',tracks=[dict(id='fixture000'+x,title='Campo - Toma '+x,duration=120) for x in 'ABC'])])
        elif r.request.url.startswith(url.split('?')[0]): r.continue_()
        else: r.abort()
    p.route('**/*',route)
    p.goto(url+'?examples=1')
    q=p.locator
    def shot(name):
        if ui['CAPTURES']:
            p.wait_for_timeout(300)
            p.screenshot(path=ui['CAPTURES']/f'{theme}-{width}-{name}.png')
    q('#skin').select_option(theme)
    q('#settings').click()
    q('#globalControls summary').click()
    q('#fieldStyle').select_option('outline')
    assert q('.strength').is_hidden()
    q('#fieldStyle').select_option('dim')
    assert q('.field-style .strength').is_visible()
    q('#globalControls .color-row button:first-of-type').click()
    if width>=700:
        swatch=q('#swatches button').first
        p.mouse.move(0,0)
        bounds=swatch.bounding_box()
        swatch.hover()
        assert swatch.bounding_box()==bounds
    def pick(key):
        q(f'#swatches button[title="--ts-{key}"]').click()
    def opacity(percent):
        q('#alpha').fill(str(percent))
    def check(base,opacity):
        assert q('#sampleName').inner_text()=='--ts-'+base
        assert q('#alpha').input_value()==str(opacity)
        assert q('#swatches [aria-pressed=true]').count()==1
    assert q('#swatches [title*=dim]').count()==0
    # Every offered variant must produce a valid sample, never a CSS image in a color slot.
    assert p.evaluate('''()=>{
      const select=(id,val)=>{
        const el=document.getElementById(id)
        el.value=val
        el.dispatchEvent(new Event('change'))
      }
      for(const mode of ['this-bg','accent']){
        select('paintMode',mode)
        for(const opt of document.getElementById('paintVariant').options){
          select('paintVariant',opt.value)
          const sample=getComputedStyle(document.getElementById('resultColor'))
          if(opt.value.startsWith('grad') ? sample.backgroundImage==='none' : sample.backgroundColor==='rgba(0, 0, 0, 0)')return false
        }
      }
      select('paintMode','direct')
      return true
    }''')
    pick('warning')
    q('#paintMode').select_option('accent')
    q('#paintVariant').select_option('grad-flat')
    opacity(25)
    check('warning',25)
    pick('info')
    check('info',100)
    assert q('#paintVariant').input_value()=='grad-flat'
    opacity(78)
    check('info',78)
    q('#colors .ts-modal__body').evaluate('e=>e.scrollTop=0')
    assert q('#colors').evaluate("e=>e.scrollWidth<=e.clientWidth && e.querySelector('.ts-modal__body').scrollWidth<=e.querySelector('.ts-modal__body').clientWidth+1")
    shot('accent')
    q('#applyColor').click()
    assert 'linear-gradient' in q('#globalControls summary').evaluate("e=>getComputedStyle(e).backgroundImage")
    q('#themeAppearance summary').click()
    q('#panelColor + button').click()
    pick('surface-3')
    q('#paintMode').select_option('this-bg')
    q('#paintVariant').select_option('dark')
    opacity(64)
    check('surface-3',64)
    q('#applyColor').click()
    assert q('#panelColor').evaluate("e=>getComputedStyle(e).getPropertyValue('--ts-this-bg-mix-perc')==='64%'")
    # Native token changes must repaint live, independently of saved sRGB previews.
    assert p.evaluate('''()=>{
        const root=document.documentElement
        const style=getComputedStyle(root)
        const read=()=>style.getPropertyValue('--ts-bg-1')
        const old=read()
        root.style.setProperty('--ts-surface-3','rgb(17 35 97)')
        const next=read()
        root.style.removeProperty('--ts-surface-3')
        return CSS.supports('color',old) && next!==old && read()===old
    }''')
    q('#done').click()
    saved=p.evaluate("JSON.parse(localStorage['waveline.v1']).styles")
    assert saved['global']['accent']==dict(mode='accent',base='--ts-info',variant='grad-flat',opacity=78)
    assert saved[theme]['panelColor']==dict(mode='this-bg',base='--ts-surface-3',variant='dark',opacity=64)
    p.reload()
    q('#settings').click()
    q('#themeAppearance summary').click()
    q('#panelColor + button').click()
    check('surface-3',64)
    assert q('#paintMode').input_value()=='this-bg' and q('#paintVariant').input_value()=='dark'
    shot('surface')
    q('#cancelColor').click()
    q('#inkColor + button').click()
    pick('text-secondary')
    assert q('#paintMode').input_value()=='direct'
    q('#paintMode').select_option('accent')
    assert not q('#paintVariant option[value=grad]').count()
    q('#applyColor').click()
    q('#mutedColor + button').click()
    pick('text-primary')
    q('#applyColor').click()
    assert p.evaluate('''()=>['primary','secondary'].every(key=>
        CSS.supports('color',getComputedStyle(document.documentElement).getPropertyValue('--ts-text-'+key)))''')
    q('#resetTheme').click()
    assert p.evaluate("document.documentElement.hasAttribute('data-accent-gradient')")
    p.once('dialog',lambda d:d.accept());q('#reset').click()
    assert not p.evaluate("document.documentElement.hasAttribute('data-accent-gradient')")
    assert not errors,errors
    print('PASS',width,theme,flush=True)
    p.close()
with ThreadingHTTPServer(('127.0.0.1',0),partial(ui['Handler'],directory=str(root))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch()
    for width,theme in [(390,'arctic'),(320,'carbon'),(1440,'pulse'),(768,'carbon')]:
        test(browser,f'http://127.0.0.1:{server.server_port}/',width,theme)
    browser.close()
    server.shutdown()
