"""Exercise real drawer entry points with a silent player and no external network."""
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread
from pathlib import Path
from runpy import run_path
from playwright.sync_api import sync_playwright
import sys
root=Path(__file__).resolve().parent
ui=run_path(str(root/'ui.test.py'))

def check(b,url,width,skin,dest,baseline=False):
    p=b.new_page(viewport={'width':width,'height':800 if width<600 else 900},has_touch=width<600,ignore_https_errors=True)
    p.set_default_timeout(6500)
    p.add_init_script(ui['MOCK'])
    p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url.split('?')[0]) else r.abort())
    p.goto(url+'?examples=1')
    q=p.locator
    p.wait_for_function("!document.querySelector('main').inert")
    q('#skin').select_option(skin)
    q('#openQueue').click()
    p.mouse.move(0,0)
    p.evaluate('document.fonts.ready')
    p.wait_for_timeout(300)
    def shot(s): p.screenshot(path=dest/f'{skin}-{width}-{s}.png')
    shot('drawer')
    if baseline:
        p.close()
        return
    def fit():
        assert q('#drawer').evaluate("""d=>[d,...d.querySelectorAll('nav,header,.filter-line,.drawer-content,#playlistTools')].every(e=>e.scrollWidth<=e.clientWidth+1)""")
        assert q('#drawer nav button:not([hidden]), #browse').evaluate_all("""buttons=>buttons.every(b=>{
          const label=b.querySelector('.ts-btn-text')
          return b.title && b.getAttribute('aria-label') && b.querySelector('svg') &&
            (label?.offsetWidth ? b.scrollWidth<=b.clientWidth+1 : Math.abs(b.offsetWidth-b.offsetHeight)<=1)
        })""")
    assert q('#favorites').is_hidden()
    assert q('#drawer nav #newTrack').is_visible()
    assert q('.filter-line #count').is_visible()
    fit()
    q('#sync').evaluate('e=>e.hidden=false')
    p.evaluate("document.documentElement.style.setProperty('--ts-ui-scale','1.15')")
    fit()
    p.evaluate("document.documentElement.style.removeProperty('--ts-ui-scale')")
    fit()
    q('#filter').fill('xyzxyz')
    assert q('#count').inner_text().startswith('0 de ')
    fit()
    q('#filter').fill('')
    q('#browse').click()
    assert q('#choices button').last.inner_text().startswith('Favoritos')
    q('#back').click()
    q('#rows .row button').first.click()
    p.wait_for_function("document.querySelector('#state').textContent==='Reproduciendo'")
    p.evaluate('window.initial=document.querySelector("#embed iframe");window.historyCalls=calls.join()')
    q('#lock').click()
    mobile=width<960
    assert q('#playlistTools').is_hidden()==mobile
    q('#drawer').evaluate("e=>e.scrollIntoView({block:'start'})")
    shot('locked')
    if mobile:
        q('#toolsToggle').focus()
        p.keyboard.press('Enter')
        assert q('#playlistTools').is_visible()
        fit()
        if width==360:
            client=p.context.new_cdp_session(p)
            for handle in ['#playlistTools nav','#rows']:
                box=q(handle).bounding_box()
                y=box['y']+25
                for i in range(11):
                    client.send('Input.dispatchTouchEvent',dict(type='touchStart' if not i else 'touchMove',touchPoints=[dict(x=box['x']+20,y=y-i*10)]))
                client.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
                p.wait_for_function("document.querySelector('.drawer-content').scrollTop>0")
                p.wait_for_timeout(300)
                q('.drawer-content').evaluate('e=>e.scrollTop=0')
        q('#browse').click()
        q('#findList').fill('Fav')
        p.set_viewport_size(dict(width=1050,height=500))
        p.wait_for_timeout(100)
        assert q('#findList').evaluate('e=>e===document.activeElement && e.value==="Fav"')
        q('#back').click()
        q('#filter').focus()
        p.set_viewport_size(dict(width=width,height=480))
        q('#playlistTools').wait_for(state='hidden')
        p.wait_for_function("document.activeElement.id==='toolsToggle' && document.querySelector('#drawer').getBoundingClientRect().bottom<=innerHeight+1")
        assert q('#playlistTools').is_hidden()
        p.set_viewport_size(dict(width=1050,height=500))
        p.wait_for_function("document.querySelector('#playlistTools').offsetHeight")
        p.set_viewport_size(dict(width=width,height=800))
        q('#playlistTools').wait_for(state='hidden')
    q('#lock').click()
    assert q('#playlistTools').is_visible()
    assert p.evaluate("initial.isConnected && historyCalls===calls.join()")
    print('PASS',width,skin,flush=True)
    p.close()

if __name__=='__main__':
    dest=Path(sys.argv[1]);dest.mkdir(exist_ok=True,parents=True)
    with ThreadingHTTPServer(('127.0.0.1',0),partial(ui['Handler'],directory=str(root))) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever,daemon=True).start()
        b=pw.chromium.launch()
        for width in (320,360,390,1440):
            for skin in ('carbon','arctic','pulse'):
                check(b,f'http://127.0.0.1:{server.server_port}/',width,skin,dest,'--baseline' in sys.argv)
        b.close()
