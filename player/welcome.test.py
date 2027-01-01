"""L031: public entry, no SDK. Native decoded silence and ephemeral file handles."""
from pathlib import Path
from functools import partial
from threading import Thread
from http.server import ThreadingHTTPServer
from runpy import run_path
import base64, io, json, sys, wave
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
out=Path(sys.argv[1]);out.mkdir(exist_ok=True,parents=True)
ui=run_path(str(root/'ui.test.py'))
def silence(name,seconds):
    buf=io.BytesIO()
    with wave.open(buf,'wb') as w:
        w.setparams((1,2,8000,0,'NONE','NONE'))
        w.writeframes(bytes(seconds*16000))
    return dict(name=name,mimeType='audio/wav',buffer=buf.getvalue())
a,b=silence('Norte.wav',10),silence('Sur.wav',7)
bad=dict(name='falso.wav',mimeType='audio/wav',buffer=b'not audio')
backup=dict(name='mix.json',mimeType='application/json',buffer=json.dumps([{'name':'Lista propia','tracks':[{'title':'Uno','id':'fixture000A'}]}]).encode())
def run(browser,url,engine):
    p=browser.new_page(viewport=dict(width=390,height=844),has_touch=True)
    p.set_default_timeout(8000)
    external=[];errors=[]
    p.on("filechooser",lambda d:None)
    p.on('pageerror',lambda e:errors.append(str(e)))
    def route(r):
        if r.request.url.startswith((url,'blob:')):r.continue_()
        else: external.append(r.request.url);r.abort()
    p.route('**/*',route)
    p.add_init_script("""window.blobs=new Set
      const make=URL.createObjectURL.bind(URL), free=URL.revokeObjectURL.bind(URL)
      URL.createObjectURL=f=>{const u=make(f);blobs.add(u);return u}
      URL.revokeObjectURL=u=>{blobs.delete(u);free(u)}""")
    q=p.locator
    def fresh():
        p.goto(url)
        p.wait_for_function("!document.querySelector('main').inert")
        assert q('#welcome').is_visible() and q('#play').is_hidden() and q('#video').is_hidden()
        assert not p.evaluate("JSON.parse(localStorage['waveline.v1']).lists.length")
    fresh()
    if engine=='chromium':
        for w in (320,390,768,1024,1440):
            p.set_viewport_size(dict(width=w,height=844))
            for skin in ('carbon','arctic','pulse'):
                q('#skin').select_option(skin)
                p.evaluate("document.fonts.ready")
                p.wait_for_timeout(300)
                assert q('#welcome').evaluate("""e=>e.scrollWidth<=e.clientWidth && [...e.querySelectorAll('button')].filter(b=>b.offsetWidth).every(b=>b.scrollWidth<=b.clientWidth+1&&b.offsetHeight>=44)""")
                p.screenshot(path=out/f'{skin}-{w}.png')
        p.set_viewport_size(dict(width=390,height=844))
    q('#settings').focus();p.keyboard.press('Tab')
    assert p.evaluate("document.activeElement.id==='openAudio'")
    with p.expect_file_chooser() as dialog:p.keyboard.press('Enter')
    dialog.value.set_files([])
    assert q('#welcome').is_visible()
    q('#openLink').tap()
    assert q('#entry').evaluate('e=>e===document.activeElement')
    q('#close').click()
    q('#audioFiles').set_input_files([a,bad])
    q('#welcomeError').get_by_text('falso',exact=False).wait_for()
    p.screenshot(path=out/f'{engine}-error.png')
    assert p.evaluate('blobs.size')==0
    p.evaluate("""document.querySelector('#audioFiles').addEventListener('change',()=>document.querySelector('#cancelRead').click(),{once:true})""")
    q('#audioFiles').set_input_files([a]*12)
    assert q('#welcome').is_visible()
    paths=[out/f['name'] for f in (a,b)]
    for path,file in zip(paths,(a,b)):path.write_bytes(file['buffer'])
    def drop(files):
        p.evaluate("""files=>{
          const d=new DataTransfer()
          for(const [name,type,data,lastModified] of files)d.items.add(new File([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],name,{type,lastModified}))
          document.querySelector('#welcome').dispatchEvent(new DragEvent('drop',{dataTransfer:d,bubbles:true,cancelable:true}))
        }""",[[f['name'],f['mimeType'],base64.b64encode(f['buffer']).decode(),(out/f['name']).stat().st_mtime_ns//1000000 if f in (a,b) else 0] for f in files])
    p.evaluate("""()=>{
        const d=new DataTransfer()
        d.items.add(new File(['x'],'test.wav'))
        document.querySelector('#welcome').dispatchEvent(new DragEvent('dragover',{dataTransfer:d,bubbles:true,cancelable:true}))
    }""")
    assert q('#welcome[data-drag]').is_visible()
    p.screenshot(path=out/f'{engine}-drag.png')
    drop([bad,backup])
    assert not q('#welcome[data-drag]').count()
    q('#welcomeError').get_by_text('separado',exact=False).wait_for()
    if engine=='chromium':drop([a,b])
    else:q('#audioFiles').set_input_files(paths)
    q('#play').wait_for()
    assert q('#video').is_hidden() and q('#state').inner_text().lower()=='listo'
    # Headless Gecko has no physical audio sink. Exercise the native mute control.
    if engine=='firefox':
        q('#volume').evaluate("e=>{e.value=0;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'))}")
    q('#play').tap()
    p.wait_for_function("document.querySelector('#elapsed').textContent==='00:01'")
    assert q('#duration').inner_text()=='00:10'
    q('#seek').evaluate("e=>{e.value=4;e.dispatchEvent(new Event('input'))}")
    p.wait_for_function("document.querySelector('#elapsed').textContent==='00:05'")
    q('#next').tap()
    p.wait_for_function("document.querySelector('#duration').textContent==='00:07' && document.querySelector('#state').textContent==='Reproduciendo'")
    q('#stop').tap()
    assert p.evaluate("blobs.size===0&&!JSON.stringify(localStorage).includes('blob:')")
    assert not external,external
    p.reload();q('#play').wait_for()
    with p.expect_file_chooser() as chooser:q('#play').tap()
    chooser.value.set_files(paths)
    p.wait_for_function("!document.querySelector('#note').textContent")
    q('#play').tap()
    p.wait_for_function("document.querySelector('#state').textContent==='Reproduciendo'")
    q('#stop').tap()
    assert not errors and not external,(errors,external)
    p.evaluate('localStorage.clear()')
    fresh()
    with p.expect_file_chooser() as dialog:q('#openJson').tap()
    dialog.value.set_files(dict(backup,buffer=b'{}'))
    q('#welcomeError').wait_for()
    drop([backup])
    q('#play').wait_for()
    p.reload()
    q('#play').wait_for()
    assert q('#quickList').input_value()=='0' and q('h1').inner_text()=='Uno'
    p.evaluate('localStorage.clear()')
    fresh()
    q('#openLink').tap()
    q('#entry').fill('https://youtu.be/fixture000B')
    q('#addTrack').click()
    q('#editor button[type=submit]').click()
    q('#play').wait_for()
    assert p.evaluate("JSON.parse(localStorage['waveline.v1']).lists[0].tracks[0].id==='fixture000B'")
    assert not errors,errors
    print(engine,'OK',flush=True)
    p.close()
with ThreadingHTTPServer(('127.0.0.1',0),partial(ui['Handler'],directory=str(root))) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    for engine in (pw.chromium,pw.webkit,pw.firefox):
        browser=engine.launch()
        run(browser,f'http://127.0.0.1:{server.server_port}/',engine.name)
        browser.close()
