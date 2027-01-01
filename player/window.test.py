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

def test(browser,url,width,height,touch=None):
    context=browser.new_context(viewport={'width':width,'height':height},has_touch=width<500 if touch is None else touch)
    def route(r):
        if r.request.url.startswith(url): r.continue_()
        elif r.request.resource_type=='image': r.fulfill(path=m.ROOT/'assets/images/sunset.webp')
        else: r.abort()
    context.route('**/*',route)
    p=context.new_page()
    m.open_lab(p,url)
    p.wait_for_function("document.querySelector('#quickList').options.length>=7")
    get=lambda id:p.locator('#'+id)
    for theme in ('carbon','arctic','pulse'):
        get('skin').select_option(theme)
        m.set_cover(p,theme=='pulse')
        get('settings').click()
        if get('globalControls').get_attribute('open') is None: get('globalControls').locator('summary').click()
        get('preset').select_option('classic')
        get('done').click()
        header_ok=p.locator('main > header').evaluate("e=>{const r=e.getBoundingClientRect();return [...e.children].filter(x=>x.getBoundingClientRect().width>0).every(x=>x.getBoundingClientRect().right<=r.right+1 && x.getBoundingClientRect().left>=r.left-1)}")
        assert header_ok,(theme,width)
        geometry=p.locator('.controls button').evaluate_all("es=>es.map(e=>({id:e.id,w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height,r:getComputedStyle(e).borderRadius}))")
        radius=m.token_length(get('play'),'--ts-btn-h')*.15*get('play').evaluate("e=>Number(getComputedStyle(e).getPropertyValue('--ts-radius-scale'))")
        assert all(abs(v['w']-v['h'])<1.1 and abs(float(v['r'].removesuffix('px')) - radius) < .01 for v in geometry),(theme,width,geometry)
    get('openQueue').click()
    p.wait_for_timeout(240)
    def footer():
        return p.evaluate("""()=>{const f=document.querySelector('#drawer footer').getBoundingClientRect(),h=document.querySelector('#drawer header').getBoundingClientRect(),v=visualViewport;return {bottom:f.bottom,top:f.top,head:h.top,vBottom:v.offsetTop+v.height,inner:document.querySelector('.drawer-content').clientHeight}}""")
    # At compact widths the list action is square. Check the text contract
    # on the adjacent browser's labeled action, not on an invisible caption.
    compact=get('add').locator('.ts-btn-text').is_hidden()
    if compact:
        assert get('add').evaluate("e=>Math.abs(e.offsetWidth-e.offsetHeight)<=1 && getComputedStyle(e).paddingLeft==='0px' && e.getAttribute('aria-label')")
        get('browse').click()
    action=get('back' if compact else 'add')
    ratios=action.evaluate("e=>{const s=getComputedStyle(e);return {h:parseFloat(s.height),px:parseFloat(s.paddingLeft),py:parseFloat(s.paddingTop),fs:parseFloat(s.fontSize),rx:Number(s.getPropertyValue('--ts-btn-pad-x-ratio')),ry:Number(s.getPropertyValue('--ts-btn-pad-y-ratio')),rf:Number(s.getPropertyValue('--ts-btn-fs-ratio'))}}")
    assert .38<=ratios['rx']<=.45 and abs(ratios['px']-ratios['h']*ratios['rx'])<.5 and abs(ratios['py']-ratios['px']*ratios['ry'])<.5 and abs(ratios['fs']-ratios['h']*ratios['rf'])<.5,ratios
    scoped=action.evaluate("e=>{const n=e.parentElement;n.style.setProperty('--ts-btn-h-ratio','.8');const s=getComputedStyle(e);const result={h:parseFloat(s.height),px:parseFloat(s.paddingLeft),py:parseFloat(s.paddingTop),fs:parseFloat(s.fontSize)};n.style.removeProperty('--ts-btn-h-ratio');return result}")
    assert abs(scoped['h']-ratios['h']*.8)<.5 and abs(scoped['px']-ratios['px']*.8)<.5 and abs(scoped['py']-ratios['py']*.8)<.5 and abs(scoped['fs']-ratios['fs']*.8)<.5,(ratios,scoped)
    if compact: action.click()
    field=get('lists').evaluate("e=>{const n=e.closest('.choice');const read=()=>{const s=getComputedStyle(n);return {h:parseFloat(s.height),py:parseFloat(getComputedStyle(e).paddingTop),f:parseFloat(s.fontSize)}};const before=read();n.style.setProperty('--ts-input-h-ratio','.8');const after=read();n.style.removeProperty('--ts-input-h-ratio');return {before,after}}")
    assert abs(field['after']['h']-field['before']['h']*.8)<.5 and abs(field['after']['f']-field['before']['f']*.8)<.5 and abs(field['after']['py']-field['before']['py']*.8)<.5,(field,)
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
    # Pin queue BEFORE showing video; no insertion or collision constraint.
    get('openQueue').click();get('dock').click()
    p.wait_for_timeout(240)
    main=p.locator('main');main_before=main.bounding_box()
    get('video').click();p.wait_for_timeout(150)
    assert p.locator('#embed iframe').count()==1
    p.evaluate("window.firstFrame=document.querySelector('#embed iframe');window.oldCalls=calls.slice()")
    media=p.locator('main .media')
    assert media.evaluate("e=>getComputedStyle(e).position")== 'fixed'
    assert media.evaluate("e=>getComputedStyle(e).resize")== ('none' if p.evaluate("matchMedia('(pointer:coarse)').matches") else 'both')
    assert abs(main.bounding_box()['height']-main_before['height'])<1,(width,main_before,main.bounding_box())
    glyph=get('video-resize').locator('svg')
    if width==1440:
        main.evaluate("""e=>e.style.cssText+=';--ts-resizer-size:19px;--ts-resizer-radius:3px;--ts-resizer-opacity:.7;--ts-resizer-opacity-hover:.9;--ts-resizer-color:red;--ts-resizer-accent:blue'""")
        style="e=>{const s=getComputedStyle(e);return [s.width,s.borderRadius,s.color,s.opacity]}"
        p.mouse.move(0,0)
        assert glyph.evaluate(style)==['19px','3px','rgb(255, 0, 0)','0.7'],glyph.evaluate(style)
        glyph.hover()
        assert glyph.evaluate(style)==['19px','3px','rgb(0, 0, 255)','0.9'],glyph.evaluate(style)
        main.evaluate("e=>e.style.setProperty('--ts-resize-enabled','0')")
        assert not get('video-resize').is_visible() and media.evaluate('e=>getComputedStyle(e).resize')=='none'
        main.evaluate("e=>[...e.style].filter(k=>k.startsWith('--ts-resize')).forEach(k=>e.style.removeProperty(k))")
        assert get('video-resize').is_visible()
    bar=media.locator('.video-chrome span')
    before=media.bounding_box()
    r=bar.bounding_box();x=r['x']+5;y=r['y']+r['height']/2
    p.mouse.move(x,y);p.mouse.down()
    p.mouse.move(x-(200 if width>1000 else 25),y-(200 if height>500 else 60),steps=6);p.mouse.up()
    p.wait_for_timeout(100)
    after=media.bounding_box()
    assert abs(after['x']-before['x'])>8 or abs(after['y']-before['y'])>8,(width,before,after)
    assert after['x']>=3 and after['x']+after['width']<=width-3 and after['y']>=3 and after['y']+after['height']<=height-3,(width,after)
    # Move across the actual player rectangle. It must be possible to overlap it.
    mainRect=main.bounding_box()
    p.mouse.move(after['x']+10,after['y']+10);p.mouse.down()
    p.mouse.move(mainRect['x']+mainRect['width']/2, min(height-10,max(10,mainRect['y']+80)),steps=5);p.mouse.up()
    p.wait_for_timeout(80)
    overlay=media.bounding_box()
    assert overlay['x']<mainRect['x']+mainRect['width'] and overlay['x']+overlay['width']>mainRect['x'] and overlay['y']<mainRect['y']+mainRect['height'] and overlay['y']+overlay['height']>mainRect['y'],(width,overlay,mainRect)
    assert abs(main.bounding_box()['height']-main_before['height'])<1
    old=media.bounding_box()
    get('video-resize').click();p.wait_for_timeout(420)
    new=media.bounding_box()
    assert abs(new['width']-old['width'])>10 or abs(new['height']-old['height'])>10,(width,old,new)
    if width>1000:
        get('video-resize').focus();p.keyboard.press('Shift+ArrowRight');p.wait_for_timeout(80)
        resized=media.bounding_box()
        assert resized['width']>new['width']+20,(new,resized)
        grip=get('video-resize').bounding_box();gx,gy=grip['x']+grip['width']/2,grip['y']+grip['height']/2
        p.mouse.move(gx,gy);p.mouse.down();p.mouse.move(gx-30,gy,steps=4);p.mouse.up();p.wait_for_timeout(100)
        shrunk=media.bounding_box()
        assert shrunk['width']<resized['width']-20,(resized,shrunk)
        # CSS-native resize corner, independent of the header gesture.
        gx,gy=shrunk['x']+shrunk['width']-3,shrunk['y']+shrunk['height']-3
        p.mouse.move(gx,gy);p.mouse.down();p.mouse.move(gx+28,gy+20,steps=5);p.mouse.up();p.wait_for_timeout(100)
        native=media.bounding_box()
        assert native['width']>shrunk['width']+10 or native['height']>shrunk['height']+10,(shrunk,native)
    m.shot(p,width,'overlay-video-'+str(height))
    assert p.evaluate("firstFrame===document.querySelector('#embed iframe') && JSON.stringify(oldCalls)===JSON.stringify(calls)")
    get('video-close').click()
    assert not get('embed').is_visible() and p.evaluate("firstFrame===document.querySelector('#embed iframe') && JSON.stringify(oldCalls)===JSON.stringify(calls)")
    print('PASS window',width,height,flush=True)
    context.close()

