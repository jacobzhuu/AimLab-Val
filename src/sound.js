import { castTimes, dashDuration, tailwindDuration } from './gameplay/controller.js'
import { createRecordedAudio } from './recordedAudio.js'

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

// Narrow resonances follow the passing object, then separate in pitch.
// Amplitude can hold at the crest while the pitch continues to glide.
function bend(at, from, to, glide, gain, rise, decay, hold = 0) {
  return [at, from, gain, decay, to, glide, { rise, hold, pitched: true }]
}

// Two offset brushes and a short contact at the end of a hand movement.
function brush(at, level, pitch = 1, duration = 0.075) {
  const grain = noiseGenerator(Math.round((at + duration + pitch) * 1000))
  const friction = Array.from({ length: 11 }, (_, i) => {
    const t = (i + 0.43 * grain()) / 11
    const centre = (3250 + grain() * 2140) * pitch
    return band(
      at + t * duration * 1.65,
      centre,
      0.34 * centre,
      level * (0.024 + grain() * 0.017),
      0.004 + grain() * 0.002,
    )
  })
  return [
    ...friction,
    air(at, duration, 0.043, 0.078 * level, 420, 3950 * pitch, 0.3, 0.74),
    band(at + duration * 0.47, 578 * pitch, 370, 0.018 * level, 0.025, duration * 0.46),
    band(at + duration * 0.71, 3560 * pitch, 1640, 0.017 * level, 0.032, duration * 0.34),
    band(at + duration * 1.46, 1920 * pitch, 1350, 0.023 * level, 0.014),
  ]
}

// A short spray with a high, inharmonic ring. The resonances are purposely
// detuned relative to one another, with no chord or repeating arpeggio.
function spray(at, level, pitch = 1) {
  return [
    band(at, 8150 * pitch, 4170, 0.073 * level, 0.022, 0.006),
    band(at + 0.014, 11340 * pitch, 2300, 0.052 * level, 0.039, 0.012),
    bend(at + 0.004, 5487 * pitch, 5571 * pitch, 0.035, 0.031 * level, 0.009, 0.053),
    bend(at + 0.022, 4762 * pitch, 4696 * pitch, 0.018, 0.019 * level, 0.006, 0.072),
    band(at + 0.041, 7310 * pitch, 147, 0.032 * level, 0.034),
    band(at + 0.112, 9620 * pitch, 567, 0.012 * level, 0.024),
  ]
}

// The crossing has a bright 40 ms edge. Low pressure follows it, then
// a few falling droplets. Each return travels on the opposite stereo side.
const sweepCrest = { tideLight: 0.102, tideHeavy: 0.098 }
function sweep(heavy) {
  const preRoll = sweepCrest[heavy ? 'tideHeavy' : 'tideLight'] - 0.07
  const depth = heavy ? 1.49 : 1
  const pass = [
    air(0, 0.052, 0.037, 0.27 * depth, 324, 2460, 0.18, 0.1),
    band(0.002, 8240, 3360, 0.058, 0.019, 0.039),
    band(0.019, 1470, 643, 0.061 * depth, 0.026, 0.027),
    band(0.028, 3120, 2170, 0.043, 0.022, 0.023),
    band(0.032, 6780, 2990, 0.182, 0.027, 0.035),
    band(0.042, 7480, 173, 0.081, 0.032, 0.029),
    band(0.053, 221, 173, 0.052 * depth, 0.042, 0.023),
    ...spray(0.056, 1.19, 1.04),
    bend(0.035, 2467, 2227, 0.047, 0.025, 0.019, 0.051),
    band(0.065, 1420, 658, 0.054, 0.026),
    bend(0.054, 142, 58, 0.017, 0.164 * depth, 0.046, heavy ? 0.078 : 0.037),
    band(0.075, 680, 380, 0.058, 0.03, 0.012),
    band(0.12, 9210, 553, 0.016, 0.051),
    ...links(0.168, 0.21, 1.1),
  ].map(([at, ...layer]) => [at + preRoll, ...layer])
  return [air(0, 0.024, 0.017, 0.122, 488, 2250), band(0, 9110, 3120, 0.026, 0.021, 0.029), ...pass]
}

// Cache alternating circular passes. The short low-mid whistle moves
// forward with the wrist, followed by a much lighter answering rattle.
function orbit(pitch) {
  return [
    air(0, 0.042, 0.031, 0.109, 690, 3020),
    band(0.008, 1034 * pitch, 537, 0.031, 0.025, 0.034),
    bend(0.012, 1160 * pitch, 824 * pitch, 0.039, 0.017, 0.03, 0.024),
    band(0.018, 11070, 2190, 0.023, 0.038, 0.034),
    bend(0.031, 116, 67, 0.019, 0.026, 0.026, 0.033),
    band(0.041, 5670 * pitch, 450, 0.014, 0.021),
    band(0.089, 2950 * pitch, 1250, 0.022, 0.024, 0.013),
    band(0.107, 7920 * pitch, 1290, 0.019, 0.027),
  ]
}

// The two wrist arcs, tuck and settle occur at the same fractions of both
// casts. Shortening the spaces (not speeding up the sample) keeps the air
// and glints in the same register when returning to a partial set.
function summon(resume) {
  const scale = resume ? castTimes.resume / castTimes.storm : 1
  const opening = 0.18 * scale
  const fold = 0.66 * scale
  const settle = 0.86 * scale
  return [
    air(0, opening, 0.107 * scale, 0.44, 96, 1930, 0.16, 0.72),
    bend(0, 93, 173, 0.134 * scale, 0.087, opening, 0.099 * scale),
    ...[0.34, 0.48].flatMap((when, i) => {
      const t = when * scale
      const pitch = i ? 1.19 : 1
      return [
        air(t - 0.091 * scale, 0.091 * scale, 0.073 * scale, 0.25, 591, 5240, 0.14, 0.84),
        band(t, 7130 * pitch, 2560, 0.048, 0.032),
        bend(t, 1283 * pitch, 1351 * pitch, 0.047, 0.024, 0.008, 0.081),
        band(t + 0.014, 3230 * pitch, 87, 0.026, 0.057, 0.012),
      ]
    }),
    air(fold - 0.108 * scale, 0.108 * scale, 0.065 * scale, 0.29, 210, 3280),
    ...brush(fold, 0.46, 1.05, 0.048 * scale),
    band(settle, 1150, 438, 0.051, 0.037),
    band(settle + 0.008, 4790, 250, 0.027, 0.072),
    bend(settle, 184, 88, 0.024, 0.078, 0.012, 0.047),
  ]
}

// Two brief contacts 83–97 ms apart, with a softer sole scuff around
// the second one. Alternate the weight, not just the playback speed.
const gait = [
  [0.089, 1, 0.93],
  [0.084, 1.06, 0.71],
  [0.097, 0.94, 0.82],
  [0.087, 0.98, 1.04],
]

function footfalls(key, body, grit, ring) {
  const variants = {}
  for (const [i, [toe, pitch, weight]] of gait.entries()) {
    const hz = body * pitch
    variants[key + (i || '')] = [
      bend(0, hz * 1.27, hz * 0.82, 0.003, 0.079, 0.0012, 0.0045),
      band(0, hz * 1.29, 270, 0.019, 0.0044),
      band(0.001, grit * pitch, 930, 0.014, 0.003),
      band(0.002, 3480, 1740, 0.005, 0.004),
      band(0.004, ring, ring * 0.34, 0.006, 0.016),
      band(0.003, hz * 0.65, 130, 0.006, 0.022, 0.004),
      band(0.022, 10200, 4100, 0.00087, 0.038, 0.061),
      band(toe - 0.033, 1790, 1200, 0.0019, 0.045, 0.025),
      bend(toe, hz * 1.44, hz * 0.83, 0.003, 0.085 * weight, 0.0017, 0.0044),
      band(toe, hz * 1.52, 340, 0.022 * weight, 0.005),
      band(toe, grit, 1150, 0.012 * weight, 0.004),
      band(toe + 0.011, ring, ring * 0.72, 0.006, 0.022, 0.009),
      band(toe + 0.013, 8640, 4250, 0.002, 0.017, 0.023),
      band(toe + 0.028, 1780, 1040, 0.0031, 0.017, 0.012),
      band(toe + 0.046, 258, 189, 0.0047, 0.022),
      band(toe + 0.052, 530, 450, 0.004, 0.018),
      band(toe + 0.041, 12000, 3900, 0.0016, 0.016, 0.007),
    ]
  }
  return variants
}

const steps = {
  ...footfalls('step', 298, 1560, 410),
  ...footfalls('stepWood', 203, 1150, 824),
  ...footfalls('stepTile', 326, 2570, 1210),
}

