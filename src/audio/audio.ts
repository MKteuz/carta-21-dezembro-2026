/**
 * Background music is the recording in public/assets/audio/musica.mp3,
 * streamed through an <audio> element into the WebAudio graph so the same
 * volume and mute controls apply. Everything else (room tone, page turns,
 * the cover, small object sounds) is synthesized at runtime.
 */
const MUSIC_URL = './assets/audio/musica.mp3'
const MUSIC_LEVEL = 0.6

class AudioEngine {
  ctx: AudioContext | null = null
  master!: GainNode
  musicBus!: GainNode
  sfxBus!: GainNode
  reverb!: ConvolverNode
  reverbSend!: GainNode
  scratchGain!: GainNode
  scratchFilter!: BiquadFilterNode
  noiseBuf!: AudioBuffer
  started = false
  muted = false
  volume = 0.7
  private scratchLevel = 0
  private musicEl: HTMLAudioElement | null = null
  private musicGain: GainNode | null = null

  start() {
    if (this.started) {
      this.ctx?.resume()
      if (!this.muted) this.playMusic()
      return
    }
    const AC = window.AudioContext || (window as any).webkitAudioContext
    if (!AC) return
    const ctx = new AC()
    this.ctx = ctx
    this.started = true
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -18
    comp.ratio.value = 3
    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(comp).connect(ctx.destination)
    this.musicBus = ctx.createGain()
    this.musicBus.gain.value = 0.5
    this.sfxBus = ctx.createGain()
    this.sfxBus.gain.value = 0.9
    this.musicBus.connect(this.master)
    this.sfxBus.connect(this.master)
    this.reverb = ctx.createConvolver()
    this.reverb.buffer = this.impulse(3.2, 2.6)
    this.reverbSend = ctx.createGain()
    this.reverbSend.gain.value = 0.55
    this.reverbSend.connect(this.reverb).connect(this.master)

    // noise
    const len = ctx.sampleRate * 2
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = this.noiseBuf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1

    this.roomTone()
    this.scratchChain()
    this.applyVolume(1.6)
    this.music()
  }

  /* ---------------------------------------------------------- music */

