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
    // Quieter, softer reflections from the far wall.
    [0.077, -2150, 0.11, 0.067, 460],
    [0.126, 458, 0.025, 0.064, 178, 0.028],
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
    [0.055, 2093, 0.062, 0.085],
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
  step: [
    [0, 116, 0.093, 0.032, 73],
    [0.009, -1600, 0.14, 0.03, 215],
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

export function createSound() {
  let context, output, breeze
  let volume = 0.65,
    active = false
  const buffers = new Map()

  function ambience(value) {
    active = Boolean(value)
    if (!context || (!active && !breeze)) return
    breeze ??= wind(context, output)
    breeze.setTargetAtTime(active ? 0.046 : 0, context.currentTime, active ? 0.55 : 0.065)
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
          ambience(active)
        }
        if (context.state !== 'running') context.resume().catch(() => {})
      } catch {
        // Gameplay remains available if the device disallows audio.
        context = null
      }
    },
    volume(value) {
      if (!Number.isFinite(value)) return
      volume = Math.max(0, Math.min(1, value))
      if (context) output.gain.setTargetAtTime(volume, context.currentTime, 0.012)
    },
    play(event) {
      if (!context || !volume || !Object.hasOwn(cues, event)) return
      if (!buffers.has(event)) buffers.set(event, synth(context, cues[event]))
      const source = context.createBufferSource()
      source.buffer = buffers.get(event)
      if (event === 'pulse' || event === 'step') {
        const spread = event === 'pulse' ? 0.035 : 0.1
        source.playbackRate.value = 1 + (Math.random() * 2 - 1) * spread
      }
      source.connect(output)
      source.start()
    },
    ambience,
  }
}
