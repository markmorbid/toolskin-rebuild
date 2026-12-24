// Window geometry is measured on layout changes, not on every pointermove.
// Each gesture commits at most one frame at a time and never changes the iframe DOM.
export function movableDeck(main) {
  const header = main.querySelector(':scope > header')
  const media = main.querySelector('.media')
  const chrome = media.querySelector('.video-chrome')
  const resize = media.querySelector('#video-resize')
  const drawer = document.querySelector('#drawer')
  const control = 'button, select, input, label, a, textarea, [contenteditable], [role=button]'
  const viewport = window.visualViewport
  const inset = 4
  let x = 0, y = 0, dock, video, bounds, drag, frame = 0, pending, forcedInline = false
  const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), Math.max(lo, hi))
  const rect = (r) => ({x:r.left,y:r.top,w:r.width,h:r.height})
  const getBounds = () => ({
    x: viewport?.offsetLeft ?? 0, y: viewport?.offsetTop ?? 0,
    w: viewport?.width ?? document.documentElement.clientWidth,
    h: viewport?.height ?? document.documentElement.clientHeight
  })
  const intersects = (a,b) => b && a.x < b.x+b.w+inset && a.x+a.w+inset > b.x &&
    a.y < b.y+b.h+inset && a.y+a.h+inset > b.y
  function place(r, obstacle) {
    const minX=bounds.x+inset, minY=bounds.y+inset
    const maxX=bounds.x+bounds.w-inset-r.w, maxY=bounds.y+bounds.h-inset-r.h
    const p={...r,x:clamp(r.x,minX,maxX),y:clamp(r.y,minY,maxY)}
    if (!intersects(p,obstacle)) return p
    const candidates=[
      {...p,x:obstacle.x-p.w-inset}, {...p,x:obstacle.x+obstacle.w+inset},
      {...p,y:obstacle.y-p.h-inset}, {...p,y:obstacle.y+obstacle.h+inset}
    ].filter(c=>c.x>=minX && c.x<=maxX && c.y>=minY && c.y<=maxY)
    candidates.sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))
    return candidates[0] ?? p
  }
  function setStyle(el, prop, value) {
    if (el.style[prop] !== value) el.style[prop] = value
  }
  function mainPosition(nx,ny) {
    if (!main.hasAttribute('data-movable')) nx=ny=0
    else {
      const p=place({...dock,x:dock.x+nx,y:dock.y+ny},video)
      nx=p.x-dock.x; ny=p.y-dock.y
    }
    if (nx===x && ny===y) return
    x=nx; y=ny
    setStyle(main,'left',x+'px')
    setStyle(main,'top',y+'px')
  }
  function videoPosition(nx,ny,width=video?.w) {
    if (!video) return
    const bar=video.h-(video.w-2)*2/3
    const maxWidth=Math.min(bounds.w-2*inset, (bounds.h-bar-2*inset)*1.5+2)
    width=clamp(width,Math.min(302,maxWidth),maxWidth)
    const size={w:width,h:(width-2)*2/3+bar}
    const p=place({x:nx,y:ny,...size},{...dock,x:dock.x+x,y:dock.y+y})
    // Keep controls clear. If a requested enlargement leaves no legal
    // rectangle, keep the previous usable geometry rather than cover the deck.
    if (intersects(p,{...dock,x:dock.x+x,y:dock.y+y})) return
    video=p
    setStyle(media,'left',p.x+'px')
    setStyle(media,'top',p.y+'px')
    setStyle(media,'right','auto')
    setStyle(media,'bottom','auto')
    setStyle(media,'width',p.w+'px')
  }
  function measure() {
    const nextBounds=getBounds()
    const visible=document.documentElement.dataset.skin==='pulse' &&
      main.querySelector('#video').getAttribute('aria-pressed')==='true' &&
      !main.querySelector('#embed').hidden
    if (!visible || !bounds || nextBounds.w!==bounds.w || nextBounds.h!==bounds.h) forcedInline=false
    bounds=nextBounds
    const inline=forcedInline || bounds.w<310 || bounds.h<=800
    if (media.hasAttribute('data-inline')!==inline) media.toggleAttribute('data-inline',inline)
    const m=rect(main.getBoundingClientRect())
    dock={...m,x:m.x-x,y:m.y-y}
    const fixed=getComputedStyle(media).position==='fixed' && media.offsetWidth>0
    if (!fixed) {
      video=undefined
      for (const key of ['left','top','right','bottom','width']) setStyle(media,key,'')
    } else {
      video=rect(media.getBoundingClientRect())
    }
    const fits=dock.w<=bounds.w-2*inset && dock.h<=bounds.h-2*inset
    if (main.hasAttribute('data-movable')!==fits) {
      main.toggleAttribute('data-movable',fits)
      if (fits) {
        header.tabIndex=0
        header.setAttribute('aria-label','Reproductor: arrastrar para mover; flechas para mover con teclado, Inicio para centrar')
      } else {
        header.removeAttribute('tabindex')
        header.removeAttribute('aria-label')
      }
    }
    if (fixed) {
      chrome.tabIndex=0
      chrome.setAttribute('aria-label','Video flotante: arrastrar para mover; flechas para mover con teclado')
    } else {
      chrome.removeAttribute('tabindex')
      chrome.removeAttribute('aria-label')
    }
    mainPosition(x,y)
    if (video) {
      videoPosition(video.x,video.y)
      if (intersects(video,{...dock,x:dock.x+x,y:dock.y+y})) {
        // A pinned playlist or enlarged console may leave no legal floating
        // placement. Preserve interaction and the mounted iframe in flow.
        forcedInline=true
        media.setAttribute('data-inline','')
        for (const key of ['left','top','right','bottom','width']) setStyle(media,key,'')
        video=undefined
      }
    }
    // The mobile browser's visible viewport can be smaller than 100dvh
    // (desktop site mode, browser toolbar or virtual keyboard).
    if (drawer.open) {
      const w=Math.min(480,bounds.w-Math.min(64,Math.max(32,bounds.w*.12)))
      setStyle(drawer,'height',Math.floor(bounds.h)+'px')
      setStyle(drawer,'maxHeight',Math.floor(bounds.h)+'px')
      setStyle(drawer,'top',bounds.y+'px')
      setStyle(drawer,'left','auto')
      setStyle(drawer,'right',Math.max(0,document.documentElement.clientWidth-bounds.x-bounds.w)+'px')
      setStyle(drawer,'width',Math.floor(w)+'px')
    }
  }
  function apply() {
    frame=0
    if (!drag || !pending) return
    const {clientX,clientY}=pending
    pending=undefined
    const dx=clientX-drag.sx, dy=clientY-drag.sy
    if (drag.kind==='main') mainPosition(drag.x+dx,drag.y+dy)
    else if (drag.kind==='video') videoPosition(drag.x+dx,drag.y+dy)
    else videoPosition(drag.x,drag.y,drag.w+dx)
  }
  function bind(el,kind,enabled) {
    el.addEventListener('pointerdown',event=>{
      if (drag || !enabled() || event.button!==0 || !event.isPrimary || (kind!=='resize' && event.target.closest(control))) return
      measure()
      const p=kind==='main'?{x,y}:video
      if (!p) return
      drag={kind,id:event.pointerId,sx:event.clientX,sy:event.clientY,x:p.x,y:p.y,w:p.w}
      if (kind==='main') main.dataset.dragging=''
      else media.dataset.moving=''
      el.setPointerCapture(event.pointerId)
      event.preventDefault()
      event.stopPropagation()
    })
    el.addEventListener('pointermove',event=>{
      if (!drag || drag.id!==event.pointerId || drag.kind!==kind) return
      pending={clientX:event.clientX,clientY:event.clientY}
      if (!frame) frame=requestAnimationFrame(apply)
    })
    const stop=event=>{
      if (!drag || drag.id!==event.pointerId || drag.kind!==kind) return
      if (frame) cancelAnimationFrame(frame)
      apply()
      drag=undefined
      delete main.dataset.dragging
      delete media.dataset.moving
    }
    for (const name of ['pointerup','pointercancel','lostpointercapture']) el.addEventListener(name,stop)
    el.addEventListener('keydown',event=>{
      if (event.target!==el || !enabled()) return
      const step=event.shiftKey?40:10
      const delta={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[event.key]
      if (delta) {
        event.preventDefault(); measure()
        if (kind==='main') mainPosition(x+delta[0],y+delta[1])
        else if (kind==='video' && video) videoPosition(video.x+delta[0],video.y+delta[1])
        else if (video) videoPosition(video.x,video.y,video.w+delta[0]+delta[1])
      } else if (kind==='main' && ['Home','Escape'].includes(event.key)) {
        event.preventDefault(); mainPosition(0,0)
      }
    })
  }
  bind(header,'main',()=>main.hasAttribute('data-movable'))
  bind(chrome,'video',()=>!!video)
  bind(resize,'resize',()=>!!video)
  header.addEventListener('dblclick',event=>{
    if (!event.target.closest(control)) {measure();mainPosition(0,0)}
  })
  window.addEventListener('resize',measure)
  viewport?.addEventListener('resize',measure)
  viewport?.addEventListener('scroll',measure)
  const observer=new ResizeObserver(measure)
  observer.observe(main)
  observer.observe(media)
  const layout=new MutationObserver(measure)
  layout.observe(main.querySelector('#video'),{attributes:true,attributeFilter:['aria-pressed']})
  layout.observe(main.querySelector('#embed'),{attributes:true,attributeFilter:['hidden']})
  layout.observe(document.documentElement,{attributes:true,attributeFilter:['data-skin']})
  layout.observe(drawer,{attributes:true,attributeFilter:['open']})
  measure()
}
