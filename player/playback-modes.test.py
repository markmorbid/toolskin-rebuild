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
            page.locator('#video-close' if theme=='pulse' else '#video').click()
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

with ThreadingHTTPServer(('127.0.0.1',0),partial(ui['Handler'],directory=str(root))) as server:
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            for width in (390,320,1440):
                for lab in (True,False):
                    check(browser, f'http://127.0.0.1:{server.server_port}/', width, lab)
            browser.close()
    finally:
        server.shutdown()
