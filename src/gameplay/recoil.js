// Fitted visual/aim response for this browser range. Each row contains sampled
// rise after a shot, a short camera pulse and its lifetime, and the number of
// sustained intervals before the next shot reaches its spread endpoint.
// Published constraints and assumptions are listed in docs/arsenal-sources.md.
function curve(rise, pulse, decay, intervals, extra = {}) {
  return { rise, pulse, decay, intervals, ...extra }
}
const rifleSwitch = { chance: 0.10, turn: 0.60 }
// Screen movement sampled against stationary scenery. The single-shot
// camera trace can end well before the precision penalty clears. Peak is
// in degrees, trace in fractions of that peak, carry caps the *previous*
// camera excursion retained on another tap (also in degrees).
function sidearm(rise, peak, trace, carry, intervals, extra) {
  return curve(rise, peak, (trace.length - 1) / 30, intervals, { trace, carry, ...extra })
}
export const responses = {
  classic: sidearm([0, 0.23, 0.58, 1.06, 1.66, 2.26, 2.6], 0.72,
    [1, 0.84, 0.69, 0.54, 0.36, 0.22, 0.1, 0], 1.15, 5, { returnTime: 0.31, width: 0.61 }),
  classicBurst: sidearm([0, 0.75, 1.48, 2.65, 3.25], 0.76,
    [1, 0.95, 0.91, 0.87, 0.8, 0.75, 0.69, 0.65, 0.6, 0.55, 0.51, 0.45, 0.4, 0.35, 0.2, 0.08, 0],
    0.58, 2, { returnTime: 0.92, width: 0.8 }),
  shorty: sidearm([0, 1.02, 2.04], 3.5,
    [1, 0.96, 0.85, 0.71, 0.55, 0.39, 0.21, 0.09, 0.02, 0], 0, 1, { returnTime: 0.44 }),
  frenzy: sidearm([0, 0.28, 0.83, 1.78, 2.78, 3.4], 0.42,
    [1, 0.77, 0.47, 0.32, 0.19, 0.05, 0], 1.48, 4,
    { width: 1.23, protect: 4, chance: 0.16, turn: 0.22, returnTime: 0.34 }),
  ghost: sidearm([0, 0.18, 0.43, 0.79, 1.29, 1.8, 2.13], 1.13,
    [1, 0.83, 0.62, 0.45, 0.28, 0.16, 0.07, 0], 1, 6, { returnTime: 0.30, width: 0.5 }),
  bandit: sidearm([0, 0.55, 1.21, 1.96, 2.48, 2.86, 3], 1.62,
    [1, 0.86, 0.69, 0.55, 0.41, 0.28, 0.2, 0.13, 0.065, 0], 1.22, 6,
    { width: 0.82, hold: 0.23, spread: [0, 0.16, 0.37, 0.59, 0.78, 0.92, 1] }),
  sheriff: sidearm([0, 0.97, 2.17, 3.23, 3.97, 4.18], 3.86,
    [1, 0.89, 0.78, 0.65, 0.54, 0.43, 0.32, 0.21, 0.15, 0.115, 0.055, 0], 1.55, 5,
    { returnTime: 0.48, chainTime: 0.535, width: 1.02, hold: 0.285, spread: [0, 0.2, 0.48, 0.73, 0.9, 1] }),
  stinger: curve([0, 0.2, 0.72, 1.55, 2.83, 4.18, 4.95], 0.61, 0.06, 5,
    { width: 1.65, protect: 4, chance: 0.16, turn: 0.23, returnTime: 0.34 }),
  spectre: curve([0, 0.1, 0.3, 0.68, 1.13, 1.68, 2.36, 3.05, 3.49], 0.44, 0.07, 7,
    { width: 1.1, protect: 5, chance: 0.13, turn: 0.28, returnTime: 0.33 }),
  bucky: curve([0, 0.75], 1.42, 0.185, 1, { returnTime: 0.49 }),
  judge: curve([0, 0.51, 1.23, 2.26, 3.14, 3.75], 0.81, 0.126, 4,
    { width: 0.87, returnTime: 0.48 }),
  bulldog: curve([0, 0.12, 0.45, 0.9, 1.62, 2.63, 3.48, 3.92, 4.17], 0.55, 0.091, 7,
    { ...rifleSwitch, width: 1.32, protect: 6 }),
  guardian: curve([0, 0.15, 0.38, 0.85, 1.87, 3.21, 4.12], 0.84, 0.139, 6, { width: 0.86 }),
  phantom: curve([0, 0.087, 0.33, 0.79, 1.43, 2.16, 2.81, 3.37, 3.74, 3.91], 0.53, 0.084, 8,
    { ...rifleSwitch, width: 1.24, protect: 8 }),
  vandal: curve([0, 0.105, 0.44, 1.03, 1.82, 2.75, 3.53, 4.04, 4.34, 4.45], 0.62, 0.093, 7,
    { ...rifleSwitch, width: 1.54, protect: 6 }),
  warden: curve([0, 0.18, 0.53, 1.08, 2.02, 3.31, 4.45, 5.02, 5.32], 0.77, 0.121, 7,
    { width: 1.59, protect: 6, chance: 0.10, turn: 0.54, returnTime: 0.4 }),
  // Both views leave the lens at the flash, with a nearly linear return.
  // The Marshal's return is longer if the event started inside the lens.
  marshal: curve([0, 2.94], 0, 0.64, 1, { scopedDecay: 0.81, yaw: 0 }),
  operator: curve([0, 3.77], 0, 1.64, 1, { scopedDecay: 1.64, yaw: 0.375 }),
  // The unscoped and scoped views in the later 60 Hz clip have different
  // shapes. These are camera samples at 30 Hz, separate from the 13.01
  // accuracy penalty. Both are normalized to the 4.0 response parameter.
  outlaw: curve([0, 4], 0, 0.5, 1, {
    yaw: 0.845,
    hip: [0.75, 0.71, 0.68, 0.64, 0.6, 0.57, 0.53, 0.5, 0.46, 0.42, 0.39, 0.28, 0.16, 0.04, 0, 0],
    lens: [1.02, 1.01, 1, 0.97, 0.93, 0.89, 0.83, 0.77, 0.71, 0.64, 0.54, 0.38, 0.22, 0.1, 0.02, 0],
  }),
  // A short, repeated camera pulse over a slower displacement. The rise
  // rows describe the moving baseline between pulses, in camera degrees.
  // ADS footage has its own onset, especially Ares shots 2–6. Later
  // values ease into an estimated plateau as the reference view pans.
  ares: curve([0, 0, 0.04, 0.22, 0.53, 0.89, 1.2, 1.78, 2.2, 2.51, 2.85, 3.08, 3.31,
    3.64, 3.88, 4.12, 4.32, 4.44, 4.57], 0.75, 8 / 30, 13, {
    adsRise: [0, 0, 0.44, 0.88, 1.24, 1.37, 1.65, 1.95, 2.17, 2.35, 2.43, 2.62, 2.88,
      3.02, 3.14, 3.19, 3.24, 3.30, 3.36],
    width: 1.36, protect: 6, chance: 0.13, turn: 0.39, settle: 0.717,
    pulseShape: [1, 0.9, 0.82, 0.64, 0.33, 0.22, 0.19, 0.17, 0.15, 0.12, 0.09, 0.07, 0.04, 0.02, 0.01, 0.01, 0],
  }),
  odin: curve([0, 0, 0.15, 0.45, 0.85, 1.24, 1.59, 1.94, 2.25, 2.56, 2.87,
    3.08, 3.24, 3.36, 3.53, 3.62, 3.7], 0.79, 0.2, 10, {
    adsRise: [0, 0, 0.14, 0.35, 0.59, 0.79, 1.09, 1.3, 1.49, 1.73, 1.94,
      2.1, 2.22, 2.3, 2.39, 2.45, 2.5],
    width: 1.5, protect: 7, chance: 0.12, turn: 0.42, settle: 0.7,
    pulseShape: [1, 0.89, 0.72, 0.52, 0.3, 0.21, 0.16, 0.15, 0.11, 0.085, 0.057, 0.038, 0],
  }),
}

