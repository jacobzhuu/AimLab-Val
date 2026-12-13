// Each layer starts after a delay, then decays exponentially. Positive
// frequencies are oscillators; a negative frequency selects a band of noise.
// [delay, Hz, level, decay, optional end Hz or low cut, optional glide time]
const cues = {
  pulse: [
    [0, -6100, 0.26, 0.013, 1200],
    [0, 380, 0.29, 0.058, 79, 0.008],
    [0.002, 1780, 0.13, 0.029, 204, 0.013],
    [0.004, 940, 0.095, 0.044, 160, 0.025],
    [0.01, -1900, 0.31, 0.066, 250],
    [0.019, 301, 0.081, 0.092, 147, 0.025],
  ],
  pulse2: [
    [0, -4000, 0.24, 0.017, 710],
    [0.002, 714, 0.225, 0.054, 160, 0.012],
    [0.005, 1670, 0.09, 0.035, 460, 0.024],
    [0.009, -1720, 0.29, 0.038, 100],
    [0.022, 325, 0.089, 0.066, 225, 0.04],
  ],
  pulse3: [
    [0, -1220, 0.19, 0.064, 125],
    [0.011, 119, 0.16, 0.112, 293, 0.072],
    [0.034, 587, 0.112, 0.19],
    [0.049, 880, 0.069, 0.12],
  ],
  hit: [
    [0, -4500, 0.15, 0.012, 1400],
    [0, 1047, 0.103, 0.035],
    [0.014, 1568, 0.072, 0.047],
  ],
  head: [
    [0, -3900, 0.16, 0.01, 950],
    [0, 1319, 0.108, 0.047],
    [0.025, 1568, 0.085, 0.052],
    [0.055, 2093, 0.039, 0.075],
  ],
  down: [
    [0.025, 520, 0.126, 0.071, 261, 0.011],
    [0.067, 392, 0.092, 0.099],
    [0.11, 523, 0.058, 0.097],
  ],
  reload: [
    [0, -3100, 0.26, 0.033, 700],
    [0.032, 260, 0.126, 0.036, 132],
    [0.137, -2100, 0.19, 0.023, 580],
    [0.16, 156, 0.066, 0.16, 480, 0.29],
    [0.167, 160, 0.044, 0.16, 484, 0.29],
  ],
  ready: [
    [0, -2400, 0.26, 0.02, 500],
    [0.02, 170, 0.14, 0.039],
    [0.04, 784, 0.065, 0.055],
  ],
  jump: [
    [0, -850, 0.19, 0.08, 180],
    [0, 102, 0.065, 0.043, 199, 0.052],
  ],
  land: [
    [0, 145, 0.18, 0.052, 60],
    [0.015, -1000, 0.28, 0.055, 125],
  ],
  landWood: [
    [0, 121, 0.16, 0.079, 71],
    [0.003, 208, 0.12, 0.089, 192],
    [0.014, -2100, 0.23, 0.058, 160],
    [0.051, 519, 0.053, 0.075, 394, 0.086],
  ],
  landTile: [
    [0, 174, 0.15, 0.057, 81],
    [0.002, -3600, 0.18, 0.025, 560],
    [0.023, -1590, 0.24, 0.073, 138],
    [0.038, 835, 0.043, 0.04, 772],
  ],
  step: [
    [0, 116, 0.093, 0.032, 73],
    [0.009, -1600, 0.14, 0.03, 215],
    [0.026, -3500, 0.076, 0.043, 1380],
    [0.055, 82, 0.035, 0.027, 69],
  ],
  stepWood: [
    [0, 168, 0.078, 0.058, 115],
    [0.002, 339, 0.049, 0.04, 307],
    [0.006, -1040, 0.17, 0.042, 125],
    [0.036, -2450, 0.058, 0.066, 810],
  ],
  stepTile: [
    [0, -3150, 0.134, 0.021, 380],
    [0.003, 188, 0.098, 0.036, 104],
    [0.008, 793, 0.031, 0.032, 712],
    [0.043, -1730, 0.094, 0.029, 237],
  ],
  swap: [
    [0, -960, 0.184, 0.061, 190],
    [0.04, -2200, 0.078, 0.07, 650],
    [0.109, -2840, 0.17, 0.019, 220],
    [0.112, 222, 0.088, 0.048, 165],
    [0.143, 660, 0.06, 0.052],
  ],
  inspect: [
    [0, -1350, 0.105, 0.082, 340],
    [0.079, -2700, 0.066, 0.102, 880],
    [0.18, 430, 0.048, 0.053, 389],
    [0.235, 787, 0.043, 0.051],
  ],
  interact: [
    [0, -1930, 0.08, 0.012, 330],
    [0, 588, 0.089, 0.047],
    [0.052, 881, 0.078, 0.066],
  ],
  cloud: [
    [0, 156, 0.105, 0.13, 78, 0.035],
    [0.004, 370, 0.081, 0.19, 1050, 0.16],
    [0.083, -3250, 0.082, 0.18, 590],
    [0.244, 1047, 0.062, 0.14],
    [0.322, 1568, 0.039, 0.16],
  ],
  lift: [
    [0, 1109, 0.059, 0.093, 554, 0.072],
    [0, -2050, 0.084, 0.116, 440],
    [0.078, 440, 0.074, 0.21],
    [0.078, 442, 0.054, 0.2],
    [0.125, 660, 0.04, 0.162],
  ],
  gust: [
    [0, -1800, 0.092, 0.129, 350],
    [0, 698, 0.082, 0.097],
    [0.071, 523, 0.077, 0.104],
    [0.141, 349, 0.085, 0.154],
    [0.146, 175, 0.068, 0.135],
  ],
  storm: [
    [0, 88, 0.115, 0.117, 145, 0.12],
    [0, -1200, 0.123, 0.212, 140],
    [0.019, 280, 0.091, 0.172, 835, 0.122],
    [0.09, -3750, 0.103, 0.15, 720],
  ],
  wind: [
    [0, -1600, 0.16, 0.13, 180],
    [0.04, -4100, 0.14, 0.09, 450],
    [0.05, 185, 0.09, 0.09, 440, 0.09],
  ],
  blade: [
    [0, -4700, 0.23, 0.035, 700],
    [0.01, 690, 0.11, 0.07, 1310, 0.05],
    [0.03, 1950, 0.044, 0.13],
  ],
  slash: [
    [0, -2900, 0.19, 0.12, 250],
    [0.052, -6100, 0.14, 0.047, 1400],
    [0.08, 1420, 0.08, 0.16, 780, 0.085],
  ],
  checkpoint: [
    [0, 587, 0.104, 0.128],
    [0.071, 740, 0.084, 0.155],
    [0.144, 880, 0.078, 0.19],
    [0.198, 1175, 0.058, 0.224],
    [0.2, 294, 0.078, 0.192],
  ],
  click: [
    [0, 960, 0.08, 0.021, 580],
    [0, -2500, 0.066, 0.012, 380],
  ],
  start: [
    [0, 392, 0.12, 0.065],
    [0.055, 523, 0.1, 0.084],
    [0.112, 784, 0.09, 0.125],
  ],
  pause: [
    [0, 659, 0.09, 0.052],
    [0.074, 392, 0.085, 0.08],
  ],
  last: [
    [0, 880, 0.086, 0.046],
    [0, 440, 0.071, 0.034],
  ],
  end: [
    [0, 262, 0.134, 0.19],
    [0.072, 392, 0.104, 0.15],
    [0.13, 523, 0.092, 0.21],
    [0.198, 659, 0.081, 0.21],
    [0.285, 784, 0.074, 0.26],
    [0.285, 392, 0.066, 0.24],
  ],
}

