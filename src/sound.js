// Air sounds brightest at maximum speed. The last two values scale both
// cutoff frequencies at the beginning and end of the pass.
function air(at, rise, decay, gain, bass, treble, start = 0.32, end = 0.26) {
  return [at, -treble, gain, decay, bass, 0, { rise, start, end }]
}

// A few loosely coupled, inharmonic resonances and a much smaller rebound.
// One sound buffer, so even fast alternating gestures use one voice each.
function links(at, gain, pitch = 1, ring = 0.055) {
  return [
    [at, -8700, 0.13 * gain, 0.008, 2200],
    [at, 2467 * pitch, 0.032 * gain, 0.04],
    [at + 0.001, 4079 * pitch, 0.018 * gain, 0.023],
    [at + 0.018, -6400, 0.085 * gain, 0.009, 1300],
    [at + 0.02, 1887 * pitch, 0.023 * gain, ring],
  ]
}

// [delay, Hz, level, decay, optional end Hz or low cut, optional glide time]
// Negative Hz selects filtered noise. All times are in seconds.
const cues = {
  // Separate the click, short pressure wave, glass partials and rebound.
  // Keep the low frequencies clear of the next pulse, even during a hold.
  pulse: [
    [0, -10900, 0.52, 0.005, 1640],
    [0, -5250, 0.49, 0.015, 410],
    [0, 648, 0.26, 0.028, 89, 0.0039],
    [0.001, -1490, 0.82, 0.025, 108],
    [0.005, 277, 0.117, 0.023, 138, 0.008],
    [0.007, -8060, 0.21, 0.008, 2450],
    [0.009, 1766, 0.032, 0.038, 1759, 0.018],
    [0.012, 2681, 0.023, 0.034],
    [0.016, 3785, 0.012, 0.021],
    air(0.019, 0.01, 0.025, 0.26, 205, 2260),
    [0.044, -5200, 0.106, 0.009, 680],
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
    air(0, 0.027, 0.074, 0.36, 220, 2300),
    [0.014, 249, 0.097, 0.056, 91, 0.021],
    air(0.022, 0.041, 0.131, 0.18, 1050, 5920, 0.23, 0.93),
    [0.032, 540, 0.026, 0.086, 1640, 0.124],
    air(0.091, 0.068, 0.094, 0.13, 420, 3900, 0.6, 0.9),
  ],
  cloudBloom: [
    [0, 157, 0.088, 0.118, 51, 0.069],
    air(0, 0.057, 0.18, 0.56, 67, 1180),
    air(0.02, 0.101, 0.137, 0.24, 710, 4100),
    air(0.14, 0.145, 0.201, 0.23, 140, 1950, 0.75, 0.15),
    air(0.19, 0.065, 0.188, 0.085, 1760, 6100),
  ],
  lift: [
    [0, 179, 0.17, 0.074, 64, 0.034],
    air(0, 0.021, 0.116, 0.54, 78, 1930),
    air(0.034, 0.103, 0.169, 0.24, 430, 3650, 0.14, 0.86),
    [0.055, 265, 0.033, 0.17, 908, 0.24],
    air(0.111, 0.144, 0.13, 0.125, 1620, 7260, 0.17, 0.68),
    air(0.267, 0.091, 0.095, 0.096, 330, 4200),
  ],
  gust: [
    air(0, 0.03, 0.075, 0.26, 200, 3300),
    [0, 313, 0.073, 0.098, 138, 0.044],
    air(0.078, 0.174, 0.118, 0.21, 100, 1750, 0.11, 0.85),
    air(0.257, 0.42, 0.132, 0.103, 570, 2480, 0.19, 0.94),
    [0.135, 321, 0.022, 0.315, 633, 0.47],
  ],
  storm: [
    [0, 94, 0.114, 0.158, 192, 0.16],
    air(0, 0.106, 0.143, 0.49, 97, 1440, 0.22, 0.72),
    air(0.064, 0.334, 0.161, 0.204, 750, 4170, 0.18, 0.52),
    ...[1050, 1572, 1874, 2094, 2620].flatMap((note, i) => [
      [0.15 + i * 0.074, note, 0.034, 0.116],
      air(0.135 + i * 0.074, 0.015, 0.039, 0.096, 1300, 6800),
    ]),
    air(0.49, 0.066, 0.159, 0.27, 120, 1670),
  ],
  stormReturn: [
    air(0, 0.055, 0.086, 0.21, 600, 4140, 0.16, 0.79),
    [0.02, 1310, 0.025, 0.082],
    [0.054, 1874, 0.033, 0.112],
    [0.082, 2620, 0.021, 0.092],
  ],
  wind: [
    [0, 194, 0.157, 0.11, 54, 0.05],
    air(0, 0.02, 0.142, 0.61, 102, 1610, 0.4, 0.73),
    air(0.006, 0.036, 0.093, 0.3, 510, 4900),
    air(0.053, 0.081, 0.112, 0.123, 1250, 6800, 0.23, 0.72),
    air(0.16, 0.158, 0.07, 0.31, 84, 1390),
  ],
  blade: [
    air(0, 0.013, 0.051, 0.31, 400, 5050),
    [0.004, 252, 0.072, 0.033, 98, 0.018],
    [0.009, 1650, 0.038, 0.059, 820, 0.047],
    air(0.012, 0.034, 0.052, 0.17, 1300, 7130, 0.77, 0.13),
    [0.028, 2620, 0.026, 0.09],
  ],
  tideDraw: [
    air(0, 0.017, 0.103, 0.25, 280, 2410),
    ...links(0.039, 0.84),
    air(0.044, 0.096, 0.075, 0.25, 610, 4840),
    air(0.134, 0.08, 0.075, 0.23, 450, 4140),
    [0.211, 1176, 0.03, 0.106, 1113, 0.067],
    ...links(0.228, 0.62, 0.79),
  ],
  tideLight: [
    air(0, 0.057, 0.052, 0.41, 164, 2020),
    air(0.007, 0.064, 0.042, 0.29, 930, 6530, 0.19, 0.16),
    [0.056, 292, 0.051, 0.046, 89, 0.039],
    [0.067, 1400, 0.021, 0.073, 831, 0.08],
    ...links(0.138, 0.59),
  ],
  tideHeavy: [
    air(0, 0.055, 0.104, 0.57, 83, 1650),
    air(0.006, 0.064, 0.043, 0.28, 610, 5870, 0.16, 0.23),
    [0.059, 168, 0.165, 0.103, 59, 0.068],
    air(0.071, 0.032, 0.088, 0.31, 360, 4230, 0.61, 0.17),
    [0.08, 773, 0.031, 0.118, 336, 0.084],
    ...links(0.173, 0.77, 0.73),
    ...links(0.238, 0.45, 0.94),
  ],
  tideSpin: [
    air(0, 0.036, 0.049, 0.22, 414, 3900),
    ...links(0.042, 0.67, 1.09),
    air(0.063, 0.054, 0.05, 0.18, 740, 5800),
    [0.108, 1726, 0.022, 0.074, 1624, 0.09],
    ...links(0.148, 0.55, 0.89),
  ],
  // One pass per turn. No looping source survives an interrupted inspection.
  tideOrbit: [
    air(0, 0.048, 0.047, 0.218, 190, 2170, 0.15, 0.3),
    air(0.009, 0.052, 0.032, 0.095, 985, 5570),
    ...links(0.061, 0.276, 0.93, 0.038),
  ],
  tideBoost: [
    ...links(0, 0.63, 1.02),
    air(0, 0.029, 0.048, 0.217, 770, 4900, 0.15, 0.88),
    [0.004, 422, 0.038, 0.058, 1155, 0.043],
    [0.042, 1731, 0.019, 0.068],
  ],
  tideThrow: [
    ...links(0, 0.72, 0.88),
    air(0, 0.052, 0.073, 0.47, 145, 2140),
    air(0.007, 0.064, 0.051, 0.278, 915, 5860, 0.22, 0.12),
    [0.043, 265, 0.093, 0.063, 73, 0.037],
    ...links(0.075, 0.51, 1.15),
  ],
  tideReel: [
    air(0, 0.051, 0.046, 0.24, 339, 4120, 0.18, 0.71),
    ...links(0.015, 0.38, 0.8),
    ...links(0.057, 0.52, 0.96),
    ...links(0.088, 0.61, 1.07),
  ],
  tideCatch: [
    [0, -2020, 0.293, 0.035, 171],
    [0.002, 281, 0.084, 0.038, 118],
    ...links(0.007, 0.98, 0.87),
    ...links(0.066, 0.49, 1.21),
    [0.059, 1030, 0.021, 0.142],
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

// Pre-render the changing air pressure and colour together, rather than
// touching a filter every animation frame. The wind-up is included in rise.
function renderPass(samples, offset, count, level, decay, high, low, shape) {
  const rise = Math.round(shape.rise * rate)
  const fall = Math.exp(-1 / (rate * decay))
  let gain = 1,
    a = 0,
    b = 0
  for (let i = 0; i < count; i++) {
    if (i < rise) {
      const t = i / rise
      gain = t * t * (3 - 2 * t)
    } else gain *= fall
    const floor = i < rise ? shape.start : shape.end
    const speed = floor + (1 - floor) * gain
    const white = Math.random() * 2 - 1
    a += high * speed * (white - a)
    b += low * speed * (white - b)
    samples[offset + i] += (a - b) * gain * level * Math.min(1, (count - i) / 128)
  }
}

// Render each cue once. A rapid burst then only needs one source per pulse.
function synth(context, layers) {
  const length = Math.max(...layers.map(([at, , , decay, , , shape]) => at + (shape?.rise ?? 0) + decay * 6))
  const buffer = context.createBuffer(1, Math.ceil(length * rate), rate)
  const samples = buffer.getChannelData(0)
  for (const [at, hz, level, decay, end = hz, glide = 0.017, shape] of layers) {
    const offset = Math.floor(at * rate)
    const count = Math.floor(((shape?.rise ?? 0) + decay * 6) * rate)
    const high = 1 - Math.exp(-cycle * Math.abs(hz))
    const low = 1 - Math.exp(-cycle * end)
    if (shape) {
      renderPass(samples, offset, count, level, decay, high, low, shape)
      continue
    }
    const pitchStep = Math.exp(-1 / (rate * glide))
    const amplitudeStep = Math.exp(-1 / (rate * decay))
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
  if (layers === cues.pulse) {
    // Preserve headroom when a hit cue lands on the same frame.
    let peak = 0
    for (const sample of samples) peak = Math.max(peak, Math.abs(sample))
    if (peak > 0.78) {
      for (let i = 0; i < samples.length; i++) samples[i] *= 0.78 / peak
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
  return { gain: level.gain, frequency: filter.frequency }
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
const motions = [
  'tideDraw',
  'tideLight',
  'tideHeavy',
  'tideSpin',
  'tideCatch',
  'tideOrbit',
  'tideBoost',
  'tideThrow',
  'tideReel',
  'cloud',
  'cloudBloom',
  'lift',
  'gust',
  'wind',
  'storm',
  'stormReturn',
  'blade',
]
const maxVoices = 24

export function createSound() {
  let context, output, mix, room, breeze
  let pulses,
    nextPulse = 0
  let volume = 0.65,
    active = false,
    outside = false,
    drifting = false,
    foot = -1
  const buffers = new Map()
  const voices = new Map()

  function ambience(value, outdoor = outside, drift = false) {
    const glide = !!(value && drift)
    const changed = active !== !!value || outside !== !!outdoor || drifting !== glide
    active = !!value
    outside = !!outdoor
    drifting = glide
    if (!context || (!active && !breeze) || (!changed && breeze)) return
    breeze ??= wind(context, mix)
    const intensity = (outside ? 0.074 : 0.033) + (drifting ? 0.137 : 0)
    const fade = !active ? 0.065 : drifting ? 0.068 : 0.14
    breeze.frequency.setTargetAtTime(drifting ? 989 : 340, context.currentTime, fade)
    breeze.gain.setTargetAtTime(active ? intensity : 0, context.currentTime, fade)
  }

  function cached(key) {
    if (!buffers.has(key)) buffers.set(key, synth(context, cues[key]))
    return buffers.get(key)
  }

  // Keep synthesis off the first control event. Older engines can render
  // one buffer at a time between frames, with on-demand playback throughout.
  function warmMotion(i = 0) {
    if (!context || i >= motions.length) return
    const render = () => {
      if (!context) return
      cached(motions[i])
      warmMotion(i + 1)
    }
    if (window.requestIdleCallback) window.requestIdleCallback(render, { timeout: 180 })
    else window.setTimeout?.(render, 24)
  }

  function play(event, details = {}) {
    if (!context || !volume || !Object.hasOwn(cues, event)) return
    const level = Number.isFinite(details.level) ? Math.max(0, Math.min(1, details.level)) : 1
    if (!level) return
    const slot = details.slot === 2 || details.slot === 3 ? details.slot : 1
    const contact = event === 'step' || event === 'land'
    let key = event
    if (event === 'pulse' && slot !== 1) key += slot
    if (contact && details.surface === 'wood') key += 'Wood'
    if (contact && details.surface === 'tile') key += 'Tile'
    // Cap concurrent voices even if audio is suspended or a key auto-repeats.
    if (voices.size >= maxVoices) {
      const [oldest, release] = voices.entries().next().value
      release()
      oldest.stop()
    }
    const source = context.createBufferSource()
    if (key === 'pulse') {
      source.buffer = pulses[nextPulse]
      nextPulse = (nextPulse + 1) % pulses.length
    } else source.buffer = cached(key)
    if (event === 'pulse' || contact) {
      const spread = contact ? 0.089 : key === 'pulse' ? 0.016 : 0.028
      source.playbackRate.value = 1 + (Math.random() * 2 - 1) * spread
    } else if (event === 'tideOrbit' || event === 'tideBoost') {
      const tier = Number.isFinite(details.tier) ? Math.max(1, Math.min(3, details.tier)) : 1
      source.playbackRate.value = 0.93 + 0.127 * (tier - 1) + 0.036 * Math.random()
    } else if (event === 'swap' || event === 'inspect' || event === 'ready') {
      source.playbackRate.value = [1, 1.13, 0.86][slot - 1]
    } else if (motions.includes(event)) {
      const spread = event === 'tideSpin' || event === 'blade' ? 0.052 : 0.023
      source.playbackRate.value = 1 + (Math.random() * 2 - 1) * spread
    }

    if (event === 'step') foot *= -1
    const naturalPan = event === 'step' ? foot * 0.085 : 0
    const pan = Number.isFinite(details.pan) ? Math.max(-1, Math.min(1, details.pan)) : naturalPan
    const direct = interfaceCues.has(event) || (details.outdoor ?? outside)
    let tail = source
    const nodes = [source]
    if (details.quiet || level < 1) {
      const gain = context.createGain()
      gain.gain.value = level * (details.quiet ? 0.26 : 1)
      nodes.push(gain)
      tail = tail.connect(gain)
    }
    if (pan && context.createStereoPanner) {
      const panner = context.createStereoPanner()
      panner.pan.value = pan
      // The starting side reaches the centre with the pressure peak, then
      // crosses the listener. A mirrored grip only needs the opposite pan.
      if (event === 'tideLight' || event === 'tideHeavy') {
        const when = context.currentTime
        panner.pan.setValueAtTime(pan, when)
        panner.pan.linearRampToValueAtTime(0, when + 0.07)
        panner.pan.linearRampToValueAtTime(-0.85 * pan, when + (event === 'tideHeavy' ? 0.21 : 0.15))
      } else if (event === 'tideThrow' || event === 'tideReel' || event === 'tideOrbit') {
        // The free end moves towards the centre and back on its own side.
        const when = context.currentTime
        panner.pan.setValueAtTime(event === 'tideReel' ? 0.12 * pan : pan, when)
        if (event === 'tideOrbit') panner.pan.linearRampToValueAtTime(0.36 * pan, when + 0.05)
        panner.pan.linearRampToValueAtTime(event === 'tideThrow' ? 0.12 * pan : pan, when + 0.114)
      }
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
          // Each pass gets an independent noise texture, already rendered.
          pulses = Array.from({ length: 4 }, () => synth(context, cues.pulse))
          for (const key of ['pulse2', 'head', 'hit', 'down']) cached(key)
          warmMotion()
          ambience(active, outside, drifting)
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
