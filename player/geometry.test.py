"""Rendered L017/L018 contracts. No network, SDK or playback."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from runpy import run_path
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
ui = run_path(str(root / 'ui.test.py'))

def headers(page):
    colors = page.evaluate("""()=>{
      const probe = document.createElement('div')
      probe.className='ts-this-color'
      document.body.append(probe)
      const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
      function rgba(value){
        ctx.clearRect(0,0,1,1)
        ctx.fillStyle=value
        ctx.fillRect(0,0,1,1)
        return [...ctx.getImageData(0,0,1,1).data]
      }
      const read=name=>{
        probe.style.backgroundColor='var(--ts-'+name+')'
        return rgba(getComputedStyle(probe).backgroundColor)
      }
      const scale=[0,1,2,3,4].map(i=>read('border-'+i)[3])
      probe.style.color='red'
      const a=read('this-color-bg'), edge=read('this-color-border')
      probe.style.color='blue'
      probe.style.setProperty('--_ts-alpha-perc','20%')
      const b=read('this-color-bg')
      probe.remove()
      const frames=[...document.querySelectorAll('main,dialog.ts-modal')].map(e=>rgba(getComputedStyle(e).borderLeftColor)[3])
      return {scale,a,edge,b,frames}
    }""")
    assert all(abs(v-255*p)<=1 for v,p in zip(colors['scale'],(.06,.1,.16,.2,.24))),colors
    assert colors['a'][0]==255 and abs(colors['a'][3]-128)<=1 and colors['b']==[0,0,255,51],colors
    assert colors['edge'][0]==255 and abs(colors['edge'][3]-96)<=1,colors
    assert all(v==colors['scale'][2] for v in colors['frames']),colors
    for modal,selector in [(None,'main > header'),('#openQueue','#drawer header'),('#settings','#appearance header')]:
        if modal:
            page.locator(modal).click()
        for item in page.locator(selector+' > :is(button,label)').all():
            page.mouse.move(0,0)
            read="e=>{const s=getComputedStyle(e);return [s.borderLeftColor,s.borderLeftWidth,s.backgroundClip]}"
            before=item.evaluate(read)
            item.hover()
            assert item.evaluate(read)==before and before[1:]==['1px','padding-box'],before
            if item.get_attribute('aria-pressed') is not None:
                item.evaluate("e=>e.setAttribute('aria-pressed','true')")
                assert item.evaluate(read)==before
                item.evaluate("e=>e.setAttribute('aria-pressed','false')")
            page.mouse.down()
            assert item.evaluate(read)==before
            page.mouse.move(0,0)
            page.mouse.up()
        if modal:
            page.keyboard.press('Escape')
            page.wait_for_selector(selector,state='hidden')

def range_badges(page):
    page.locator('#settings').click()
    group=page.locator('#globalAppearance')
    if group.get_attribute('open') is None:
        group.locator('summary').click()
    if page.viewport_size['width']==320:
        # Stress the longest label without persisting settings in the next scenario.
        group.locator('label > span').evaluate_all("els=>els.forEach(e=>e.style.fontSize='1.5em')")
    metrics=group.locator('input[type=range]').evaluate_all("""inputs=>inputs.map(input=>{
      const row=input.closest('.setting')
      const badge=row.querySelector('output')
      const slider=input.getBoundingClientRect(), value=badge.getBoundingClientRect()
      return {id:input.id, height:slider.height, end:slider.right-value.right,
        side:value.left-slider.right, centered:Math.abs(slider.top+slider.height/2-value.top-value.height/2),
        gap:slider.top+slider.height/2-value.bottom, top:value.top-row.getBoundingClientRect().top,
        arrow:parseFloat(getComputedStyle(badge,'::after').borderTopWidth)}
    })""")
    assert metrics
    for m in metrics:
        assert m['height']>=44 and m['top']>=8,m
        if page.viewport_size['width']==320:
            assert m['side']>m['arrow']>0 and m['centered']<1,m
            continue
        assert abs(m['end'])<1,m
        assert 0<m['arrow']<m['gap']<=19,m
    if page.viewport_size['width']==320:
        group.locator('label > span').evaluate_all("els=>els.forEach(e=>e.style.removeProperty('font-size'))")
    page.keyboard.press('Escape')
    page.wait_for_selector('#appearance',state='hidden')

def rail(page,width,theme):
    page.evaluate("document.documentElement.dataset.controls='minimal'")
    data=page.evaluate("""()=>{
      const q=s=>document.querySelector(s), r=s=>q(s).getBoundingClientRect()
      const cells=[...q('.controls').children].map(e=>e.getBoundingClientRect())
      const flush=['.transport-dock','.controls'].every(sel=>{
        const s=getComputedStyle(q(sel))
        return s.gap==='0px' && s.margin==='0px' && s.padding==='0px'
      })
      return {flush,w:cells.map(c=>c.width),h:cells.map(c=>c.height),
        info:r('.controls').top-r('#player-info').bottom,
        foot:r('#queue footer').top-r('.controls').bottom,
        spare:q('main').clientWidth-r('.controls').width,
        icon:r('#next svg').width,play:r('#play svg').width}
    }""")
    assert data['flush'] and len(data['w'])==7 and max(data['w'])-min(data['w'])<1 and max(data['h'])-min(data['h'])<1,data
    assert data['icon']<data['play']<min(data['w']) and min(data['w'])>=44,data
    if width<680 or theme=='pulse':
        lines=page.evaluate("""()=>{
          const style=s=>getComputedStyle(document.querySelector(s))
          const info=style('#player-info'), rail=style('.controls')
          return [info.borderTopWidth,info.borderBottomWidth,style('.transport-dock').borderTopWidth,
                  rail.borderTopWidth,rail.boxShadow,parseFloat(info.paddingInlineStart)]
        }""")
        assert lines==['0px' if theme=='pulse' else '1px','1px','0px','0px','none',20 if theme=='pulse' else 16],lines
        assert all(abs(data[k])<1 for k in ('info','foot','spare')),data
    if ui['CAPTURES']:
        page.mouse.move(0,0)
        page.locator('main').screenshot(path=ui['CAPTURES']/f'{width}-{theme}.png')
    heights=[]
    for expanded in (True,False):
        assert page.locator('#info-screen').is_visible()==expanded
        for wave in (True,False):
            page.locator('#spectrum').evaluate('(e,v)=>e.hidden=!v',wave)
            page.locator('#volume-toggle').click()
            heights.append([page.locator(s).bounding_box()['height'] for s in ('#volume','#volume-panel')])
            if ui['CAPTURES'] and theme=='pulse' and width==390 and wave:
                page.locator('main').screenshot(path=ui['CAPTURES']/f'volume-{expanded}.png')
            page.keyboard.press('Escape')
        page.locator('#info-toggle').click()
    assert all(h==heights[0] for h in heights),heights
    page.locator('#spectrum').evaluate('e=>e.hidden=false')
    print('PASS',width,theme,data,heights[0],flush=True)

with ThreadingHTTPServer(('127.0.0.1',0),partial(ui['Handler'],directory=str(root))) as server:
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/'
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch()
            for width in (390,320,1440):
                page=browser.new_page(viewport={'width':width,'height':850},has_touch=width<680)
                page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
                page.goto(url)
                page.wait_for_selector('main:not([inert])')
                page.add_style_tag(content=':root{--ts-dur-fast:0s;--ts-dur-base:0s}')
                for theme in ('pulse','arctic','carbon'):
                    page.locator('#skin').select_option(theme)
                    if width==390:
                        headers(page)
                    range_badges(page)
                    rail(page,width,theme)
                page.close()
            browser.close()
    finally:
        server.shutdown()