export function sampleCurve(samples, position) {
  const i = Math.floor(position)
  if (i >= samples.length - 1) return samples.at(-1)
  return samples[i] + (samples[i + 1] - samples[i]) * (position - i)
}

// Each entry is progress from the first-shot angle to the public endpoint.
// A value at position n describes the next shot after n consecutive shots.
const spectreStages = [0, 0.035, 0.19, 0.24, 0.31, 0.59, 0.67, 1]
const guardianStages = [0, 0.012, 0.035, 0.1, 0.34, 0.71, 1]
const wardenStages = [0, (0.2 - 0.15) / 0.85, (0.5 - 0.15) / 0.85, 0.57, 0.72, 0.84, 0.94, 1]
const volleyStages = [0, 0.6 / (5.78 - 1.9), 1]
const stingerBurst = [0, 0.035, 0.095, 0.185, 0.36, 0.62, 0.86, 1]
const bulldogBurst = [0, 0.028, 0.11, 0.21, 0.48, 0.76, 1]
export function spreadProgress(w, count, grouped) {
  const stages = responses[w.id].spread
  if (stages) return sampleCurve(stages, count)
  if (w.id === 'spectre') return sampleCurve(spectreStages, count)
  if (w.id === 'guardian') return sampleCurve(guardianStages, count)
  if (w.id === 'warden') return sampleCurve(wardenStages, count)
  if (w.id === 'classicBurst') return sampleCurve(volleyStages, count)
  if (grouped) return sampleCurve(w.id === 'stinger' ? stingerBurst : bulldogBurst, count)
  const progress = Math.min(1, count / responses[w.id].intervals)
  if (w.id === 'ares') return progress
  return progress ** (w.slot === 2 ? 1.45 : 1.65)
}
