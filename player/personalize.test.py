"""Personalizar v2. Exercise both file scopes without provider access."""
import json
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
    secret='private-test-marker'
    logs=[]
    p.on('console',lambda m:logs.append(m.text))
    p.on('pageerror',lambda e:logs.append(str(e)))
    p.goto(url+'?examples=1')
    q=p.locator
    q('#settings').click()
    assert q('#appearance details').evaluate_all('a=>a.map(d=>d.id)')==['globalControls','themeAppearance','globalAppearance','metadata']
    q('#globalControls summary').click()
    q('#themePicker').select_option(theme)
    assert q('#skin').input_value()==theme and theme in q('#themeAppearance summary').inner_text().lower()
    q('#preset').select_option('minimal')
    switch=q('#coverView')
    switch.scroll_into_view_if_needed()
    old=switch.is_checked()
    def measure(ratio):
        p.wait_for_timeout(200)
        track=q('.ts-toggle').bounding_box()
        knob=q('.ts-toggle__knob').bounding_box()
        assert abs(track['width']/track['height']-52/32)<.01
        assert abs(knob['height']/track['height']-ratio)<.01
        assert abs(knob['height']-knob['width'])<1
        return track['height']
    scale=measure(.75 if old else .5)
    switch.press('Space')
    assert old!=switch.is_checked()
    p.wait_for_timeout(250)
    assert switch.evaluate("e=>e.matches(':focus-visible')")
    measure(.5 if old else .75)
    if w<500: switch.tap()
    else: switch.click()
    assert old==switch.is_checked()
    if theme=='carbon':
        p.emulate_media(reduced_motion='reduce')
        assert q('.ts-toggle__knob').evaluate("e=>getComputedStyle(e).transitionDuration")=='0s'
        switch.hover()
        p.mouse.down()
        measure(.875)
        p.mouse.up()
        switch.evaluate("e=>e.disabled=true")
        assert switch.is_disabled()
        switch.evaluate("e=>e.disabled=false")
        for value in (115,100):
            q('#uiScale').evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}",value)
            assert abs(measure(.75)/scale-value/100)<.01
        switch.click()
    for group in ['globalControls','themeAppearance','globalAppearance','metadata']:
        if group!='globalControls': q('#'+group+' summary').click()
        p.wait_for_timeout(250)
        assert q('#appearance').evaluate("""e=>[e,...e.querySelectorAll('.ts-modal__body,.setting-control,.settings-actions,.ts-modal__footer')].every(n=>n.scrollWidth<=n.clientWidth+1)""")
        p.screenshot(path=out/f'{theme}-{w}-{group}.png')
    q('#apiKey').fill(secret)
    def upload(scope,data):
        q('#file'+scope).set_input_files(dict(name='preferences.json',mimeType='application/json',buffer=json.dumps(data).encode()))
    for scope,key in [('Global','width'),('Theme','mutedColor')]:
        q('#'+('globalAppearance' if scope=='Global' else 'themeAppearance')+' summary').click()
        field=q('#'+key)
        if scope=='Global': field.fill('800')
        else: field.evaluate("e=>{e.value='#202020';e.dispatchEvent(new Event('input',{bubbles:true}))}")
        with p.expect_download() as d: q('#save'+scope).click()
        raw=Path(d.value.path()).read_text()
        assert secret not in raw
        data=json.loads(raw)
        if scope=='Global': field.fill('940')
        else: field.evaluate("e=>{e.value='#121212';e.dispatchEvent(new Event('input',{bubbles:true}))}")
        before=field.input_value()
        recipe=dict(base='--ts-success',mode='accent',variant='base',opacity=75)
        color='accent' if scope=='Global' else 'panelColor'
        invalid=[dict(data,apiKey=secret),dict(data,settings=dict(data['settings'],metadata=secret)),
                 dict(data,scope='other'),dict(data,settings={**data['settings'],color:dict(recipe,apiKey=secret)}),
                 dict(data,settings={**data['settings'],key:99999})]
        for bad in invalid:
            q('#transferStatus').evaluate("e=>e.value=''")
            upload(scope,bad)
            q('#transferStatus').get_by_text('Archivo inválido',exact=False).wait_for()
            assert field.input_value()==before
        data['settings'][color]=recipe
        if w==390 and theme=='carbon':
            p.evaluate("()=>{window.original=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw new Error()}}")
            upload(scope,data)
            q('#transferStatus').get_by_text('No se pudo guardar.').wait_for()
            assert field.input_value()==before
            p.evaluate("()=>{Storage.prototype.setItem=window.original}")
            p.reload()
            q('#settings').click()
            q('#metadata summary').click()
            q('#apiKey').fill(secret)
            q('#'+('globalAppearance' if scope=='Global' else 'themeAppearance')+' summary').click()
        upload(scope,data)
        q('#undoSettings').wait_for()
        assert field.input_value()!=before
        q('#undoSettings').click()
        assert field.input_value()==before
    assert q('#apiKey').input_value()==secret and secret not in ''.join(logs)+p.evaluate('JSON.stringify(localStorage)')
    print(w,theme,'OK',flush=True)
    p.close()
if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root))) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever,daemon=True).start()
        b=pw.chromium.launch()
        for w,t in [(w,t) for w in (390,1440,320,360) for t in ('carbon','arctic','pulse')]:
            run(b,f'http://127.0.0.1:{server.server_port}/',w,t)
        b.close()