def test_drag_batch(browser,url):
    context=browser.new_context(viewport={'width':1440,'height':900})
    context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
    p=context.new_page();m.open_lab(p,url)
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

def test_touch(browser,url):
    context=browser.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=1)
    context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
    p=context.new_page();m.open_lab(p,url)
    p.wait_for_function("document.querySelector('#quickList').options.length>=7")
    p.locator('#skin').select_option('pulse')
    m.set_cover(p,True)
    p.locator('#play').tap()
    p.wait_for_function("document.querySelector('#state').textContent==='Reproduciendo'")
    p.locator('#openQueue').tap();p.locator('#dock').tap();p.wait_for_timeout(250)
    main=p.locator('main');mb=main.bounding_box();p.locator('#video').tap();p.wait_for_timeout(120)
    media=p.locator('main .media');before=media.bounding_box();r=media.locator('.video-chrome span').bounding_box()
    x,y=r['x']+10,r['y']+8;session=context.new_cdp_session(p)
    p.evaluate("window.strayClicks=0; document.querySelector('main').addEventListener('click',e=>{if (!e.target.closest('.media')) window.strayClicks++})")
    scroll=p.evaluate('scrollY')
    def ev(t,pts):session.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':pts})
    def drag(x,y,dx,dy):
        ev('touchStart',[{'x':x,'y':y}]);ev('touchMove',[{'x':x+dx,'y':y+dy}]);ev('touchEnd',[]);p.wait_for_timeout(120)
    # The floating player starts near the top so the transport remains reachable.
    drag(x,y,-25,220)
    moved=media.bounding_box()
    assert moved['y']>before['y']+100,(before,moved)
    drag(x-25,moved['y']+8,0,-220)
    after=media.bounding_box()
    assert after['y']<moved['y']-100,(moved,after)
    p.locator('#video-resize').tap();p.wait_for_timeout(400)
    bigger=media.bounding_box();assert bigger['width']>after['width']+10,(after,bigger)
    assert p.locator('#video-resize').bounding_box()['height']>=44
    assert p.locator('#video-close').bounding_box()['height']>=44
    assert p.evaluate("getComputedStyle(document.documentElement).overscrollBehaviorY")=='contain'
    grip=p.locator('#video-grip').bounding_box()
    assert grip['height']>=44 and grip['width']>=100
    expected=p.evaluate('calls.slice()')
    # Drag from the dedicated bottom bar; release over a different surface.
    drag(grip['x']+grip['width']-25,grip['y']+grip['height']/2,-40,-20)
    smaller=media.bounding_box();assert smaller['width']<bigger['width']-20,(bigger,smaller)
    assert p.evaluate('calls.slice()')==expected
    assert p.evaluate('strayClicks')==0 and p.evaluate('scrollY')==scroll
    # A cancelled gesture must release capture.
    grip=p.locator('#video-grip').bounding_box()
    ev('touchStart',[{'x':grip['x']+30,'y':grip['y']+20}])
    ev('touchCancel',[])
    assert media.get_attribute('data-moving') is None
    assert p.evaluate('calls.slice()')==expected
    assert abs(main.bounding_box()['height']-mb['height'])<1
    expected=p.evaluate('calls.slice()')
    p.locator('#video-close').tap()
    p.wait_for_function("document.querySelector('#video').getAttribute('aria-pressed')==='false'")
    assert not p.locator('#embed').is_visible()
    assert p.evaluate("getComputedStyle(document.documentElement).overscrollBehaviorY")=='auto'
    p.wait_for_timeout(150)
    assert p.evaluate('strayClicks')==0
    assert p.locator('#state').text_content()=='Reproduciendo' and p.evaluate('calls.slice()')==expected,(p.locator('#state').inner_text(),expected,p.evaluate('calls.slice()'))
    print('PASS touch: pinned queue, move, tap, drag resize, close',flush=True)
    context.close()

if __name__=='__main__':
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(m.Handler,directory=str(m.ROOT)))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch()
            test_drag_batch(b,f'http://127.0.0.1:{server.server_port}/')
            test_touch(b,f'http://127.0.0.1:{server.server_port}/')
            for w,h in ((1440,900),(980,1650),(390,844),(390,480),(320,360)):
                test(b,f'http://127.0.0.1:{server.server_port}/',w,h)
            b.close()
    finally: server.shutdown()