const rate = 32000
const cycle = (2 * Math.PI) / rate

// Render each cue once. A rapid burst then only needs one source per pulse.
function synth(context, layers) {
  const length = Math.max(...layers.map(([at, , , decay]) => at + decay * 6))
  const buffer = context.createBuffer(1, Math.ceil(length * rate), rate)
  const samples = buffer.getChannelData(0)
  for (const [at, hz, level, decay, end = hz, glide = 0.017] of layers) {
    const offset = Math.floor(at * rate)
    const count = Math.floor(decay * 6 * rate)
    const pitchStep = Math.exp(-1 / (rate * glide))
    const amplitudeStep = Math.exp(-1 / (rate * decay))
    const high = 1 - Math.exp(-cycle * Math.abs(hz))
    const low = 1 - Math.exp(-cycle * end)
    let phase = 0,
      pitch = hz - end,
      gain = level,
      a = 0,
      b = 0
    for (let i = 0; i < count; i++) {
      let sample
      if (hz < 0) {
        const white = 2 * Math.random() - 1
        a += high * (white - a)
        b += low * (white - b)
        sample = a - b
      } else {
        phase += cycle * (end + pitch)
        pitch *= pitchStep
        sample = Math.sin(phase)
      }
      samples[offset + i] += sample * gain * Math.min(1, i / 44, (count - i) / 128)
      gain *= amplitudeStep
    }
  }
  return buffer
}

function wind(context, output) {
  const buffer = context.createBuffer(2, rate * 3, rate)
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  const source = context.createBufferSource()
  source.buffer = buffer
  source.loop = true
  const filter = context.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = 340
  filter.Q.value = 0.7
  const drift = context.createOscillator()
  drift.frequency.value = 0.105
  const depth = context.createGain()
  depth.gain.value = 122
  drift.connect(depth).connect(filter.frequency)
  const level = context.createGain()
  level.gain.value = 0
  source.connect(filter).connect(level).connect(output)
  drift.start()
  source.start()
  return level.gain
}

// A small, fixed reflection bus keeps the direct signal immediate. No feedback,
// so changing floors or exiting the hall never builds up a persistent tail.
function roomBus(context, mix) {
  const input = context.createGain()
  input.connect(mix)
  if (!context.createStereoPanner || !context.createDelay) return input
  const walls = context.createBiquadFilter()
  walls.type = 'lowpass'
  walls.frequency.value = 2400
  walls.Q.value = -4
  input.connect(walls)
  for (const [time, pan, gain] of [
    [0.021, -0.67, 0.13],
    [0.039, 0.72, 0.105],
    [0.076, -0.29, 0.067],
    [0.117, 0.38, 0.038],
  ]) {
    const tap = context.createDelay(0.15)
    const side = context.createStereoPanner()
    const amount = context.createGain()
    tap.delayTime.value = time
    side.pan.value = pan
    amount.gain.value = gain
    walls.connect(tap).connect(side).connect(amount).connect(mix)
  }
  return input
}

