"""L015/L016. Render actual CSS in Chromium, block external requests and never play media."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import runpy
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
ui = runpy.run_path(str(root / 'ui.test.py'))
dest = ui['CAPTURES']
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(ui['Handler'], directory=str(root)))
url = f'http://127.0.0.1:{server.server_port}/'
Thread(target=server.serve_forever, daemon=True).start()

SCOPES = """() => {
  const host = document.createElement('div')
  document.body.append(host)
  for (const [radius,pad,dr,dp] of [[15,23,2,3],[9,11,4,6]]) {
    const scope = document.createElement('div')
    scope.style.cssText = '--ts-card-radius:'+radius+'px;--ts-card-pad:'+pad+'px;--ts-radius-nest-reduction:'+dr+'px;--ts-pd-nest-reduction:'+dp+'px'
    scope.innerHTML='<div class="ts-ui-panel"><section class="ts-panel__body"><div class="ts-card"><div class="ts-panel"><section class="ts-panel__body"><i class="ts-plain"></i></section></div></div></section></div>'
    host.append(scope)
  }
  const read = () => [...host.querySelectorAll('div[class]')].map(el=>{
    const s=getComputedStyle(el)
    return [parseFloat(s.borderRadius),parseFloat(s.getPropertyValue('--ts-nest-pad')),parseFloat(s.padding)]
  })
  const bodies = () => [...host.querySelectorAll('section')].map(e=>parseFloat(getComputedStyle(e).padding))
  const before = read(), initial = bodies()
  host.firstChild.style.setProperty('--ts-card-radius','18px')
  const after = read()
  const panel = host.querySelector('.ts-panel'), plain=panel.querySelector('i')
  panel.style.cssText='--ts-panel-pad:29px;--ts-plain-radius-max:35px'
  const changed=bodies(), cap=parseFloat(getComputedStyle(plain).borderRadius)
  panel.style.setProperty('--ts-radius-cap-raw','13px')
  const tuned=parseFloat(getComputedStyle(plain).borderRadius)
  host.remove()
  return {before,after,initial,changed,cap,tuned}
}"""

PAINT = """e=>{
  const s=getComputedStyle(e), icon=e.querySelector('svg'), g=getComputedStyle(icon)
  const c=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
  function luminance(color) {
    c.fillStyle=getComputedStyle(document.querySelector('main')).getPropertyValue('--ts-bg-1')
    c.fillRect(0,0,1,1)
    c.fillStyle=s.backgroundColor
    c.fillRect(0,0,1,1)
    c.fillStyle=color
    c.fillRect(0,0,1,1)
    const [r,g,b]=[...c.getImageData(0,0,1,1).data].map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
    return .2126*r+.7152*g+.0722*b+.05
  }
  const ratio=luminance(g.color)/luminance(s.backgroundColor)
  return {bg:s.backgroundColor,fg:s.color,icon:g.color,stroke:g.stroke,fill:g.fill,
    contrast:Math.max(ratio,1/ratio),focus:e.matches(':focus-visible') && s.outlineStyle==='none',transform:g.transform,
    opacity:Number(s.opacity),hover:e.matches(':hover')}
}"""

def check(page, width, theme, preset):
    page.evaluate("v=>document.documentElement.dataset.controls=v",preset)
    page.mouse.move(0,0)
    button = page.locator('#shuffle')
    button.evaluate("e=>{e.blur();e.setAttribute('aria-pressed','false')}")
    rest = button.evaluate(PAINT)
    button.hover()
    hover = button.evaluate(PAINT)
    button.evaluate("e=>e.setAttribute('aria-pressed','true')")
    pressed = button.evaluate(PAINT)
    assert pressed['hover'] and pressed['contrast'] >= 3, pressed
    page.mouse.move(0,0)
    assert pressed['fg'] == button.evaluate(PAINT)['fg']
    button.evaluate("e=>e.setAttribute('aria-pressed','false')")
    page.keyboard.press('Tab')
    button.focus()
    focus = button.evaluate(PAINT)
    assert focus['focus'] and focus['transform'] != rest['transform'], focus
    button.evaluate("e=>e.disabled=true")
    disabled = button.evaluate(PAINT)
    assert disabled['opacity'] < rest['opacity'] and disabled['bg']==rest['bg']
    button.evaluate("e=>e.disabled=false")
    states = [rest,hover,pressed,focus,disabled]
    for x in states:
        assert x['contrast'] >= 3 and x['icon']==x['fg']==x['stroke'] and x['fill']=='none', x
    play = page.locator('#play').evaluate(PAINT)
    assert play['fill']==play['fg'] and play['stroke']=='none',play
    assert page.evaluate('document.documentElement.scrollWidth')==width
    if preset=='minimal':
        assert page.locator('main, main .console, main .transport-dock, main .controls, main .controls .ts-btn').evaluate_all(
            "els=>els.every(el=>getComputedStyle(el).backgroundImage==='none')")
    else:
        surface=page.locator('main').evaluate("""e=>{
          const console=e.querySelector('.console'), info=e.querySelector('#player-info')
          const image=()=>getComputedStyle(getComputedStyle(console).display==='contents'?e:console).backgroundImage
          const grad=image(), controls=e.querySelector('.controls')
          const prop=(el,k)=>getComputedStyle(el).getPropertyValue(k).trim()
          const stops=['--ts-this-bg-grad-bright-pct','--ts-this-bg-grad-dark-pct']
          const defaults=stops.map(k=>prop(e,k))
          const variants=stops.map(k=>{
            e.style.setProperty(k,'31%')
            const result=image()
            e.style.removeProperty(k)
            return result
          })
          e.style.setProperty('--ts-plain-radius-max','34px')
          e.style.setProperty('--ts-panel-pad','19px')
          const radius=getComputedStyle(info).borderRadius
          const pad=getComputedStyle(console).display==='contents'?getComputedStyle(info).marginRight:getComputedStyle(console).paddingLeft
          e.style.removeProperty('--ts-plain-radius-max')
          e.style.removeProperty('--ts-panel-pad')
          return {grad,defaults,variants,pad,radius,gap:getComputedStyle(controls).columnGap}
        }""")
        assert '128deg' in surface['grad'] and surface['defaults']==['2%','2%' if theme=='arctic' else '8%'],surface
        assert len(set([surface['grad'],*surface['variants']]))==3,surface
    if preset=='classic':
        assert (surface['pad'],surface['radius'],surface['gap'])==('19px','25px','4px'),surface
        button.evaluate("e=>{e.style.setProperty('--ts-btn-bg-active','white');e.setAttribute('aria-pressed','true')}")
        assert button.evaluate(PAINT)['contrast']>15
        button.evaluate("e=>{e.style.removeProperty('--ts-btn-bg-active');e.setAttribute('aria-pressed','false')}")
    if dest:
        page.locator('main').screenshot(path=dest/f'{width}-{theme}-{preset}.png')
    print(width,theme,preset,[round(s['contrast'],2) for s in states],flush=True)

def check_scale(page):
    # Exercise the actual limits of the three independent appearance controls.
    values=page.evaluate("""()=>{
      const root=document.documentElement, title=document.querySelector('h1')
      const initial=root.style.cssText, text=title.textContent
      title.textContent='Tsunami Drop (Pump Up The Tribe 07)'
      const read=(ui,font,space)=>{
        root.style.setProperty('--ts-ui-scale',ui)
        root.style.setProperty('--ts-font-scale',font)
        root.style.setProperty('--ts-sp-density',space)
        const get=selector=>document.querySelector(selector)
        const style=selector=>getComputedStyle(get(selector))
        const header=get('main > header'), select=get('#skin selectedcontent')
        const clamped=title.clientHeight
        title.style.webkitLineClamp='unset'
        const full=title.clientHeight
        title.style.removeProperty('-webkit-line-clamp')
        return {title:parseFloat(style('h1').fontSize),clock:parseFloat(style('.time').fontSize),
          gap:parseFloat(style('.info').rowGap),clamped,full,
          fits:header.scrollWidth<=header.clientWidth+1 && select.scrollWidth<=select.clientWidth+1 &&
            clamped===full && root.scrollWidth===innerWidth}
      }
      const result=[read(.9,.9,.8),read(1.15,1.2,1.2)]
      root.style.cssText=initial
      title.textContent=text
      return result
    }""")
    low,high=values
    assert low['fits'] and high['fits'],values
    assert low['title']<high['title'] and low['clock']<high['clock'],values
    assert abs(high['gap']/low['gap']-1.5)<.01,values

try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        page=browser.new_page()
        page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
        page.goto(url+'?examples=1')
        page.wait_for_function("document.querySelector('#quickList').options.length>=7")
        page.add_style_tag(content=':root {--ts-dur-fast:0s;--ts-dur-base:0s}')
        data=page.evaluate(SCOPES)
        assert data['before']==[[15,23,0],[13,20,20],[11,17,0],[9,11,0],[5,5,5],[1,0,0]],data
        assert data['after']==[[18,23,0],[16,20,20],[14,17,0]]+data['before'][3:],data
        assert data['initial']==[23,17,11,0] and data['changed']==[23,23,11,0],data
        assert (data['cap'],data['tuned'])==(25,13),data
        for width in (320,390,1440):
            page.set_viewport_size({'width':width,'height':900})
            for theme in ('carbon','arctic','pulse'):
                page.locator('#skin').select_option(theme)
                if width==320:
                    check_scale(page)
                settings=page.locator('#settings')
                settings.hover()
                assert settings.evaluate("""e=>{const s=getComputedStyle(e);return s.backgroundColor==='rgba(0, 0, 0, 0)' && s.borderWidth==='0px 0px 0px 1px'}""")
                page.locator('#skin').click()
                assert page.locator('#skin option:checked').evaluate("""e=>{
                    const s=getComputedStyle(e),probe=document.createElement('i')
                    probe.style.background='var(--ts-accent-fill)'; e.append(probe)
                    const ok=s.backgroundColor===getComputedStyle(probe).backgroundColor && s.fontWeight==='700'
                      && Math.abs(e.getBoundingClientRect().height-e.parentElement.getBoundingClientRect().height*.8)<1
                      && Number(s.getPropertyValue('--ts-on-surface-threshold'))===.6
                    probe.remove();return ok
                }""")
                page.keyboard.press('Escape')
                for preset in ('classic','studio','compact','minimal'):
                    check(page,width,theme,preset)
        browser.close()
finally:
    server.shutdown()
