// Air sounds brightest at maximum speed. The last two values scale both
// cutoff frequencies at the beginning and end of the pass.
function air(at, rise, decay, gain, bass, treble, start = 0.32, end = 0.26) {
  return [at, -treble, gain, decay, bass, 0, { rise, start, end }]
}

// A short, noisy resonance with a centre frequency and bandwidth in Hz.
// Broad modes carry the body of a sound, narrow ones put a sheen on its edge.
function band(at, centre, width, level, decay, rise = 0.001) {
  return [at, centre, level, decay, 0, 0, { rise, width }]
}

// A chain gives a cluster of irregular impacts with a lighter rebound.
function links(at, gain, pitch = 1) {
  return [
    band(at, 6870 * pitch, 3100, 0.071 * gain, 0.008),
    [at, 5128 * pitch, 0.021 * gain, 0.036],
    [at + 0.001, 3409 * pitch, 0.018 * gain, 0.024],
    band(at + 0.013, 8240 * pitch, 900, 0.042 * gain, 0.016),
    [at + 0.019, 1917 * pitch, 0.013 * gain, 0.043],
    band(at + 0.034, 5781 * pitch, 1500, 0.032 * gain, 0.014),
  ]
}

// Two asymmetric passes. The leading edge crosses the centre at 70 ms.
// The air falls away first, leaving the thin rattle and a low undertone.
function sweep(heavy) {
  const depth = heavy ? 1.65 : 1.28
  return [
    air(0, 0.06, 0.047, 0.38 * depth, 210, 1890, 0.16, 0.09),
    band(0.004, 8070, 4100, 0.045, 0.026, 0.051),
    band(0.023, 1580, 480, 0.047 * depth, 0.036, 0.038),
    band(0.033, 6390, 2360, 0.159, 0.024, 0.037),
    band(0.055, 5730, 163, 0.049, 0.036, 0.013),
    band(0.061, 265, 230, 0.077 * depth, 0.035, 0.013),
    [0.068, heavy ? 131 : 178, 0.139 * depth, heavy ? 0.081 : 0.045, 59, 0.016],
    [0.086, 2347, 0.028, 0.052, 2263, 0.022],
    ...links(0.104, 0.64, heavy ? 0.77 : 0.97),
    ...links(0.157, 0.35, 1.12),
  ]
}

