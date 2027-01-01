"""Toolskin owner corrections L001-L003: actual loaded CSS, silent media, local assets."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread
import importlib.util, sys, re
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location("ui",root/"ui.test.py")
u=importlib.util.module_from_spec(spec);spec.loader.exec_module(u)
dest=Path(sys.argv[1]) if len(sys.argv)>1 else None
if dest: dest.mkdir(parents=True,exist_ok=True)
for f in ("controls.css","deck.css","themes.css"):
 assert "color-mix(" not in (root/"assets/css"/f).read_text(encoding="utf-8"),f
srv=ThreadingHTTPServer(("127.0.0.1",0),partial(u.Handler,directory=str(root)));Thread(target=srv.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{srv.server_port}/"
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch()
  for width,height in [(1440,900),(390,844),(320,640)]:
   c=b.new_context(viewport={"width":width,"height":height},has_touch=width<500)
   c.route("**/*",lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
   pg=c.new_page(); pg.add_init_script(u.MOCK); pg.goto(url+'?examples=1');pg.wait_for_function("document.querySelector('#quickList').options.length>=7")
   for skin in ("carbon","arctic","pulse"):
    pg.locator("#skin").select_option(skin); pg.mouse.move(1,1)
    if dest: pg.screenshot(path=str(dest/f"{width}-{skin}-idle.png"))
    select=pg.locator("#quickList");select.click();pg.wait_for_function("document.querySelector('#quickList').matches(':open')")
    marks=select.evaluate("""e=>{const selected=e.selectedOptions[0],other=[...e.options].find(o=>!o.selected),s=getComputedStyle;return {selected:s(selected,'::checkmark').maskImage,other:s(other,'::checkmark').maskImage,weight:s(selected).fontWeight,order:s(selected,'::checkmark').order}}""")
    assert marks['selected']!='none' and marks['other']!='none' and marks['selected']!=marks['other'],marks
    assert int(marks['weight'])>=600 and marks['order']=='2',marks
    if dest: pg.screenshot(path=str(dest/f"{width}-{skin}-picker.png"))
    pg.keyboard.press("Escape")
    pg.locator("#settings").click()
    summary=pg.locator("#metadata summary"); detail=pg.locator("#metadata")
    # font is the actual reference face, not a substitute icon.
    pg.evaluate("document.fonts.ready")
    assert summary.locator("i").first.evaluate("e=>getComputedStyle(e,'::before').content") not in ('none','normal','""')
    assert pg.evaluate("document.fonts.check('900 14px \"Font Awesome 6 Free\"')")
    assert summary.evaluate("e=>getComputedStyle(e).backgroundColor") != summary.evaluate("e=>{let i=document.createElement('i');i.style.background='var(--ts-accent)';e.append(i);let b=getComputedStyle(i).backgroundColor;i.remove();return b}")
    if dest: pg.screenshot(path=str(dest/f"{width}-{skin}-settings-closed.png"))
    summary.focus();pg.keyboard.press("Enter");assert detail.get_attribute("open") is not None
    pg.mouse.move(0,0);pg.wait_for_timeout(240)
    res=summary.evaluate("""e=>{const s=getComputedStyle(e), p=document.createElement('i');p.style.backgroundColor='var(--ts-accent-fill)';p.style.color='var(--ts-on-accent)'; e.append(p);const v={bg:s.backgroundColor,expected:getComputedStyle(p).backgroundColor,fg:s.color,expectedFg:getComputedStyle(p).color};p.remove();return v}""")
    assert res["bg"]==res["expected"] and res["fg"]==res["expectedFg"],res
    contrast=summary.evaluate("""e=>{
      const ctx=document.createElement('canvas').getContext('2d')
      function light(color){
        ctx.fillStyle=color
        ctx.fillRect(0,0,1,1)
        const [r,g,b]=Array.from(ctx.getImageData(0,0,1,1).data,x=>x/255)
          .map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
        return .2126*r+.7152*g+.0722*b+.05
      }
      const s=getComputedStyle(e),ratio=light(s.color)/light(s.backgroundColor)
      return Math.max(ratio,1/ratio)
    }""")
    assert contrast>=4.5,(skin,contrast,res)
    # Independently override the actual active paint, keeping the accent unchanged.
    changed=summary.evaluate("""async e=>{
      const colors=[]
      for(const paint of ['white','black']){
        e.style.setProperty('--ts-accordion-header-bg-active',paint)
        await new Promise(r=>setTimeout(r,260))
        colors.push(getComputedStyle(e).color)
      }
      e.style.removeProperty('--ts-accordion-header-bg-active')
      await new Promise(r=>setTimeout(r,260))
      return colors
    }""")
    assert changed==['color(srgb 0 0 0)','color(srgb 1 1 1)'],changed
    # Isolated accent must recompute locally without changing header/global accent.
    v=summary.evaluate("""async e=>{const old=getComputedStyle(document.documentElement).getPropertyValue('--ts-accent').trim();const before=getComputedStyle(e).backgroundColor;
      e.parentElement.style.setProperty('--ts-accent','hsl(240 65% 50%)');await new Promise(r=>setTimeout(r,260));const after=getComputedStyle(e).backgroundColor;
      const g=getComputedStyle(document.documentElement).getPropertyValue('--ts-accent').trim();e.parentElement.style.removeProperty('--ts-accent');await new Promise(r=>setTimeout(r,260));return {old,before,after,g}}""")
    assert v["old"]==v["g"] and v["before"]!=v["after"],v
    assert pg.locator("#appearance").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    if dest: pg.screenshot(path=str(dest/f"{width}-{skin}-settings-open.png"))
    summary.focus();pg.keyboard.press("Space");assert detail.get_attribute("open") is None
    pg.locator("#done").click()
    ratios=pg.evaluate("""()=>{const scope=document.querySelector('main > header'), a=scope.querySelector('#video'), c=document.querySelector('#openQueue'), read=e=>({h:parseFloat(getComputedStyle(e).height),f:parseFloat(getComputedStyle(e).fontSize)});let before=read(a),outside=read(c);scope.style.setProperty('--ts-btn-scale',1.5);let after=read(a),outsideAfter=read(c);scope.style.removeProperty('--ts-btn-scale');return {before,after,outside,outsideAfter}}""")
    assert ratios['after']['h']>ratios['before']['h'] and ratios['after']['f']>ratios['before']['f'] and ratios['outside']==ratios['outsideAfter'],ratios
    print("PASS",width,skin,res,flush=True)
   c.close()
  b.close()
finally: srv.shutdown()

