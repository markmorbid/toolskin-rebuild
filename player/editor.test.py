"""Editor, controls and shared surfaces with local metadata and a silent provider."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from runpy import run_path
from threading import Thread
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent
ui=run_path(str(root/'ui.test.py'))
dest=ui['CAPTURES']
songs=[dict(id=f'testclip00{i}',title=f'Campo - Prueba {i}',duration=95+i) for i in range(4)]
remote=dict(name='Registro de campo',listId='PLfixture01',tracks=songs[:3])

def run(browser,url,width,skin):
    p=browser.new_page(viewport={'width':width,'height':800},has_touch=width<680)
    p.set_default_timeout(6000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    def route(r):
        u=r.request.url
        if u.endswith('/library.json'):r.fulfill(json=[remote])
        elif 'playlist-snapshots.json' in u:r.fulfill(json=[dict(remote,tracks=songs)])
        elif u.startswith(url):r.continue_()
        elif '/oembed?' in u:r.fulfill(json={'title':'Bosque - Lluvia','author_name':'Bosque'},headers={'Access-Control-Allow-Origin':'*'})
        else:r.abort()
    p.route('**/*',route)
    p.add_init_script(ui['MOCK'])
    p.goto(url)
    q=p.locator
    def shot(name):
        if dest:p.screenshot(path=dest/f'{width}-{skin}-{name}.png')
    def fit(selector):
        assert q(selector).evaluate('e=>e.scrollWidth<=e.clientWidth+1'),selector
    q('#skin').select_option(skin)
    q('#play').click()
    p.wait_for_function("document.querySelector('#state').textContent==='Reproduciendo'")
    p.evaluate("window.frame=document.querySelector('#embed iframe');seek.value=37;seek.dispatchEvent(new Event('input'))")
    calls=p.evaluate('calls')
    q('#openQueue').click()
    q('#newTrack').click()
    assert q('#entry').evaluate('e=>document.activeElement===e')
    q('#close').click()
    q('#edit').click()
    assert not q('#bulk').is_visible()
    fit('#playlist-form')
    shot('editar')
    q('#name').fill('Grabaciones')
    q('.edit-row input').first.fill('Mi grabación')
    q('.edit-row input').nth(1).fill('Estudio')
    q('.edit-row button').nth(1).click()
    q('#entry').fill('https://example.org/bad')
    q('#addTrack').click()
    assert q('#error').inner_text()
    q('#entry').fill('https://youtu.be/ambient0001')
    q('#addTrack').click()
    p.wait_for_function("document.querySelector('.edit-row:last-child input').value==='Lluvia'")
    q('[form=playlist-form]').click()
    assert p.evaluate("frame.isConnected && calls.length") == len(calls)
    assert p.evaluate("JSON.parse(localStorage['waveline.resume.v1']).position")==37
    q('#add').click()
    q('#entry').fill('https://youtube.com/playlist?list=PLfixture01')
    q('#addTrack').click()
    q('#entry').fill('ambient0003')
    q('[form=playlist-form]').click()
    p.wait_for_function("JSON.parse(localStorage['waveline.v1']).lists[0].tracks.length===5")
    saved=p.evaluate("JSON.parse(localStorage['waveline.v1']).lists")
    assert len(saved)==1 and saved[0]['listId']==remote['listId']
    assert [t['id'] for t in saved[0]['tracks']]==['testclip000','testclip002','ambient0001','ambient0003','testclip003']
    assert p.evaluate('calls')==calls and p.evaluate('frame.isConnected')
    q('#dismiss').click()
    p.reload()
    p.wait_for_function("document.querySelector('h1').textContent==='Mi grabación'")
    assert q('#artist').inner_text()=='Estudio'
    q('#openQueue').click()
    q('#add').click()
    q('#entry').fill('ambient0002')
    q('#name').fill('Manual')
    q('[form=playlist-form]').click()
    assert p.evaluate("JSON.parse(localStorage['waveline.v1']).lists[1].name")=='Manual'
    q('#dismiss').click()
    p.evaluate("""()=>{
      const state=JSON.parse(localStorage['waveline.v1'])
      state.lists[0].tracks=[]
      state.selected=0
      localStorage['waveline.v1']=JSON.stringify(state)
    }""")
    p.reload()
    q('#openQueue').click()
    q('#edit').click()
    q('.edit-row').first.wait_for()
    assert q('.edit-row').count()==3
    q('#close').click()
    q('#dismiss').click()
    q('#settings').click()
    q('#globalAppearance summary').click()
    body='#appearance .ts-modal__body'
    fit(body)
    shot('ajustes')
    assert p.get_by_role('slider',name='Tamaño de controles').count()==1
    assert q('#appearance input[type=range]').evaluate_all('els=>els.every(e=>e.labels.length===1)')
    if width==320:
        client=p.context.new_cdp_session(p)
        def touch(kind,x,y):
            client.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if kind=='touchEnd' else [{'x':x,'y':y}]})
        rail=q('#radius').bounding_box()
        x,y=rail['x']+8,rail['y']+rail['height']/2
        touch('touchStart',x,y)
        for i in range(1,11): touch('touchMove',x+i*rail['width']*.09,y)
        touch('touchEnd',x,y)
        assert int(q('#radius').input_value())>=125
        touch('touchStart',x,y)
        for i in range(1,12): touch('touchMove',x,y-i*12)
        touch('touchEnd',x,y)
        p.wait_for_function("document.querySelector('#appearance .ts-modal__body').scrollTop>0")
        q(body).evaluate('e=>e.scrollTop=0')
    q('#uiScale').focus()
    p.keyboard.press('ArrowRight')
    assert q('#uiScale').input_value()=='105'
    r=q('#uiScale').bounding_box()
    x,y=r['x']+r['width']*.6,r['y']+r['height']/2
    p.mouse.move(x,y)
    p.mouse.down()
    p.mouse.move(x+r['width']*.5,y,steps=5)
    p.mouse.up()
    assert q('#uiScale').input_value()=='115'
    q(body).evaluate('e=>e.scrollTop=100')
    if q(body).evaluate('e=>e.scrollTop>0'):
        assert abs(q('#globalAppearance summary').bounding_box()['y']-q(body).bounding_box()['y'])<1
    q('#globalAppearance summary').click()
    assert not q('#uiScale').is_visible()
    q('#globalControls summary').click()
    q('#accent').fill('#aa5577')
    q('#wave').uncheck()
    q('#done').click()
    q('#skin').select_option('arctic' if skin!='arctic' else 'pulse')
    assert q('#spectrum').is_hidden() and q('#accent').input_value()=='#aa5577'
    assert not errors,errors
    print('PASS editor, sync, playback, drag, settings',width,skin,flush=True)
    p.close()

with ThreadingHTTPServer(('127.0.0.1',0),partial(ui['Handler'],directory=str(root))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch()
    for width,skin in [(320,'carbon'),(390,'arctic'),(768,'pulse'),(1440,'carbon')]:
        run(browser,f'http://127.0.0.1:{server.server_port}/',width,skin)
    browser.close()
    server.shutdown()