// [delay, Hz, level, decay, optional end Hz or low cut, optional glide time]
// Negative Hz selects filtered noise. All times are in seconds.
const cues = {
  // The first few milliseconds cut through the mix. The broader, darker
  // layers linger underneath without filling the gap before the next tap.
  pulse: [
    [0, -11200, 0.72, 0.006, 1610],
    [0, 474, 0.31, 0.018, 183, 0.003],
    band(0, 3430, 2040, 0.142, 0.014),
    band(0.001, 321, 190, 0.143, 0.029),
    band(0.002, 920, 870, 0.088, 0.021),
    [0.003, 182, 0.263, 0.039, 77, 0.013],
    band(0.005, 153, 135, 0.092, 0.028, 0.008),
    [0.009, 2195, 0.043, 0.025, 1914, 0.007],
    band(0.011, 3170, 173, 0.043, 0.025),
    band(0.019, 557, 173, 0.046, 0.029),
    band(0.034, 224, 105, 0.065, 0.022),
    band(0.053, 3520, 1260, 0.045, 0.012),
    band(0.066, 719, 386, 0.024, 0.027),
  ],
  pulse2: [
    [0, -8630, 0.39, 0.007, 2180],
    band(0, 2060, 1490, 0.108, 0.013),
    [0.001, 865, 0.21, 0.022, 256, 0.005],
    [0.002, 327, 0.355, 0.051, 71, 0.014],
    band(0.003, 435, 310, 0.113, 0.024),
    band(0.008, 122, 130, 0.087, 0.04, 0.007),
    [0.009, 1540, 0.079, 0.042, 684, 0.018],
    band(0.034, 823, 180, 0.039, 0.049, 0.012),
    band(0.077, 4640, 1630, 0.028, 0.015),
  ],
  pulseBurst: [
    band(0, 3180, 2600, 0.162, 0.019),
    [0, 1110, 0.196, 0.026, 349, 0.003],
    [0.002, 208, 0.357, 0.065, 66, 0.016],
    band(0.004, 276, 215, 0.136, 0.039),
    [0.007, 1400, 0.064, 0.037, 592, 0.023],
    band(0.008, 5840, 2440, 0.09, 0.021),
    band(0.024, 1030, 470, 0.093, 0.071),
    band(0.043, 162, 146, 0.099, 0.044, 0.01),
    band(0.084, 4520, 2050, 0.043, 0.027),
  ],
  pulse3: [
    [0, -1220, 0.19, 0.064, 125],
    [0.011, 119, 0.16, 0.112, 293, 0.072],
    [0.034, 587, 0.112, 0.19],
    [0.049, 880, 0.069, 0.12],
  ],
  // Let the transient speak before the ring. Confirmation arrives a
  // little later, in the gap behind the initial burst of noise.
  hit: [
    band(0.004, 2410, 2180, 0.133, 0.012),
    band(0.008, 560, 400, 0.136, 0.019),
    [0.011, 372, 0.158, 0.021, 165, 0.006],
    band(0.028, 4810, 1306, 0.036, 0.011),
  ],
  bladeHit: [
    band(0, 3040, 1650, 0.138, 0.011),
    band(0.002, 345, 256, 0.163, 0.025),
    [0.005, 317, 0.149, 0.033, 103, 0.009],
    band(0.006, 1688, 186, 0.074, 0.023),
    band(0.013, 6010, 2760, 0.053, 0.022),
    ...links(0.021, 0.78, 0.89),
  ],
  head: [
    band(0.002, 4600, 2870, 0.162, 0.012),
    band(0.007, 1225, 526, 0.123, 0.02),
    [0.013, 1844, 0.108, 0.044, 1658, 0.01],
    [0.014, 2774, 0.057, 0.024, 2826, 0.008],
    band(0.034, 7130, 1970, 0.063, 0.02),
    [0.035, 3120, 0.033, 0.052],
  ],
  down: [
    band(0.026, 946, 670, 0.089, 0.04, 0.013),
    [0.033, 211, 0.206, 0.064, 61, 0.019],
    band(0.044, 384, 250, 0.079, 0.055),
    band(0.056, 3320, 2320, 0.102, 0.037),
    [0.071, 473, 0.052, 0.065, 485, 0.02],
    band(0.081, 6960, 2760, 0.048, 0.051),
    band(0.092, 1250, 95, 0.034, 0.055),
    band(0.128, 1230, 215, 0.023, 0.073),
    band(0.149, 4790, 1330, 0.031, 0.044),
    band(0.223, 6430, 1740, 0.022, 0.049),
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
  // Every marker is dispatched by the animation clock. No late clack
  // remains queued when the player changes slots mid-gesture.
  swap: [
    air(0, 0.016, 0.042, 0.3, 160, 1960),
    band(0, 4750, 3310, 0.032, 0.025, 0.014),
    band(0.012, 268, 230, 0.061, 0.019),
  ],
  equipLift: [
    air(0, 0.036, 0.046, 0.27, 440, 4980),
    band(0.009, 3412, 2174, 0.045, 0.026),
    band(0.031, 700, 555, 0.034, 0.021),
    band(0.06, 2520, 1360, 0.029, 0.017),
  ],
  equipSnap: [
    band(0, 4980, 2980, 0.113, 0.019),
    band(0.001, 833, 484, 0.073, 0.021),
    band(0.007, 5560, 510, 0.049, 0.027),
    band(0.034, 3160, 1250, 0.079, 0.024),
    [0.036, 1939, 0.023, 0.041, 1763, 0.016],
    band(0.053, 479, 226, 0.041, 0.023),
  ],
  equipSettle: [
    band(0, 320, 310, 0.109, 0.028),
    band(0.003, 5920, 3360, 0.091, 0.011),
    [0.006, 282, 0.082, 0.027, 131, 0.012],
    band(0.022, 1920, 710, 0.042, 0.014),
    band(0.048, 4170, 1350, 0.035, 0.013),
  ],
  equipSnap2: [
    band(0, 1815, 986, 0.101, 0.012),
    band(0.006, 6680, 3340, 0.075, 0.019),
    [0.011, 680, 0.042, 0.034, 1450, 0.023],
    band(0.032, 3534, 696, 0.051, 0.022),
  ],
  equipSettle2: [
    band(0, 513, 375, 0.088, 0.02),
    band(0.004, 7896, 2490, 0.071, 0.02),
    [0.01, 1510, 0.037, 0.036, 768, 0.012],
    band(0.027, 2330, 1853, 0.05, 0.01),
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
    air(0, 0.024, 0.059, 0.29, 230, 2140),
    ...links(0.022, 0.91),
    band(0.046, 1100, 509, 0.052, 0.041, 0.025),
    band(0.077, 6700, 2500, 0.063, 0.051, 0.038),
    ...links(0.132, 0.74, 0.86),
    [0.14, 138, 0.069, 0.042, 66, 0.023],
  ],
  tideLight: sweep(false),
  tideLightBack: [...sweep(false), ...links(0.026, 0.41, 1.15)],
  tideLightCross: [...sweep(false), band(0.048, 415, 285, 0.092, 0.037, 0.019), ...links(0.198, 0.57, 0.8)],
  tideHeavy: [
    ...sweep(true),
    band(0.033, 3970, 1460, 0.074, 0.045, 0.031),
    air(0.077, 0.049, 0.072, 0.277, 380, 2900),
    ...links(0.224, 0.57, 0.77),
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
    ...links(0.061, 0.276, 0.93),
  ],
  tideBoost: [
    ...links(0, 0.63, 1.02),
    air(0, 0.029, 0.048, 0.217, 770, 4900, 0.15, 0.88),
    [0.004, 422, 0.038, 0.058, 1155, 0.043],
    [0.042, 1731, 0.019, 0.068],
  ],
  tideThrow: [
    ...links(0, 0.72, 0.88),
    air(0, 0.052, 0.056, 0.39, 225, 2100),
    band(0.012, 6960, 2880, 0.067, 0.037, 0.041),
    [0.044, 243, 0.086, 0.048, 95, 0.019],
    ...links(0.064, 0.69, 1.15),
  ],
  tideReel: [
    air(0, 0.064, 0.038, 0.197, 469, 3530, 0.13, 0.71),
    band(0.012, 8360, 2500, 0.034, 0.052, 0.076),
    ...links(0.005, 0.39, 0.78),
    ...links(0.053, 0.44, 0.91),
    ...links(0.09, 0.54, 1.03),
    ...links(0.114, 0.34, 1.08),
  ],
  tideCatch: [
    band(0, 528, 405, 0.098, 0.019),
    [0.001, 231, 0.112, 0.032, 84, 0.018],
    ...links(0.003, 1.14, 0.91),
    band(0.005, 9470, 2200, 0.052, 0.051, 0.013),
    ...links(0.045, 0.58, 1.11),
    [0.056, 5410, 0.014, 0.064],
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

// Fixed-frequency bandpass driven by noise. Normalise for bandwidth so
// widening a resonance changes its texture without changing its loudness.
function renderBand(samples, offset, count, level, decay, hz, shape, noise) {
  const omega = cycle * hz
  const alpha = (Math.sin(omega) * shape.width) / (2 * hz)
  const b0 = alpha / (1 + alpha)
  const a1 = (2 * Math.cos(omega)) / (1 + alpha)
  const a2 = (alpha - 1) / (1 + alpha)
  const scale = level * Math.sqrt(3 * b0)
  const rise = Math.round(shape.rise * rate)
  const fall = Math.exp(-1 / (rate * decay))
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0,
    gain = 1
  for (let i = 0; i < count; i++) {
    const x = noise()
    const y = x - x2 + a1 * y1 + a2 * y2
    x2 = x1
    x1 = x
    y2 = y1
    y1 = y
    if (i >= rise) gain *= fall
    samples[offset + i] += y * scale * gain * Math.min(1, i / rise, (count - i) / 128)
  }
}

// Pre-render the changing air pressure and colour together, rather than
// touching a filter every animation frame. The wind-up is included in rise.
function renderPass(samples, offset, count, level, decay, high, low, shape, noise) {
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
    const white = noise()
    a += high * speed * (white - a)
    b += low * speed * (white - b)
    samples[offset + i] += (a - b) * gain * level * Math.min(1, (count - i) / 128)
  }
}

function noiseGenerator(index) {
  let seed = Math.imul(0x5a17b, index)
  return () => {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return seed / 2147483648
  }
}

function synth(context, layers, variant = 0) {
  // Stable timbres across sessions. Rendering a new cue does not consume
  // the simulation's random stream, regardless of idle-callback order.
  const noise = noiseGenerator(layers.length + 43 * variant)
  const length = Math.max(...layers.map(([at, , , decay, , , shape]) => at + (shape?.rise ?? 0) + decay * 6))
  const buffer = context.createBuffer(1, Math.ceil(length * rate), rate)
  const samples = buffer.getChannelData(0)
  for (const [at, hz, level, decay, end = hz, glide = 0.017, shape] of layers) {
    const offset = Math.floor(at * rate)
    const count = Math.floor(((shape?.rise ?? 0) + decay * 6) * rate)
    if (shape?.width) {
      renderBand(samples, offset, count, level, decay, hz, shape, noise)
      continue
    }
    const high = 1 - Math.exp(-cycle * Math.abs(hz))
    const low = 1 - Math.exp(-cycle * end)
    if (shape) {
      renderPass(samples, offset, count, level, decay, high, low, shape, noise)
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
        const white = noise()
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
  // Gentle saturation on the loudest transients only. Leave space for
  // simultaneous target feedback and preserve the quieter body of each tap.
  const ceiling = layers === cues.pulse ? 0.78 : 0.86
  const knee = ceiling - 0.28
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i]
    if (Math.abs(v) > knee) samples[i] = Math.sign(v) * (knee + 0.28 * Math.tanh((Math.abs(v) - knee) / 0.28))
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
  // A single shared diffuse tail, separate from the early reflections.
  // Convolver buffers need the actual device rate, unlike one-shot cues.
  if (context.createConvolver && context.sampleRate) {
    const hz = context.sampleRate
    const impulse = context.createBuffer(2, Math.ceil(hz * 0.42), hz)
    const first = Math.round(0.043 * hz)
    for (let ch = 0; ch < 2; ch++) {
      const samples = impulse.getChannelData(ch)
      const noise = noiseGenerator(91 + ch)
      let gain = 2.17 / Math.sqrt(hz)
      const fall = Math.exp(-1 / (0.113 * hz))
      for (let i = first; i < samples.length; i++) {
        samples[i] =
          noise() * gain * Math.min(1, (i - first) / (hz * 0.025), (samples.length - i) / (hz * 0.025))
        gain *= fall
      }
    }
    const diffuse = context.createConvolver()
    diffuse.normalize = false
    diffuse.buffer = impulse
    walls.connect(diffuse).connect(mix)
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
const equipment = ['swap', 'equipLift', 'equipSnap', 'equipSettle', 'inspect', 'reload', 'ready']
const motions = [
  ...equipment,
  'equipSnap2',
  'equipSettle2',
  'tideLightBack',
  'tideLightCross',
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
const breakSteps = [1, 1.06, 1.12, 1.19, 1.26]
const lightKeys = ['tideLight', 'tideLightBack', 'tideLightCross']

export function createSound() {
  let context, output, mix, room, breeze
  let pulses,
    nextPulse = 0
  const feedbackTime = new Map()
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

  // Fade only gesture voices. A quick reversal must cancel the old clink
  // without cutting off a target break or leaving a click at the edit.
  function stopAction() {
    if (!context) return
    const now = context.currentTime
    for (const [source, voice] of voices) {
      if (!voice.envelope) continue
      voice.envelope.setTargetAtTime(0, now, 0.003)
      source.stop(now + 0.018)
      voice.envelope = null
    }
  }

  function play(event, details = {}) {
    if (!context || !volume || !Object.hasOwn(cues, event)) return
    const level = Number.isFinite(details.level) ? Math.max(0, Math.min(1, details.level)) : 1
    if (!level) return
    const slot = details.slot === 2 || details.slot === 3 ? details.slot : 1
    const contact = event === 'step' || event === 'land'
    let key = event
    if (event === 'pulse' && slot !== 1) key += slot
    if (event === 'pulse' && slot === 2 && details.burst) key = 'pulseBurst'
    if ((event === 'hit' || event === 'head') && (details.fx === 'slash' || details.fx === 'heavy'))
      key = 'bladeHit'
    if (event === 'tideLight' && Number.isInteger(details.stroke)) key = lightKeys[details.stroke] ?? event
    if (slot === 2 && (event === 'equipSnap' || event === 'equipSettle')) key += '2'
    // A grouped hit may contain several contacts in the same simulation tick.
    // Avoid doubling an identical waveform while keeping the head accent.
    if (event === 'down' || event === 'head' || event === 'hit') {
      if (context.currentTime - feedbackTime.get(event) < 0.008) return
      feedbackTime.set(event, context.currentTime)
    }
    if (contact && details.surface === 'wood') key += 'Wood'
    if (contact && details.surface === 'tile') key += 'Tile'
    // Cap concurrent voices even if audio is suspended or a key auto-repeats.
    if (voices.size >= maxVoices) {
      const [oldest, { release }] = voices.entries().next().value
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
    } else if (key === 'bladeHit') {
      source.playbackRate.value = details.fx === 'heavy' ? 0.81 : 1
    } else if (event === 'down') {
      const stage = Number.isInteger(details.combo) ? Math.max(1, Math.min(5, details.combo)) : 1
      source.playbackRate.value = breakSteps[stage - 1] * (details.head ? 1.025 : 1)
    } else if (event === 'tideLight') {
      source.playbackRate.value =
        (key === 'tideLightBack' ? 1.067 : key === 'tideLightCross' ? 0.944 : 1) +
        (Math.random() - 0.5) * 0.028
    } else if (event === 'tideOrbit' || event === 'tideBoost') {
      const tier = Number.isFinite(details.tier) ? Math.max(1, Math.min(3, details.tier)) : 1
      source.playbackRate.value = 0.93 + 0.127 * (tier - 1) + 0.036 * Math.random()
    } else if (equipment.includes(event)) {
      source.playbackRate.value = [1, 1.13, 0.86][slot - 1]
    } else if (motions.includes(event)) {
      const spread = event === 'tideSpin' || event === 'blade' ? 0.052 : 0.023
      source.playbackRate.value = 1 + (Math.random() * 2 - 1) * spread
    }

    if (event === 'step') foot *= -1
    const naturalPan = event === 'step' ? foot * 0.085 : 0
    const pan = Number.isFinite(details.pan) ? Math.max(-1, Math.min(1, details.pan)) : naturalPan
    const direct = interfaceCues.has(event) || (details.outdoor ?? outside)
    let tail = source,
      envelope
    const action = equipment.includes(event) || event.startsWith('tide')
    const nodes = [source]
    if (details.quiet || level < 1) {
      const gain = context.createGain()
      gain.gain.value = level * (details.quiet ? 0.26 : 1)
      if (action) envelope = gain.gain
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
    if (action && !envelope) {
      const gate = context.createGain()
      envelope = gate.gain
      nodes.push(gate)
      tail = tail.connect(gate)
    }
    tail.connect(direct ? mix : room)
    function release() {
      source.onended = null
      voices.delete(source)
      for (const node of nodes) node.disconnect()
    }
    source.onended = release
    voices.set(source, { release, envelope })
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
          pulses = Array.from({ length: 4 }, (_, i) => synth(context, cues.pulse, i))
          for (const key of ['pulse2', 'pulseBurst', 'head', 'hit', 'bladeHit', 'down']) cached(key)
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
    stopAction,
    ambience,
  }
}
