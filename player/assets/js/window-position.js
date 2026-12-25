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
  let x = 0, y = 0, dock, video, bounds, drag, frame = 0, pending, suppressResizeClick = false
  const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), Math.max(lo, hi))
  const rect = (r) => ({x:r.left,y:r.top,w:r.width,h:r.height})
  const getBounds = () => ({
    x: viewport?.offsetLeft ?? 0, y: viewport?.offsetTop ?? 0,
    w: viewport?.width ?? document.documentElement.clientWidth,
    h: viewport?.height ?? document.documentElement.clientHeight
  })
  // Two independent windows: overlap is intentional. Bound each one
  // only to the visual viewport; never constrain it against the other.
  function place(r) {
    return {...r,
      x:clamp(r.x,bounds.x+inset,bounds.x+bounds.w-inset-r.w),
      y:clamp(r.y,bounds.y+inset,bounds.y+bounds.h-inset-r.h)}
  }
  function setStyle(el, prop, value) {
    if (el.style[prop] !== value) el.style[prop] = value
  }
  function mainPosition(nx,ny) {
    if (!main.hasAttribute('data-movable')) nx=ny=0
    else {
      const p=place({...dock,x:dock.x+nx,y:dock.y+ny})
      nx=p.x-dock.x; ny=p.y-dock.y
    }
    if (nx===x && ny===y) return
    x=nx; y=ny
    setStyle(main,'left',x+'px')
    setStyle(main,'top',y+'px')
  }
  function videoPosition(nx,ny,width=video?.w,height=video?.h) {
    if (!video) return
    const maxW=Math.max(1,bounds.w-2*inset), maxH=Math.max(1,bounds.h-2*inset)
    const minW=Math.min(202,maxW), minH=Math.min(160,maxH)
    const p=place({x:nx,y:ny,w:clamp(width,minW,maxW),h:clamp(height,minH,maxH)})
    video=p
    for (const [key,value] of Object.entries({
      left:p.x+'px',top:p.y+'px',right:'auto',bottom:'auto',
      width:p.w+'px',height:p.h+'px',minWidth:minW+'px',minHeight:minH+'px',
      maxWidth:maxW+'px',maxHeight:maxH+'px'
    })) setStyle(media,key,value)
  }
  function changeVideoSize() {
    if (!video) return
    const maxW=Math.max(1,bounds.w-2*inset)
    const target=Math.min(460,maxW)
    const grow=video.w<target-12
    const width=grow?target:Math.min(302,maxW)
    videoPosition(video.x,video.y,width,video.h*width/video.w)
  }
  function measure() {
    bounds=getBounds()
    // A manual top-layer popover escapes any overflow/containing block
    // without moving the iframe node. Older browsers retain fixed CSS.
    const show=document.documentElement.dataset.skin==='pulse' &&
      main.querySelector('#video').getAttribute('aria-pressed')==='true' &&
      !main.querySelector('#embed').hidden
    if (typeof media.showPopover==='function') {
      if (show && !media.hasAttribute('popover')) {
        media.setAttribute('popover','manual')
        media.showPopover()
      } else if (!show && media.hasAttribute('popover')) {
        if (media.matches(':popover-open')) media.hidePopover()
        media.removeAttribute('popover')
      }
    }
    const m=rect(main.getBoundingClientRect())
    dock={...m,x:m.x-x,y:m.y-y}
    const fixed=getComputedStyle(media).position==='fixed' && media.offsetWidth>0
    if (!fixed) {
      video=undefined
      for (const key of ['left','top','right','bottom','width','height','minWidth','minHeight','maxWidth','maxHeight']) setStyle(media,key,'')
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
    if (video) videoPosition(video.x,video.y)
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
    else videoPosition(drag.x,drag.y,drag.w+dx,drag.h+dy)
  }
  function bind(el,kind,enabled) {
    el.addEventListener('pointerdown',event=>{
      if (drag || !enabled() || event.button!==0 || !event.isPrimary || (kind!=='resize' && event.target.closest(control))) return
      measure()
      const p=kind==='main'?{x,y}:video
      if (!p) return
      drag={kind,id:event.pointerId,sx:event.clientX,sy:event.clientY,x:p.x,y:p.y,w:p.w,h:p.h,moved:false}
      if (kind==='main') main.dataset.dragging=''
      else media.dataset.moving=''
      el.setPointerCapture(event.pointerId)
      event.preventDefault()
      event.stopPropagation()
    })
    el.addEventListener('pointermove',event=>{
      if (!drag || drag.id!==event.pointerId || drag.kind!==kind) return
      if (Math.hypot(event.clientX-drag.sx,event.clientY-drag.sy)>4) drag.moved=true
      pending={clientX:event.clientX,clientY:event.clientY}
      if (!frame) frame=requestAnimationFrame(apply)
    })
    const stop=event=>{
      if (!drag || drag.id!==event.pointerId || drag.kind!==kind) return
      if (frame) cancelAnimationFrame(frame)
      apply()
      if (kind==='resize' && event.type==='pointerup') {
        suppressResizeClick=true
        if (!drag.moved) changeVideoSize()
        setTimeout(()=>{suppressResizeClick=false},350)
      }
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
        else if (video) videoPosition(video.x,video.y,video.w+delta[0],video.h+delta[1])
      } else if (kind==='main' && ['Home','Escape'].includes(event.key)) {
        event.preventDefault(); mainPosition(0,0)
      }
    })
  }
  bind(header,'main',()=>main.hasAttribute('data-movable'))
  bind(chrome,'video',()=>!!video)
  bind(resize,'resize',()=>!!video)
  resize.addEventListener('click',()=>{if (!suppressResizeClick) {measure();changeVideoSize()}})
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
