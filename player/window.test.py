"""Regression coverage for window geometry; all remote media requests are blocked."""
import importlib.util
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

spec=importlib.util.spec_from_file_location('ui',Path(__file__).with_name('ui.test.py'))
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

def test(browser,url,width,height):
    context=browser.new_context(viewport={'width':width,'height':height},has_touch=width<500)
    def route(r):
        if r.request.url.startswith(url): r.continue_()
        elif r.request.resource_type=='image': r.fulfill(path=m.ROOT/'assets/images/sunset.webp')
        else: r.abort()
    context.route('**/*',route)
    p=context.new_page()
    p.add_init_script(m.MOCK)
    p.goto(url)
    p.wait_for_function("document.querySelector('#quickList').options.length>=7")
    get=lambda id:p.locator('#'+id)
    for theme in ('carbon','arctic','pulse'):
        get('skin').select_option(theme)
        get('settings').click()
        get('preset').select_option('classic')
        get('done').click()
        geometry=p.locator('.controls button').evaluate_all("es=>es.map(e=>({w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height,r:getComputedStyle(e).borderRadius}))")
        assert all(abs(v['w']-v['h'])<1.1 and v['r']=='50%' for v in geometry),(theme,width,geometry)
    get('openQueue').click()
    p.wait_for_timeout(240)
    def footer():
        return p.evaluate("""()=>{const f=document.querySelector('#drawer footer').getBoundingClientRect(),h=document.querySelector('#drawer header').getBoundingClientRect(),v=visualViewport;return {bottom:f.bottom,top:f.top,head:h.top,vBottom:v.offsetTop+v.height,inner:document.querySelector('.drawer-content').clientHeight}}""")
    first=footer()
    assert first['bottom']<=first['vBottom']+1 and first['head']>=0 and first['inner']>0,(width,height,first)
    get('rows').evaluate("e=>e.scrollTop=e.scrollHeight")
    p.locator('.drawer-content').evaluate("e=>e.scrollTop=e.scrollHeight")
    assert abs(footer()['bottom']-first['bottom'])<1,(width,footer())
    m.shot(p,width,'fixed-drawer-'+str(height))
    get('browse').click()
    get('findList').fill('Rave')
    assert footer()['bottom']<=first['vBottom']+1
    get('back').click()
    get('dismiss').click()
    p.wait_for_timeout(250)
    get('play').click()
    p.wait_for_function("document.querySelector('#state').textContent==='Reproduciendo'")
    get('video').click()
    p.wait_for_timeout(120)
    assert p.locator('#embed iframe').count()==1
    p.evaluate("window.firstFrame=document.querySelector('#embed iframe');window.oldCalls=calls.slice()")
    media=p.locator('main .media')
    if media.evaluate("e=>getComputedStyle(e).position")== 'fixed':
        bar=media.locator('.video-chrome span')
        before=media.bounding_box()
        # Drag to the free lower-left region on desktop or a modest free
        # horizontal position on a tall, narrow viewport.
        r=bar.bounding_box();x=r['x']+5;y=r['y']+r['height']/2
        p.mouse.move(x,y);p.mouse.down();p.mouse.move(x-(200 if width>1000 else 25),y,steps=6);p.mouse.up()
        p.wait_for_timeout(100)
        after=media.bounding_box()
        assert abs(after['x']-before['x'])>8,(width,before,after)
        assert after['x']>=3 and after['x']+after['width']<=width-3 and after['y']>=3 and after['y']+after['height']<=height-3,(width,after)
        if width>1000:
            # Resize via the exposed keyboard-compatible grip.
            get('video-resize').focus()
            p.keyboard.press('Shift+ArrowRight')
            p.wait_for_timeout(100)
            resized=media.bounding_box()
            assert resized['width']>after['width']+20,(after,resized)
            grip=get('video-resize').bounding_box()
            gx,gy=grip['x']+grip['width']/2,grip['y']+grip['height']/2
            p.mouse.move(gx,gy);p.mouse.down();p.mouse.move(gx-30,gy,steps=4);p.mouse.up()
            p.wait_for_timeout(100)
            shrunk=media.bounding_box()
            assert shrunk['width']<resized['width']-20,(resized,shrunk)
        m.shot(p,width,'floating-video-'+str(height))
    else:
        assert not get('video-resize').is_visible()
    assert p.evaluate("firstFrame===document.querySelector('#embed iframe') && JSON.stringify(oldCalls)===JSON.stringify(calls)")
    get('video-close').click()
    assert not get('embed').is_visible() and p.evaluate("firstFrame===document.querySelector('#embed iframe') && JSON.stringify(oldCalls)===JSON.stringify(calls)")
    print('PASS window',width,height,flush=True)
    context.close()

def test_drag_batch(browser,url):
    context=browser.new_context(viewport={'width':1440,'height':900})
    context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
    p=context.new_page();p.add_init_script(m.MOCK);p.goto(url)
    p.wait_for_function("document.querySelector('#quickList').options.length>=7")
    session=context.new_cdp_session(p);session.send('Performance.enable')
    def metrics():return {v['name']:v['value'] for v in session.send('Performance.getMetrics')['metrics']}
    for theme in ('carbon','pulse'):
        p.locator('#skin').select_option(theme);p.wait_for_timeout(100)
        h=p.locator('main header strong').bounding_box();x,y=h['x']+10,h['y']+10
        p.mouse.move(x,y)
        p.evaluate("document.querySelector('main header').addEventListener('pointerdown',e=>window.dragId=e.pointerId,{once:true})")
        p.mouse.down();before=metrics()
        elapsed=p.evaluate("([x,y])=>{const h=document.querySelector('main header'),start=performance.now();for(let i=0;i<180;i++)h.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:window.dragId,clientX:x+i%120,clientY:y+i%85}));return performance.now()-start}",[x,y])
        p.wait_for_timeout(100);after=metrics();p.mouse.up()
        layouts=after['LayoutCount']-before['LayoutCount'];styles=after['RecalcStyleCount']-before['RecalcStyleCount']
        assert layouts<10 and styles<10,(theme,layouts,styles)
        print('PASS batch',theme,round(elapsed,2),'ms',layouts,'layouts',styles,'style recalculations',flush=True)
        p.locator('main header').focus();p.keyboard.press('Home')
    context.close()

if __name__=='__main__':
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(m.Handler,directory=str(m.ROOT)))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch()
            test_drag_batch(b,f'http://127.0.0.1:{server.server_port}/')
            for w,h in ((1440,900),(980,1650),(390,844),(390,480),(320,360)):
                test(b,f'http://127.0.0.1:{server.server_port}/',w,h)
            b.close()
    finally: server.shutdown()