// Take-off has a soft push followed by a brushing release. On landing
// the two contacts are about 55 ms apart in the supplied range clip.
function jumpPair(floor, body, ring, grit) {
  return {
    ['jump' + floor]: [
      band(0, 105, 62, 0.015, 0.038, 0.006),
      band(0.003, body, 131, 0.0085, 0.025, 0.005),
      band(0.015, ring, 346, 0.004, 0.023),
      band(0.078, 275, 182, 0.0062, 0.026, 0.031),
      band(0.094, grit, 1180, 0.006, 0.026, 0.022),
      band(0.115, 6390, 3380, 0.0017, 0.021, 0.009),
      band(0.096, 109, 56, 0.019, 0.03, 0.029),
      air(0.071, 0.05, 0.03, 0.016, 930, 4100),
    ],
    ['land' + floor]: [
      band(0, grit, 1700, 0.019, 0.012),
      band(0.001, 5620, 2750, 0.011, 0.01),
      band(0.002, ring, 318, 0.037, 0.013),
      band(0.003, body, 148, 0.052, 0.017, 0.004),
      bend(0.004, 118, 86, 0.04, 0.046, 0.006, 0.026),
      band(0.052, ring * 1.27, 261, 0.04, 0.02),
      band(0.054, grit * 0.93, 1170, 0.016, 0.011),
      band(0.056, body * 0.89, 115, 0.048, 0.019, 0.003),
      band(0.061, 103, 82, 0.022, 0.031, 0.005),
      band(0.083, 642, 327, 0.012, 0.021, 0.008),
      air(0.097, 0.032, 0.045, 0.021, 660, 4300),
    ],
  }
}
const jumps = {
  ...jumpPair('', 259, 810, 2110),
  ...jumpPair('Wood', 186, 608, 1490),
  ...jumpPair('Tile', 294, 1028, 2890),
}

// Original dry percussion for the range. Shape the edge, resonant body
// and low sweep separately. Short voices shed bright energy early to leave
// space for the next onset and the much quieter target-confirmation cue.
function strike(bass, body, edge, decayMs, brightness, weight, texture) {
  const t = decayMs / 1000
  const layers = [
    [0, -edge * 1.82, 0.53 * brightness, 0.005, edge * 0.36],
    band(0, edge, edge * 0.62, 0.139 * brightness, t * 0.32, 0.0008),
    band(0.001, body * 1.96, body * 1.36, 0.102 * weight, t * 0.49),
    bend(0, body * 1.23, bass * 1.79, 0.004, 0.224 * weight, 0.002, t * 0.65),
    band(0.002, body, body * 0.69, 0.128 * weight, t, 0.004),
    bend(0.004, bass * 2.9, bass, t * 0.55, 0.208 * weight, t * 0.53, t),
    band(t * 0.39, bass * 1.35, bass, 0.098 * weight, t, t * 0.67),
    band(t * 1.3, body * 1.47, body, 0.037 * weight, t * 1.31, t * 0.43),
    band(t * 2.1, body * 0.85, body * 0.45, 0.019 * weight, t * 2.1, t),
  ]
  if (texture === 'soft') {
    layers.push(bend(0.003, body * 3, body * 1.2, 0.009, 0.089, 0.003, t * 0.63))
  } else if (texture === 'scatter') {
    for (const d of [0.006, 0.011, 0.021])
      layers.push(band(d, edge * (0.95 - d * 24), edge * 0.69, 0.084, t * 0.52))
  } else if (texture === 'ring') {
    layers.push(
      band(0.009, edge * 0.63, 177, 0.072, t * 0.89),
      band(0.059, body * 2.6, body * 0.5, 0.062, t * 1.5, 0.017),
      band(0.104, edge * 0.36, 788, 0.023, t * 1.34, 0.022),
    )
  } else {
    layers.push(
      band(t * 0.66, edge * 0.69, 994, 0.063, t * 0.37),
      band(t * 1.06, body * 0.65, body * 0.38, 0.069, t * 0.57),
    )
  }
  return layers
}

// Broad initial snap, followed by a separate splash of high frequencies.
// The lower returning bands outlast the treble even in the outdoor dry mix.
const guardian = [
  [0, -14700, 0.22, 0.011, 2120],
  band(0, 1170, 768, 0.105, 0.014, 0.0005),
  band(0.001, 800, 294, 0.108, 0.021, 0.004),
  band(0.002, 2260, 1610, 0.045, 0.062, 0.002),
  band(0.003, 420, 231, 0.105, 0.028, 0.008),
  bend(0.004, 352, 94, 0.007, 0.151, 0.011, 0.022),
  band(0.014, 744, 413, 0.084, 0.034, 0.018),
  band(0.018, 267, 189, 0.081, 0.056, 0.014),
  band(0.014, 9870, 7890, 0.032, 0.049, 0.008),
  bend(0.028, 144, 48, 0.032, 0.177, 0.044, 0.049, 0.061),
  band(0.031, 108, 73, 0.062, 0.095, 0.052),
  band(0.055, 2080, 1730, 0.037, 0.062, 0.013),
  band(0.063, 8030, 6180, 0.058, 0.021, 0.014),
  band(0.071, 4830, 545, 0.035, 0.023, 0.007),
  band(0.074, 427, 155, 0.035, 0.037, 0.015),
  band(0.089, 132, 94, 0.045, 0.184, 0.042),
  band(0.097, 1100, 712, 0.046, 0.092, 0.045),
  band(0.112, 2280, 1580, 0.021, 0.088, 0.035),
  band(0.125, 735, 337, 0.041, 0.194, 0.039),
  band(0.132, 74, 48, 0.039, 0.137, 0.068),
  band(0.158, 197, 161, 0.032, 0.182, 0.041),
  band(0.197, 524, 248, 0.029, 0.209, 0.135),
  band(0.229, 917, 462, 0.017, 0.167, 0.122),
]

// A very short papery edge and a hollow tap over a late, rounded low glide.
// The glide holds briefly, then clears just as the following pulse arrives.
const phantom = [
  [0, -15100, 0.126, 0.016, 3170],
  band(0, 3640, 1240, 0.026, 0.029, 0.0006),
  band(0.001, 8160, 7740, 0.063, 0.026, 0.005),
  bend(0.001, 381, 230, 0.007, 0.116, 0.006, 0.013),
  band(0.002, 728, 567, 0.031, 0.022, 0.004),
  band(0.003, 287, 133, 0.049, 0.015, 0.005),
  bend(0.008, 189, 39, 0.027, 0.184, 0.021, 0.013, 0.054),
  band(0.016, 4940, 2450, 0.035, 0.017, 0.019),
  band(0.029, 11900, 4810, 0.016, 0.009, 0.01),
  band(0.044, 281, 202, 0.013, 0.064, 0.012),
  band(0.027, 712, 391, 0.012, 0.025, 0.009),
  band(0.048, 3320, 1070, 0.024, 0.029, 0.009),
  band(0.068, 1550, 841, 0.016, 0.094, 0.031),
  band(0.076, 172, 91, 0.013, 0.052, 0.047),
  band(0.088, 74, 45, 0.018, 0.055, 0.048),
  band(0.096, 2430, 1740, 0.007, 0.155, 0.044),
]

// Two edges at the front, then a short, bright rustle against a hollow
// midrange return. The upper bands stay audible as the low sweep clears.
const marshal = [
  [0, -14800, 0.218, 0.017, 1790],
  band(0, 522, 351, 0.092, 0.017, 0.001),
  band(0.003, 8460, 6610, 0.057, 0.093, 0.003),
  band(0.004, 3050, 1900, 0.034, 0.114, 0.009),
  bend(0.005, 317, 141, 0.004, 0.168, 0.009, 0.016),
  bend(0.017, 122, 46, 0.012, 0.204, 0.014, 0.021, 0.038),
  band(0.026, 275, 162, 0.03, 0.045, 0.014),
  band(0.053, 1370, 715, 0.032, 0.062, 0.017),
  band(0.066, 7420, 5540, 0.038, 0.054, 0.006),
  band(0.077, 203, 119, 0.049, 0.196, 0.051),
  band(0.079, 2600, 1640, 0.029, 0.079, 0.029),
  band(0.092, 382, 215, 0.037, 0.172, 0.046),
  band(0.102, 118, 89, 0.021, 0.12, 0.024),
  band(0.209, 253, 161, 0.024, 0.301, 0.113),
  band(0.286, 3660, 1653, 0.009, 0.048, 0.022),
  band(0.427, 211, 95, 0.02, 0.215, 0.164),
  band(0.431, 1250, 981, 0.007, 0.169, 0.095),
]

