// Original four-bar themes. A row contains the bass, chord voicing and eighth-note melody (0 = rest).
type Theme = { bpm: number; bars: [number, number[], number[]][]; kicks: number[] }
const themes: Record<string, Theme> = {
  '9': {
    bpm: 118,
    kicks: [0, 4, 8, 12],
    bars: [
      [38, [54, 57, 61, 64], [0, 73, 76, 0, 78, 76, 73, 0]],
      [40, [56, 59, 61, 64], [71, 0, 68, 71, 0, 73, 71, 0]],
      [37, [52, 56, 59, 64], [0, 73, 76, 0, 80, 76, 73, 71]],
      [42, [54, 57, 61, 64], [69, 0, 0, 68, 69, 73, 0, 0]],
    ],
  },
  '2': {
    bpm: 124,
    kicks: [0, 3, 7, 10, 14],
    bars: [
      [30, [54, 57, 61, 64], [66, 0, 0, 69, 0, 73, 0, 69]],
      [30, [54, 56, 61, 64], [66, 0, 0, 68, 0, 64, 0, 0]],
      [38, [54, 57, 61, 66], [66, 0, 0, 69, 0, 76, 73, 69]],
      [37, [53, 56, 59, 61], [68, 0, 0, 65, 0, 68, 0, 0]],
    ],
  },
  '6': {
    bpm: 94,
    kicks: [0, 7, 10],
    bars: [
      [39, [55, 58, 62, 65], [67, 0, 70, 0, 0, 67, 65, 63]],
      [43, [53, 58, 62, 67], [62, 0, 0, 65, 67, 0, 0, 0]],
      [44, [55, 60, 63, 67], [0, 67, 70, 72, 0, 70, 67, 0]],
      [34, [53, 56, 62, 67], [65, 0, 63, 62, 0, 65, 0, 0]],
    ],
  },
  '1': {
    bpm: 106,
    kicks: [0, 6, 8, 11],
    bars: [
      [35, [54, 57, 61, 62], [0, 66, 0, 69, 73, 0, 74, 0]],
      [43, [55, 59, 62, 66], [71, 0, 0, 69, 0, 66, 0, 0]],
      [38, [54, 57, 61, 64], [0, 66, 0, 69, 73, 0, 76, 0]],
      [45, [52, 57, 61, 66], [73, 0, 71, 0, 69, 0, 0, 0]],
    ],
  },
}

