"""L024. Real controls and local playlists, no media SDK, playback or credentials."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
import sys

root=Path(__file__).resolve().parent
out=Path(sys.argv[1])
out.mkdir(exist_ok=True,parents=True)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def run(browser,url,w,theme):
    p=browser.new_page(viewport=dict(width=w,height=900),has_touch=w<500,ignore_https_errors=True)
    p.set_default_timeout(5500)
    p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url.split('?')[0]) else r.abort())
    errors=[]
    p.on('pageerror',lambda error:errors.append(str(error)))
    p.goto(url+'?examples=1')
    q=p.locator
    p.wait_for_function("!document.querySelector('main').inert")
    q('#skin').select_option(theme)
    q('#settings').click()
    q('#globalAppearance summary').click()
    def shot(name):
        p.mouse.move(0,0)
        p.wait_for_timeout(290)
        p.screenshot(path=out/f'{theme}-{w}-{name}.png')
    q('#itemScale').fill('90')
    q('#globalControls summary').click()
    shot('controls')
    assert q('#itemScale').evaluate("e=>e.style.getPropertyValue('--fill')==='25%'")
    assert q('#globalControls .color-row button').evaluate_all("a=>a.length===2&&a.every(e=>Math.abs(e.offsetHeight-e.offsetWidth)<=1)")
    assert q('#appearance .ts-modal__body').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    q('#wave').select_option('simple')
    assert q('#spectrum').is_hidden()
    q('#wave').select_option('wave')
    q('#fieldStyle').select_option('outline')
    assert q('#strength').is_hidden()
    q('#fieldStyle').select_option('dim')
    q('#strength').fill('40')
    q('#strength').press('ArrowUp')
    assert q('#strength').input_value()=='41'
    q('#strength').scroll_into_view_if_needed()
    r=q('.strength').bounding_box()
    x,y=r['x']+10,r['y']+r['height']/2
    if w<500:
        c=p.context.new_cdp_session(p)
        def touch(kind,y): c.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if kind=='touchEnd' else [{'x':x,'y':y}]})
        touch('touchStart',y);touch('touchMove',y-28);touch('touchEnd',y-28)
        q('#globalAppearance summary').click()
        q('#itemHelp').tap()
    else:
        p.mouse.move(x,y);p.mouse.down();p.mouse.move(x,y-28,steps=4);p.mouse.up()
        q('#globalAppearance summary').click()
        q('#itemHelp').hover()
    assert int(q('#strength').input_value())>41
    q('#itemTip').wait_for()
    p.keyboard.press('Escape')
    assert q('#itemTip').is_hidden() and q('#appearance').is_visible()
    q('#itemHelp').blur();q('#itemHelp').focus()
    q('#itemTip').wait_for()
    q('#itemHelp').press('Escape')
    q('#globalControls summary').click()
    q('#strength').fill('40')
    q('#accent').fill('#9966dd')
    q('#globalControls .color-reset[aria-label="Restablecer solo acento"]').click()
    assert q('#accent').input_value()!='#9966dd' and q('#strength').input_value()=='40'
    p.once('dialog',lambda d:d.dismiss())
    q('#reset').click()
    assert q('#strength').input_value()=='40'
    shot('review')
    if w>900:
        states=set()
        for width in (680,430,360,270,214):
            q('#appearance').evaluate("(e,n)=>e.style.inlineSize=n+'px'",width)
            shot(str(width))
            metrics=q('#globalControls .setting').evaluate_all("""rows=>rows.map(row=>{
                const [label,control]=row.children
                return [control.getBoundingClientRect().top>label.getBoundingClientRect().top+10?'stack':label.querySelector('.setting-title span:last-child').offsetWidth<3?'icon':'text',
                    control.scrollWidth-control.clientWidth,label.querySelector('.ts-icon').getBoundingClientRect().width]})""")
            print('width',width,metrics,flush=True)
            assert all(over<=1 and icon>0 for state,over,icon in metrics)
            states.update(m[0] for m in metrics)
        assert states=={'stack','text','icon'}
        q('#appearance').evaluate("e=>e.style.removeProperty('inline-size')")
    q('#metadata summary').click()
    shot('metadata')
    assert q('#apiKey').get_attribute('type')=='password'
    assert q('#metadata a').get_attribute('href')=='https://console.cloud.google.com/apis/credentials'
    q('#prefetch').click()
    assert q('#apiKey').evaluate("e=>e===document.activeElement")
    q('#globalAppearance summary').click()
    sizes=[]
    for v in (80,90,100,120):
        q('#itemScale').fill(str(v))
        q('#done').click()
        q('#openQueue').click()
        q('#rows .row').first.wait_for()
        sizes.append(p.evaluate("""()=>{
          const option=document.querySelector('#quickList option'),row=document.querySelector('#rows .row')
          return [parseFloat(getComputedStyle(option).blockSize),row.getBoundingClientRect().height]
        }"""))
        q('#dismiss').click()
        q('#settings').click()
    print(w,theme,sizes,flush=True)
    for scale, pair in zip((.8,.9,1,1.2),sizes):
        assert all(abs(measured-scale*base)<.25 for measured,base in zip(pair,sizes[2])),sizes
    assert not errors,errors
    p.close()
if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root))) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever,daemon=True).start()
        b=pw.chromium.launch()
        for w,t in [(390,'carbon'),(1440,'arctic'),(320,'pulse'),(390,'arctic'),(1440,'carbon')]:
            run(b,f'http://127.0.0.1:{server.server_port}/',w,t)
        b.close()
