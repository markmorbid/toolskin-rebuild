"""Toolskin responsive labels, actions and file feedback."""
import json
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
import sys

root=Path(__file__).resolve().parent
out=Path(sys.argv[1])
out.mkdir(exist_ok=True,parents=True)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def run(browser,url,w,theme):
    p=browser.new_page(viewport=dict(width=w,height=900),has_touch=w<500,ignore_https_errors=True)
    p.set_default_timeout(5500)
    p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url.split('?')[0]) else r.abort())
    secret='private-test-marker'
    logs=[]
    p.on('console',lambda m:logs.append(m.text))
    p.on('pageerror',lambda e:logs.append(str(e)))
    p.goto(url)
    q=p.locator
    q('#skin').select_option(theme)
    q('#settings').click()
    q('#themeAppearance summary').click()
    p.evaluate('document.fonts.ready')
    p.wait_for_timeout(300)
    assert q('#saveTheme').is_disabled() and q('#saveGlobal').is_disabled()
    def measure():
        return p.evaluate("""()=>{
          const width=e=>e.getBoundingClientRect().width
          const header=width(document.querySelector('#themeAppearance summary i'))
          const labels=Array.from(document.querySelectorAll('#themeAppearance .setting > label')).map(width)
          const actions=Array.from(document.querySelectorAll('.settings-actions')).map(group=>{
            const buttons=Array.from(group.querySelectorAll('button'))
            return [group.scrollWidth-group.clientWidth,buttons.filter(b=>b.querySelector('.ts-btn-text').offsetWidth).length,
              buttons.every(b=>b.scrollWidth<=b.clientWidth+1 && getComputedStyle(b).whiteSpace==='nowrap' &&
                (!b.matches('.ts-btn--icon') || Math.abs(width(b)-b.offsetHeight)<1))]
          })
          return {header,labels,actions}
        }""")
    m=measure()
    print(theme,w,m,flush=True)
    assert all(over<=1 and n>=1 and fit for over,n,fit in m['actions'])
    if w==320:
        assert all(abs(x-m['header'])<.1 for x in m['labels'])
        label=q('label[for=panelColor]')
        label.tap()
        tip=q('.ts-tooltip')
        tip.wait_for()
        assert tip.inner_text()=='Fondo del panel'
        p.screenshot(path=out/f'{theme}-{w}-tip.png')
        label.hover()
        assert tip.is_visible()
    q('#panelColor').evaluate("e=>{e.value='#181818';e.dispatchEvent(new Event('input',{bubbles:true}))}")
    assert q('#saveTheme').is_enabled() and q('#saveGlobal').is_disabled()
    p.mouse.move(0,0)
    p.wait_for_timeout(300)
    p.screenshot(path=out/f'{theme}-{w}-actions.png')
    with p.expect_download() as result: q('#saveTheme').click()
    assert q('#saveTheme').is_disabled()
    assert 'navegador' in q('#transferStatus').inner_text()
    q('#panelColor').evaluate("e=>{e.value='#222222';e.dispatchEvent(new Event('input',{bubbles:true}))}")
    assert q('#saveTheme').is_enabled()
    q('#fileTheme').set_input_files(result.value.path())
    q('#importTheme svg.icon-check').wait_for(state='attached')
    assert q('#importTheme').evaluate("e=>e.matches('.ts-btn-primary')")
    q('#undoSettings').click()
    assert q('#panelColor').input_value()=='#222222'
    q('#globalAppearance summary').click()
    q('#uiScale').fill('115')
    p.wait_for_timeout(250)
    assert q('#saveGlobal').is_enabled()
    scaled=measure()
    assert all(over<=1 and fit for over,n,fit in scaled['actions'] if n),scaled
    p.screenshot(path=out/f'{theme}-{w}-layout.png')
    p.evaluate("""()=>{const b=document.createElement('button')
      b.className='ts-btn ts-btn--icon'
      b.dataset.icon='save'
      b.textContent='Prueba'
      b.id='probe'
      document.body.append(b)}""")
    assert q('#probe > .ts-btn-text').count()==1 and q('#probe > svg').count()==1
    assert q('#probe').get_attribute('data-tooltip')=='Prueba'
    if w==320 and theme=='carbon':
        p.evaluate("""()=>{
          const form=document.createElement('form')
          form.className='ts-btn-group'
          form.id='dynamic'
          form.style.width='290px'
          form.innerHTML='<button class="ts-btn" data-icon="save">Guardar</button><button class="ts-btn" data-icon="upload">Importar</button><button class="ts-btn ts-btn-danger" data-icon="reset" type="reset">Restablecer</button>'
          document.body.append(form)
        }""")
        p.wait_for_function("document.querySelectorAll('#dynamic .ts-btn--icon').length===2")
        assert q('#dynamic .ts-btn-danger .ts-btn-text').is_visible()
        q('#dynamic .ts-btn-text').first.evaluate("e=>e.textContent='Aplicar'")
        assert q('#dynamic button').first.get_attribute('aria-label')=='Aplicar'
        q('#dynamic').evaluate("e=>e.style.width='620px'")
        p.wait_for_function("!document.querySelector('#dynamic .ts-btn--icon')")
        assert q('#dynamic svg').count()==q('#dynamic .ts-btn-text').count()==3
    p.close()

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root))) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever,daemon=True).start()
        b=pw.chromium.launch()
        for w in (320,360,390,1440):
            for t in ('carbon','arctic','pulse'):
                run(b,f'http://127.0.0.1:{server.server_port}/',w,t)
        b.close()