// Transparent at normal levels, soft knee for overlapping cues. A static curve
// avoids the extra latency of a compressor with look-ahead.
function mixBus(context, output) {
  if (!context.createWaveShaper) return output
  const mixer = context.createGain()
  const limiter = context.createWaveShaper()
  const curve = new Float32Array(2049)
  // The shaper's input range is +/-1. Reserve room for four full-scale voices.
  mixer.gain.value = 0.25
  for (let i = 0; i < curve.length; i++) {
    const x = i / 256 - 4
    const level = Math.abs(x)
    curve[i] = level < 0.56 ? x : Math.sign(x) * (0.56 + 0.34 * Math.tanh((level - 0.56) / 0.34))
  }
  limiter.curve = curve
  mixer.connect(limiter).connect(output)
  return mixer
}

const interfaceCues = new Set(['click', 'start', 'pause', 'last', 'end'])
const maxVoices = 24

export function createSound() {
  let context, output, mix, room, breeze
  let volume = 0.65,
    active = false,
    outside = false,
    foot = -1
  const buffers = new Map()
  const voices = new Map()

  function ambience(value, outdoor = outside) {
    const changed = active !== !!value || outside !== !!outdoor
    active = !!value
    outside = !!outdoor
    if (!context || (!active && !breeze) || (!changed && breeze)) return
    breeze ??= wind(context, mix)
    const intensity = outside ? 0.074 : 0.033
    breeze.setTargetAtTime(active ? intensity : 0, context.currentTime, active ? 0.5 : 0.065)
  }

  function play(event, details = {}) {
    if (!context || !volume || !Object.hasOwn(cues, event)) return
    const slot = details.slot === 2 || details.slot === 3 ? details.slot : 1
    const contact = event === 'step' || event === 'land'
    let key = event
    if (event === 'pulse' && slot !== 1) key += slot
    if (contact && details.surface === 'wood') key += 'Wood'
    if (contact && details.surface === 'tile') key += 'Tile'
    if (!buffers.has(key)) buffers.set(key, synth(context, cues[key]))
    // Cap concurrent voices even if audio is suspended or a key auto-repeats.
    if (voices.size >= maxVoices) {
      const [oldest, release] = voices.entries().next().value
      release()
      oldest.stop()
    }
    const source = context.createBufferSource()
    source.buffer = buffers.get(key)
    if (event === 'pulse' || contact) {
      const spread = contact ? 0.089 : 0.028
      source.playbackRate.value = 1 + (Math.random() * 2 - 1) * spread
    } else if (event === 'swap' || event === 'inspect' || event === 'ready') {
      source.playbackRate.value = [1, 1.13, 0.86][slot - 1]
    }

    if (event === 'step') foot *= -1
    const naturalPan = event === 'step' ? foot * 0.085 : 0
    const pan = Number.isFinite(details.pan) ? Math.max(-1, Math.min(1, details.pan)) : naturalPan
    const direct = interfaceCues.has(event) || (details.outdoor ?? outside)
    let tail = source
    const nodes = [source]
    if (details.quiet) {
      const quiet = context.createGain()
      quiet.gain.value = 0.26
      nodes.push(quiet)
      tail = tail.connect(quiet)
    }
    if (pan && context.createStereoPanner) {
      const panner = context.createStereoPanner()
      panner.pan.value = pan
      nodes.push(panner)
      tail = tail.connect(panner)
    }
    tail.connect(direct ? mix : room)
    function release() {
      source.onended = null
      voices.delete(source)
      for (const node of nodes) node.disconnect()
    }
    source.onended = release
    voices.set(source, release)
    source.start()
  }

  return {
    unlock() {
      const Audio = window.AudioContext || window.webkitAudioContext
      if (!Audio) return
      try {
        if (!context) {
          context = new Audio({ latencyHint: 'interactive' })
          output = context.createGain()
          output.gain.value = volume
          output.connect(context.destination)
          mix = mixBus(context, output)
          room = roomBus(context, mix)
          // Warm the common cues before the first interaction. Synthesis
          // should never compete with the first tap or head contact.
          for (const key of ['pulse', 'pulse2', 'head', 'hit', 'down'])
            buffers.set(key, synth(context, cues[key]))
          ambience(active)
        }
        if (context.state !== 'running') context.resume().catch(() => {})
      } catch {
        // Gameplay remains available if the device disallows audio.
        context?.close?.().catch(() => {})
        context = null
        breeze = null
      }
    },
    volume(value) {
      if (!Number.isFinite(value)) return
      volume = Math.max(0, Math.min(1, value))
      if (context) output.gain.setTargetAtTime(volume, context.currentTime, 0.012)
    },
    play,
    ambience,
  }
}
