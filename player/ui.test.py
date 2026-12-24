"""Optional browser regression suite: python player/ui.test.py [screenshot-directory].
Needs Python Playwright + installed Chromium; no production dependency.
The iframe is a silent test double. All external requests are blocked.
"""
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
import sys
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
CAPTURES = Path(sys.argv[1]) if len(sys.argv) > 1 else None
if CAPTURES:
    CAPTURES.mkdir(parents=True, exist_ok=True)

class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *args):
        pass

    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (BrokenPipeError, ConnectionAbortedError, ConnectionResetError):
            # Reload/close can cancel an in-flight static asset request.
            pass

MOCK = """
window.calls=[];
window.YT={Player:class {
  constructor(m,o){
    this.o=o;this.id=o.videoId;this.time=45;this.state=-1;
    this.el=document.createElement('iframe');
    this.el.title='Simulador de playback sin audio';
    this.el.srcdoc='<body style="background:#222;color:white;display:grid;place-items:center;font-family:Arial">Simulación sin audio</body>';
    m.replaceWith(this.el);queueMicrotask(()=>o.events.onReady());
  }
  playVideo(){calls.push('play');this.state=1;this.o.events.onStateChange({data:1})}
  pauseVideo(){calls.push('pause');this.state=2;this.o.events.onStateChange({data:2})}
  destroy(){calls.push('destroy');this.el.remove()}
  loadVideoById(id){calls.push('load');this.id=id;this.time=0;this.state=1;this.o.events.onStateChange({data:1})}
  getDuration(){return 240} getCurrentTime(){return this.time}
  getVideoData(){return {video_id:this.id,title:'Prueba'}}
  setVolume(){} unMute(){} mute(){} seekTo(t){this.time=t}
}};
"""

def shot(page, width, name):
    if CAPTURES:
        page.screenshot(path=str(CAPTURES / f'{width}-{name}.png'), animations='disabled')

def run(browser, url, width, height):
    context = browser.new_context(
        viewport={'width': width, 'height': height}, device_scale_factor=1,
        has_touch=width < 500
    )
    def route_request(route):
        if route.request.url.startswith(url):
            route.continue_()
        elif route.request.resource_type == 'image':
            route.fulfill(path=ROOT / 'assets/images/sunset.webp')
        else:
            route.abort()
    context.route('**/*', route_request)
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.add_init_script(MOCK)
    page.goto(url)
    page.wait_for_function("document.querySelector('#quickList').options.length >= 7")
    get = lambda id: page.locator(f'#{id}')
    state = lambda: get('state').inner_text().lower()
    compact = lambda: get('screen').evaluate("el=>el.classList.contains('video-compact')")
    pressed = lambda: get('video').get_attribute('aria-pressed') == 'true'
    calls = lambda: page.evaluate('calls.slice()')

    assert page.evaluate('document.documentElement.scrollWidth') == width
    for prop in ('height', 'borderRadius', 'fontSize'):
        assert get('video').evaluate(f"el=>getComputedStyle(el).{prop}") == get('settings').evaluate(f"el=>getComputedStyle(el).{prop}")
    assert get('quickList').bounding_box()['height'] >= 36
    assert get('skin').evaluate("el=>parseFloat(getComputedStyle(el).paddingRight)") >= 28
    shot(page, width, 'idle')

    if page.evaluate("CSS.supports('appearance','base-select')"):
        get('quickList').click()
        page.wait_for_function("document.querySelector('#quickList').matches(':open')")
        picker = get('quickList').evaluate("e=>({h:parseFloat(getComputedStyle(e,'::picker(select)').maxBlockSize), option:parseFloat(getComputedStyle(e.querySelector('option')).minHeight)})")
        assert picker['option'] >= 42, picker
        assert picker['h'] <= picker['option'] * 4 + 2, picker
        shot(page, width, 'picker')
        page.keyboard.press('Escape')
        page.wait_for_function("!document.querySelector('#quickList').matches(':open')")

    get('openQueue').click()
    page.wait_for_timeout(220)
    drawer = get('drawer').bounding_box()
    assert 0 < drawer['x'] and drawer['width'] < width
    assert get('drawer').evaluate("el=>el.scrollWidth<=el.clientWidth")
    shot(page, width, 'drawer')
    get('browse').click()
    get('findList').fill('Rave')
    assert get('choices').locator('button').count() >= 1
    get('back').click()
    get('dismiss').click()
    get('play').click()
    page.wait_for_function("document.querySelector('#state').textContent==='Reproduciendo'")
    assert compact() and not pressed()
    before = calls()
    get('video').click()
    assert calls() == before and state() == 'reproduciendo'
    assert pressed() and not compact()
    get('play').click()
    assert state() == 'en pausa' and pressed()
    get('play').click()
    assert state() == 'reproduciendo' and pressed() and not compact()
    get('video').click()
    assert compact() and not pressed()
    box = get('embed').locator('iframe').bounding_box()
    assert box['width'] >= 200 and box['height'] >= 200, box
    shot(page, width, 'compact')
    get('play').click()
    get('play').click()
    assert compact()
    get('next').click()
    assert compact() and state() == 'reproduciendo'
    get('openQueue').click()
    page.wait_for_timeout(220)
    page.mouse.click(5, 100)
    page.wait_for_function("!document.querySelector('#drawer').open")
    assert state() == 'reproduciendo'
    get('skin').select_option('pulse')
    assert not get('video').is_visible()
    get('play').click()
    assert not get('embed').is_visible()
    get('play').click()
    assert get('embed').is_visible()
    get('skin').select_option('arctic')
    assert compact()
    shot(page, width, 'arctic')
    get('stop').click()
    assert not get('embed').is_visible()
    get('video').click()
    assert state() == 'listo'
    page.reload()
    page.wait_for_function("document.querySelector('#quickList').options.length >= 7")
    assert pressed() and state() == 'listo'
    assert not errors, errors
    print(f'PASS {width}x{height}: controls, selector, drawer, transport, theme, persistence', flush=True)
    context.close()

if __name__ == '__main__':
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(ROOT)))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)
            for size in ((1440, 900), (768, 900), (390, 844), (320, 640)):
                run(browser, f'http://127.0.0.1:{server.server_port}/', *size)
            browser.close()
    finally:
        server.shutdown()
