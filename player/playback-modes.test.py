"""Exercise the shipped silent fixture and the normal path with an SDK double."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from runpy import run_path
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
ui = run_path(str(root / 'ui.test.py'))

def check(browser, url, width, lab):
    page = browser.new_page(viewport={'width': width, 'height': 844})
    errors, sdk = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    def route(r):
        if r.request.url.startswith(url):
            return r.continue_()
        if r.request.url == 'https://www.youtube.com/iframe_api':
            sdk.append(r.request.url)
        r.abort()
    page.route('**/*', route)
    if not lab:
        page.add_init_script(ui['MOCK'])
    page.goto(url + ('?lab=1' if lab else '?examples=1'))
    page.wait_for_function("document.querySelector('#quickList').options.length >= 7")
    for theme in ('arctic', 'carbon', 'pulse'):
        page.locator('#skin').select_option(theme)
        ui['set_cover'](page,theme=='pulse')
        rail = page.locator('.controls')
        before = rail.bounding_box()
        page.locator('#play').click()
        page.wait_for_function("document.querySelector('#state').textContent==='Reproduciendo'", timeout=5000)
        frame = page.locator('#embed iframe')
        assert frame.count() == 1 and not errors and not sdk, (errors,sdk)
        assert abs(before['width'] - rail.bounding_box()['width']) < 1
        assert not frame.is_visible()
        page.locator('#seek').evaluate("e=>{e.value=42;e.dispatchEvent(new Event('input'))}")
        page.evaluate("window.original=document.querySelector('#embed iframe');window.previousCalls=window.calls?.slice()")
        page.locator('#video').click()
        assert frame.is_visible()
        box=frame.bounding_box()
        assert min(box['width'], box['height'])>=200,box
        if not lab:
            page.locator('#embed').evaluate("e=>e.style.height='180px'")
            page.wait_for_timeout(150)
            assert frame.bounding_box()['height']==180
            page.locator('#embed').evaluate("e=>e.style.removeProperty('height')")
        page.locator('#video-close' if theme=='pulse' else '#video').click()
        page.wait_for_timeout(200)
        assert not frame.is_visible() and frame.evaluate('e=>e===original')
        assert page.locator('#state').text_content()=='Reproduciendo'
        assert not page.locator('#note').text_content()
        if lab:
            assert page.evaluate("!window.YT && !localStorage.getItem('waveline.resume.v1')")
        else:
            assert page.evaluate("JSON.stringify(previousCalls)===JSON.stringify(calls)")
            page.locator('#play').click()
            assert page.locator('#state').text_content()=='En pausa'
            page.locator('#play').click()
            assert page.locator('#state').text_content()=='Reproduciendo'
            assert not frame.is_visible() and frame.evaluate('e=>e===original')
        page.locator('#stop').click()
        assert not errors and not sdk, (errors,sdk)
        print('PASS', width, theme, 'fixture' if lab else 'SDK double', flush=True)
    page.close()

def landscape(browser, url):
    page = browser.new_page(viewport={'width':640,'height':320}, has_touch=True, is_mobile=True)
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
    page.add_init_script(ui['MOCK'])
    page.goto(url+'?examples=1')
    page.wait_for_function("document.querySelector('#quickList').options.length >= 7")
    for theme in ('arctic','pulse'):
        page.locator('#skin').select_option(theme)
        ui['set_cover'](page,theme=='pulse')
        page.locator('#video').tap()
        page.locator('#play').tap()
        page.wait_for_timeout(350)
        assert page.evaluate("calls.at(-1)==='play' && document.querySelector('#state').textContent==='Reproduciendo'"),theme
        frame=page.locator('#embed iframe')
        box=frame.bounding_box()
        assert box and box['height']>=200 and box['width']>=200 and box['y']>=-1,box
        assert frame.evaluate("e=>e.getBoundingClientRect().bottom<=visualViewport.height+visualViewport.offsetTop+1"),box
        if theme=='arctic':
            page.evaluate("window.original=document.querySelector('#embed iframe');window.scrollTo(0,document.body.scrollHeight)")
            page.wait_for_timeout(250)
            assert frame.evaluate('e=>e===original && e.getBoundingClientRect().bottom<=0')
            assert page.evaluate("calls.at(-1)==='play' && document.querySelector('#state').textContent==='Reproduciendo'")
            page.evaluate("window.scrollTo(0,0)")
        print('PASS',browser.browser_type.name,theme,'640x320',box,flush=True)
        page.locator('#stop').evaluate('e=>e.click()')
    page.close()

def interruption(browser,url):
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True)
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
    page.add_init_script(ui['MOCK'].replace('playVideo(){',"""playVideo(){
        if(!window.blocked){window.blocked=true;this.o.events.onAutoplayBlocked();return}
    """))
    page.goto(url+'?examples=1')
    page.wait_for_function("document.querySelector('#quickList').options.length >= 7")
    page.locator('#play').tap()
    assert page.locator('#state').text_content()=='Pulsá reproducir'
    page.locator('#play').tap()
    assert page.locator('#note').text_content()==''
    assert page.locator('#embed iframe').count()==1
    page.locator('#seek').evaluate("e=>{e.value=57;e.dispatchEvent(new Event('input'))}")
    saved=page.evaluate("JSON.parse(localStorage.getItem('waveline.resume.v1'))")
    page.evaluate("""()=>{window.original=document.querySelector('#embed iframe');Object.defineProperty(document,'hidden',{configurable:true,value:true})
        document.dispatchEvent(new Event('visibilitychange'))
        delete document.hidden
        document.dispatchEvent(new Event('visibilitychange'))}""")
    assert page.locator('#state').text_content()=='Reproduciendo'
    assert page.locator('#embed iframe').evaluate('e=>e===original')
    assert page.evaluate("!calls.includes('pause') && !calls.includes('destroy')")
    assert page.evaluate("JSON.parse(localStorage.getItem('waveline.resume.v1'))")==saved
    print('PASS',browser.browser_type.name,'blocked first play, simulated tab return with same player',flush=True)
    page.close()

with ThreadingHTTPServer(('127.0.0.1',0),partial(ui['Handler'],directory=str(root))) as server:
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            for width in (390,320,1440):
                for lab in (True,False):
                    check(browser, f'http://127.0.0.1:{server.server_port}/', width, lab)
            url=f'http://127.0.0.1:{server.server_port}/'
            landscape(browser,url)
            interruption(browser,url)
            browser.close()
            webkit=pw.webkit.launch()
            landscape(webkit,url)
            interruption(webkit,url)
            webkit.close()
    finally:
        server.shutdown()