  private music() {
    const ctx = this.ctx!
    const el = new Audio()
    el.src = MUSIC_URL
    el.loop = true
    el.preload = 'auto'
    el.setAttribute('playsinline', '')
    this.musicEl = el
    try {
      const src = ctx.createMediaElementSource(el)
      this.musicGain = ctx.createGain()
      this.musicGain.gain.value = 0
      src.connect(this.musicGain).connect(this.musicBus)
      // a slow swell, so the song arrives instead of starting abruptly
      this.musicGain.gain.setTargetAtTime(MUSIC_LEVEL, ctx.currentTime + 0.3, 1.2)
    } catch {
      // no WebAudio routing: the element plays on its own, at a fixed level
      el.volume = MUSIC_LEVEL * this.volume
    }
    // must be called inside the first tap/click (iOS and Android require it)
    this.playMusic()
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) el.pause()
      else if (!this.muted) this.playMusic()
    })
  }

  private playMusic() {
    const el = this.musicEl
    if (!el || !el.paused) return
    el.play().catch(() => {
      // autoplay was refused: try again on the next interaction
      const evs = ['pointerup', 'touchend', 'keydown']
      const retry = () => {
        evs.forEach((t) => window.removeEventListener(t, retry, true))
        this.ctx?.resume()
        if (!this.muted) this.playMusic()
      }
      evs.forEach((t) => window.addEventListener(t, retry, true))
    })
  }

  impulse(dur: number, decay: number) {
    const ctx = this.ctx!
    const len = Math.floor(ctx.sampleRate * dur)
    const b = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const ch = b.getChannelData(c)
      for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay)
    }
    return b
  }

  setVolume(v: number) {
    this.volume = v
    this.applyVolume()
  }
  setMuted(m: boolean) {
    this.muted = m
    this.applyVolume()
    if (!this.musicEl) return
    if (m) {
      // pause after the fade, so the song resumes where it stopped
      window.setTimeout(() => this.muted && this.musicEl?.pause(), 450)
    } else this.playMusic()
  }
  private applyVolume(ramp = 0.4) {
    if (!this.ctx) return
    const g = this.muted ? 0 : this.volume * 0.9
    this.master.gain.cancelScheduledValues(this.ctx.currentTime)
    this.master.gain.setTargetAtTime(g, this.ctx.currentTime, ramp / 3)
    if (this.musicEl && !this.musicGain) this.musicEl.volume = this.muted ? 0 : MUSIC_LEVEL * this.volume
  }

  private roomTone() {
    const ctx = this.ctx!
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuf
    src.loop = true
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 260
    const g = ctx.createGain()
    g.gain.value = 0.05
    src.connect(lp).connect(g).connect(this.sfxBus)
    src.start()
  }

  private scratchChain() {
    const ctx = this.ctx!
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuf
    src.loop = true
    this.scratchFilter = ctx.createBiquadFilter()
    this.scratchFilter.type = 'bandpass'
    this.scratchFilter.frequency.value = 3200
    this.scratchFilter.Q.value = 0.9
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 1200
    this.scratchGain = ctx.createGain()
    this.scratchGain.gain.value = 0
    src.connect(this.scratchFilter).connect(hp).connect(this.scratchGain).connect(this.sfxBus)
    src.start()
  }

  /** 0..1 writing intensity (called every frame) */
  setScratch(level: number) {
    if (!this.ctx || !this.scratchGain) return
    this.scratchLevel += (level - this.scratchLevel) * 0.15
    const t = this.ctx.currentTime
    // flutter like letters being formed
    const flutter = 0.55 + 0.45 * Math.abs(Math.sin(t * 23) * Math.sin(t * 7.3))
    this.scratchGain.gain.setTargetAtTime(this.scratchLevel * 0.09 * flutter, t, 0.03)
    this.scratchFilter.frequency.setTargetAtTime(2600 + flutter * 1400, t, 0.05)
  }

  /* ---------------------------------------------------------- bells */

  private bell(freq: number, when: number, vel = 1, dur = 2.4) {
    const ctx = this.ctx!
    const out = ctx.createGain()
    out.gain.value = 0
    out.connect(this.musicBus)
    out.connect(this.reverbSend)
    const partials = [
      [1, 1],
      [2.01, 0.42],
      [3.02, 0.18],
      [4.17, 0.12],
      [5.43, 0.06],
    ]
    for (const [m, a] of partials) {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = freq * m * (1 + (Math.random() - 0.5) * 0.0015)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, when)
      g.gain.linearRampToValueAtTime(a * vel * 0.09, when + 0.004)
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur / m ** 0.5)
      o.connect(g).connect(out)
      o.start(when)
      o.stop(when + dur + 0.1)
    }
    out.gain.setValueAtTime(1, when)
  }

  /* ------------------------------------------------------------- sfx */

  private noiseHit(when: number, dur: number, f0: number, f1: number, gain: number, q = 1.2, type: BiquadFilterType = 'bandpass') {
    const ctx = this.ctx!
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuf
    src.playbackRate.value = 0.8 + Math.random() * 0.4
    const f = ctx.createBiquadFilter()
    f.type = type
    f.Q.value = q
    f.frequency.setValueAtTime(f0, when)
    f.frequency.exponentialRampToValueAtTime(f1, when + dur)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, when)
    g.gain.linearRampToValueAtTime(gain, when + dur * 0.25)
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur)
    src.connect(f).connect(g)
    g.connect(this.sfxBus)
    g.connect(this.reverbSend)
    src.start(when, Math.random())
    src.stop(when + dur + 0.05)
  }

  private thump(when: number, freq: number, gain: number, dur = 0.25) {
    const ctx = this.ctx!
    const o = ctx.createOscillator()
    o.frequency.setValueAtTime(freq, when)
    o.frequency.exponentialRampToValueAtTime(freq * 0.5, when + dur)
    const g = ctx.createGain()
    g.gain.setValueAtTime(gain, when)
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur)
    o.connect(g).connect(this.sfxBus)
    o.start(when)
    o.stop(when + dur + 0.05)
  }

  pageTurn(dir: number) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.noiseHit(t, 0.55, dir > 0 ? 900 : 2600, dir > 0 ? 3000 : 900, 0.22, 0.7)
    this.noiseHit(t + 0.32, 0.25, 1800, 600, 0.12, 0.6)
  }

  coverOpen() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    // leather creak + elastic snap + soft landing
    this.noiseHit(t + 0.1, 0.18, 400, 300, 0.12, 8)
    this.noiseHit(t + 0.5, 0.9, 300, 1200, 0.12, 2)
    this.thump(t + 1.75, 120, 0.25, 0.3)
    this.noiseHit(t + 1.75, 0.3, 900, 300, 0.12, 0.8)
  }

  coverClose() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.noiseHit(t, 0.4, 1200, 300, 0.12, 0.8)
    this.thump(t + 0.05, 100, 0.3, 0.35)
  }

  chime() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    ;[81, 84, 88].forEach((n, i) => this.bell(440 * Math.pow(2, (n - 69) / 12), t + i * 0.12, 0.6, 3))
  }

  click() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.noiseHit(t, 0.05, 4000, 3000, 0.25, 3)
    this.noiseHit(t + 0.07, 0.05, 3500, 2500, 0.18, 3)
  }

  clink() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    for (const [f, a] of [[2350, 0.06], [3720, 0.04], [5100, 0.02]] as const) {
      const o = this.ctx.createOscillator()
      o.frequency.value = f
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(a, t)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9)
      o.connect(g)
      g.connect(this.sfxBus)
      g.connect(this.reverbSend)
      o.start(t)
      o.stop(t + 1)
    }
  }

  tick(n = 4) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    for (let i = 0; i < n; i++) this.noiseHit(t + i * 0.25, 0.03, 5000, 4000, i % 2 ? 0.12 : 0.18, 6)
  }

  rustle() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.noiseHit(t, 0.7, 2000, 5000, 0.06, 0.5, 'highpass')
  }
}

export const audio = new AudioEngine()
