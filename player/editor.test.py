"""Editor, controls and shared surfaces with local metadata and a silent provider."""
import json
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
    p.goto(url+'?examples=1')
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
    assert q('#appearance input[type=range]').evaluate_all('els=>els.every(e=>e.labels.length>=1)')
    if width==320:
        # Compact icon rows fit at 800px. Exercise vertical touch in a shorter viewport.
        p.set_viewport_size(dict(width=width,height=640))
        assert q(body).evaluate('e=>e.scrollHeight>e.clientHeight')
        client=p.context.new_cdp_session(p)
        def touch(kind,x,y):
            client.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if kind=='touchEnd' else [{'x':x,'y':y}]})
        q('#radius').scroll_into_view_if_needed()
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
        p.set_viewport_size(dict(width=width,height=800))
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
    offset=q('#globalAppearance').bounding_box()['y']-q(body).bounding_box()['y']+q(body).evaluate('e=>e.scrollTop')
    q(body).evaluate('(e,y)=>e.scrollTop=y',offset+100)
    if q(body).evaluate('e=>e.scrollTop')>=offset:
        assert abs(q('#globalAppearance summary').bounding_box()['y']-q(body).bounding_box()['y'])<1
    q('#globalAppearance summary').click()
    assert not q('#uiScale').is_visible()
    q('#globalControls summary').click()
    q('#accent').fill('#aa5577')
    q('#wave').select_option('simple')
    q('#done').click()
    q('#skin').select_option('arctic' if skin!='arctic' else 'pulse')
    assert q('#spectrum').is_hidden() and q('#accent').input_value()=='#aa5577'
    p.reload()
    q('#settings').click()
    assert q('#accent').input_value()=='#aa5577'
    q('#themeAppearance summary').click()
    q('#panelColor').fill('#124567')
    q('#resetTheme').click()
    assert q('#panelColor').input_value()!='#124567' and q('#accent').input_value()=='#aa5577'
    q('#panelColor').fill('#124567')
    p.once('dialog',lambda d:d.accept());q('#reset').click()
    p.reload()
    q('#settings').click()
    assert q('#accent').input_value()!='#aa5577' and q('#wave').input_value()=='wave'
    assert q('#panelColor').input_value()=='#124567'
    assert not errors,errors
    print('PASS editor, sync, playback, drag, settings',width,skin,flush=True)
    p.close()