// A rounded initial knock gives way to a second, wider midrange crest.
// Broader than Marshal but with considerably less hiss in the upper tail.
const outlaw = [
  [0, -11400, 0.159, 0.009, 1780],
  band(0, 411, 184, 0.089, 0.012, 0.002),
  band(0.002, 642, 532, 0.065, 0.013, 0.003),
  band(0.003, 7780, 6270, 0.032, 0.066, 0.003),
  bend(0.006, 208, 42, 0.016, 0.223, 0.012, 0.051, 0.042),
  band(0.013, 234, 156, 0.049, 0.038, 0.007),
  band(0.023, 3930, 2240, 0.031, 0.093, 0.022),
  band(0.046, 780, 445, 0.037, 0.053, 0.031),
  band(0.052, 1380, 672, 0.035, 0.093, 0.04),
  band(0.067, 2560, 1550, 0.032, 0.135, 0.031),
  band(0.079, 65, 45, 0.091, 0.156, 0.058),
  band(0.091, 382, 217, 0.068, 0.248, 0.053),
  band(0.115, 189, 104, 0.073, 0.162, 0.064),
  band(0.119, 1103, 808, 0.035, 0.127, 0.058),
  band(0.146, 87, 69, 0.08, 0.253, 0.071),
  band(0.167, 482, 249, 0.035, 0.153, 0.068),
  band(0.205, 2197, 1211, 0.023, 0.096, 0.065),
  band(0.249, 157, 118, 0.044, 0.211, 0.098),
  band(0.278, 75, 43, 0.054, 0.194, 0.157),
  band(0.308, 1210, 755, 0.015, 0.147, 0.07),
]

// Fast bright onset, then two low swells. Staggering the return across
// bands gives a slow change in colour over the much longer gap here.
const operator = [
  [0, -14600, 0.27, 0.011, 2530],
  band(0, 7040, 4780, 0.054, 0.018, 0.0006),
  band(0.002, 1240, 913, 0.049, 0.019, 0.003),
  band(0.006, 432, 272, 0.042, 0.046, 0.009),
  bend(0.005, 215, 101, 0.008, 0.215, 0.016, 0.019, 0.041),
  band(0.012, 194, 123, 0.078, 0.061, 0.026),
  band(0.016, 9130, 8060, 0.049, 0.119, 0.023),
  band(0.032, 3408, 2356, 0.035, 0.112, 0.026),
  bend(0.061, 82, 45, 0.019, 0.147, 0.054, 0.074, 0.032),
  band(0.064, 472, 288, 0.034, 0.114, 0.036),
  band(0.079, 97, 54, 0.077, 0.216, 0.092),
  band(0.092, 184, 134, 0.084, 0.355, 0.098),
  band(0.117, 2830, 1850, 0.061, 0.186, 0.084),
  band(0.136, 6400, 4340, 0.031, 0.093, 0.042),
  band(0.16, 1150, 631, 0.062, 0.265, 0.079),
  band(0.201, 74, 58, 0.089, 0.319, 0.15),
  band(0.244, 145, 89, 0.049, 0.305, 0.134),
  band(0.328, 924, 476, 0.024, 0.239, 0.112),
  band(0.387, 47, 28, 0.054, 0.28, 0.147),
  band(0.502, 2280, 1060, 0.013, 0.119, 0.064),
  band(0.79, 117, 86, 0.036, 0.178, 0.112),
  band(0.967, 1840, 936, 0.018, 0.039, 0.017),
  band(1.016, 7650, 4190, 0.038, 0.013, 0.004),
  band(1.032, 760, 513, 0.022, 0.042, 0.007),
  band(0.002, 369, 265, 0.048, 0.024, 0.005),
  band(0.248, 105, 72, 0.049, 0.286, 0.189),
  band(0.603, 1096, 654, 0.023, 0.253, 0.168),
  band(0.657, 58, 41, 0.047, 0.247, 0.303),
]

// Repeated voices leave space for the next onset. Ares has a high,
// short answering tick. Odin carries a darker, longer low wash instead.
const ares = [
  [0, -11900, 0.187, 0.008, 1590],
  band(0.002, 3720, 2620, 0.043, 0.022, 0.006),
  band(0.004, 8790, 7230, 0.028, 0.039, 0.009),
  band(0.006, 1320, 870, 0.047, 0.017, 0.008),
  band(0.008, 446, 327, 0.059, 0.019, 0.008),
  bend(0.01, 303, 81, 0.012, 0.155, 0.019, 0.023, 0.052),
  band(0.016, 166, 108, 0.037, 0.061, 0.023),
  band(0.023, 86, 72, 0.031, 0.088, 0.052),
  band(0.043, 268, 153, 0.018, 0.045, 0.018),
  band(0.089, 92, 48, 0.031, 0.148, 0.051),
  band(0.116, 3440, 1970, 0.037, 0.009, 0.007),
  band(0.121, 6230, 3740, 0.043, 0.008, 0.003),
  band(0.132, 10890, 4530, 0.011, 0.009, 0.003),
  band(0, 3570, 1730, 0.078, 0.0023, 0.0004),
  band(0.138, 116, 84, 0.019, 0.134, 0.036),
]
const odin = [
  [0, -13400, 0.194, 0.011, 2460],
  band(0.002, 6460, 5510, 0.04, 0.014, 0.008),
  band(0.003, 2840, 1350, 0.033, 0.017, 0.009),
  band(0.006, 958, 537, 0.046, 0.021, 0.008),
  band(0.008, 672, 242, 0.045, 0.024, 0.012),
  bend(0.009, 331, 74, 0.016, 0.149, 0.027, 0.028, 0.026),
  band(0.014, 358, 193, 0.042, 0.024, 0.014),
  band(0.019, 174, 79, 0.043, 0.041, 0.024),
  band(0.031, 92, 54, 0.038, 0.082, 0.041),
  band(0.046, 458, 264, 0.027, 0.029, 0.012),
  band(0.064, 56, 41, 0.036, 0.133, 0.058),
  band(0.097, 124, 76, 0.016, 0.102, 0.054),
  band(0.143, 43, 22, 0.018, 0.135, 0.076),
  band(0, 5170, 3280, 0.073, 0.0024, 0.0004),
  band(0.111, 88, 50, 0.019, 0.145, 0.063),
]

const strikes = {
  classic: strike(127, 578, 4380, 27, 0.81, 0.82),
  classicBurst: strike(99, 431, 3510, 42, 0.96, 1, 'scatter'),
  shorty: strike(96, 644, 3870, 38, 0.85, 0.93, 'scatter'),
  frenzy: strike(158, 714, 5320, 17, 0.72, 0.75),
  ghost: strike(111, 462, 2140, 25, 0.36, 0.74, 'soft'),
  bandit: strike(116, 383, 5540, 32, 0.91, 0.91),
  sheriff: strike(83, 337, 3970, 47, 1, 1.05, 'ring'),
  stinger: strike(137, 537, 4790, 16, 0.75, 0.76),
  spectre: strike(118, 685, 2640, 19, 0.4, 0.7, 'soft'),
  bucky: strike(71, 309, 3620, 56, 0.94, 1.09, 'scatter'),
  judge: strike(88, 423, 2890, 35, 0.84, 0.96, 'scatter'),
  bulldog: strike(108, 446, 4030, 23, 0.88, 0.95),
  guardian,
  phantom,
  vandal: strike(91, 312, 3670, 34, 1, 1),
  warden: strike(72, 388, 4940, 38, 0.9, 1.05),
  marshal,
  outlaw,
  operator,
  ares,
  odin,
}
const strikeCues = Object.fromEntries(Object.entries(strikes).map(([id, layers]) => ['strike_' + id, layers]))
const strikeLayers = new Set(Object.values(strikes))
// Rotate the texture independently for each sound. A gliding fundamental
// stays in phase with its own onset, while the noisy layers change on repeats.
const strikeSeeds = new Map([
  [guardian, [64, 109, 38]],
  [phantom, [59, 122, 28]],
  [marshal, [13, 72, 66]],
  [outlaw, [23, 58, 46]],
  [operator, [21, 80, 105]],
  [ares, [6, 98, 47]],
  [odin, [106, 20, 102]],
])

// Distinct middle accents for the 14 entrances without captured sound.
// Each row shapes the woody body, bright edge, second beat and cloth decay.
// The shared lift and settle still land on their original animation marks.
const drawVoices = {
  bandit: [848, 6540, 0.013, 0.028],
  spectre: [550, 3670, 0.017, 0.032],
  bucky: [327, 4430, 0.049, 0.063],
  judge: [425, 3170, 0.038, 0.053],
  bulldog: [682, 5600, 0.024, 0.041],
  guardian: [542, 5280, 0.051, 0.053],
  warden: [475, 5220, 0.035, 0.064],
  phantom: [403, 3640, 0.035, 0.044],
  vandal: [603, 4860, 0.044, 0.058],
  marshal: [792, 7160, 0.026, 0.042],
  outlaw: [537, 5060, 0.063, 0.046],
  operator: [312, 4780, 0.069, 0.076],
  ares: [445, 5740, 0.028, 0.071],
  odin: [302, 3320, 0.06, 0.082],
}
const drawCues = Object.fromEntries(Object.entries(drawVoices).map(([id, [low, high, gap, length]]) => [
  'equipSnap_' + id,
  [
    band(0, high, high * 0.52, 0.066, 0.024),
    band(0.004, low, low * 0.64, 0.047, 0.022),
    band(gap, high * 0.72, high * 0.17, 0.053, 0.026),
    bend(gap, low * 3.3, low * 2.7, 0.017, 0.014, 0.001, 0.024),
    ...brush(gap + 0.009, 0.43, high / 5510, length),
  ],
]))

