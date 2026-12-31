"""Playlist import and API recovery; all external media requests blocked."""
from functools import partial
from http.server import ThreadingHTTPServer
from importlib.util import spec_from_file_location, module_from_spec
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
spec = spec_from_file_location('ui', ROOT / 'ui.test.py')
ui = module_from_spec(spec)
spec.loader.exec_module(ui)
# The actual IFrame API throws "Invalid video id" before inserting an iframe
# if a playlist-only constructor receives an explicit undefined videoId.
MOCK = ui.MOCK.replace('constructor(m,o){', "constructor(m,o){if ('videoId' in o && !/^[\\w-]{11}$/.test(o.videoId || '')) throw Error('Invalid video id');").replace('getDuration(){return 240}', """
  cuePlaylist(){this.list=['abcdefghijk','01234567890'];this.o.events.onStateChange({data:5})}
  getPlaylist(){return this.list || []}
  getDuration(){return 240}
""") + "\nwindow.onYouTubeIframeAPIReady?.();"

def run(browser, url):
    context = browser.new_context(viewport={'width':390,'height':844}, has_touch=True)
    attempts = []
    def route(r):
        u = r.request.url
        if u.startswith(url):
            r.continue_()
        elif u == 'https://www.youtube.com/iframe_api':
            attempts.append(u)
            if len(attempts) == 1:
                r.abort('blockedbyclient')
            else:
                r.fulfill(content_type='application/javascript', body=MOCK)
        elif u.startswith('https://www.youtube.com/oembed?'):
            source=parse_qs(urlparse(u).query)['url'][0]
            data=parse_qs(urlparse(source).query)
            title='Remote named' if 'list' in data else 'Track '+data['v'][0]
            r.fulfill(json={'title':title}, headers={'Access-Control-Allow-Origin':'*'})
        elif r.request.resource_type == 'image':
            r.fulfill(path=ROOT / 'assets/images/sunset.webp')
        else:
            r.abort()
    context.route('**/*',route)
    page=context.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script("""if (location.protocol==='http:' || location.protocol==='https:') localStorage.setItem('waveline.v1', JSON.stringify({lists:[{name:'Mix',listId:'PLtest1234567',tracks:[]}],likes:[],selected:0,skin:'pulse',volume:0,styles:{},examplesChecked:true,pinned:true}))""")
    pending = []
    page.route('**/library.json',lambda r:pending.append(r))
    with page.expect_request('**/library.json'):
        page.goto(url,wait_until='commit')
    page.wait_for_function("document.querySelector('#skin')?.value==='pulse'")
    assert page.locator('main').evaluate('e=>e.inert')
    assert page.locator('#play').is_disabled()
    page.keyboard.press('Space')
    page.evaluate("window.dispatchEvent(new Event('pagehide'))")
    assert not attempts and not page.evaluate("localStorage.getItem('waveline.resume.v1')")
    pending[0].continue_()
    page.wait_for_function("document.querySelector('#quickList').options[0]?.text==='Mix'")
    assert page.locator('#play').is_enabled() and not page.locator('main').evaluate('e=>e.inert')
    page.locator('#play').click()
    page.wait_for_function("document.querySelector('#note').textContent.includes('API de YouTube')")
    assert page.locator('#state').text_content()=='No disponible'
    assert page.locator('script[src="https://www.youtube.com/iframe_api"]').count()==0
    page.locator('#play').click()
    page.wait_for_function("document.querySelectorAll('#rows .row').length===2")
    page.wait_for_function("document.querySelector('#state').textContent==='Reproduciendo'")
    assert len(attempts)==2
    assert page.evaluate("JSON.parse(localStorage.getItem('waveline.v1')).lists[0].tracks.length")==2
    page.locator('#stop').click()
    page.locator('#openQueue').click()
    page.locator('#add').click()
    page.locator('#name').fill('Inline')
    page.locator('#advanced summary').click()
    page.locator('#editor textarea').fill('https://www.youtube.com/watch_videos?video_ids=abcdefghijk,01234567890')
    page.locator('#editor form').evaluate('form=>form.requestSubmit()')
    page.wait_for_function("document.querySelector('#quickList').selectedOptions[0]?.text==='Inline'")
    assert page.evaluate("JSON.parse(localStorage.getItem('waveline.v1')).lists[1].tracks.length")==2
    assert len(attempts)==2
    # oEmbed alone cannot enumerate an unknown playlist. Keep the draft.
    page.locator('#add').click()
    page.locator('#advanced summary').click()
    page.locator('#editor textarea').fill('https://www.youtube.com/playlist?list=PLtestSecond')
    page.locator('#editor form').evaluate('form=>form.requestSubmit()')
    page.locator('#draftKey').wait_for()
    assert page.locator('#entry').input_value().endswith('PLtestSecond')
    assert page.evaluate("JSON.parse(localStorage['waveline.v1']).lists.length")==2
    page.locator('#close').click()
    # Mark's provided playlist is available immediately from the checked
    # local metadata cache, without a key, iframe or manual file import.
    page.locator('#add').click()
    page.locator('#advanced summary').click()
    page.locator('#editor textarea').fill('https://www.youtube.com/playlist?list=PL9QxBkqgiDK8L2OSTjnA_Dv6j870oiqvf')
    page.locator('#editor form').evaluate('form=>form.requestSubmit()')
    page.locator('.edit-row').nth(28).wait_for()
    page.locator('[form=playlist-form]').click()
    page.wait_for_function("JSON.parse(localStorage.getItem('waveline.v1')).lists.some(x=>x.name==='VJ Sets' && x.tracks.length===29 && x.tracks.every(t=>t.title && t.duration))")
    assert page.locator('#quickList option:checked').text_content()=='VJ Sets'
    assert page.locator('#embed iframe').count()==0
    assert len(attempts)==2
    assert not errors, errors
    context.close()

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
    print('PASS: blocked API, retry, remote queue, inline import')