def roundtrip(browser,url):
    a,b,c,d,e=[dict(id='fixture000'+letter,title=letter,duration=120) for letter in 'ABCDE']
    library=dict(name='Origen',listId='PLoriginal001',tracks=[a,b,c])
    incoming=[a,b,c,e]
    p=browser.new_page(viewport={'width':390,'height':844},ignore_https_errors=True)
    p.set_default_timeout(6000)
    errors=[]
    p.on('pageerror',lambda exc:errors.append(str(exc)))
    def route(r):
        u=r.request.url
        if u.endswith('/library.json'): r.fulfill(json=[library])
        elif 'playlist-snapshots.json' in u: r.fulfill(json=[dict(library,tracks=incoming)])
        elif u.startswith(url.split('?')[0]): r.continue_()
        else: r.abort()
    p.route('**/*',route)
    p.add_init_script(ui['MOCK']+"""
      YT.Player.prototype.cuePlaylist=function(){this.ids=['fixture000A','fixture000B','fixture000C','fixture000E']}
      YT.Player.prototype.getPlaylist=function(){return this.ids}
    """)
    q=p.locator
    def state():
        return p.evaluate("JSON.parse(localStorage['waveline.v1']).lists")
    def check_clock(live):
        position=p.evaluate("JSON.parse(localStorage['waveline.resume.v1'])")
        assert (position['id'],position['position'])==(b['id'],42),position
        assert q('#elapsed').inner_text()=='00:42'
        if live:
            assert p.evaluate("frame===document.querySelector('#embed iframe') && calls.join()===before")
        else: assert not q('#embed iframe').count()
    def play_b():
        q('#openQueue').click()
        q('#rows .row .name').nth(1).click()
        p.wait_for_function("document.querySelector('#state').textContent==='Reproduciendo'")
        p.evaluate("window.frame=document.querySelector('#embed iframe');window.before=calls.join();seek.value=42;seek.dispatchEvent(new Event('input'))")
        assert q('#drawer').is_visible()
    def restore():
        q('#files').click()
        q('#upload').set_input_files({'name':'copia.json','mimeType':'application/json','buffer':backup})
        q('#library').wait_for(state='hidden')
    def check_list(expected):
        lists=state()
        assert len(lists)==1 and [t['id'] for t in lists[0]['tracks']]==[t['id'] for t in expected],lists
        copy=lists[0]
        assert copy['removed']==[a['id']] and copy['name']=='Copia'
        assert (copy['tracks'][0]['title'],copy['tracks'][0]['artist'])==('Editado','Local')
    p.goto(url+'?examples=1')
    play_b()
    q('#edit').click()
    q('#name').fill('Copia')
    q('.edit-row button').first.click()
    q('.edit-row input').first.fill('Editado')
    q('.edit-row input').nth(1).fill('Local')
    q('#entry').fill('https://youtube.com/playlist?list=PLoriginal001')
    q('#addTrack').click()
    assert 'enlace del video' in q('#error').inner_text() and q('.edit-row').count()==2
    link='https://youtube.com/watch?v='+d['id']+'&list=PLoriginal001'
    q('#entry').fill(link)
    q('#addTrack').click()
    p.wait_for_function("document.querySelector('#error').textContent.includes('sin título')")
    q('.edit-row').last.locator('input').first.fill('D')
    q('#entry').fill(link)
    q('#addTrack').click()
    assert 'ya está' in q('#error').inner_text() and q('.edit-row').count()==3
    q('#entry').fill('')
    q('[form=playlist-form]').click()
    check_clock(True)
    p.reload()
    q('#openQueue').click()
    check_clock(False)
    q('#files').click()
    with p.expect_download() as download: q('#download').click()
    backup=download.value.path().read_bytes()
    assert json.loads(backup)==state()
    q('#exit').click()
    restore()
    check_list([b,c,d])
    check_clock(False)
    q('#sync').click()
    p.wait_for_function("JSON.parse(localStorage['waveline.v1']).lists[0].tracks.length===4")
    check_list([b,c,d,e])
    check_clock(False)
    q("#files").click()
    extra=json.dumps([dict(name="Otra",tracks=[e])]).encode()
    q("#upload").set_input_files({"name":"extra.json","mimeType":"application/json","buffer":extra})
    q("#library").wait_for(state="hidden")
    check_clock(False)
    print('PASS export, restore, idle sync B 00:42',flush=True)
    q('#dismiss').click()
    q('#play').click()
    p.wait_for_function("document.querySelector('#state').textContent==='Reproduciendo'")
    assert p.evaluate('playerVars.start')==42
    check_clock_after_play=p.evaluate("JSON.parse(localStorage['waveline.resume.v1'])")
    assert (check_clock_after_play['id'],check_clock_after_play['position'])==(b['id'],42)
    p.evaluate("localStorage.removeItem('waveline.v1')")
    p.reload()
    play_b()
    restore()
    check_list([b,c,d])
    check_clock(True)
    q('#sync').click()
    p.wait_for_function("JSON.parse(localStorage['waveline.v1']).lists[0].tracks.length===4")
    restore()
    check_list([b,c,d,e])
    check_clock(True)
    if dest: p.screenshot(path=dest/'restore-b.png')
    q('#apiKey').evaluate("el=>el.value='fixture'")
    q('#sync').click()
    p.wait_for_function("document.querySelector('#note').textContent.includes('No se pudo sincronizar')")
    check_list([b,c,d,e])
    check_clock(True)
    q('#edit').click()
    for _ in range(4): q('.edit-row button').first.click()
    q('[form=playlist-form]').click()
    assert 'Conservá' in q('#error').inner_text()
    q('#close').click()
    check_list([b,c,d,e])
    check_clock(True)
    assert not errors,errors
    print('PASS existing list, repeat import, sync failure, last track and live B 00:42',flush=True)
    p.close()

with ThreadingHTTPServer(('127.0.0.1',0),partial(ui['Handler'],directory=str(root))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch()
    roundtrip(browser,f"http://127.0.0.1:{server.server_port}/")
    for width,skin in [(320,'carbon'),(390,'arctic'),(768,'pulse'),(1440,'carbon')]:
        run(browser,f'http://127.0.0.1:{server.server_port}/',width,skin)
    browser.close()
    server.shutdown()
