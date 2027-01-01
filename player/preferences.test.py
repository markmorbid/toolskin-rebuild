"""L030 · upgrade a stored library, check scope ownership and rendered routes."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from runpy import run_path
from threading import Thread
import sys
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
ui = run_path(str(root / 'ui.test.py'))
dest = Path(sys.argv[1]) if len(sys.argv)>1 else None
if dest: dest.mkdir(exist_ok=True, parents=True)

def verify(browser, url, skin):
    p = browser.new_page(has_touch=True)
    p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
    p.add_init_script(ui['MOCK'])
    p.goto(url+'?examples=1')
    q = p.locator
    ready = "!document.querySelector('main').inert"
    p.wait_for_function(ready)
    p.evaluate("""skin=>{
      const data=JSON.parse(localStorage['waveline.v1'])
      data.skin=skin
      data.styles={global:{preset:'compact',accent:'#29aa55',wave:false,width:1120},
        carbon:{contrast:10},pulse:{contrast:22},arctic:{contrast:18}}
      Object.assign(data.styles[skin],{thumbnail:76,coverView:true,panelColor:'#223344'})
      localStorage['waveline.v1']=JSON.stringify(data)
    }""",skin)
    p.reload()
    p.wait_for_function(ready)
    def styles(): return p.evaluate("JSON.parse(localStorage['waveline.v1']).styles")
    saved = styles()
    assert saved['version']==2 and saved[skin]=={'panelColor':'#223344'}
    shared = saved['global']
    assert shared['contrast']==dict(pulse=22,carbon=10,arctic=18)[skin]
    assert shared['coverView'] and shared['thumbnail']==76 and not shared['wave']
    assert p.evaluate("JSON.parse(localStorage['waveline.preferences.v1']).pulse.contrast")==22
    for theme in ['arctic','pulse','carbon',skin]:
        q('#skin').select_option(theme)
        assert styles()['global']==shared and q('#coverView').is_checked()
        assert not any(set(styles()[k]) & set(shared) for k in ('carbon','pulse','arctic'))
    q('#settings').click()
    q('#globalControls summary').click()
    q('#resetCurrent').click()
    assert styles()[skin]=={} and styles()['global']==shared
    q('#done').click()
    p.reload()
    p.wait_for_function(ready)
    assert styles()[skin]=={} and styles()['global']==shared
    q('#play').click()
    p.wait_for_function("document.querySelector('#state').textContent==='Reproduciendo'")
    def dot():
        return q('#video').evaluate("""e=>{
          const s=getComputedStyle(e,'::before')
          return [s.color,s.boxShadow]
        }""")
    assert dot()[1]=='none'
    q('#video').click()
    p.wait_for_timeout(350)
    assert dot()[0]=='rgb(41, 170, 85)' and dot()[1]!='none',dot()
    q('#video-close').click()
    p.evaluate("window.frame=document.querySelector('#embed iframe');window.baseline=calls.join()")
    q('#openQueue').click()
    q('#lock').click()
    assert q('#queue').is_hidden()
    for w,h in [(320,640),(360,800),(390,844),(480,820),(720,950),(768,1024),(844,390),(1024,768),(1440,900)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.wait_for_timeout(220)
        if q('#playlistTools').is_hidden(): q('#toolsToggle').click()
        p.wait_for_timeout(180)
        assert q('#lists').is_visible() and q('#quickList').is_hidden()
        result=p.evaluate("""()=>{
          const get=s=>document.querySelector(s), style=e=>getComputedStyle(e)
          const nav=get('#playlistTools nav'), buttons=[...nav.children].filter(e=>e.offsetWidth)
          const last=buttons.at(-1), prev=buttons.at(-2)
          const search=get('#filter'), count=get('#count')
          const active=get('.row[aria-current=true]'), other=get('.row:not([aria-current=true])')
          const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
          function luminance(fg){
            for (const color of [style(get('#rows')).backgroundColor,style(active).backgroundColor,fg]) {
              ctx.fillStyle=color
              ctx.fillRect(0,0,1,1)
            }
            const [r,g,b]=Array.from(ctx.getImageData(0,0,1,1).data,v=>v/255)
              .map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4)
            return .05+.2126*r+.7152*g+.0722*b
          }
          const bg=luminance('transparent')
          const ratios=['.name','.author','.length','.number'].map(k=>{
            const ratio=luminance(style(active.querySelector(k)).color)/bg
            return Math.max(ratio,1/ratio)
          })
          return {ratios,fit:document.documentElement.scrollWidth<=innerWidth && nav.scrollWidth<=nav.clientWidth+1,
            gaps:Math.abs(last.offsetLeft-prev.offsetLeft-prev.offsetWidth-parseFloat(style(nav).columnGap))<=1,
            count:count.parentNode===search.parentNode && parseFloat(style(count).borderInlineStartWidth)>0 && search.offsetWidth>0,
            separators:[...get('.controls').children].map(e=>parseFloat(style(e).borderInlineStartWidth)),
            ink:['.number','.author','.length'].every(k=>style(active.querySelector(k)).color!==style(other.querySelector(k)).color),
            current:style(active).borderTopColor!==style(other.nextElementSibling).borderTopColor}
        }""")
        print(skin,w,h,result,flush=True)
        assert min(result.pop('ratios'))>=4.5
        assert result.pop('separators')==[0]+[1]*6
        assert all(result.values())
        if dest and w in (320,844,1440): p.screenshot(path=dest/f'{skin}-{w}.png')
    q('#lock').click()
    q('#dismiss').click()
    assert q('#quickList').is_visible() and p.evaluate("frame.isConnected && baseline===calls.join()")
    p.close()

with ThreadingHTTPServer(('127.0.0.1',0),partial(ui['Handler'],directory=str(root))) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch()
    for skin in ('carbon','arctic','pulse'):
        verify(b,f'http://127.0.0.1:{server.server_port}/',skin)
    b.close()
