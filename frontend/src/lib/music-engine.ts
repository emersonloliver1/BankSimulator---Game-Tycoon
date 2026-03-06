class MusicEngine {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private isPlaying = false
  private oscillators: OscillatorNode[] = []
  private intervalIds: ReturnType<typeof setInterval>[] = []
  private _volume = 0.3

  get volume() { return this._volume }
  get playing() { return this.isPlaying }

  private getContext(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.masterGain = this.ctx.createGain()
      this.masterGain.gain.value = this._volume
      this.masterGain.connect(this.ctx.destination)
    }
    return this.ctx
  }

  setVolume(v: number) {
    this._volume = Math.max(0, Math.min(1, v))
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this._volume, this.ctx!.currentTime, 0.1)
    }
  }

  // Chord progressions in C major - corporate/chill vibe
  private chords = [
    [261.63, 329.63, 392.00], // C major
    [293.66, 369.99, 440.00], // D minor
    [246.94, 311.13, 369.99], // B dim -> use Am
    [220.00, 277.18, 329.63], // A minor
    [196.00, 246.94, 293.66], // G major
    [174.61, 220.00, 261.63], // F major
    [196.00, 246.94, 293.66], // G major
    [261.63, 329.63, 392.00], // C major
  ]

  private playPad(frequencies: number[], duration: number, startTime: number) {
    const ctx = this.getContext()
    if (!this.masterGain) return

    frequencies.forEach((freq) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      const filter = ctx.createBiquadFilter()

      osc.type = "sine"
      osc.frequency.value = freq / 2 // One octave lower for pad

      filter.type = "lowpass"
      filter.frequency.value = 800
      filter.Q.value = 1

      // Soft envelope
      gain.gain.value = 0
      gain.gain.setTargetAtTime(0.08, startTime, 0.8)
      gain.gain.setTargetAtTime(0, startTime + duration - 1.5, 0.8)

      osc.connect(filter)
      filter.connect(gain)
      gain.connect(this.masterGain!)

      osc.start(startTime)
      osc.stop(startTime + duration)
      this.oscillators.push(osc)
    })
  }

  private playArpeggio(frequencies: number[], duration: number, startTime: number) {
    const ctx = this.getContext()
    if (!this.masterGain) return

    const noteLength = duration / 8
    const notes = [...frequencies, frequencies[0] * 2, ...frequencies.reverse(), frequencies[0]]

    notes.forEach((freq, i) => {
      const time = startTime + i * noteLength
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      const filter = ctx.createBiquadFilter()

      osc.type = "triangle"
      osc.frequency.value = freq

      filter.type = "lowpass"
      filter.frequency.value = 1200

      gain.gain.value = 0
      gain.gain.setTargetAtTime(0.04, time, 0.05)
      gain.gain.setTargetAtTime(0, time + noteLength * 0.7, 0.1)

      osc.connect(filter)
      filter.connect(gain)
      gain.connect(this.masterGain!)

      osc.start(time)
      osc.stop(time + noteLength)
      this.oscillators.push(osc)
    })
  }

  private scheduleLoop() {
    const ctx = this.getContext()
    const chordDuration = 3.5 // seconds per chord
    let currentTime = ctx.currentTime + 0.1

    this.chords.forEach((chord) => {
      this.playPad(chord, chordDuration, currentTime)
      this.playArpeggio(chord, chordDuration, currentTime)
      currentTime += chordDuration
    })

    return chordDuration * this.chords.length
  }

  start() {
    if (this.isPlaying) return
    this.isPlaying = true

    const loopDuration = this.scheduleLoop()

    // Schedule next loop before current one ends
    const id = setInterval(() => {
      if (this.isPlaying) {
        this.scheduleLoop()
      }
    }, (loopDuration - 1) * 1000)

    this.intervalIds.push(id)
  }

  stop() {
    this.isPlaying = false
    this.intervalIds.forEach(clearInterval)
    this.intervalIds = []

    // Fade out
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.5)
    }

    // Cleanup oscillators after fade
    setTimeout(() => {
      this.oscillators.forEach((osc) => {
        try { osc.stop() } catch {}
      })
      this.oscillators = []
      if (this.masterGain) {
        this.masterGain.gain.value = this._volume
      }
    }, 2000)
  }

  toggle() {
    if (this.isPlaying) {
      this.stop()
    } else {
      this.start()
    }
  }
}

// Singleton
export const musicEngine = typeof window !== 'undefined' ? new MusicEngine() : null
