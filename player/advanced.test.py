"""Settings geometry and local danger contrast. No SDK, media or credentials."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json,sys
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent
measure="""panel => {
  const style=getComputedStyle, rect=e=>e.getBoundingClientRect()
  const canvas=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
  const lum=color=>{
    canvas.fillStyle=color
    canvas.fillRect(0,0,1,1)
    const [r,g,b]=Array.from(canvas.getImageData(0,0,1,1).data.slice(0,3)).map(v=>v/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4)
    return .2126*r+.7152*g+.0722*b
  }
  function contrast(ink,bg){
    const a=lum(ink), b=lum(bg)
    return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)
  }
  const rows=Array.from(panel.querySelectorAll('.setting'),row=>{
    const label=row.querySelector('label'), control=row.querySelector('.setting-control')
    const icon=label.querySelector('.ts-icon'), caption=label.querySelector('.setting-title span:last-child')
    const bg=style(row).backgroundColor, ink=style(label).color
    return {id:label.htmlFor,bg,ink,icon:style(icon).color,divider:rect(label).right,
      control:rect(control).left+parseFloat(style(control).paddingLeft),
      collapsed:rect(caption).width<=1,lines:Math.round(rect(caption).height/parseFloat(style(caption).lineHeight)),
      overflow:control.scrollWidth-control.clientWidth,
      clipped:caption.scrollWidth-caption.clientWidth,iconWidth:rect(icon).width,
      contrast:contrast(ink,bg)}
  })
  const help=document.querySelector('#coverHelp')
  const actions=['reset','resetTheme'].map(id=>{
    const e=document.getElementById(id),s=style(e)
    const test=document.createElement('span')
    e.append(test)
    test.style.color='var(--ts-accent-fill)'
    const fill=style(test).color
    test.style.color='var(--ts-danger)'
    const danger=style(test).color
    test.style.color='var(--ts-accent)'
    const accent=style(test).color
    test.remove()
    return {bg:s.backgroundColor,fg:s.color,danger,accent,fill,ratio:contrast(s.color,s.backgroundColor)}
  })
  return {rows,help:Math.round(rect(help).height/parseFloat(style(help).lineHeight)),actions}
}"""
def run(browser,url,width,theme,out,baseline=False):
    p=browser.new_page(viewport=dict(width=width,height=800 if width==360 else 900),device_scale_factor=2 if width==360 else 1,has_touch=width<600,ignore_https_errors=True)
    p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url.split('?')[0]) else r.abort())
    p.goto(url)
    q=p.locator
    p.wait_for_function("!document.querySelector('main').inert")
    q('#skin').select_option(theme)
    q('#settings').click()
    q('#themeAppearance summary').click()
    p.mouse.move(0,0)
    p.evaluate('document.fonts.ready')
    p.wait_for_timeout(350)
    data=q('#themeAppearance').evaluate(measure)
    name=out/f'{theme}-{width}'
    p.screenshot(path=str(name)+'.png')
    name.with_suffix('.json').write_text(json.dumps(data,indent=2))
    rows=data['rows']
    print(theme,width,'help',data['help'],'dividers',set(r['divider'] for r in rows),'colors',len(set(r['bg'] for r in rows)),'clipping',[(r['id'],r['clipped']) for r in rows if r['clipped']>1],'ratio',round(data['actions'][0]['ratio'],2),flush=True)
    if not baseline:
        assert len(set(r['bg'] for r in rows))==len(set(r['ink'] for r in rows))==1
        assert all(r['icon']==r['ink'] and r['iconWidth']>0 and r['overflow']<=1 and r['contrast']>=4.5 for r in rows)
        assert len(set(r['divider'] for r in rows))==len(set(r['control'] for r in rows))==1
        if width>=360:
            assert data['help']<=2 and all(r['collapsed'] or (r['lines']==1 and r['clipped']<=1) for r in rows)
            if rows[0]['collapsed']:
                assert all(r['collapsed'] for r in rows) and q('#themeAppearance label[data-tooltip]').count()==len(rows)
        for r in rows:
            assert q('#'+r['id']).evaluate("e=>!!e.labels[0].textContent.trim()")
        assert all(a['ratio']>=4.5 and a['danger']==a['accent'] and a['fill']==a['bg'] for a in data['actions']),data['actions']
        q('#accent').evaluate("e=>{e.value='#0066ff';e.dispatchEvent(new Event('input',{bubbles:true}))}")
        p.wait_for_timeout(300)
        assert q('#themeAppearance').evaluate(measure)['actions']==data['actions']
        assert q('#accent').input_value()=='#0066ff'
        q('#accent').evaluate("""e=>e.dispatchEvent(new CustomEvent('input',{bubbles:true,
            detail:{base:'--ts-info',mode:'accent',variant:'grad-flat',opacity:20}}))""")
        p.wait_for_timeout(300)
        assert q('#themeAppearance').evaluate(measure)['actions']==data['actions']
        assert q('#resetTheme').evaluate("e=>getComputedStyle(e).backgroundImage")=='none'
        q('#resetTheme').click()
        summary=q('#globalAppearance summary')
        p.mouse.move(0,0)
        states={}
        for state in ('idle','hover','focus','open'):
            if state=='hover': summary.hover()
            if state=='focus':
                p.mouse.move(0,0)
                p.keyboard.press('Tab')
                summary.focus()
                assert summary.evaluate("e=>e.matches(':focus-visible')")
            if state=='open': p.keyboard.press('Enter')
            p.wait_for_timeout(300)
            states[state]=summary.evaluate("""e=>[getComputedStyle(e).borderBottom,
                getComputedStyle(e.firstElementChild).borderRight,getComputedStyle(e.parentElement).borderBottomWidth]""")
            bottom,right,outer=states[state]
            assert bottom==right and bottom.startswith('1px solid') and outer=='0px',states
        assert states['idle']!=states['open'] and states['hover']==states['focus'],states
        name.with_suffix('.headers.json').write_text(json.dumps(states,indent=2))
    p.close()
if __name__=='__main__':
    out=Path(sys.argv[1]);out.mkdir(exist_ok=True,parents=True)
    with ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root))) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever,daemon=True).start()
        b=pw.chromium.launch()
        for width in (360,390,1440,320):
            for theme in ('carbon','arctic','pulse'):
                run(b,f'http://127.0.0.1:{server.server_port}/',width,theme,out,'--baseline' in sys.argv)
        b.close()