// The two late bright accents previously baked into Marshal's single
// buffer follow the hand now. They fade on a cut without spoiling the tail.
const cycleSounds = {
  reloadBucky: [
    band(0, 4310, 1450, 0.068, 0.016),
    band(0.002, 627, 463, 0.064, 0.021),
    band(0.014, 2070, 862, 0.037, 0.011),
    ...brush(0.03, 0.49, 0.84, 0.04),
  ],
  reloadMarshal: [
    band(0, 5840, 2010, 0.062, 0.012),
    band(0.002, 1620, 756, 0.052, 0.018),
    bend(0.011, 3245, 2967, 0.012, 0.014, 0.002, 0.023),
    ...links(0.014, 0.46, 0.89),
    ...brush(0.033, 0.36, 1.07, 0.032),
  ],
  marshalSweep: [
    band(0, 8430, 6010, 0.038, 0.011),
    ...brush(0.003, 0.45, 1.22, 0.027),
    band(0.034, 3270, 2510, 0.055, 0.012, 0.005),
    band(0.044, 1030, 763, 0.046, 0.028, 0.002),
  ],
  marshalSettle: [
    band(0, 5930, 4180, 0.062, 0.018, 0.002),
    band(0.006, 623, 314, 0.043, 0.028),
    band(0.012, 2870, 340, 0.022, 0.021),
    bend(0.003, 4112, 3837, 0.007, 0.015, 0.002, 0.025),
  ],
  buckySweep: [
    band(0, 5020, 2310, 0.067, 0.023),
    band(0.002, 478, 313, 0.052, 0.026),
    ...brush(0.003, 0.86, 0.81, 0.043),
    band(0.061, 1800, 723, 0.043, 0.025),
    band(0.064, 6350, 2810, 0.042, 0.015),
  ],
  buckySettle: [
    band(0, 3710, 2170, 0.073, 0.02),
    band(0.002, 371, 290, 0.068, 0.034),
    bend(0.002, 508, 181, 0.009, 0.041, 0.003, 0.025),
    band(0.017, 5590, 1820, 0.056, 0.017),
    ...links(0.023, 0.45, 0.68),
  ],
}

