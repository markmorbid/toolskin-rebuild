"""Exercise actual WebM decoding via a local SDK double. Requires ffmpeg and Chromium."""
from base64 import b64encode
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from runpy import run_path
from subprocess import check_output
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
ui = run_path(str(root / 'ui.test.py'))
clip = check_output(['ffmpeg','-loglevel','error','-f','lavfi','-i','testsrc2=size=200x200:rate=8',
                     '-f','lavfi','-i','sine=frequency=440:sample_rate=48000','-t','12',
                     '-c:v','libvpx','-threads','1','-c:a','libopus','-f','webm','-'])
bridge = """if (self === top) {
  window.YT = {Player: class {
    constructor(mount, {events,videoId}) {
      this.id = videoId
      const frame = this.frame = document.createElement('iframe')
      mount.replaceWith(frame)
      const v = this.video = frame.contentDocument.createElement('video')
      frame.contentDocument.body.append(v)
      v.src = 'data:video/webm;base64,CLIP'
      v.onloadedmetadata = () => events.onReady()
      v.onplaying = () => events.onStateChange({data:1})
      v.onpause = () => events.onStateChange({data:2})
    }
    getVideoData(){return {video_id:this.id}}
    setVolume(x){this.video.volume = x / 100}
    unMute(){this.video.muted = false}
    getDuration(){return this.video.duration}
    getCurrentTime(){return this.video.currentTime}
    playVideo(){this.video.play()}
    pauseVideo(){this.video.pause()}
    seekTo(t){this.video.currentTime = t}
    destroy(){this.frame.remove()}
  }}
}""".replace('CLIP',b64encode(clip).decode())

def exercise(browser,url,width):
    page = browser.new_page(viewport={'width':width,'height':844},has_touch=True)
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
    page.add_init_script(bridge)
    page.goto(url+'?examples=1')
    page.locator('#skin').select_option('arctic')
    page.locator('#play').tap()
    page.wait_for_function("document.querySelector('#elapsed').textContent==='00:01'",timeout=9000)
    page.evaluate("window.clip=document.querySelector('iframe').contentDocument.querySelector('video')")
    page.locator('#video').tap()
    page.wait_for_function('clip.currentTime > 2 && clip.webkitAudioDecodedByteCount > 0 && clip.webkitDecodedFrameCount > 8',timeout=5000)
    assert page.evaluate("clip.isConnected && !clip.paused && !clip.muted && clip.volume>0")
    page.locator('#settings').tap()
    page.locator('#globalControls summary').tap()
    page.locator('#coverView').press('Space')
    page.wait_for_selector('html[data-floating]')
    assert page.locator('.media').is_hidden()
    page.evaluate("window.startTime=clip.currentTime")
    page.wait_for_function("clip.currentTime>startTime+.45 && clip.isConnected && !clip.paused",timeout=4000)
    page.keyboard.press('Escape')
    page.locator('.media').wait_for()
    assert page.evaluate("clip.isConnected && !clip.paused")
    print('PASS WebM clock during modal and PiP restoration',width,flush=True)
    page.locator('#video').tap()
    assert not page.locator('#embed iframe').is_visible()
    page.wait_for_function('clip.currentTime > 3 && !clip.paused && clip.isConnected',timeout=5000)
    page.locator('#play').tap()
    page.reload()
    page.locator('#play').tap()
    page.wait_for_function("document.querySelector('#state').textContent==='Reproduciendo'",timeout=5000)
    assert page.evaluate("document.querySelector('iframe').contentDocument.querySelector('video').currentTime>=2")
    print('PASS WebM decode, show, hide, pause, reload and resume',width)
    page.close()

if __name__ == '__main__':
    server = ThreadingHTTPServer(('127.0.0.1',0),partial(ui['Handler'],directory=str(root)))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(args=['--autoplay-policy=user-gesture-required'])
            for w in (390,1440):
                exercise(browser,f'http://127.0.0.1:{server.server_port}/',w)
            browser.close()
    finally:
        server.shutdown()
