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
    this.o=o;this.id=o.videoId;this.time=0;this.state=-1;window.playerVars=o.playerVars;
    this.el=document.createElement('iframe');
    this.el.title='Simulador de playback sin audio';
    this.el.srcdoc='<body style="background:#222;color:white;display:grid;place-items:center;font-family:Arial">Simulación sin audio</body>';
    m.replaceWith(this.el);queueMicrotask(()=>o.events.onReady());
  }
  playVideo(){calls.push('play');this.state=1;this.o.events.onStateChange({data:1})}
  pauseVideo(){calls.push('pause');this.state=2;this.o.events.onStateChange({data:2})}
  stopVideo(){calls.push('stop');this.time=0;this.state=0;this.o.events.onStateChange({data:0})}
  destroy(){calls.push('destroy');this.el.remove()}
  loadVideoById(id){calls.push('load');this.id=id;this.time=0;this.state=1;this.o.events.onStateChange({data:1})}
  getDuration(){return 240} getCurrentTime(){return this.time}
  getVideoData(){return {video_id:this.id,title:'Prueba'}}
  setVolume(){} unMute(){} mute(){} seekTo(t){this.time=t}
}};
"""

def set_cover(page, enabled):
    # L030: choose the surface independently of the skin under test.
    page.locator('#coverView').evaluate('''(e,on)=>{
      if (e.checked===on) return
      e.checked=on
      e.dispatchEvent(new Event('input',{bubbles:true}))
    }''', enabled)

def open_lab(page, url):
    # Freeze the fixture clock and record transport calls for identity assertions.
    page.add_init_script(MOCK)
    page.route('**/lab.js', lambda r: r.fulfill(content_type='text/javascript', body='export const Player=window.YT.Player'))
    page.goto(url+'?lab=1')

def token_length(element, token):
    return element.evaluate("""(e,token)=>{
        const probe=document.createElement('i')
        probe.style.cssText='position:absolute;width:var('+token+')'
        e.append(probe)
        const length=parseFloat(getComputedStyle(probe).width)
        probe.remove()
        return length
    }""",token)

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
    open_lab(page, url)
    page.wait_for_function("document.querySelector('#quickList').options.length >= 7")
    get = lambda id: page.locator(f'#{id}')
    state = lambda: get('state').inner_text().lower()
    compact = lambda: get('screen').evaluate("el=>el.classList.contains('video-compact')")
    pressed = lambda: get('video').get_attribute('aria-pressed') == 'true'
    calls = lambda: page.evaluate('calls.slice()')

    assert page.evaluate('document.documentElement.scrollWidth') == width
    for prop in ('height', 'borderRadius', 'fontSize'):
        assert get('video').evaluate(f"el=>getComputedStyle(el).{prop}") == get('settings').evaluate(f"el=>getComputedStyle(el).{prop}")
    assert get('quickList').bounding_box()['height'] >= 38
    assert get('video').evaluate("el=>getComputedStyle(el,'::before').content") != 'none'
    assert get('position').evaluate("el=>el.parentElement.classList.contains('choice--playlist')")
    assert get('position').evaluate("el=>parseFloat(getComputedStyle(el).borderInlineStartWidth)") == 1
    assert get('info-toggle').get_attribute('aria-label') == 'Ocultar detalles del tema'
    assert get('info-toggle').inner_text() == ''
    get('info-toggle').click()
    assert not get('info-screen').is_visible()
    get('info-toggle').click()
    assert get('info-screen').is_visible()
    assert page.evaluate("()=>{const s=getComputedStyle(document.documentElement);return s.getPropertyValue('--wave-progress').trim()===s.getPropertyValue('--ts-accent').trim()}")
    assert get('skin').evaluate("el=>parseFloat(getComputedStyle(el).paddingRight)") >= 10
    assert get('skin').evaluate("el=>getComputedStyle(el).borderRadius") == '0px'
    assert get('skin').evaluate("el=>getComputedStyle(el.closest('.choice')).overflow") == 'hidden'
    get('skin').hover()
    assert get('skin').evaluate("el=>getComputedStyle(el).borderRadius") == '0px'
    page.mouse.move(1,1)
    if page.evaluate("CSS.supports('appearance','base-select')"):
        assert get('skin').evaluate("el=>getComputedStyle(el,'::picker-icon').display") != 'none'
        assert get('skin').evaluate("el=>getComputedStyle(el.closest('.choice'),'::after').display") == 'none'
        assert get('skin').evaluate("el=>getComputedStyle(el,'::picker-icon').rotate") != 'none'
    assert page.locator('#move-player').count()==0
    handle=page.locator('main > header')
    if page.locator('main').get_attribute('data-movable') is not None:
        assert handle.evaluate("e=>getComputedStyle(e).cursor")=="grab"
        assert get('skin').evaluate("e=>getComputedStyle(e).cursor")=="pointer"
        label=handle.locator('.ts-brand').bounding_box()
        before=page.locator('main').bounding_box()
        x,y=label['x']+label['width']/2,label['y']+label['height']/2
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(width+600,height+600,steps=5)
        page.mouse.up()
        after=page.locator('main').bounding_box()
        assert after['x']>=3 and after['y']>=3 and after['x']+after['width']<=width-3 and after['y']+after['height']<=height-3,(width,after)
        handle.focus()
        page.keyboard.press('Home')
        assert abs(page.locator('main').bounding_box()['x']-before['x'])<1
        assert abs(page.locator('main').bounding_box()['y']-before['y'])<1
    def check_minimal():
        result=page.locator('.controls').evaluate("e=>{const kids=[...e.children], rects=kids.map(x=>(x.matches('button')?x:x.querySelector('button')).getBoundingClientRect()), s=getComputedStyle;return {h:rects.map(x=>x.height),w:rects.map(x=>x.width),div:kids.slice(1).map(x=>s(x).borderInlineStartWidth),border:s(e).borderBlockStartWidth}}")
        assert max(result['h'])-min(result['h']) < 2 and min(result['h']) >= 59,(width,result)
        rail=page.locator('.controls').bounding_box()
        footer=page.locator('#queue footer').bounding_box()
        if page.locator('html').get_attribute('data-skin')=='pulse' or page.locator('main').bounding_box()['width']<683:
            assert abs(rail['y']+rail['height']-footer['y'])<1.1,(width,rail,footer)
        assert max(result['w'])-min(result['w']) < 2,(width,result)
        assert all(v=='1px' for v in result['div']) and result['border']=='0px',(width,result)
        assert abs(get('skin').locator('..').bounding_box()['height']-get('settings').bounding_box()['height']) < 1
    def check_desktop_rail():
        main=page.locator('main').bounding_box()
        if main['width'] < 683 or page.locator('html').get_attribute('data-skin') == 'pulse':
            return
        info=get('player-info').bounding_box()
        stage=get('screen').bounding_box()
        footer=page.locator('#queue footer').bounding_box()
        transport=page.locator('.transport-dock').bounding_box()
        buttons=page.locator('.controls').bounding_box()
        assert abs(stage['y']-info['y']) < 1, (stage,info)
        assert abs(stage['height']-info['height']) < 3, (stage,info)
        assert transport['y'] >= max(stage['y']+stage['height'],info['y']+info['height'])
        assert abs(footer['y']-transport['y']) < 1 and abs(footer['height']-transport['height']) < 1
        assert abs(transport['x']+transport['width']-footer['x']) < 1
        for target in ('.controls','#queue footer'):
            assert page.locator(target).evaluate("e=>e.scrollWidth<=e.clientWidth+1"), (width,target)
        assert page.locator('.controls').evaluate("e=>Array.from(e.children).every(c=>c.getBoundingClientRect().left>=e.getBoundingClientRect().left-1 && c.getBoundingClientRect().right<=e.getBoundingClientRect().right+1)")
        get('volume-toggle').click()
        volume=get('volume-panel').bounding_box()
        assert volume['y'] >= main['y'] and volume['x'] >= main['x']
        get('volume-toggle').click()
    check_desktop_rail()
    shot(page, width, 'idle')

    if page.evaluate("CSS.supports('appearance','base-select')"):
        get('quickList').click()
        page.wait_for_function("document.querySelector('#quickList').matches(':open')")
        picker = get('quickList').evaluate("e=>({h:parseFloat(getComputedStyle(e,'::picker(select)').maxBlockSize), option:parseFloat(getComputedStyle(e.querySelector('option')).minHeight)})")
        picker['field'] = token_length(get('quickList'), '--ts-input-h')
        assert picker['field'] >= 40 and abs(picker['option'] - .8 * picker['field']) < .01, picker
        assert get('quickList').evaluate("e=>!getComputedStyle(e).getPropertyValue('--ts-playlist-max')"),picker
        assert get('quickList').evaluate("e=>{const o=e.selectedOptions[0]; const s=getComputedStyle(o);return s.backgroundColor!=='rgba(0, 0, 0, 0)' && Number(s.fontWeight)>=600}")
        assert get('quickList').evaluate("e=>getComputedStyle(e.selectedOptions[0],'::checkmark').order")== '2'
        shot(page, width, 'picker')
        page.keyboard.press('Escape')
        page.wait_for_function("!document.querySelector('#quickList').matches(':open')")

    page.emulate_media(reduced_motion='reduce')
    get('openQueue').click()
    assert get('drawer').evaluate("e=>parseFloat(getComputedStyle(e).getPropertyValue('--drawer-duration'))") > 0
    assert get('drawer').evaluate("e=>{const s=getComputedStyle(e);const duration=s.animationName!=='none'?s.animationDuration:s.transitionDuration;return parseFloat(duration)>0.05}"), 'drawer animation suppressed by Toolskin'
    page.wait_for_timeout(220)
    page.emulate_media(reduced_motion='no-preference')
    drawer = get('drawer').bounding_box()
    assert 0 < drawer['x'] and drawer['width'] < width
    assert get('drawer').evaluate("el=>el.scrollWidth<=el.clientWidth")
    shot(page, width, 'drawer')
    get('browse').click()
    get('findList').fill('Rave')
    assert get('choices').locator('button').count() >= 1
    get('back').click()
    get('dismiss').click()
    rail = page.locator('.controls')
    def check_cover():
        assert not pressed() and get('embed').evaluate('e=>e.hidden')
        assert get('embed').locator('iframe').bounding_box() is None
        assert rail.evaluate('''e=>{
          const bar=e.getBoundingClientRect(), play=e.querySelector('#play').getBoundingClientRect()
          return Math.abs(play.x+play.width/2-bar.x-bar.width/2)<1 &&
            [...e.children].every(c=>Math.abs(c.getBoundingClientRect().y+c.offsetHeight/2-play.y-play.height/2)<1)
        }'''), (width,rail.bounding_box())
    idle_rail = rail.bounding_box()
    get('play').click()
    page.wait_for_function("document.querySelector('#state').textContent==='Reproduciendo'")
    assert compact() and not pressed()
    assert get('art').is_visible() and not get('embed').is_visible()
    assert get('embed').locator('iframe').evaluate("e=>getComputedStyle(e).display")=='none'
    check_cover()
    assert abs(rail.bounding_box()['width']-idle_rail['width'])<1
    page.evaluate("window.originalFrame=document.querySelector('#embed iframe')")
    assert page.evaluate("playerVars.controls===0 && playerVars.rel===0 && playerVars.fs===0 && playerVars.start===0")
    get('seek').evaluate("e=>{e.value=45;e.dispatchEvent(new Event('input',{bubbles:true}))}")
    assert get('elapsed').inner_text()=='00:45'
    before = calls()
    get('video').click()
    assert calls() == before and state() == 'reproduciendo'
    assert pressed() and not compact()
    assert get('embed').is_visible() and get('art').is_visible()
    frame=get('embed').locator('iframe').bounding_box()
    stage=get('screen').bounding_box()
    assert all(abs(frame[key]-stage[key])<1 for key in ('x','y','width','height')), (frame,stage)
    shot(page,width,'video-on')
    assert page.evaluate("originalFrame===document.querySelector('#embed iframe')")
    assert get('video').evaluate("el=>getComputedStyle(el,'::before').boxShadow") != 'none'
    get('play').click()
    assert state() == 'en pausa' and pressed()
    assert get('elapsed').inner_text()=='00:45'
    get('play').click()
    assert state() == 'reproduciendo' and pressed() and not compact()
    get('video').click()
    assert compact() and not pressed()
    assert get('art').is_visible() and not get('embed').is_visible()
    assert get('embed').locator('iframe').evaluate("e=>getComputedStyle(e).display")=='none'
    assert page.evaluate("originalFrame===document.querySelector('#embed iframe')")
    assert get('elapsed').inner_text()=='00:45'
    shot(page, width, 'cover-only')
    get('play').click()
    assert state()=='en pausa' and not pressed()
    assert not get('embed').is_visible()
    assert get('embed').locator('iframe').evaluate("e=>getComputedStyle(e).display")=='none'
    assert get('elapsed').inner_text()=='00:45'
    shot(page, width, 'paused-cover')
    prior=calls()
    get('video').click()
    assert get('embed').is_visible() and calls()==prior and state()=='en pausa'
    get('video').click()
    assert not get('embed').is_visible() and calls()==prior
    get('play').click()
    assert compact() and get('elapsed').inner_text()=='00:45'
    get('next').click()
    assert compact() and state() == 'reproduciendo'
    get('openQueue').click()
    page.wait_for_timeout(220)
    page.mouse.click(5, 100)
    page.wait_for_function("!document.querySelector('#drawer').open")
    assert state() == 'reproduciendo'
    get('skin').select_option('pulse')
    set_cover(page, True)
    assert get('video').is_visible() and not pressed() and compact()
    assert not page.locator('.media').is_visible()
    assert get('player-info').bounding_box()['height'] >= 272
    shot(page,width,'pulse-cover')
    before = get('screen').bounding_box()
    get('play').click()
    assert not get('embed').is_visible() and not pressed()
    assert get('screen').bounding_box() == before
    get('play').click()
    assert not get('embed').is_visible() and compact()
    assert not page.locator('.media').is_visible()
    assert 'url(' in get('player-info').evaluate("e=>getComputedStyle(e).backgroundImage")
    assert get('screen').bounding_box() == before
    before_calls = calls()
    get('video').click()
    assert calls() == before_calls and not compact() and pressed()
    frame=get('embed').locator('iframe').bounding_box()
    assert frame and frame['width']>=180 and frame['height']>=100
    assert page.locator('.media').evaluate("e=>getComputedStyle(e).position")== 'fixed'
    # Overlay is intentionally independent of the console, even if it overlaps.
    assert get('video-resize').is_visible()
    assert get('video-close').is_visible()
    assert get('embed').locator('iframe').bounding_box()
    assert page.evaluate("originalFrame===document.querySelector('#embed iframe')")
    shot(page,width,'pulse-video')
    get('skin').select_option('arctic')
    set_cover(page, False)
    assert not pressed() and not get('embed').is_visible()
    check_cover()
    shot(page,width,'arctic-playing')
    get('skin').select_option('pulse')
    set_cover(page, True)
    assert pressed() and get('embed').is_visible() and calls()==before_calls
    get('video').click()
    assert compact() and not pressed() and not page.locator('.media').is_visible()
    assert page.evaluate("()=>{const s=getComputedStyle(document.documentElement);return s.getPropertyValue('--wave-progress').trim()===s.getPropertyValue('--ts-accent').trim()}")
    shot(page, width, 'pulse')
    for theme in ('pulse','arctic','carbon'):
        get('skin').select_option(theme)
        set_cover(page, theme=='pulse')
        for preset in ('classic','studio','compact','minimal'):
            get('settings').click()
            if get('globalControls').get_attribute('open') is None: get('globalControls').locator('summary').click()
            get('preset').select_option(preset)
            get('done').click()
            assert page.locator('html').get_attribute('data-controls') == preset
            assert page.evaluate('document.documentElement.scrollWidth') == width
            assert page.locator('.controls').evaluate("e=>Array.from(e.children).every(c=>c.getBoundingClientRect().left>=e.getBoundingClientRect().left-1 && c.getBoundingClientRect().right<=e.getBoundingClientRect().right+1)")
            check_cover()
            check_desktop_rail()
            if preset=='minimal': check_minimal()
            page.mouse.move(1,1)
            get('play').evaluate("e=>e.blur()")
            page.wait_for_timeout(250)
            assert get('play').evaluate("e=>{const s=getComputedStyle(e);const p=document.createElement('i');p.style.backgroundColor=document.documentElement.dataset.controls==='minimal'?'var(--ts-accent)':'var(--ts-accent-fill)';e.append(p);const c=getComputedStyle(p).backgroundColor;p.remove();return s.backgroundImage==='none' && (e.classList.contains('playing') ? (document.documentElement.dataset.controls==='minimal' ? s.color===c && s.backgroundColor!==c : s.backgroundColor===c) : s.backgroundColor!==c)}"),(theme,preset)
            shot(page,width,theme+'-'+preset)
            # Real play/pause state changes, with no accent on the idle key.
            get('play').click()
            page.mouse.move(1,1)
            get('play').evaluate("e=>e.blur()")
            page.wait_for_timeout(250)
            assert get('play').evaluate("e=>{const p=document.createElement('i');p.style.color='var(--ts-accent)';e.append(p);const accent=getComputedStyle(p).color;p.remove();const s=getComputedStyle(e);return !e.classList.contains('playing') && s.color!==accent && s.backgroundColor!==accent && s.backgroundImage==='none'}"),(theme,preset,'idle')
            shot(page,width,theme+'-'+preset+'-idle')
            get('play').hover()
            page.wait_for_timeout(250)
            assert get('play').evaluate("e=>{const p=document.createElement('i');p.style.color=document.documentElement.dataset.controls==='classic'?'var(--ts-text-primary)':'var(--ts-accent)';e.append(p);const hover=getComputedStyle(p).color;p.remove();return getComputedStyle(e).color===hover && !e.classList.contains('playing')}"),(theme,preset,'hover')
            get('play').click()
    get('skin').select_option('carbon')
    get('settings').click()
    if get('globalControls').get_attribute('open') is None: get('globalControls').locator('summary').click()
    get('preset').select_option('minimal')
    get('done').click()
    check_minimal()
    get('play').click()
    page.mouse.move(1,1)
    get('play').evaluate("e=>e.blur()")
    page.wait_for_timeout(250)
    assert get('play').evaluate("e=>!e.classList.contains('playing') && getComputedStyle(e).color!==getComputedStyle(document.querySelector('#state')).color")
    shot(page,width,'carbon-minimal-idle')
    get('play').click()
    get('skin').select_option('arctic')
    set_cover(page, False)
    get('settings').click()
    if get('globalControls').get_attribute('open') is None: get('globalControls').locator('summary').click()
    get('accent').fill('#ff6600')
    get('done').click()
    assert page.locator('#spectrum').evaluate("el=>getComputedStyle(el).backgroundImage.includes('255, 102, 0')")
    get('seek').evaluate("e=>{e.value=64;e.dispatchEvent(new Event('input',{bubbles:true}))}")
    assert get('elapsed').inner_text()=='01:04'
    position=get('position').inner_text()
    title=page.locator('h1').inner_text()
    before=calls()
    get('stop').click()
    assert calls()==before+['stop','destroy'],calls()
    assert state()=='detenido'
    assert get('elapsed').inner_text()=='00:00' and get('seek').input_value()=='0'
    assert get('position').inner_text()==position and page.locator('h1').inner_text()==title
    assert not get('embed').is_visible() and get('embed').locator('iframe').count()==0
    shot(page, width, 'stopped')
    get('play').click()
    page.wait_for_function("document.querySelector('#state').textContent==='Reproduciendo'")
    assert get('elapsed').inner_text()=='00:00'
    assert get('position').inner_text()==position and page.locator('h1').inner_text()==title
    get('stop').click()
    get('video').click()
    assert state() == 'detenido'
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
            for size in ((1440, 900), (768, 900), (710, 844), (390, 844), (320, 640)):
                run(browser, f'http://127.0.0.1:{server.server_port}/', *size)
            browser.close()
    finally:
        server.shutdown()
