"""L029 · Import drafts, errors, pagination and transport isolation."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from runpy import run_path
from threading import Thread
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent
ui=run_path(str(root/'ui.test.py'))
dest=ui['CAPTURES']

def run(browser,url,w,theme):
    p=browser.new_page(viewport=dict(width=w,height=820),has_touch=True)
    p.set_default_timeout(4000)
    mode='bad'
    logs=[]
    p.on('console',lambda m:logs.append(m.text))
    def route(r):
        u=r.request.url
        if u.startswith(url):return r.continue_()
        if 'googleapis.com/youtube/v3/' not in u:return r.abort()
        headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'X-Goog-Api-Key'}
        if r.request.method=='OPTIONS':return r.fulfill(headers=headers,status=204)
        assert 'test-only' not in u
        if mode=='bad' or '/videos?' in u:return r.fulfill(status=403,headers=headers,json={})
        if '/playlists?' in u:data={'items':[] if mode=='absent' else [{'snippet':{'title':'Prueba remota'}}]}
        else:
            second='pageToken=' in u
            data={'items':[{'snippet':{'title':f'Tema {i}','resourceId':{'videoId':f'lesson{i:05}'}}} for i in (range(49,52) if second else range(50))]}
            if not second:data['nextPageToken']='page2'
        r.fulfill(headers=headers,json=data)
    p.route('**/*',route)
    p.add_init_script("""const fetchOriginal=window.fetch;window.fetch=(url,opts)=>window.delay && String(url).includes('googleapis.com/youtube/v3/') ? new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(opts.signal.reason))) : fetchOriginal(url,opts)""")
    p.add_init_script(ui['MOCK'])
    p.goto(url+'?examples=1')
    q=p.locator
    p.evaluate("const timeout=AbortSignal.timeout.bind(AbortSignal);AbortSignal.timeout=n=>timeout(n===18000?800:n)")
    q('#skin').select_option(theme)
    q('#play').click()
    p.wait_for_function("document.querySelector('#state').textContent==='Reproduciendo'")
    p.evaluate("window.frame=document.querySelector('#embed iframe')")
    calls=p.evaluate('calls')
    q('#openQueue').click()
    q('#add').click()
    link='https://youtube.com/playlist?list=PL9QxBkqgiDK8L2OSTjnA_Dv6j870oiqvf'
    q('#entry').fill(link)
    q('#addTrack').tap()
    q('.edit-row').nth(28).wait_for()
    assert q('#name').input_value()=='VJ Sets' and q('#trackCount').inner_text()=='29 temas'
    if dest:p.screenshot(path=dest/f'{w}-snapshot.png')
    q('#close').click()
    q('#add').click()
    link='https://youtube.com/playlist?list=PLfixture999'
    q('#entry').fill(link)
    save=q('[form=playlist-form]')
    save.click()
    q('#draftKey').wait_for()
    assert q('#entry').input_value()==link and save.is_disabled()
    if dest:p.screenshot(path=dest/f'{w}-key.png')
    q('#draftKey').fill('test-only')
    for mode in ('bad','absent','hang'):
        p.evaluate('flag=>window.delay=flag',mode=='hang')
        q('#consult').click()
        q('#consult:enabled').wait_for()
        assert q('#error').inner_text() and not q('.edit-row').count() and save.is_disabled()
    q('#consult').click()
    q('#cancelImport').click()
    assert q('#entry').input_value()==link
    mode='ok'
    p.evaluate('window.delay=false')
    q('#addTrack').click()
    q('#name').fill('Mi selección')
    q('#draftKey').fill('test-only')
    q('#consult').click()
    q('.edit-row').nth(51).wait_for()
    assert q('.edit-row').count()==52 and q('.edit-row time').first.inner_text()=='--:--'
    assert q('#name').input_value()=='Mi selección'
    q('#advanced summary').click()
    assert 'Tema 51' in q('#bulk').input_value()
    if dest:p.screenshot(path=dest/f'{w}-advanced.png')
    q('#advanced summary').click()
    q('.edit-row input').first.fill('Cambio')
    save.click()
    assert q('#editor').is_hidden() and q('#drawer').is_visible()
    assert p.evaluate('frame.isConnected && calls')==calls
    assert p.evaluate("JSON.parse(localStorage['waveline.v1']).lists.at(-1).tracks[0].title")=='Cambio'
    assert 'test-only' not in str(logs)+p.evaluate('JSON.stringify(localStorage)')
    if dest:p.screenshot(path=dest/f'{w}-drawer.png')
    print(w,theme,'OK',flush=True)
    p.close()
with ThreadingHTTPServer(('127.0.0.1',0),partial(ui['Handler'],directory=str(root))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch()
    for width,skin in [(320,'carbon'),(390,'arctic'),(768,'pulse'),(1440,'carbon')]:
        run(browser,f'http://127.0.0.1:{server.server_port}/',width,skin)
    browser.close()
    server.shutdown()