// [delay, Hz, level, decay, optional end Hz or low cut, optional glide time]
// Negative Hz selects filtered noise. All times are in seconds.
const cues = {
  ...strikeCues,
  ...drawCues,
  ...cycleSounds,
  // Broad low body underneath a dry crack. The energy in the upper
  // bands falls away well before the diffused, woody midrange does.
  pulse: [
    [0, -10100, 0.63, 0.006, 1520],
    band(0, 3650, 1350, 0.165, 0.013),
    band(0, 730, 850, 0.125, 0.018),
    [0, 413, 0.27, 0.022, 162, 0.003],
    band(0.003, 296, 153, 0.122, 0.041, 0.004),
    band(0.004, 122, 97, 0.086, 0.034, 0.017),
    bend(0.003, 179, 77, 0.021, 0.208, 0.026, 0.036),
    band(0.006, 3360, 715, 0.053, 0.039),
    band(0.021, 624, 317, 0.051, 0.024),
    band(0.027, 242, 67, 0.089, 0.028, 0.014),
    band(0.038, 102, 82, 0.087, 0.022, 0.022),
    band(0.061, 3350, 1490, 0.059, 0.018, 0.012),
    band(0.066, 770, 680, 0.033, 0.046, 0.021),
    band(0.091, 493, 193, 0.022, 0.124, 0.055),
    band(0.116, 274, 172, 0.017, 0.113, 0.041),
    band(0.123, 3140, 1640, 0.017, 0.031, 0.015),
    band(0.125, 1245, 468, 0.014, 0.046, 0.016),
  ],
  pulse2: [
    band(0, 7450, 3110, 0.094, 0.006),
    band(0.001, 1740, 1180, 0.1, 0.015),
    band(0.002, 468, 170, 0.093, 0.037),
    bend(0, 396, 73, 0.013, 0.354, 0.018, 0.042),
    band(0.004, 286, 197, 0.127, 0.021),
    band(0.011, 125, 82, 0.115, 0.029, 0.023),
    bend(0.017, 104, 59, 0.033, 0.129, 0.052, 0.024),
    bend(0.009, 1120, 621, 0.027, 0.103, 0.016, 0.039),
    band(0.05, 743, 239, 0.042, 0.077, 0.021),
    band(0.064, 5770, 2310, 0.028, 0.021),
    band(0.122, 935, 213, 0.027, 0.064, 0.013),
    band(0.105, 1960, 519, 0.016, 0.037, 0.009),
    band(0.11, 5010, 2260, 0.015, 0.039),
  ],
  pulseBurst: [
    band(0, 2840, 2120, 0.113, 0.018),
    band(0.002, 437, 145, 0.153, 0.039),
    band(0.005, 294, 128, 0.122, 0.029),
    bend(0.003, 261, 79, 0.014, 0.302, 0.027, 0.046),
    bend(0.009, 1340, 682, 0.018, 0.086, 0.009, 0.047),
    band(0.016, 4600, 2340, 0.066, 0.019),
    band(0.023, 227, 316, 0.131, 0.036, 0.018),
    band(0.045, 98, 124, 0.132, 0.037, 0.027),
    band(0.057, 706, 298, 0.059, 0.087, 0.028),
    band(0.098, 5280, 1450, 0.04, 0.034),
    band(0.179, 990, 226, 0.019, 0.058, 0.039),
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
  // Each reload accent is driven by the game clock. No sound is
  // scheduled over a future movement that can be interrupted or paused.
  reload: [...brush(0, 0.53), ...brush(0.117, 0.38, 1.16)],
  reloadLift: [
    ...brush(0, 0.57, 1.1),
    band(0.027, 1170, 697, 0.062, 0.029),
    band(0.036, 7010, 2620, 0.039, 0.036),
    ...links(0.082, 0.38, 0.8),
  ],
  reloadTurn: [...brush(0, 0.68, 1.06), ...links(0.095, 0.44, 0.92)],
  reloadSnap: [
    band(0, 5840, 2460, 0.069, 0.024),
    band(0.003, 284, 274, 0.071, 0.037),
    ...brush(0.034, 0.81),
    band(0.095, 3580, 970, 0.054, 0.037),
    ...brush(0.201, 0.6, 0.8),
  ],
  reloadReturn: [
    ...brush(0, 0.75),
    band(0.08, 3480, 2460, 0.073, 0.022),
    ...brush(0.143, 0.46, 1.46),
    band(0.24, 3210, 999, 0.056, 0.023),
  ],
  reload2: [...brush(0, 0.56, 1.46), band(0.072, 6370, 2180, 0.035, 0.039)],
  reloadLift2: [
    ...brush(0, 0.7, 1.43),
    bend(0.026, 3960, 3380, 0.039, 0.014, 0.022, 0.03),
    band(0.059, 9170, 720, 0.051, 0.054),
  ],
  reloadTurn2: [...brush(0, 0.76, 0.85), ...links(0.051, 0.48, 1.04)],
  reloadSnap2: [
    band(0, 1760, 577, 0.076, 0.023),
    band(0.014, 7010, 2330, 0.048, 0.032),
    bend(0.017, 1483, 1770, 0.045, 0.013, 0.018, 0.023),
    band(0.027, 5740, 421, 0.038, 0.043, 0.029),
    band(0.13, 3550, 1230, 0.048, 0.03),
  ],
  reloadReturn2: [...brush(0, 0.76, 1.26), ...links(0.054, 0.49, 1.22), band(0.12, 8360, 670, 0.049, 0.038)],
  ready: [...brush(0, 0.48, 0.95, 0.036), band(0.021, 1370, 493, 0.021, 0.016)],
  ...jumps,
  ...steps,
  // Materialisation: a metallic latch, a falling low pulse under a
  // widening hiss, then a much quieter release in the midrange.
  spawn: [
    bend(0, 894, 485, 0.019, 0.043, 0.006, 0.018),
    band(0.001, 668, 260, 0.028, 0.013, 0.006),
    bend(0, 3710, 3900, 0.014, 0.03, 0.007, 0.037),
    bend(0.006, 7750, 7686, 0.015, 0.026, 0.016, 0.028),
    band(0.009, 3970, 340, 0.014, 0.02, 0.011),
    band(0.012, 574, 88, 0.031, 0.022, 0.008),
    bend(0.018, 4530, 4600, 0.027, 0.023, 0.021, 0.027),
    bend(0.03, 148, 54, 0.046, 0.049, 0.064, 0.108),
    band(0.031, 441, 285, 0.013, 0.102, 0.048),
    band(0.009, 7840, 4690, 0.013, 0.104, 0.029),
    band(0.032, 5300, 2850, 0.017, 0.07, 0.081),
    band(0.052, 3210, 1380, 0.011, 0.092, 0.049),
    band(0.071, 834, 143, 0.008, 0.04, 0.024),
    band(0.092, 5640, 270, 0.01, 0.034, 0.041),
    band(0.115, 7010, 760, 0.009, 0.038, 0.031),
    band(0.154, 351, 257, 0.005, 0.077, 0.02),
    band(0.206, 2870, 1640, 0.006, 0.036, 0.077),
  ],
  // Every marker is dispatched by the animation clock. No late clack
  // remains queued when the player changes slots mid-gesture.
  swap: [...brush(0, 0.41, 0.76, 0.028), band(0.004, 374, 360, 0.027, 0.013)],
  equipLift: [...brush(0, 0.52), ...brush(0.153, 0.43, 0.84), ...links(0.235, 0.19, 0.7)],
  equipLift2: [...brush(0, 0.83, 1.36), band(0.014, 6430, 1360, 0.047, 0.026)],
  equipSnap: [
    band(0, 5020, 2310, 0.051, 0.053),
    band(0.021, 4760, 580, 0.037, 0.023),
    band(0.047, 3380, 1530, 0.054, 0.037, 0.023),
    band(0.059, 614, 239, 0.027, 0.021),
    ...brush(0.058, 0.41, 0.9),
  ],
  equipSettle: [
    band(0, 4780, 3510, 0.086, 0.032),
    band(0.008, 918, 515, 0.035, 0.016),
    band(0.011, 2480, 1280, 0.044, 0.033),
    band(0.021, 6220, 1380, 0.045, 0.021),
    ...brush(0.061, 0.32, 1.04, 0.028),
  ],
  equipSnap2: [
    band(0, 2670, 1560, 0.074, 0.017),
    band(0.006, 7140, 2980, 0.078, 0.024),
    bend(0.008, 1960, 2218, 0.021, 0.009, 0.009, 0.017),
    band(0.018, 5210, 389, 0.033, 0.044),
    band(0.042, 3700, 613, 0.031, 0.032),
  ],
  equipSettle2: [
    band(0, 774, 354, 0.053, 0.018),
    band(0.004, 8340, 2790, 0.065, 0.024),
    bend(0.014, 2320, 2183, 0.025, 0.016, 0.017, 0.025),
    band(0.031, 3340, 1510, 0.051, 0.021),
  ],
  inspect: [
    ...brush(0.02, 0.25, 0.98, 0.125),
    ...brush(0.136, 0.46, 1.07, 0.065),
    ...brush(0.316, 0.31, 0.93),
    ...brush(0.449, 0.45, 1.08, 0.064),
  ],
  inspectTurn: [
    ...brush(0, 0.31, 1.14),
    band(0.079, 970, 390, 0.019, 0.024),
    ...brush(0.054, 0.49, 1.16, 0.055),
    ...brush(0.194, 0.29, 0.83, 0.092),
  ],
  inspectReturn: [...brush(0, 0.41, 1.33), ...brush(0.184, 0.54, 0.99, 0.073)],
  inspect2: [...brush(0.035, 0.28, 1.53, 0.137), ...brush(0.278, 0.46, 0.94, 0.098)],
  inspectTurn2: [
    ...brush(0, 0.39, 0.84, 0.034),
    band(0.011, 1460, 325, 0.016, 0.033),
    ...brush(0.556, 0.39, 1.25, 0.103),
  ],
  inspectReturn2: [...brush(0, 0.35, 0.77), ...brush(0.087, 0.4, 1.21, 0.068)],
  interact: [
    [0, -1930, 0.08, 0.012, 330],
    [0, 588, 0.089, 0.047],
    [0.052, 881, 0.078, 0.066],
  ],
  // C has separate press, release and bloom events. The delay to the
  // last two depends on simulation time and the path of this particular cast.
  cloud: [
    ...brush(0, 0.56, 1.27, 0.043),
    air(0, 0.027, 0.029, 0.23, 331, 2510),
    air(0.013, 0.107, 0.03, 0.19, 155, 3200, 0.13, 0.7),
    bend(0.019, 324, 769, 0.094, 0.021, 0.094, 0.026),
  ],
  cloudRelease: [
    band(0, 4160, 2170, 0.068, 0.014),
    air(0, 0.013, 0.054, 0.35, 154, 3320, 0.62, 0.18),
    bend(0, 253, 88, 0.035, 0.124, 0.009, 0.051),
    air(0.003, 0.042, 0.106, 0.19, 920, 6290, 0.36, 0.17),
    band(0.035, 1630, 180, 0.038, 0.058, 0.024),
    air(0.077, 0.061, 0.068, 0.103, 250, 3160),
  ],
  cloudBloom: [
    bend(0, 167, 54, 0.058, 0.118, 0.023, 0.107),
    band(0, 472, 317, 0.061, 0.053, 0.014),
    air(0, 0.057, 0.18, 0.52, 67, 1180),
    air(0.02, 0.101, 0.137, 0.24, 710, 4100),
    air(0.14, 0.145, 0.201, 0.23, 140, 1950, 0.75, 0.15),
    air(0.19, 0.065, 0.188, 0.085, 1760, 6100),
  ],
  lift: [
    // A quick intake under the hands, then pressure at the start of ascent.
    ...brush(0, 0.5, 0.96, 0.043),
    air(0, 0.079, 0.032, 0.22, 170, 2460, 0.1, 0.57),
    band(castTimes.liftDelay, 412, 377, 0.074, 0.056, 0.004),
    bend(castTimes.liftDelay, 217, 61, 0.029, 0.18, 0.01, 0.084),
    air(castTimes.liftDelay, 0.022, 0.121, 0.55, 78, 1930),
    air(castTimes.liftDelay + 0.009, 0.095, 0.155, 0.24, 430, 3650, 0.14, 0.86),
    bend(castTimes.liftDelay + 0.017, 255, 1041, 0.22, 0.022, 0.134, 0.126),
    air(castTimes.liftDelay + 0.055, 0.15, 0.111, 0.148, 1520, 7260, 0.17, 0.81),
    air(castTimes.liftDelay + 0.18, 0.145, 0.093, 0.125, 330, 4200),
  ],
  tailwind: [
    air(0, 0.03, 0.075, 0.26, 200, 3300),
    [0, 313, 0.073, 0.098, 138, 0.044],
    air(0.078, 0.174, 0.118, 0.21, 100, 1750, 0.11, 0.85),
    air(0.257, 0.625, 0.086, 0.152, 570, 3350, 0.16, 0.94),
    bend(0.362, 321, 721, 0.45, 0.013, 0.522, 0.083),
    // A short high accent marks the first valid recast.
    band(castTimes.prime, 3620, 1260, 0.075, 0.021),
    bend(castTimes.prime, 779, 1153, 0.025, 0.057, 0.006, 0.056),
    band(castTimes.prime + 0.013, 2070, 135, 0.032, 0.049),
    air(castTimes.prime, 0.029, 0.067, 0.24, 430, 4370),
    // Overlap separate gusts so the sustained bed has no loop seam.
    ...Array.from({ length: Math.ceil(tailwindDuration / 0.55) }, (_, i) =>
      air(0.34 + 0.55 * i, 0.52, 0.49, 0.092 + 0.014 * Math.sin(i * 2.3),
        190 + 60 * (i % 2), 1220 + 360 * Math.sin(i * 1.7), 0.66, 0.44),
    ),
    ...[3, 2, 1].flatMap((left) => [
      air(tailwindDuration - left, 0.048, 0.09, 0.13, 460, 3980),
      band(tailwindDuration - left, 1280, 134, 0.019, 0.062),
    ]),
  ],
  storm: summon(false),
  stormResume: summon(true),
  stormReturn: [
    // Leave the first 45 ms clear for the contact. The inward sweep
    // resolves before the next single throw.
    air(0.045, 0.074, 0.051, 0.215, 600, 4140, 0.16, 0.79),
    bend(0.057, 936, 1859, 0.038, 0.043, 0.06, 0.052),
    band(0.092, 3940, 473, 0.052, 0.042, 0.021),
    bend(0.111, 2214, 2262, 0.016, 0.025, 0.012, 0.038),
  ],
  wind: [
    band(0, 1800, 1250, 0.087, 0.025),
    bend(0, 194, 54, 0.057, 0.167, 0.012, 0.097),
    air(0, 0.017, 0.154, 0.61, 102, 1610, 0.4, 0.73),
    air(0.003, 0.036, 0.101, 0.32, 510, 4900),
    air(0.037, 0.081, 0.086, 0.155, 1250, 6800, 0.23, 0.72),
    air(0.096, 0.086, 0.048, 0.31, 84, 1390),
  ],
  windStop: [
    bend(0, 152, 69, 0.027, 0.125, 0.009, 0.042),
    band(0, 689, 324, 0.056, 0.039, 0.011),
    air(0, 0.017, 0.062, 0.328, 211, 2760, 0.74, 0.18),
    air(0.042, 0.054, 0.089, 0.117, 721, 4610),
    ...brush(0.098, 0.47, 0.81, 0.041),
  ],
  blade: [
    air(0, 0.013, 0.051, 0.31, 400, 5050),
    [0.004, 252, 0.072, 0.033, 98, 0.018],
    [0.009, 1650, 0.038, 0.059, 820, 0.047],
    air(0.012, 0.034, 0.052, 0.17, 1300, 7130, 0.77, 0.13),
    band(0.018, 5270, 290, 0.038, 0.036),
    [0.028, 2620, 0.021, 0.056],
  ],
  // A single bounded voice for the fan even with five simultaneous releases.
  bladeVolley: [
    band(0, 2790, 1930, 0.111, 0.017),
    air(0, 0.014, 0.061, 0.44, 132, 3820, 0.4, 0.24),
    bend(0.001, 274, 76, 0.022, 0.158, 0.012, 0.049),
    ...[1924, 2854, 4231].flatMap((hz, i) => [
      band(0.006 + i * 0.011, hz, 427, 0.057, 0.034),
      air(0.009 + i * 0.011, 0.015, 0.047, 0.168, 880, 7070),
    ]),
    air(0.048, 0.053, 0.071, 0.166, 370, 5090),
  ],
  tideDraw: [
    ...links(0, 1.18, 1.07),
    band(0.006, 6730, 1020, 0.065, 0.015),
    bend(0.031, 1660, 937, 0.037, 0.047, 0.05, 0.028),
    band(0.045, 1200, 534, 0.056, 0.027, 0.033),
    ...spray(0.064, 0.57, 0.98),
    bend(0.081, 156, 59, 0.029, 0.054, 0.014, 0.027),
  ],
  tideDrawReel: [
    ...brush(0.008, 0.55, 0.72, 0.043),
    band(0.026, 1690, 558, 0.044, 0.026, 0.021),
    ...links(0.049, 0.48, 0.81),
    ...brush(0.151, 0.54, 0.65, 0.03),
    band(0.172, 2073, 693, 0.035, 0.036),
  ],
  tideDrawCatch: [
    band(0, 1375, 452, 0.043, 0.019),
    band(0.012, 4380, 940, 0.028, 0.032),
    ...links(0.016, 0.68),
    ...spray(0.073, 0.96, 1.06),
    bend(0.044, 103, 62, 0.025, 0.047, 0.053, 0.036),
  ],
  tideLight: sweep(false),
  tideLightBack: [...sweep(false), ...links(0.035, 0.35, 1.15), band(0.125, 6100, 231, 0.042, 0.037)],
  tideLightCross: [...sweep(false), band(0.08, 352, 276, 0.082, 0.035, 0.021), ...spray(0.182, 0.44, 0.81)],
  tideHeavy: [
    ...sweep(true),
    band(0.063, 3800, 1700, 0.061, 0.049, 0.031),
    air(0.097, 0.053, 0.069, 0.278, 380, 2900),
    ...spray(0.165, 0.83, 1.08),
    ...links(0.294, 0.51, 1.19),
    band(0.318, 9110, 579, 0.022, 0.057),
  ],
  tideSpin: [
    ...links(0.006, 0.51, 1.08),
    bend(0.004, 167, 73, 0.046, 0.051, 0.061, 0.032),
    band(0.013, 12960, 2850, 0.041, 0.079, 0.091),
    ...spray(0.05, 0.57),
    band(0.116, 2270, 1120, 0.022, 0.047),
    ...spray(0.169, 0.32, 1.12),
  ],
  tideOrbit: orbit(1),
  tideOrbitBack: orbit(0.92),
  tideOrbitLift: orbit(1.09),
  tideBoost: [
    ...links(0, 0.42, 1.02),
    band(0.014, 3120, 1220, 0.041, 0.024, 0.023),
    bend(0.012, 1270, 2300, 0.039, 0.022, 0.022, 0.027),
    ...spray(0.038, 0.37, 0.92),
  ],
  tideThrow: [
    ...links(0.004, 0.42, 1.07),
    air(0, 0.057, 0.048, 0.264, 274, 2470),
    band(0.013, 6470, 2180, 0.052, 0.043, 0.041),
    bend(0.014, 347, 141, 0.024, 0.074, 0.043, 0.039),
    ...links(0.073, 0.47, 1.08),
  ],
  tideReel: [
    air(0, 0.062, 0.04, 0.131, 584, 2510),
    band(0.011, 10940, 2770, 0.034, 0.072, 0.077),
    ...links(0.037, 0.36, 1.1),
    ...spray(0.073, 0.42, 1.14),
    bend(0.024, 186, 72, 0.032, 0.052, 0.077, 0.05),
    band(0.184, 492, 164, 0.019, 0.051, 0.039),
    ...links(0.277, 0.29, 1.09),
    bend(0.258, 98, 53, 0.014, 0.035, 0.039, 0.044),
    band(0.254, 8320, 1460, 0.018, 0.043, 0.04),
  ],
  tideCatch: [
    band(0, 549, 370, 0.048, 0.027),
    bend(0, 190, 74, 0.024, 0.076, 0.016, 0.038),
    ...spray(0.002, 0.51, 1.13),
    band(0.008, 9630, 3120, 0.046, 0.025, 0.008),
    ...links(0.042, 0.51, 1.16),
    band(0.053, 8860, 218, 0.018, 0.088),
  ],
  slash: [
    [0, -2900, 0.19, 0.12, 250],
    [0.052, -6100, 0.14, 0.047, 1400],
    [0.08, 1420, 0.08, 0.16, 780, 0.085],
  ],
  click: [
    [0, 960, 0.08, 0.021, 580],
    [0, -2500, 0.066, 0.012, 380],
  ],
  hurt: [
    band(0, 1540, 1270, 0.135, 0.022),
    [0.006, 172, 0.26, 0.075, 62, 0.022],
    band(0.018, 260, 213, 0.14, 0.092, 0.012),
  ],
  death: [
    band(0, 930, 760, 0.19, 0.064),
    [0, 187, 0.26, 0.19, 44, 0.06],
    band(0.02, 148, 100, 0.17, 0.23, 0.04),
    [0.085, 1480, 0.036, 0.3, 820, 0.22],
  ],
  respawn: [
    band(0, 1700, 1120, 0.045, 0.084, 0.055),
    [0.035, 392, 0.064, 0.085],
    [0.103, 587, 0.063, 0.103],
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

function bandpass(hz, width) {
  const omega = cycle * hz
  const alpha = (Math.sin(omega) * width) / (2 * hz)
  const b0 = alpha / (1 + alpha)
  const a1 = (2 * Math.cos(omega)) / (1 + alpha)
  const a2 = (alpha - 1) / (1 + alpha)
  return { b0, a1, a2 }
}

// Fixed-frequency bandpass driven by noise. Normalise for bandwidth so
// widening a resonance changes its texture without changing its loudness.
function renderBand(samples, offset, count, level, decay, hz, shape, noise) {
  const { b0, a1, a2 } = bandpass(hz, shape.width)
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

function layerEnd(at, decay, shape) {
  return at + (shape?.rise ?? 0) + (shape?.hold ?? 0) + decay * 6
}

function synth(context, layers, seed = layers.length) {
  // Stable timbres across sessions. Rendering a new cue does not consume
  // the simulation's random stream, regardless of idle-callback order.
  const noise = noiseGenerator(seed)
  const length =
    layers === cues.tailwind
      ? tailwindDuration
      : Math.max(...layers.map(([at, , , decay, , , shape]) => layerEnd(at, decay, shape)))
  const buffer = context.createBuffer(1, Math.ceil(length * rate), rate)
  const samples = buffer.getChannelData(0)
  for (const [at, hz, level, decay, end = hz, glide = 0.017, shape] of layers) {
    const offset = Math.floor(at * rate)
    const count = Math.min(samples.length - offset, Math.floor(layerEnd(0, decay, shape) * rate))
    if (shape?.width) {
      renderBand(samples, offset, count, level, decay, hz, shape, noise)
      continue
    }
    const high = 1 - Math.exp(-cycle * Math.abs(hz))
    const low = 1 - Math.exp(-cycle * end)
    if (shape && !shape.pitched) {
      renderPass(samples, offset, count, level, decay, high, low, shape, noise)
      continue
    }
    const rise = shape ? Math.round(shape.rise * rate) : 44
    const release = shape ? rise + Math.round((shape.hold ?? 0) * rate) : 0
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
      samples[offset + i] += sample * gain * Math.min(1, i / rise, (count - i) / 128)
      if (i >= release) gain *= amplitudeStep
    }
  }
  if (layers === cues.tailwind) {
    const fade = Math.round(rate * 0.15)
    for (let i = 0; i < fade; i++) samples[samples.length - 1 - i] *= i / fade
  }
  // Gentle saturation on the loudest transients only. Leave space for
  // simultaneous target feedback and preserve the quieter body of each tap.
  const ceiling = layers === cues.pulse || strikeLayers.has(layers) ? 0.78 : 0.86
  const knee = ceiling - 0.28
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i]
    if (Math.abs(v) > knee) samples[i] = Math.sign(v) * (knee + 0.28 * Math.tanh((Math.abs(v) - knee) / 0.28))
  }
  return buffer
}

const groundHz = 260
const glideHz = 989
const whisperHz = 3420
const whisperGain = 0.038

// Modulate the two ears independently. Integer cycles across the noise
// loop keep its envelope continuous; steering and gameplay random numbers
// must be unaffected by creating or muting an audio device.
function fillWind(data, ch) {
  const noise = noiseGenerator(529 + ch)
  // Update this slow envelope in 2 ms blocks on the first audio unlock.
  for (let i = 0; i < data.length; i += 64) {
    const phase = (i * cycle) / 3
    const amp = 0.94 + 0.14 * Math.sin(phase * 4 + ch) + 0.08 * Math.sin(phase * 13 - ch)
    const end = Math.min(data.length, i + 64)
    for (let j = i; j < end; j++) data[j] = noise() * amp
  }
}

function wind(context, output) {
  const buffer = context.createBuffer(2, rate * 3, rate)
  for (let ch = 0; ch < 2; ch++) {
    fillWind(buffer.getChannelData(ch), ch)
  }
  const source = context.createBufferSource()
  source.buffer = buffer
  source.loop = true
  const filter = context.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = groundHz
  filter.Q.value = 0.7
  const drift = context.createOscillator()
  drift.frequency.value = 0.105
  const depth = context.createGain()
  depth.gain.value = 122
  drift.connect(depth).connect(filter.frequency)
  const level = context.createGain()
  level.gain.value = 0
  source.connect(filter).connect(level).connect(output)
  // One noise source for both bands. The bright branch engages quickly as
  // the player enters drift and leaves before the softer body of the wind.
  const edge = context.createBiquadFilter()
  edge.type = 'bandpass'
  edge.frequency.value = whisperHz
  edge.Q.value = 0.94
  const whisper = context.createGain()
  whisper.gain.value = 0
  source.connect(edge).connect(whisper).connect(output)
  drift.start()
  source.start()
  return { gain: level.gain, frequency: filter.frequency, whisper: whisper.gain }
}

// Nominal, mono drift bed for the offline mix. Omit the room, outdoor
// background and slow oscillator, which depend on prior play time.
export function renderGlide(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) throw new RangeError('Invalid glide duration')
  const samples = new Float32Array(Math.round(rate * seconds))
  const data = new Float32Array(Math.min(samples.length, rate * 3))
  fillWind(data, 0)
  for (const [hz, q, gain, rise] of [
    [glideHz, 0.7, 0.137, 0.068],
    [whisperHz, 0.94, whisperGain, 0.03],
  ]) {
    const { b0, a1, a2 } = bandpass(hz, hz / q)
    const level = gain * b0
    let y1 = 0,
      y2 = 0
    for (let i = 0; i < samples.length; i++) {
      const x = data[i % data.length] - (i < 2 ? 0 : data[(i - 2) % data.length])
      const y = x + a1 * y1 + a2 * y2
      y2 = y1
      y1 = y
      const attack = 1 - Math.exp(-i / (rate * rise))
      samples[i] += y * level * attack * Math.min(1, (samples.length - 1 - i) / (rate * rise))
    }
  }
  return { samples, rate }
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
const equipment = [
  ...Object.keys(cycleSounds),
  'swap',
  'equipLift',
  'equipSnap',
  'equipSettle',
  'inspect',
  'inspectTurn',
  'inspectReturn',
  'reload',
  'reloadLift',
  'reloadTurn',
  'reloadSnap',
  'reloadReturn',
  'ready',
]
const skills = [
  'cloud',
  'cloudRelease',
  'cloudBloom',
  'lift',
  'wind',
  'windStop',
  'storm',
  'stormResume',
  'stormReturn',
  'blade',
  'bladeVolley',
]
const motions = [
  'tailwind',
  ...skills,
  ...equipment,
  ...Object.keys(drawCues),
  ...equipment.map((name) => name + '2').filter((key) => Object.hasOwn(cues, key)),
  'tideDrawReel',
  'tideDrawCatch',
  'tideOrbitBack',
  'tideOrbitLift',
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
]
const warmCues = ['spawn', ...Object.keys(steps), ...Object.keys(jumps), ...Object.keys(strikeCues), ...motions]
const maxVoices = 24
const breakSteps = [1, 1.06, 1.12, 1.19, 1.26]
const lightKeys = ['tideLight', 'tideLightBack', 'tideLightCross']
const orbitKeys = ['tideOrbit', 'tideOrbitBack', 'tideOrbitLift']

function cueKey(event, details, foot = 0) {
  if (event === 'pulse' || event === 'side' || event === 'burst') {
    const id = details.weaponId
    const burst = event === 'burst' || details.burst
    const legacy = details.legacySkin && (id === 'vandal' || id === 'classic')
    if (!legacy && Object.hasOwn(strikes, id))
      return 'strike_' + (id === 'classic' && burst ? 'classicBurst' : id)
    if (details.slot === 3) return 'pulse3'
    if (event !== 'pulse' || details.slot === 2 || id === 'classic') return burst ? 'pulseBurst' : 'pulse2'
    return 'pulse'
  }
  if (event === 'equipSnap' && Object.hasOwn(drawVoices, details.weaponId))
    return 'equipSnap_' + details.weaponId
  if (event === 'storm' && details.resume) return 'stormResume'
  if (event === 'blade' && details.burst && details.count !== 1) return 'bladeVolley'
  if (event === 'step' || event === 'land' || event === 'jump') {
    const floor = details.surface === 'wood' ? 'Wood' : details.surface === 'tile' ? 'Tile' : ''
    const variant = Number.isInteger(details.variant) ? details.variant : foot
    if (event === 'step' && variant > 0 && variant < gait.length) return event + floor + variant
    return event + floor
  }
  return event
}

function cueLevel(key, details) {
  const level = Number.isFinite(details.level) ? Math.max(0, Math.min(1, details.level)) : 1
  const count = Number.isInteger(details.count) ? Math.max(1, Math.min(5, details.count)) : 5
  return level * (key === 'bladeVolley' ? 0.7 + count * 0.06 : 1) * (details.quiet ? 0.26 : 1)
}

// Mono dry stems for an offline preview. They share the live synthesis
// code and use nominal pitch, independent of Web Audio or the device rate.
export function renderSkillCue(event, details = {}) {
  const key = cueKey(event, details)
  if (!Object.hasOwn(cues, key)) throw new RangeError('Unknown cue ' + event)
  const buffer = synth(
    {
      createBuffer(_, length) {
        const samples = new Float32Array(length)
        return { getChannelData: () => samples }
      },
    },
    cues[key],
    strikeSeeds.get(cues[key])?.[details.variant ?? 0],
  )
  const samples = buffer.getChannelData(0)
  const gain = cueLevel(key, details)
  if (gain !== 1) for (let i = 0; i < samples.length; i++) samples[i] *= gain
  return { samples, rate }
}

export function createSound(takes = {}) {
  let context, output, mix, room, breeze, recorded
  const inflection = noiseGenerator(54371)
  let pulses,
    nextPulse = 0
  const feedbackTime = new Map()
  let volume = 0.65,
    active = false,
    outside = false,
    drifting = false,
    foot = 0
  const buffers = new Map()
  const voices = new Map()
  const nextTake = new Map()

  // The preparation bed can outlive several hand actions. One bounded
  // source owns its complete timeline, independent of the short-voice pool.
  let preparation
  function tailwind(remaining) {
    if (!context) return
    if (preparation) {
      if (remaining > 0) return
      const { source, gate } = preparation
      preparation = null
      gate.gain.setTargetAtTime(0, context.currentTime, 0.003)
      source.stop(context.currentTime + 0.018)
    }
    if (!(remaining > 0) || !active) return
    const source = context.createBufferSource()
    const gate = context.createGain()
    source.buffer = cached('tailwind')
    source.connect(gate).connect(mix)
    source.onended = () => {
      if (preparation?.source === source) preparation = null
      source.disconnect()
      gate.disconnect()
    }
    preparation = { source, gate }
    source.start(0, Math.max(0, tailwindDuration - remaining))
  }

  function ambience(value, outdoor = outside, drift = false) {
    const glide = !!(value && drift)
    const changed = active !== !!value || outside !== !!outdoor || drifting !== glide
    active = !!value
    outside = !!outdoor
    drifting = glide
    if (!active) {
      tailwind(0)
      recorded?.stopAll()
      fadeVoices((v) => v.skill)
    }
    if (!context || (!active && !breeze) || (!changed && breeze)) return
    breeze ??= wind(context, mix)
    // Keep the ground bed below sole friction without changing the flight mix.
    const ground = outside ? 0.027 : 0.013
    const intensity = drifting ? (outside ? 0.211 : 0.17) : ground
    const fade = !active ? 0.065 : drifting ? 0.068 : 0.14
    breeze.frequency.setTargetAtTime(drifting ? glideHz : groundHz, context.currentTime, fade)
    breeze.gain.setTargetAtTime(active ? intensity : 0, context.currentTime, fade)
    breeze.whisper.setTargetAtTime(drifting ? whisperGain : 0, context.currentTime, drifting ? 0.03 : 0.046)
  }

  function cached(key, take = 0) {
    const id = take ? key + ':' + take : key
    if (!buffers.has(id)) buffers.set(id, synth(context, cues[key], strikeSeeds.get(cues[key])?.[take]))
    return buffers.get(id)
  }

  // Keep synthesis off the first control event. Older engines can render
  // one buffer at a time between frames, with on-demand playback throughout.
  function warmMotion(i = 0, take = 0) {
    if (!context || i >= warmCues.length) return
    const render = () => {
      if (!context) return
      const key = warmCues[i]
      cached(key, take)
      if (take + 1 < (strikeSeeds.get(cues[key])?.length ?? 1)) warmMotion(i, take + 1)
      else warmMotion(i + 1)
    }
    if (window.requestIdleCallback) window.requestIdleCallback(render, { timeout: 180 })
    else window.setTimeout?.(render, 24)
  }

  // Local gesture interruptions, collisions and pausing have independent
  // lifetimes. Preserve target feedback and allow each voice to fade once.
  function fadeVoices(matches) {
    if (!context) return
    const now = context.currentTime
    for (const [source, voice] of voices) {
      if (!voice.envelope || !matches(voice)) continue
      voice.envelope.setTargetAtTime(0, now, 0.003)
      source.stop(now + 0.018)
      voice.envelope = null
    }
  }

  function stopAction() {
    recorded?.stopAction()
    fadeVoices((v) => v.action)
  }

  function play(event, details = {}) {
    if (!context || !volume) return
    let key = cueKey(event, details, foot)
    if (!Object.hasOwn(cues, key)) return
    const level = cueLevel(key, details)
    if (!level) return
    if (event === 'pulse' && recorded?.fire(details)) return
    const skill = skills.includes(event)
    if (event === 'windStop') fadeVoices((v) => v.event === 'wind')
    const slot = details.slot === 2 || details.slot === 3 ? details.slot : 1
    if ((event === 'hit' || event === 'head') && (details.fx === 'slash' || details.fx === 'heavy'))
      key = 'bladeHit'
    if (event === 'tideLight' && Number.isInteger(details.stroke)) key = lightKeys[details.stroke] ?? event
    if (event === 'tideOrbit' && Number.isInteger(details.turn)) key = orbitKeys[Math.abs(details.turn) % 3]
    if (event === 'tideReel' && details.clip === 'draw') key = 'tideDrawReel'
    if (event === 'tideCatch' && details.clip === 'draw') key = 'tideDrawCatch'
    if (slot === 2 && equipment.includes(event) && Object.hasOwn(cues, key + '2')) key += '2'
    // A grouped hit may contain several contacts in the same simulation tick.
    // Avoid doubling an identical waveform while keeping the head accent.
    if (event === 'down' || event === 'head' || event === 'hit') {
      if (context.currentTime - feedbackTime.get(event) < 0.008) return
      feedbackTime.set(event, context.currentTime)
    }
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
    } else if (strikeSeeds.has(cues[key])) {
      const take = nextTake.get(key) ?? 0
      source.buffer = cached(key, take)
      nextTake.set(key, (take + 1) % strikeSeeds.get(cues[key]).length)
    } else source.buffer = cached(key)
    if (event === 'step' || event === 'jump' || event === 'land') {
      source.playbackRate.value = 1 + inflection() * 0.026
    } else if (event === 'pulse' || event === 'side' || event === 'burst') {
      const spread = key === 'pulse' ? 0.016 : 0.028
      source.playbackRate.value = 1 + inflection() * spread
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
      // Preserve the placement of the softer secondary accents within
      // the animation, even when a slot uses a different source buffer.
      source.playbackRate.value = 1 + (Math.random() - 0.5) * 0.024
    } else if (skill) {
      // Only the short releases vary in pitch. Cast timings must not
      // drift relative to the hand poses or the end of movement.
      source.playbackRate.value = event === 'blade' ? 1 + inflection() * 0.037 : 1
    } else if (motions.includes(event)) {
      const spread = event === 'tideSpin' ? 0.052 : 0.023
      source.playbackRate.value = 1 + (Math.random() * 2 - 1) * spread
    }

    const naturalPan = event === 'step' ? (foot % 2 ? 0.04 : -0.04) : 0
    if (event === 'step') foot = (foot + 1) % gait.length
    const requested = Number.isFinite(details.pan) ? Math.max(-1, Math.min(1, details.pan)) : naturalPan
    const pan = key === 'bladeVolley' ? requested * 0.28 : requested
    const direct = interfaceCues.has(event) || (details.outdoor ?? outside)
    let tail = source,
      envelope
    const action = equipment.includes(event) || event.startsWith('tide') || event === 'storm'
    const nodes = [source]
    if (level < 1) {
      const gain = context.createGain()
      gain.gain.value = level
      if (action || skill) envelope = gain.gain
      nodes.push(gain)
      tail = tail.connect(gain)
    }
    if (pan && context.createStereoPanner) {
      const panner = context.createStereoPanner()
      panner.pan.value = pan
      // The starting side reaches the centre with the pressure peak, then
      // crosses the listener. A mirrored grip only needs the opposite pan.
      if (event === 'cloudRelease' || event === 'blade') {
        const when = context.currentTime
        panner.pan.setValueAtTime(pan, when)
        panner.pan.linearRampToValueAtTime(0, when + (event === 'cloudRelease' ? 0.128 : 0.065))
      } else if (event === 'wind' || event === 'windStop') {
        const when = context.currentTime
        if (event === 'wind') {
          panner.pan.setValueAtTime(0.3 * pan, when)
          panner.pan.linearRampToValueAtTime(pan, when + 0.054)
          panner.pan.linearRampToValueAtTime(0.62 * pan, when + dashDuration)
        } else {
          panner.pan.setValueAtTime(0.8 * pan, when)
          panner.pan.linearRampToValueAtTime(0, when + 0.136)
        }
      } else if (event === 'tideLight' || event === 'tideHeavy') {
        const when = context.currentTime
        panner.pan.setValueAtTime(pan, when)
        panner.pan.linearRampToValueAtTime(0, when + sweepCrest[event])
        panner.pan.linearRampToValueAtTime(-0.85 * pan, when + (event === 'tideHeavy' ? 0.24 : 0.18))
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
    if ((action || skill) && !envelope) {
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
    voices.set(source, { release, envelope, action, skill, event })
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
          recorded = createRecordedAudio(context, mix, takes)
          // Warm the common cues before the first interaction. Synthesis
          // should never compete with the first tap or head contact.
          // Each pass gets an independent noise texture, already rendered.
          pulses = [15, 58, 101, 144].map((seed) => synth(context, cues.pulse, seed))
          for (const key of ['pulse2', 'pulseBurst', 'head', 'hit', 'bladeHit', 'down']) cached(key)
          warmMotion()
          ambience(active, outside, drifting)
        }
        if (context.state !== 'running') context.resume().catch(() => {})
      } catch {
        // Gameplay remains available if the device disallows audio.
        context?.close?.().catch(() => {})
        context = null
        recorded = null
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
    prepare: id => volume && recorded?.warm(id),
    captured: replay => recorded?.has(replay),
    sync: (replay, clock) => recorded?.sync(volume ? replay : null, clock),
    tailwind,
    ambience,
  }
}