export function previewTrack(id: string, onEnd: () => void): { stop: () => void } {
  const { bpm, bars, kicks } = themes[id] ?? themes['9']
  const soft = id === '6',
    airy = id === '1',
    dark = id === '2'
  const ctx = new AudioContext()
  const master = ctx.createGain(),
    glue = ctx.createDynamicsCompressor()
  glue.threshold.value = -14
  glue.ratio.value = 6
  glue.release.value = 0.16
  glue.connect(master).connect(ctx.destination)
  const step = 15 / bpm
  const start = ctx.currentTime + 0.06,
    end = start + step * 128 + 0.4
  master.gain
    .setValueAtTime(0, start)
    .linearRampToValueAtTime(0.78, start + 0.13)
    .setValueAtTime(0.78, end - 0.85)
    .linearRampToValueAtTime(0, end)

  const pan = (position: number) => {
    const node = ctx.createStereoPanner()
    node.pan.value = position
    node.connect(glue)
    return node
  }
  const sides = [pan(-0.52), pan(0.52)]
  const lead = pan(-0.08)
  const delay = ctx.createDelay(),
    echo = ctx.createGain()
  delay.delayTime.value = step * 3
  echo.gain.value = airy ? 0.36 : 0.22
  lead.connect(delay).connect(echo).connect(sides[1])
  echo.connect(delay)

  // A few partials give the bass weight on phone speakers without a harsh sawtooth.
  const wave = (...harmonics: number[]) =>
    ctx.createPeriodicWave(new Float32Array(harmonics.length + 1), new Float32Array([0, ...harmonics]))
  const bass = wave(1, dark ? 0.74 : 0.35, 0.26, dark ? 0.21 : 0.05)
  const key = wave(1, 0.23, 0.14, 0.06)
  const bell = wave(1, soft ? 0.14 : 0.35, dark ? 0.45 : 0.08, 0.1, 0, airy ? 0.16 : 0.05)
  function play(
    source: AudioScheduledSourceNode,
    bus: AudioNode,
    t: number,
    gain: number,
    length: number,
    attack = 0.006,
  ) {
    const env = ctx.createGain()
    env.gain
      .setValueAtTime(0, t)
      .linearRampToValueAtTime(gain, t + attack)
      .exponentialRampToValueAtTime(gain * 0.32, t + length * 0.72)
      .linearRampToValueAtTime(0, t + length)
    source.connect(env).connect(bus)
    source.start(t)
    source.stop(t + length + 0.01)
  }
  function note(
    voice: PeriodicWave,
    midi: number,
    bus: AudioNode,
    t: number,
    gain: number,
    length: number,
    attack?: number,
  ) {
    const osc = ctx.createOscillator()
    osc.setPeriodicWave(voice)
    osc.frequency.value = 440 * 2 ** ((midi - 69) / 12)
    play(osc, bus, t, gain, length, attack)
  }

  const noise = ctx.createBuffer(1, ctx.sampleRate / 4, ctx.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  function drum(t: number, clap: boolean, volume: number) {
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter()
    source.buffer = noise
    filter.type = clap ? 'bandpass' : 'highpass'
    filter.frequency.value = clap ? 1700 : 7800
    filter.connect(clap ? glue : sides[0])
    play(source, filter, t, volume, clap ? 0.135 : 0.046, 0.002)
  }
  for (let bar = 0; bar < 8; bar++) {
    const [root, chord, melody] = bars[bar % 4]
    const at = (i: number) => start + (bar * 16 + i + (soft && i % 4 === 2 ? 0.24 : 0)) * step
    const last = bar === 7
    chord.forEach((pitch, j) => {
      note(key, pitch, sides[j % 2], at(0) + j * 0.015, 0.054, step * 16, airy ? 0.24 : 0.055)
      if (bar > 3 && !last) note(bell, pitch + 12, sides[1 - (j % 2)], at(2 + j * 4), 0.038, step * 3)
    })
    melody.forEach((pitch, i) => {
      if (!pitch) return
      const length = step * (melody[i + 1] ? 1.9 : 3.8)
      note(bell, pitch, lead, at(i * 2), 0.127, length, airy ? 0.034 : 0.008)
      if (!dark && !soft) note(key, pitch + 12, sides[i % 2], at(i * 2), 0.022, length * 0.55)
    })
    for (const i of kicks) {
      if (last && i >= 8) break
      const kick = ctx.createOscillator()
      kick.frequency.setValueAtTime(154, at(i)).exponentialRampToValueAtTime(49, at(i) + 0.06)
      play(kick, glue, at(i), soft ? 0.25 : 0.38, 0.17, 0.002)
      note(
        bass,
        root + (i === 14 ? 12 : 0),
        glue,
        at(i) + 0.04,
        dark ? 0.26 : 0.19,
        step * (soft ? 4 : 2.6),
        0.03,
      )
    }
    for (let i = 0; i < (last ? 8 : 16); i += 2) {
      drum(at(i), false, i % 4 ? 0.055 : 0.021)
      if (i === 4 || i === 12) {
        drum(at(i), true, soft ? 0.09 : 0.16)
        drum(at(i) + 0.014, true, 0.075)
      }
    }
  }

  // A silent source ends on the audio clock, even if the tab's timers are throttled.
  const clock = ctx.createConstantSource()
  clock.offset.value = 0
  clock.connect(master)
  let stopped = false
  function finish() {
    if (stopped) return
    stopped = true
    void ctx.close()
    onEnd()
  }
  clock.onended = finish
  clock.start(start)
  clock.stop(end)
  void ctx.resume().catch(finish)
  return {
    stop() {
      if (stopped) return
      stopped = true
      const now = ctx.currentTime,
        current = master.gain.value
      master.gain
        .cancelScheduledValues(now)
        .setValueAtTime(current, now)
        .linearRampToValueAtTime(0, now + 0.045)
      setTimeout(() => void ctx.close(), 65)
    },
  }
}
