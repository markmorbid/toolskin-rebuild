"""Cold browser, network bytes, FontFaceSet and actual rendered glyphs. Optional preview URL."""
from functools import partial
from hashlib import sha256
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit
import sys,json
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent
out=Path(sys.argv[1])
out.mkdir(parents=True,exist_ok=True)
with ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root))) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    url=sys.argv[2] if len(sys.argv)>2 else f'http://127.0.0.1:{server.server_port}/'
    browser=pw.chromium.launch()
    page=browser.new_page(ignore_https_errors=True,viewport=dict(width=1440,height=900))
    client=page.context.new_cdp_session(page)
    send=client.send
    for domain in ['Network','DOM','CSS']:send(domain+'.enable')
    send('Network.setCacheDisabled',dict(cacheDisabled=True))
    responses=[]
    page.on('response',lambda r:responses.append(r) if r.request.resource_type=='font' else None)
    response=page.goto(url)
    assert response.status==200 and response.body()==(root/'index.html').read_bytes()
    page.locator('#openAudio').wait_for()
    checks=page.evaluate("""async()=>{
      await document.fonts.ready
      const checks={}
      for(const family of ['Space Grotesk','JetBrains Mono']){
        for(const weight of [400,500,600,700]){
          const key=weight+' 16px "' +family+ '"'
          checks[key]=!!(await document.fonts.load(key,'¿Qué? 012')).length && document.fonts.check(key)
        }
      }
      return checks
    }""")
    assert all(checks.values()),checks
    rendered={}
    def inspect(selector):
        doc=send('DOM.getDocument')['root']
        node=send('DOM.querySelector',dict(nodeId=doc['nodeId'],selector=selector))
        fonts=send('CSS.getPlatformFontsForNode',node)['fonts']
        rendered[selector]=fonts
        print(selector,fonts,flush=True)
    for width in [320,390,768,1024,1440]:
        page.set_viewport_size(dict(width=width,height=844))
        page.wait_for_timeout(320)
        page.screenshot(path=out/f'cold-{width}.png')
    for selector in ['#welcomeTitle','#openAudio .ts-btn-text','.library-label']:inspect(selector)
    page.locator('#settings').click()
    page.evaluate("document.fonts.ready")
    inspect('#appearance summary i.fa-palette')
    net=[]
    for r in responses:
        name=Path(urlsplit(r.url).path).name
        data=r.body()
        assert data==(root/'assets/fonts'/name).read_bytes()
        net.append(dict(file=name,status=r.status,mime=r.headers['content-type'],mode=r.request.all_headers().get('sec-fetch-mode'),origin=r.headers.get('access-control-allow-origin','same-origin'),sha256=sha256(data).hexdigest()))
    print(net,flush=True)
    (out/'fonts.json').write_text(json.dumps(dict(network=net,checks=checks,rendered=rendered),indent=2))
    assert sorted(f['file'] for f in net)==['JetBrainsMono.woff2','SpaceGrotesk.woff2','fa-solid-900.woff2']
    assert all(f['status']==200 and f['mime']=='font/woff2' and f['mode']=='cors' for f in net)
    for fonts,family in zip(rendered.values(),['Space Grotesk','Space Grotesk','JetBrains Mono','Font Awesome 6']):
        assert any(f['isCustomFont'] and f['familyName'].startswith(family) and f['glyphCount'] for f in fonts)
    browser.close()
