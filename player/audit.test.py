"""L029 · Responsive dividers, captions and footer priority."""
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

def audit(browser,url,theme):
    p=browser.new_page(has_touch=True,ignore_https_errors=True)
    p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
    p.goto(url+'?examples=1')
    q=p.locator
    q('#skin').select_option(theme)
    q('#settings').click()
    p.evaluate('document.fonts.ready')
    failures=[]
    for w in (320,360,390,414,440,480,540,768,1024,1440):
        p.set_viewport_size(dict(width=w,height=860))
        for section in ('globalControls','themeAppearance','metadata','globalAppearance'):
            group=q('#'+section)
            group.locator('summary').click()
            p.wait_for_timeout(300)
            if w in (320,360,390,1440) and theme=='carbon':
                p.screenshot(path=out/f'{w}-{section}.png')
            issues=group.evaluate("""g=>{
              const errors=[], rows=[...g.querySelectorAll('.setting')]
              const width=e=>e.getBoundingClientRect().width
              const labels=rows.map(r=>width(r.querySelector('label')))
              if(Math.max(...labels)-Math.min(...labels)>1)errors.push('divider')
              if(g.id==='globalAppearance'&&Math.abs(labels[0]-width(g.querySelector('summary i')))>1)errors.push('icon')
              for(const r of rows){
                if(r.scrollWidth>r.clientWidth+1)errors.push('overflow')
                const rail=r.querySelector('input[type=range]')
                if(rail&&!r.querySelector('.range-name')?.offsetWidth)errors.push('caption')
              }
              for(const f of document.querySelectorAll('.settings-actions')){
                if(!f.offsetWidth || f.closest('details:not([open])'))continue
                if(!f.querySelector('.ts-btn-danger .ts-btn-text').offsetWidth)errors.push('reset')
                if(f.scrollWidth>f.clientWidth+1)errors.push(['footer',f.parentElement.className,f.scrollWidth,f.clientWidth])
              }
              return [...new Set(errors)]
            }""")
            if issues: failures.append((w,section,issues))
    print(theme,failures,flush=True)
    p.close()
    assert not failures

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root))) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever,daemon=True).start()
        b=pw.chromium.launch()
        for t in ('carbon','arctic','pulse'):
            audit(b,f'http://127.0.0.1:{server.server_port}/',t)
        b.close()
