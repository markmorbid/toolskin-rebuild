// Silent Showcase fixture. No network, media stream or YouTube SDK.
export class Player {
  constructor(mount, {videoId, events}) {
    this.events = events
    this.id = videoId
    this.frame = document.createElement('iframe')
    this.frame.title = 'Laboratorio Toolskin · Simulación sin audio'
    this.frame.srcdoc = '<body style="margin:0"><img alt="Simulación sin audio" src="assets/images/sunset.webp" style="width:100%;height:100%;object-fit:cover"></body>'
    mount.replaceWith(this.frame)
    this.seekTo(0)
    queueMicrotask(() => events.onReady())
  }
  getVideoData() { return {video_id: this.id} }
  getDuration() { return 240 }
  getCurrentTime() {
    return this.started == null ? this.position : (performance.now() - this.started) / 1000
  }
  seekTo(seconds) {
    this.position = Math.min(seconds, this.getDuration())
    if (this.started != null) this.playVideo()
  }
  playVideo() {
    clearTimeout(this.end)
    this.started = performance.now() - this.position * 1000
    this.end = setTimeout(() => this.events.onStateChange({data: 0}), (this.getDuration() - this.position) * 1000)
    this.events.onStateChange({data: 1})
  }
  pauseVideo() {
    this.position = this.getCurrentTime()
    this.started = null
    clearTimeout(this.end)
    this.events.onStateChange({data: 2})
  }
  loadVideoById(id) {
    this.id = id
    this.position = 0
    this.playVideo()
  }
  stopVideo() { clearTimeout(this.end) }
  destroy() { this.stopVideo(); this.frame.remove() }
  setVolume() {}
  mute() {}
  unMute() {}
}
