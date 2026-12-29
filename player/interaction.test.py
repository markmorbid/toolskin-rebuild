"""Toolskin touch, surface, palette and locked drawer. Local silent SDK only."""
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
    p.goto(url)
    q=p.locator
    def shot(name):
        if ui['CAPTURES']:
            p.wait_for_timeout(300)
            p.screenshot(path=ui['CAPTURES']/f'{theme}-{width}-{name}.png')
    q('#skin').select_option(theme)
    q('#settings').click()
    p.keyboard.press('Tab')
    summary=q('#globalAppearance summary')
    summary.focus()
    assert summary.evaluate("e=>getComputedStyle(e).textDecorationLine==='underline' && getComputedStyle(e).outlineStyle==='none'")
    summary.click()
    assert q('#appearance').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    assert q('#appearance .ts-range').first.evaluate("""e=>{
      const s=getComputedStyle(e)
      return e.offsetHeight>=44 && s.webkitTapHighlightColor==='rgba(0, 0, 0, 0)' &&
        s.userSelect==='none' && getComputedStyle(e.previousElementSibling).pointerEvents==='none'
    }""")
    q('#radius').scroll_into_view_if_needed()
    rail=q('#radius').bounding_box()
    x,y=rail['x']+3,rail['y']+3
    if width<700:
        client=p.context.new_cdp_session(p)
        for i in range(10):
            client.send('Input.dispatchTouchEvent',{'type':'touchMove' if i else 'touchStart','touchPoints':[dict(x=x+rail['width']*.1*i,y=y)]})
        assert int(q('#radius').input_value())>=125
        client.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    else:
        p.mouse.move(x,y)
        p.mouse.down()
        p.mouse.move(x+rail['width']*.95,y,steps=5)
        assert int(q('#radius').input_value())>=125
        p.mouse.up()
        assert q('label[for=width] span').evaluate('e=>parseFloat(getComputedStyle(e).fontSize)>=16')
    q('#appearance .ts-modal__body').evaluate('e=>e.scrollTop=0')
    shot('ranges')
    q('#globalControls summary').click()
    surfaces=[]
    for mode in ['auto','bright','dark','dim','outline']:
        q('#fieldStyle').select_option(mode)
        p.wait_for_timeout(350)
        surfaces.append(q('#queue .choice').evaluate("e=>getComputedStyle(e).backgroundColor"))
    assert len(set(surfaces))==5 and surfaces[-1]=='rgba(0, 0, 0, 0)',surfaces
    q('#fieldStyle').select_option('dark' if theme=='arctic' else 'bright')
    q('#gradient').select_option('flat')
    assert q('main').evaluate("e=>getComputedStyle(e).backgroundImage==='none'")
    q('#gradient').select_option('soft')
    assert q('main').evaluate("e=>getComputedStyle(e).backgroundImage.includes('gradient')")
    q('#globalControls .color-row button').click()
    q('#swatches button[title="--ts-accent"]').wait_for()
    q('#swatches button[title="--ts-accent-bright"]').click()
    q('#hex').fill('#3377BB81')
    assert q('#colors').evaluate("e=>e.style.getPropertyValue('--sample')==='#3377bb81'")
    q('#hex').fill('#3377BB80')
    assert q('#alpha').input_value()=='50'
    shot('colors')
    q('#applyColor').click()
    q('#done').click()
    q('#openQueue').click()
    q('#rows .row').nth(1).locator('button').first.click()
    p.wait_for_function("document.querySelector('#state').textContent==='Reproduciendo'")
    assert q('#drawer').is_visible()
    assert q('#filter').evaluate("e=>getComputedStyle(e).userSelect==='text'")
    assert q('#rows [aria-current=true] button').first.evaluate("e=>getComputedStyle(e).outlineStyle==='none'")
    p.evaluate("window.frame=document.querySelector('#embed iframe');window.before=calls.join()")
    q('#lock').click()
    assert p.evaluate("frame.isConnected && calls.join()===before")
    p.reload()
    q('#drawer[data-locked]').wait_for()
    p.evaluate('scrollTo(0,0)')
    assert p.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--ts-accent').trim().toLowerCase()==='#3377bb80'")
    assert q('#drawer').evaluate("""e=>{
      const r=e.getBoundingClientRect(), m=document.querySelector('main').getBoundingClientRect()
      return getComputedStyle(e).position==='relative' && !e.matches(':modal') &&
        (r.left>=m.right || r.top>=m.bottom) && r.right<=innerWidth+1 && r.height<innerHeight
    }""")
    shot('locked')
    q('#settings').click()
    q('#globalControls summary').click()
    q('#globalControls .color-row button').click()
    assert q('#swatches button').first.get_attribute('title').lower()=='#3377bb80'
    q('#cancelColor').click()
    q('#done').click()
    q('#lock').click()
    assert q('#drawer').evaluate("e=>e.matches(':modal')")
    q('#dismiss').click()
    assert not errors,errors
    print('PASS',theme,width,surfaces,flush=True)
    p.close()

with ThreadingHTTPServer(('127.0.0.1',0),partial(ui['Handler'],directory=str(root))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch()
    for width,theme in [(390,'arctic'),(320,'carbon'),(1440,'pulse'),(768,'carbon')]:
        test(browser,f'http://127.0.0.1:{server.server_port}/',width,theme)
    browser.close()
    server.shutdown()
