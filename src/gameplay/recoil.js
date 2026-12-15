// Fitted visual/aim response for this browser range. Each row contains sampled
// rise after a shot, a short camera pulse and its lifetime, and the number of
// sustained intervals before the next shot reaches its spread endpoint.
// Published constraints and assumptions are listed in docs/arsenal-sources.md.
function curve(rise, pulse, decay, intervals, extra = {}) {
  return { rise, pulse, decay, intervals, ...extra }
}
const rifleSwitch = { chance: 0.10, turn: 0.60 }
export const responses = {
  classic: curve([0, 0.19, 0.49, 0.92, 1.44, 2.1, 2.6], 0.16, 0.090, 5, { returnTime: 0.31, width: 0.61 }),
  classicBurst: curve([0, 0.75, 1.48, 2.65, 3.25], 0.57, 0.14, 2, { returnTime: 0.92, width: 0.8 }),
  shorty: curve([0, 1.02, 2.04], 0.76, 0.14, 1, { returnTime: 0.44 }),
  frenzy: curve([0, 0.28, 0.83, 1.78, 2.78, 3.4], 0.36, 0.078, 4,
    { width: 1.23, protect: 4, chance: 0.16, turn: 0.22, returnTime: 0.34 }),
  ghost: curve([0, 0.13, 0.34, 0.66, 1.12, 1.68, 2.13], 0.14, 0.078, 6,
    { returnTime: 0.30, width: 0.5 }),
  bandit: curve([0, 0.29, 0.76, 1.46, 2.12, 2.7, 3], 0.38, 0.11, 6, { width: 0.74 }),
  sheriff: curve([0, 0.59, 1.52, 2.61, 3.65, 4.18], 0.73, 0.154, 5,
    { returnTime: 0.48, width: 0.89 }),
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
  marshal: curve([0, 0.65], 1.03, 0.145, 1, { returnTime: 0.39 }),
  outlaw: curve([0, 4], 0.44, 0.12, 1),
  operator: curve([0, 1.18], 1.52, 0.19, 1, { returnTime: 0.59 }),
  ares: curve([0, 0.16, 0.54, 1.18, 1.99, 2.88, 3.49, 3.88, 4.1, 4.26], 0.55, 0.076, 13,
    { width: 1.36, protect: 6, chance: 0.13, turn: 0.39, returnTime: 0.44 }),
  odin: curve([0, 0.18, 0.62, 1.32, 2.29, 3.23, 4.01, 4.44, 4.77, 4.85], 0.65, 0.064, 10,
    { width: 1.5, protect: 7, chance: 0.12, turn: 0.42, returnTime: 0.48 }),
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
  if (w.id === 'spectre') return sampleCurve(spectreStages, count)
  if (w.id === 'guardian') return sampleCurve(guardianStages, count)
  if (w.id === 'warden') return sampleCurve(wardenStages, count)
  if (w.id === 'classicBurst') return sampleCurve(volleyStages, count)
  if (grouped) return sampleCurve(w.id === 'stinger' ? stingerBurst : bulldogBurst, count)
  const progress = Math.min(1, count / responses[w.id].intervals)
  if (w.id === 'ares') return progress
  return progress ** (w.slot === 2 ? 1.45 : 1.65)
}
