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
    page.goto(url + ('?lab=1' if lab else ''))
    page.wait_for_function("document.querySelector('#quickList').options.length >= 7")
    for theme in ('arctic', 'carbon', 'pulse'):
        page.locator('#skin').select_option(theme)
        rail = page.locator('.controls')
        before = rail.bounding_box()
        page.locator('#play').click()
        page.wait_for_function("document.querySelector('#state').textContent==='Reproduciendo'", timeout=5000)
        frame = page.locator('#embed iframe')
        assert frame.count() == 1 and not errors and not sdk, (errors,sdk)
        assert abs(before['width'] - rail.bounding_box()['width']) < 1
        if lab:
            assert not frame.is_visible()
            page.evaluate("window.original=document.querySelector('#embed iframe')")
            page.locator('#video').click()
            assert frame.is_visible()
            page.locator('#video').click()
            assert not frame.is_visible() and frame.evaluate('el=>el===window.original')
            assert page.locator('#state').text_content() == 'Reproduciendo'
            assert page.evaluate("!window.YT && !localStorage.getItem('waveline.resume.v1')")
        else:
            box = frame.bounding_box()
            assert box and min(box['width'],box['height']) >= 200, box
            page.locator('#seek').evaluate("e=>{e.value=42;e.dispatchEvent(new Event('input'))}")
            page.evaluate("window.original=document.querySelector('#embed iframe');window.previousCalls=calls.slice()")
            for _ in range(2):
                page.locator('#video').click()
                page.wait_for_timeout(100)
                assert frame.is_visible() and frame.evaluate('e=>e===original')
                assert page.evaluate("JSON.stringify(previousCalls)===JSON.stringify(calls)")
                assert page.locator('#state').text_content()=='Reproduciendo'
            if theme!='pulse':
                page.locator('#video').click()
            page.locator('#video-close').click()
            assert frame.count() == 0 and page.locator('#state').text_content()=='En pausa'
            page.locator('#play').click()
            page.wait_for_function("window.playerVars.start===42 && document.querySelector('#state').textContent==='Reproduciendo'",timeout=5000)
            assert frame.is_visible()
            if theme == 'pulse':
                page.locator('#embed').evaluate("e=>e.style.height='180px'")
                page.wait_for_function("!document.querySelector('#embed iframe')",timeout=3000)
                assert page.locator('#state').text_content() == 'En pausa'
        page.locator('#stop').click()
        assert not errors and not sdk, (errors,sdk)
        print('PASS', width, theme, 'fixture' if lab else 'SDK double', flush=True)
    page.close()

def landscape(browser, url):
    page = browser.new_page(viewport={'width':640,'height':320}, has_touch=True, is_mobile=True)
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
    page.add_init_script(ui['MOCK'])
    page.goto(url)
    page.wait_for_function("document.querySelector('#quickList').options.length >= 7")
    for theme in ('arctic','pulse'):
        page.locator('#skin').select_option(theme)
        page.locator('#play').tap()
        page.wait_for_timeout(350)
        assert page.evaluate("calls.at(-1)==='play' && document.querySelector('#state').textContent==='Reproduciendo'"),theme
        frame=page.locator('#embed iframe')
        box=frame.bounding_box()
        assert box and box['height']>=200 and box['width']>=200 and box['y']>=-1,box
        assert frame.evaluate("e=>e.getBoundingClientRect().bottom<=visualViewport.height+visualViewport.offsetTop+1"),box
        print('PASS',browser.browser_type.name,theme,'640x320',box,flush=True)
        page.locator('#stop').evaluate('e=>e.click()')
    page.close()

def interruption(browser,url):
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True)
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
    page.add_init_script(ui['MOCK'].replace('playVideo(){',"""playVideo(){
        if(!window.blocked){window.blocked=true;this.o.events.onAutoplayBlocked();return}
    """))
    page.goto(url)
    page.wait_for_function("document.querySelector('#quickList').options.length >= 7")
    page.locator('#play').tap()
    assert page.locator('#state').text_content()=='Pulsá reproducir'
    page.locator('#play').tap()
    assert page.locator('#note').text_content()==''
    assert page.locator('#embed iframe').count()==1
    page.locator('#seek').evaluate("e=>{e.value=57;e.dispatchEvent(new Event('input'))}")
    saved=page.evaluate("JSON.parse(localStorage.getItem('waveline.resume.v1'))")
    page.evaluate("""()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true})
        document.dispatchEvent(new Event('visibilitychange'))
        delete document.hidden
        document.dispatchEvent(new Event('visibilitychange'))}""")
    assert page.locator('#state').text_content()=='En pausa'
    assert page.locator('#embed iframe').count()==0
    page.locator('#play').tap()
    assert page.evaluate('playerVars.start===57') and page.locator('#embed iframe').count()==1
    assert page.evaluate("JSON.parse(localStorage.getItem('waveline.resume.v1'))")==saved
    print('PASS',browser.browser_type.name,'blocked first play, simulated tab return and explicit resume',flush=True)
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
