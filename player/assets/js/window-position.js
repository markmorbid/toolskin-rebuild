// Window geometry is measured on layout changes, not on every pointermove.
// Each gesture commits at most one frame at a time and never changes the iframe DOM.
export function movableDeck(main) {
  const header = main.querySelector(':scope > header')
  const media = main.querySelector('.media')
  const chrome = media.querySelector('.video-chrome')
  const resize = media.querySelector('#video-resize')
  const grip = media.querySelector('#video-grip')
  const coarse = matchMedia('(pointer: coarse)')
  const drawer = document.querySelector('#drawer')
  const control = 'button, select, input, label, a, textarea, [contenteditable], [role=button]'
  const viewport = window.visualViewport
  const inset = 4
  let x = 0, y = 0, dock, video, bounds, drag, frame = 0, pending, suppressClickUntil = 0, videoMinH = 160
  const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), Math.max(lo, hi))
  const rect = (r) => ({x:r.left,y:r.top,w:r.width,h:r.height})
  const getBounds = () => ({
    x: viewport?.offsetLeft ?? 0, y: viewport?.offsetTop ?? 0,
    w: viewport?.width ?? document.documentElement.clientWidth,
    h: viewport?.height ?? document.documentElement.clientHeight
  })
  // Two independent windows: overlap is intentional. Bound each one
  // only to the visual viewport; never constrain it against the other.
  function place(r, margin = inset, verticalMargin = margin) {
    return {...r,
      x:clamp(r.x,bounds.x+margin,bounds.x+bounds.w-margin-r.w),
      y:clamp(r.y,bounds.y+verticalMargin,bounds.y+bounds.h-verticalMargin-r.h)}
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
    // Preserve the video viewport before reserving cosmetic edge margins.
    const margin = coarse.matches ? 12 : inset
    const maxW=Math.max(1,bounds.w-2*margin)
    const verticalMargin=Math.max(0,Math.min(margin, (bounds.h-videoMinH)/2))
    const maxH=Math.max(1,bounds.h-2*verticalMargin)
    const minW=Math.min(202,maxW), minH=Math.min(videoMinH,maxH)
    const p=place({x:nx,y:ny,w:clamp(width,minW,maxW),h:clamp(height,minH,maxH)}, margin, verticalMargin)
    video=p
    for (const [key,value] of Object.entries({
      left:p.x+'px',top:p.y+'px',right:'auto',bottom:'auto',
      width:p.w+'px',height:p.h+'px',minWidth:minW+'px',minHeight:minH+'px',
      maxWidth:maxW+'px',maxHeight:maxH+'px'
    })) setStyle(media,key,value)
  }
  function changeVideoSize() {
    if (!video) return
    const maxW=Math.max(1,bounds.w-2*(coarse.matches ? 12 : inset))
    const target=Math.min(460,maxW)
    const grow=video.w<target-12
    const width=grow?target:Math.min(302,Math.round(maxW*.78))
    videoPosition(video.x,video.y,width,video.h*width/video.w)
  }
  function measure() {
    bounds=getBounds()
    // A manual top-layer popover escapes any overflow/containing block
    // without moving the iframe node. Older browsers retain fixed CSS.
    const show=document.documentElement.hasAttribute('data-floating')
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
      videoMinH=Math.ceil(202 + chrome.getBoundingClientRect().height + grip.getBoundingClientRect().height +
        parseFloat(getComputedStyle(main.querySelector('#screen')).marginBottom))
    }
    const locked=drawer.hasAttribute('data-locked')
    const fits=!locked && dock.w<=bounds.w-2*inset && dock.h<=bounds.h-2*inset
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
    if (locked) {
      for (const key of ['height','maxHeight','top','left','right','width']) setStyle(drawer,key,'')
      drawer.style.removeProperty('--ts-modal-visible-w')
    } else if (drawer.open) {
      const visibleWidth=Math.floor(bounds.w)+"px"
      if (drawer.style.getPropertyValue("--ts-modal-visible-w")!==visibleWidth) drawer.style.setProperty("--ts-modal-visible-w",visibleWidth)
      setStyle(drawer,'height',Math.floor(bounds.h)+'px')
      setStyle(drawer,'maxHeight',Math.floor(bounds.h)+'px')
      setStyle(drawer,'top',bounds.y+'px')
      setStyle(drawer,'left','auto')
      setStyle(drawer,'right',Math.max(0,document.documentElement.clientWidth-bounds.x-bounds.w)+'px')
      setStyle(drawer,'width','')
    }
  }
  function apply() {
    frame=0
    if (!drag || !pending || !drag.moved) return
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
      drag={kind,id:event.pointerId,sx:event.clientX,sy:event.clientY,x:p.x,y:p.y,w:p.w,h:p.h,moved:false,slop:event.pointerType==='touch'?8:4}
      if (kind==='main') main.dataset.dragging=''
      else media.dataset.moving=''
      el.setPointerCapture(event.pointerId)
      event.preventDefault()
      event.stopPropagation()
    })
    el.addEventListener('pointermove',event=>{
      if (!drag || drag.id!==event.pointerId || drag.kind!==kind) return
      if (Math.hypot(event.clientX-drag.sx,event.clientY-drag.sy)>drag.slop) drag.moved=true
      if (!drag.moved) return
      pending={clientX:event.clientX,clientY:event.clientY}
      if (!frame) frame=requestAnimationFrame(apply)
    })
    const stop=event=>{
      if (!drag || drag.id!==event.pointerId || drag.kind!==kind) return
      const ended = event.type==='pointerup'
      if (ended && Math.hypot(event.clientX-drag.sx,event.clientY-drag.sy)>drag.slop) {
        drag.moved=true
        pending={clientX:event.clientX,clientY:event.clientY}
      }
      if (frame) cancelAnimationFrame(frame)
      apply()
      pending=undefined
      if (drag.moved || !ended || kind==='resize') suppressClickUntil=performance.now()+500
      if (kind==='resize' && ended && !drag.moved) changeVideoSize()
      if (event.cancelable) event.preventDefault()
      event.stopPropagation()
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
  bind(grip,'resize',()=>!!video && coarse.matches)
  for (const el of [resize,grip]) el.addEventListener('click',()=>{measure();changeVideoSize()})
  // A captured drag can end above a transport button after geometry changes.
  // Consume only the associated synthesized click, never the next real tap
  // or keyboard activation. A new pointerdown explicitly clears protection.
  document.addEventListener('pointerdown',event=>{
    if (drag && event.pointerId!==drag.id) {
      event.preventDefault()
      event.stopImmediatePropagation()
    } else suppressClickUntil=0
  },true)
  document.addEventListener('click',event=>{
    if (event.detail>0 && performance.now()<suppressClickUntil) {
      suppressClickUntil=0
      event.preventDefault()
      event.stopImmediatePropagation()
    }
  },true)
  header.addEventListener('dblclick',event=>{
    if (!event.target.closest(control)) {measure();mainPosition(0,0)}
  })
  window.addEventListener('resize',measure)
  viewport?.addEventListener('resize',measure)
  viewport?.addEventListener('scroll',measure)
  coarse.addEventListener?.('change',measure)
  const observer=new ResizeObserver(measure)
  observer.observe(main)
  observer.observe(media)
  const layout=new MutationObserver(measure)
  layout.observe(main.querySelector('#video'),{attributes:true,attributeFilter:['aria-pressed']})
  layout.observe(main.querySelector('#embed'),{attributes:true,attributeFilter:['hidden']})
  layout.observe(document.documentElement,{attributes:true,attributeFilter:['data-skin','data-cover','data-floating']})
  layout.observe(drawer,{attributes:true,attributeFilter:['open','data-locked']})
  measure()
}
