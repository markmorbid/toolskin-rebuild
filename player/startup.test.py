"""Verify first paint and recovery at the public HTML entry, without external requests."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from runpy import run_path
from threading import Thread
import sys
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
ui = run_path(str(root/'ui.test.py'))

def verify(browser, url, case):
    page = browser.new_page(viewport={'width':390,'height':844}, java_script_enabled=case!='no-js',
                            reduced_motion='reduce' if case=='slow' else 'no-preference')
    page.set_default_timeout(8000)
    if case=="slow" and browser.browser_type.name=="chromium":
        cdp = page.context.new_cdp_session(page)
        cdp.send("Network.enable")
        cdp.send("Network.emulateNetworkConditions",dict(offline=False,latency=70,downloadThroughput=600000,uploadThroughput=200000))
    pending = []
    def route(r):
        path = r.request.url
        if not path.startswith(url): return r.abort()
        if case=='module' and '/deck.js?' in path: return r.abort()
        if case=='slow' and path.endswith('library.json'): return pending.append(r)
        if case=='error' and path.endswith(('library.json','.woff2')): return r.abort()
        r.continue_()
    page.route('**/*', route)
    page.goto(url+'?examples=1', wait_until='commit')
    q = page.locator
    if case in ('module','no-js'):
        q('#startup a' if case=='module' else '#no-script').wait_for()
        assert not q('main').is_visible()
        if case=='no-js': assert not q('#startup').is_visible()
    else:
        if case=='slow':
            q('#startup').wait_for()
            page.wait_for_function("!!document.querySelector('.setting-title .ts-icon')")
            page.wait_for_timeout(300)
            assert pending and not q('main').is_visible()
            assert q('#startup').evaluate("e=>getComputedStyle(e,'::before').animationName")=='none'
            if ui['CAPTURES']: page.screenshot(path=ui['CAPTURES']/f'{browser.browser_type.name}-slow.png')
            pending[0].continue_()
        q('main:not([inert])').wait_for()
        assert not q('#startup').is_visible() and q('#play').is_enabled()
        if case=='error':
            assert 'library.json' in q('#note').text_content()
        else:
            grids = set()
            for theme in ('carbon','pulse','arctic'):
                q('#skin').select_option(theme)
                bg = q('body').evaluate('e=>getComputedStyle(e).backgroundImage')
                assert bg.startswith('radial-gradient') and bg.count('repeating-linear-gradient')==2
                assert '45px' in bg and '44px' in bg
                grids.add((bg,q('body').evaluate('e=>getComputedStyle(e).backgroundColor')))
            assert len(grids)==3
    print('PASS startup',browser.browser_type.name,case,flush=True)
    page.close()

with ThreadingHTTPServer(('127.0.0.1',0),partial(ui['Handler'],directory=str(root))) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    for engine in (pw.chromium,pw.firefox,pw.webkit):
        browser = engine.launch()
        for case in ('slow','error','module','no-js'):
            verify(browser,f'http://127.0.0.1:{server.server_port}/',case)
        browser.close()
