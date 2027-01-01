"""Exercise real playlist entry points with a silent, fully local IFrame API double."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from runpy import run_path
from threading import Thread
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent
ui=run_path(str(root/'ui.test.py'))
library=[dict(name=name,tracks=[dict(id='fixture000'+k,title=k,duration=240) for k in ids])
         for name,ids in [('Inicio','A'),('Mixta','BCBD'),('Agotada','BEF'),('Aleatoria','BAG')]]
fixture=ui['MOCK']+"""
window.attempts=[]
window.errorsById={B:100,C:101,E:150,F:2}
window.YT.Player=class extends YT.Player {
  playVideo(){
    window.lastPlayer=this
    const key=this.id.at(-1)
    if(attempts.push(key)>20) throw Error('Unbounded retry')
    if(window.block){
      window.block=false
      this.o.events.onAutoplayBlocked()
      this.o.events.onStateChange({data:2})
      return
    }
    if(errorsById[key]){
      const event={data:errorsById[key]}
      this.o.events.onError(event)
      queueMicrotask(()=>this.o.events.onError(event))
      return
    }
    super.playVideo()
  }
  loadVideoById(id){this.id=id;this.playVideo()}
}
"""
def check(browser,url,width):
    page=browser.new_page(viewport=dict(width=width,height=800),has_touch=width<600)
    page.set_default_timeout(5000)
    failures=[]
    page.on('pageerror',lambda exc: failures.append(str(exc)))
    page.add_init_script(fixture)
    page.route('**/*',lambda r:r.fulfill(json=library) if r.request.url==url+'library.json'
               else r.continue_() if r.request.url.startswith(url) else r.abort())
    q=page.locator
    page.goto(url+'?examples=1')
    page.wait_for_function("!document.querySelector('main').inert")
    assert page.evaluate('attempts')==[]
    q('#repeat').click()
    q('#quickList').select_option('1')
    page.wait_for_function("attempts.join('')==='BCD'")
    assert q('#state').text_content()=='Reproduciendo'
    q('#prev').click()
    assert page.evaluate('attempts')==list('BCDD')
    q('#openQueue').click()
    q('#lists').select_option('2')
    page.wait_for_function("attempts.join('')==='BCDDEF'")
    assert 'disponibles' in q('#note').text_content() and 'disponibles' in q('#activeState').text_content()
    q('#queuePlay').click()
    assert page.evaluate('attempts')==list('BCDDEF')
    assert page.evaluate("JSON.parse(localStorage['waveline.v1']).lists")==library
    page.evaluate("window.block=true")
    q('#browse').click()
    q('#choices button').first.click()
    assert q('#activeState').text_content()=='Pulsá reproducir'
    q('#queuePlay').click()
    assert q('#activeState').text_content()=='Reproduciendo'
    q('#dismiss').click()
    q('#shuffle').click()
    page.evaluate("Math.random=()=>0")
    q('#quickList').select_option('3')
    assert page.evaluate("attempts.slice(-3)")==list('AAA')
    q('#next').click()
    assert page.evaluate("attempts.at(-1)")=='G'
    for code in (5,153,999):
        page.evaluate('code=>lastPlayer.o.events.onError({data:code})',code)
        assert q('#state').text_content()=='No disponible'
        q('#play').click()
        assert page.evaluate('attempts.at(-1)')=='G'
    q('#stop').click()
    assert q('#state').text_content()=='Detenido'
    page.reload()
    page.wait_for_function("!document.querySelector('main').inert")
    assert page.evaluate('attempts')==[]
    q('#quickList').select_option('1')
    page.wait_for_function("attempts.join('')==='BCD'")
    assert not failures,failures
    print('PASS',width,'terminal, transient, duplicate, shuffle, autoplay, stop, reload')
    page.close()

with ThreadingHTTPServer(('127.0.0.1',0),partial(ui['Handler'],directory=str(root))) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch()
    for width in (390,1440):
        check(browser,f'http://127.0.0.1:{server.server_port}/',width)
    browser.close()
