const groups = {
  intro: [2],
  menu: [3, 2],
  day: [4, 16],
  inspect: [5, 16],
  night: [7, 11, 21, 26],
  kill: [6],
  pale: [5, 24],
  agents: [9],
  cult: [19],
  guard: [20],
  end0: [8],
  end1: [10],
  end2: [12],
  end3: [27],
  end4: [23],
  killer: [28],
  death: [30, 31],
  credits: [32],
}
export class AudioEngine {
  constructor() {
    this.files = {}
    this.videos = new Map()
    this.volume = 0.5
    this.muted = false
    this.scene = 'menu'
    this.day = 1
    this.paranoia = 0
    this.ready = null
  }
  initManifest() {
    return (this.ready ??= this.loadManifest())
  }
  async loadManifest() {
    for (const url of ['./trilha_manifest.json', './trilha/manifest.json']) {
      if (this.manual) return false
      try {
        const response = await fetch(url, { cache: 'no-store' })
        if (!response.ok) continue
        const titles = await response.json()
        if (!Array.isArray(titles) || this.manual) continue
        const files = {}
        for (const item of titles) {
          if (typeof item !== 'string') continue
          const name = item.replace(/^(?:\.\/)?trilha\//, '')
          if (/[\/\\\x00-\x1f]/.test(name) || !/\.mp3$/i.test(name)) continue
          const id = Number(name.match(/^(\d{2})(?!\d)/)?.[1])
          if (id >= 2 && id <= 34) {
            files[id] = { name, src: './trilha/' + encodeURIComponent(name) }
          }
        }
        if (!Object.keys(files).length) continue
        this.files = files
        this.sync()
        return true
      } catch {
        // Tente o segundo manifesto ou mantenha o som sintetizado.
      }
    }
    return false
  }
  async unlock() {
    // Crie e retome o contexto no próprio gesto, sem aguardar a rede.
    this.initManifest()
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    if (!this.ctx) {
      const c = (this.ctx = new AudioCtx())
      this.master = c.createGain()
      this.master.connect(c.destination)
      this.filter = c.createBiquadFilter()
      this.filter.type = 'lowpass'
      this.filter.connect(this.master)
      this.setVolume(this.volume)
      this.setDoorClosed(this.closed)
      this.bed = c.createGain()
      this.bed.connect(this.filter)
      this.drones = [43, 43.53, 64.65, 86.4].map((f) => {
        const o = c.createOscillator(),
          g = c.createGain()
        o.frequency.value = f
        g.gain.value = 0.065
        o.connect(g).connect(this.bed)
        o.start()
        return o
      })
      this.timer = setInterval(() => {
        if (
          !document.hidden &&
          ['night', 'guard', 'pale', 'cult', 'agents'].includes(this.scene)
        )
          this.playSfx('pulse')
      }, 1450)
      this.setParanoia(this.paranoia)
      this.sync()
    }
    await this.resume()
    return this.ready
  }
  setScene(key, day = 1) {
    if (this.scene === key && this.day === day) return
    this.scene = key
    this.day = day
    this.sync()
  }
  setDoorClosed(closed) {
    this.closed = closed
    this.filter?.frequency.setTargetAtTime(
      closed ? 680 : 18000,
      this.ctx.currentTime,
      0.08
    )
  }
  setParanoia(level) {
    this.paranoia = Math.max(0, Math.min(1, Number(level) || 0))
    this.drones?.forEach((o, i) =>
      o.detune.setTargetAtTime(
        this.paranoia * (i % 2 ? -23 : 19),
        this.ctx.currentTime,
        0.25
      )
    )
    if (this.song) this.song.playbackRate = 2 ** ((-this.paranoia * 24) / 1200)
  }
  playSfx(name) {
    const c = this.ctx
    if (!c) return
    if (name === 'shot') {
      const bass = c.createOscillator(),
        gain = c.createGain(),
        t = c.currentTime
      bass.frequency.setValueAtTime(165, t)
      bass.frequency.exponentialRampToValueAtTime(29, t + 0.28)
      gain.gain.setValueAtTime(0.66, t)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.48)
      bass.connect(gain).connect(this.master)
      bass.start(t)
      bass.stop(t + 0.49)
    }
    const [freq, duration, vol, times] = {
      beep: [1020, 0.032, 0.036, [0]],
      shot: [0, 0.38, 0.72, [0, 0.105]],
      knock: [158, 0.19, 0.85, [0, 0.21, 0.6]],
      static: [0, 0.72, 0.16, [0]],
      flash: [0, 0.21, 0.34, [0]],
      pulse: [73, 0.22, 0.45, [0, 0.22]],
      snap: [330, 0.055, 0.32, [0, 0.065]],
      click: [790, 0.045, 0.18, [0]],
    }[name] || [250, 0.09, 0.27, [0]]
    for (const offset of times) {
      const t = c.currentTime + offset,
        amp = c.createGain()
      let source
      if (freq) {
        source = c.createOscillator()
        source.frequency.setValueAtTime(freq, t)
        source.frequency.exponentialRampToValueAtTime(freq * 0.34, t + duration)
      } else {
        source = c.createBufferSource()
        source.buffer = c.createBuffer(
          1,
          Math.ceil(duration * c.sampleRate),
          c.sampleRate
        )
        const data = source.buffer.getChannelData(0)
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      }
      amp.gain.setValueAtTime(0.001, t)
      amp.gain.linearRampToValueAtTime(vol, t + 0.004)
      amp.gain.exponentialRampToValueAtTime(0.0001, t + duration)
      source.connect(amp).connect(this.master)
      source.start(t)
      source.stop(t + duration)
    }
  }
  loadLocalFolder(list) {
    if (!list?.length) return this.mapping()
    this.manual = true
    this.files = {}
    for (const f of list) {
      const id = Number(f.name.match(/^(\d{2})(?!\d)/)?.[1])
      if (
        id >= 2 &&
        id <= 34 &&
        (/\.(mp3|ogg|wav|flac|aac|m4a|opus)$/i.test(f.name) ||
          f.type?.startsWith('audio/'))
      )
        this.files[id] = f
    }
    this.sync()
    return this.mapping()
  }
  mapping() {
    return Object.fromEntries(
      Object.entries(groups).map(([k, ids]) => [
        k,
        ids.map((n) => this.files[n]?.name).filter(Boolean),
      ])
    )
  }
  setYoutubeTrack(key, input) {
    const value = input.trim()
    if (!value) this.videos.delete(key)
    else {
      const id = value.match(
        /^(?:https?:\/\/(?:(?:www\.|m\.)?youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/)|youtu\.be\/))?([\w-]{11})(?:[?&#].*)?$/
      )?.[1]
      if (!id) return false
      this.videos.set(key, id)
    }
    this.sync()
    return true
  }
  command(func, ...args) {
    this.frame?.contentWindow?.postMessage(
      JSON.stringify({ event: 'command', func, args }),
      'https://www.youtube-nocookie.com'
    )
  }
  resolveTrack() {
    const ids = groups[this.scene] || []
    const nightIndex = Math.min(3, Math.max(0, Math.floor((this.day - 1) / 2)))
    const order = this.scene === 'night' ? [ids[nightIndex], ...ids] : ids
    return order.map((id) => this.files[id]).find(Boolean)
  }
  sync() {
    const video = this.videos.get(this.scene),
      host = document.getElementById('video')
    if (this.frame?.dataset.id !== video) {
      this.frame?.remove()
      this.frame = null
      if (video && host) {
        const f = (this.frame = document.createElement('iframe'))
        f.dataset.id = video
        f.title = 'Trilha externa'
        f.width = '100%'
        f.height = '220'
        f.allow = 'autoplay; encrypted-media'
        f.src =
          'https://www.youtube-nocookie.com/embed/' +
          video +
          '?enablejsapi=1&autoplay=1&loop=1&playlist=' +
          video +
          '&mute=' +
          (this.muted ? 1 : 0)
        f.onload = () => this.setVolume(this.volume)
        host.replaceChildren(f)
      }
    }
    if (!this.ctx) return
    const file = video ? null : this.resolveTrack()
    this.bed.gain.setTargetAtTime(
      video ? 0 : this.song && this.file === file && !this.song.paused ? 0 : 1,
      this.ctx.currentTime,
      0.08
    )
    if (file === this.file) return
    if (this.song) {
      this.song.onerror = this.song.onplaying = this.song.onwaiting = this.song.onended = null
      this.song.pause()
      this.song.removeAttribute?.('src')
      this.song.load?.()
    }
    this.node?.disconnect()
    if (this.url) URL.revokeObjectURL(this.url)
    this.url = null
    this.song = null
    this.file = file
    if (file) {
      if (!file.src) this.url = URL.createObjectURL(file)
      const song = (this.song = new Audio())
      song.preload = 'auto'
      song.crossOrigin = 'anonymous'
      song.src = file.src || this.url
      song.onerror = () => {
        if (this.song !== song) return
        for (const [id, source] of Object.entries(this.files)) {
          if (source === file) delete this.files[id]
        }
        this.sync()
      }
      song.onplaying = () =>
        this.bed.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12)
      song.onwaiting = () =>
        this.bed.gain.setTargetAtTime(1, this.ctx.currentTime, 0.2)
      song.loop = !this.scene.startsWith('end')
      song.onended = () =>
        this.bed.gain.setTargetAtTime(1, this.ctx.currentTime, 0.2)
      this.song.preservesPitch = false
      this.node = this.ctx.createMediaElementSource(this.song)
      this.node.connect(this.filter)
      this.setParanoia(this.paranoia)
      if (!document.hidden) this.song.play().catch(() => {})
    }
  }
  setVolume(v) {
    this.volume = Math.min(1, Math.max(0, Number(v)))
    this.master?.gain.setTargetAtTime(
      this.muted ? 0 : this.volume,
      this.ctx.currentTime,
      0.02
    )
    this.command('setVolume', Math.round(this.volume * 100))
    this.command(this.muted ? 'mute' : 'unMute')
  }
  toggleMute() {
    this.muted = !this.muted
    this.setVolume(this.volume)
    return this.muted
  }
  pause() {
    this.song?.pause()
    this.command('pauseVideo')
    return this.ctx?.suspend()
  }
  resume() {
    if (this.song?.paused && !this.song.ended) this.song.play().catch(() => {})
    this.command('playVideo')
    return this.ctx?.resume()
  }
}
