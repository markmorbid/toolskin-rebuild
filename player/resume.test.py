"""Recover selection and position after reload; no external media requests."""
from functools import partial
from http.server import ThreadingHTTPServer
from importlib.util import spec_from_file_location, module_from_spec
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent
spec=spec_from_file_location('ui',ROOT/'ui.test.py')
ui=module_from_spec(spec)
spec.loader.exec_module(ui)

def run(browser,url):
    ctx=browser.new_context(viewport={'width':390,'height':844},has_touch=True)
    def route(r):
        if r.request.url.startswith(url): r.continue_()
        elif r.request.resource_type=='image': r.fulfill(path=ROOT/'assets/images/sunset.webp')
        else: r.abort()
    ctx.route('**/*',route)
    page=ctx.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script(ui.MOCK)
    page.goto(url)
    page.wait_for_function("document.querySelector('#quickList').options.length>=7")
    get=lambda id: page.locator('#'+id)
    get('quickList').select_option(index=2)
    name=get('quickList').input_value()
    get('play').click()
    page.wait_for_function("document.querySelector('#state').textContent==='Reproduciendo'")
    get('next').click()
    title=page.locator('h1').text_content()
    pos=get('position').text_content()
    get('seek').evaluate("el=>{el.value=73;el.dispatchEvent(new Event('input',{bubbles:true}))}")
    page.wait_for_function("JSON.parse(localStorage.getItem('waveline.resume.v1')).position===73")
    page.reload()
    page.wait_for_function("document.querySelector('#state').textContent==='Listo para continuar'")
    assert get('quickList').input_value()==name
    assert page.locator('h1').text_content()==title
    assert get('position').text_content()==pos
    assert get('elapsed').text_content()=='01:13'
    assert page.evaluate('calls.length')==0
    get('play').click()
    page.wait_for_function("document.querySelector('#state').textContent==='Reproduciendo'")
    assert get('elapsed').text_content()=='01:13'
    assert page.evaluate('playerVars.start')==73
    get('play').click()
    assert get('state').text_content()=='En pausa'
    get('stop').click()
    page.reload()
    page.wait_for_function("document.querySelector('#quickList').options.length>=7")
    assert get('elapsed').text_content()=='00:00'
    assert get('position').text_content()==pos
    assert page.evaluate('calls.length')==0
    assert not errors,errors
    ctx.close()

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(ui.Handler,directory=str(ROOT))) as server:
        worker=Thread(target=server.serve_forever,daemon=True)
        worker.start()
        try:
            with sync_playwright() as p:
                browser=p.chromium.launch()
                run(browser,f'http://127.0.0.1:{server.server_port}/')
                browser.close()
        finally:
            server.shutdown()
            worker.join()
    print('PASS: playlist, track, exact resume, no autoplay, stop resets')
