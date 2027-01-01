"""Settings row contract, migration and live layout switches with a silent iframe."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread
from runpy import run_path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent
ui=run_path(str(root/'ui.test.py'))
def run(browser,url,width):
    p=browser.new_page(viewport={'width':width,'height':850},has_touch=width<600,ignore_https_errors=True)
    p.set_default_timeout(8000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    def route(r):
        if r.request.url.endswith('library.json'):
            r.fulfill(json=[dict(name='Estudio',tracks=[dict(id='fixture000A',title='Toma de prueba con un título largo para la pantalla del móvil',artist='Estudio',duration=190)])])
        elif r.request.url.startswith(url.split('?')[0]):r.continue_()
        else:r.abort()
    p.route('**/*',route)
    p.add_init_script(ui['MOCK'])
    q=p.locator
    def shot(name):
        if ui['CAPTURES']:
            p.mouse.move(0,0)
            p.wait_for_timeout(260)
            p.screenshot(path=ui['CAPTURES']/f'{width}-{skin}-{name}.png')
    def show(section):
        item=q('#'+section)
        if item.get_attribute('open') is None:item.locator('summary').click()
        q('#appearance .ts-modal__body').evaluate('e=>e.scrollTop=0')
        p.wait_for_timeout(270)
        assert item.evaluate("""e=>{
          const rows=Array.from(e.querySelectorAll('.setting'))
          return rows.length && rows.every(row=>{
            const glyph=row.querySelector('.setting-title > .ts-icon')
            const label=row.querySelector('label'), style=getComputedStyle(label)
            const control=row.querySelector('.setting-control')
            const height=row.getBoundingClientRect().height
            return glyph && getComputedStyle(glyph,'::before').content!=='none' &&
              Math.abs(parseFloat(getComputedStyle(glyph).fontSize)/parseFloat(style.fontSize)-1.4)<.01 &&
              row.scrollWidth<=row.clientWidth+1 && control.scrollWidth<=control.clientWidth+1 &&
              (control.getBoundingClientRect().top>=label.getBoundingClientRect().bottom-1 ||
                Math.abs(label.offsetHeight-height)<2 && (getComputedStyle(label,'::after').borderLeftWidth==='1px'||style.borderRightWidth==='1px'))
          })
        }"""),(width,skin,section)
    p.goto(url+'?examples=1')
    q('#play').wait_for()
    p.wait_for_function("!document.querySelector('main').inert")
    p.evaluate("""()=>{
      const key='waveline.v1', old=JSON.parse(localStorage[key])
      old.skin='carbon'
      old.styles={global:{fieldStyle:'auto',gradient:'soft'},carbon:{optionScale:'110'}}
      localStorage[key]=JSON.stringify(old)
    }""")
    p.reload()
    q('#settings').click()
    with p.expect_download() as result: q('#saveGlobal').click()
    import json
    saved=json.loads(Path(result.value.path()).read_text())['settings']
    assert saved['optionScale']==110 and saved['width']==940 and saved['fieldStyle']=='dim'
    q('#done').click()
    q('#play').click()
    p.wait_for_function("document.querySelector('#state').textContent==='Reproduciendo'")
    p.evaluate("window.frame=document.querySelector('#embed iframe');window.before=calls.join();seek.value=42;seek.dispatchEvent(new Event('input'))")
    assert q('#fieldStyle').input_value()=='dim' and q('#itemScale').input_value()=='100'
    for skin in ('carbon','arctic','pulse'):
        q('#skin').select_option(skin)
        assert q('#coverView').is_checked()==(skin!='carbon')
        q('#video').click()
        q('#settings').click()
        show('globalAppearance')
        if skin=='carbon':
            q('#itemScale').press('ArrowRight')
        assert q('#itemScale').input_value()=='105'
        assert q('#video').evaluate('''e=>{
          const probe=document.createElement('span')
          e.append(probe)
          probe.style.color='var(--ts-accent)'
          const active=getComputedStyle(e).backgroundColor
          const neutral=active!==getComputedStyle(probe).color
          probe.remove()
          return e.getAttribute('aria-pressed')==='true' && neutral
        }''')
        assert q('main > header .choice').evaluate("e=>getComputedStyle(e).backgroundColor==='rgba(0, 0, 0, 0)'")
        shot('controls')
        show('themeAppearance')
        shot('theme')
        show('globalControls')
        q('#coverView').set_checked(skin!='pulse')
        q('#done').click()
        assert p.evaluate("document.documentElement.hasAttribute('data-floating')")== (skin!='pulse')
        if skin=='pulse':
            q('#settings').click()
            q('#coverView').check()
            q('#done').click()
        assert q('.media').evaluate("e=>getComputedStyle(e).position==='fixed'")
        q('#video-close').click()
        assert q('.media').is_hidden()
        shot('cover')
        if width<=390:
            assert q('.time').evaluate('''e=>{
              const [wave,times]=Array.from(e.children,n=>n.getBoundingClientRect())
              return times.top>=wave.bottom && Math.abs(times.width-wave.width)<1
            }''')
        if width==1440:
            assert q('.controls').bounding_box()['width'] > .85*q('main').bounding_box()['width']
        original=q('#player-info').bounding_box()['height']
        q('#info-toggle').click()
        collapsed=q('#player-info').bounding_box()['height']
        assert original-collapsed>80 and q('.timeline').is_visible(),(original,collapsed)
        shot('compact')
        q('#info-toggle').click()
        assert p.evaluate("frame===document.querySelector('#embed iframe') && calls.join()===before")
        assert q('#elapsed').inner_text()=='00:42'
        print('PASS',width,skin,original,collapsed,flush=True)
    p.reload()
    q('#skin').select_option('carbon')
    assert q('#coverView').is_checked() and q('#itemScale').input_value()=='105'
    q('#settings').click()
    show('themeAppearance')
    q('#resetTheme').click()
    assert q('#coverView').is_checked() and q('#itemScale').input_value()=='105'
    p.once('dialog',lambda d:d.accept());q('#reset').click()
    assert not q('#coverView').is_checked() and q('#itemScale').input_value()=='100' and q('#fieldStyle').input_value()=='dim'
    assert not errors,errors
    p.close()

with ThreadingHTTPServer(('127.0.0.1',0),partial(ui['Handler'],directory=str(root))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch()
    for width in (390,320,1440,768):
        run(browser,f'http://127.0.0.1:{server.server_port}/',width)
    browser.close()
    server.shutdown()
