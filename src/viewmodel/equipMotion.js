import { interpolate } from './curves.js'
import { equipStyles } from './equipStyles.js'
import { devices } from '../gameplay/training.js'

// All time stamps include the short exit of the previous pose. The input
// deadline and the view are driven by the same simulated time in main.
export const stowDuration = 0.046
const beats = {
  1: [
    [0.14, 'equipLift', 0.23],
    [0.536, 'equipSnap', 0.12],
    [0.85, 'equipSettle', 0.19],
  ],
  2: [
    [0.1, 'equipLift', 0.31],
    [0.305, 'equipSnap', 0.14],
    [0.582, 'equipSettle', 0.2],
  ],
}
// Preserve the short, fixed exit in scene.render. Only stretch the
// incoming clip, including its audio cues, to the new readiness time.
function equipScale(m) {
  const reference = devices[m.slot - 1].equip
  return ((m.equipDuration || reference) - stowDuration) / (reference - stowDuration)
}
export function poseAge(m) {
  if (!Number.isFinite(m.equipAge) || !m.equipDuration) return m.equipAge
  return stowDuration + (m.equipAge - stowDuration) / equipScale(m)
}
export function projectEquip(m, remaining, cue) {
  const last = m.equipAge
  if (!Number.isFinite(last)) return
  const age = (m.equipDuration || devices[m.slot - 1].equip) - remaining
  // Cross each beat only once, including when a frame ends on the beat.
  // Skip stale sounds after a suspended tab or an unusually long frame.
  if (beats[m.slot]) {
    const scale = equipScale(m)
    for (const [beat, name, pan] of beats[m.slot]) {
      const time = scale === 1 ? beat : stowDuration + (beat - stowDuration) * scale
      if (last < time && age >= time && age - time < 0.12) cue(name, pan)
    }
  }
  m.equipAge = remaining > 0 ? age : Infinity
}

// Seconds, mm and degrees relative to the existing idle pose. One continuous
// curve controls the prop and the gripping hand. The other hand can travel
// independently of the prop, including its wrist roll and finger extension.
const rise = {
  1: [
    [stowDuration, -7, -525, 72, -13, 8, 23],
    [0.103, -15, -295, 48, 10, -2, 18],
    [0.193, -2, -52, 41, 33, -12, 10],
    [0.307, 11, 17, 37, 41, -15, 7],
    [0.414, 8, 4, 41, 37, -13, 5],
    [0.51, -5, -12, 71, 34, -12, -3],
    [0.545, -14, -43, 84, 29, -10, -10],
    [0.613, -8, 9, 55, 35, -12, -7],
    [0.705, 13, 4, 23, 27, -8, 6],
    [0.801, 21, -9, 5, 13, -3, 11],
    [0.881, -4, -19, -16, -2.4, 0.6, 2],
    [0.938, 0, 4, 2, 0.8, -0.4, -1.2],
    [1, 0, 0, 0, 0, 0, 0],
  ],
  2: [
    [stowDuration, 107, -479, 42, 2, 28, -37],
    [0.106, 58, -177, 36, 31, 17, -32],
    [0.201, -11, 74, 101, 54, 16, -34],
    [0.246, -39, 87, 111, 49, 10, -28],
    [0.306, -77, 36, 133, 28, 3, -9],
    [0.357, -32, 48, 68, 39, -2, 13],
    [0.452, 26, 31, 29, 24, 7, 19],
    [0.536, 16, 7, 4, 10, 3, 5],
    [0.602, -8, -14, -18, -2.8, 0, -2.1],
    [0.676, 1, 3, 3, 0.8, -0.5, 0.45],
    [0.75, 0, 0, 0, 0, 0, 0],
  ],
}
const reach = {
  1: [
    [stowDuration, -485, -471, 56, -26, -16, 4, 0.8],
    [0.165, -433, -213, 93, -12, -11, -14, 0.91],
    [0.248, -219, -24, 76, 1, -4, -19, 0.84],
    [0.322, -41, 76, 15, 11, 3, -16, 0.32],
    [0.379, -32, 75, 15, 10, 5, -14, 0.06],
    [0.471, -31, 86, 141, 14, -1, -16, 0.04],
    [0.534, -38, 73, 249, 12, 3, -15, 0.17],
    [0.616, -137, -23, 286, 1, 9, -21, 0.69],
    [0.722, -266, -195, 154, -24, -4, -29, 0.76],
    [0.804, -76, -45, 29, -7, 1, -5, 0.45],
    [0.852, 3, 5, -2, 2, -1, 2, 0],
    [0.912, 0, 0, 0, 0, 0, 0, 0],
  ],
  2: [
    [stowDuration, -289, -474, -147, -30, 4, -9, 0.92],
    [0.153, -289, -122, -138, -13, -2, -19, 0.76],
    [0.236, -121, 71, -121, 9, -5, -16, 0.68],
    [0.288, -42, 140, -73, 14, -2, -19, 0.14],
    [0.325, -38, 137, -27, 12, -3, -17, 0.05],
    [0.409, -134, 21, -98, 7, -3, -11, 0.5],
    [0.504, -46, -52, -35, -9, 7, -7, 0.45],
    [0.58, 2, 2, 2, 1, 0, 0, 0],
    [0.651, 0, 0, 0, 0, 0, 0, 0],
  ],
}
const rad = Math.PI / 180
export function applyEquip(node, m, supporting, pose) {
  const keyframes = (supporting ? reach : rise)[m.slot]
  if (!keyframes || !Number.isFinite(m.equipAge)) return 0
  const legacy = m.legacySkin && (m.weaponId === 'vandal' || m.weaponId === 'classic')
  const style = !legacy && equipStyles[m.weaponId]
  if (style) {
    const duration = m.equipDuration || devices[m.slot - 1].equip
    const progress = (m.equipAge - stowDuration) / Math.max(.001, duration - stowDuration)
    interpolate(supporting ? style.reach : style.rise, progress, supporting ? 7 : 6, pose)
  } else interpolate(keyframes, poseAge(m), supporting ? 7 : 6, pose)
  const scale = supporting ? 1 : 0.001
  node.position.x += pose[0] * scale
  node.position.y += pose[1] * scale
  node.position.z += pose[2] * scale
  node.rotation.x += pose[3] * rad
  node.rotation.y += pose[4] * rad
  node.rotation.z += pose[5] * rad
  return supporting ? pose[6] : 0
}

export const inspectDuration = { 1: 3.6, 2: 3.1 }

// The long display holds are separated by a quick wrist roll. These tracks
// use normalized action time, so a pause never advances the hands alone.
const idle = [0, 0, 0, 0, 0, 0, 0]
const end = [1, 0, 0, 0, 0, 0, 0]
// Roll through depth around the contact hand. The first view is a broad
// diagonal, the reverse lifts clear of the wrist before the return.
const display = {
  1: [
    idle,
    [0.052, -33, -34, 27, -4, 5, 6],
    [0.113, -88, 29, 82, 21, 58, -7],
    [0.173, -151, -17, 160, 14, 82, -18],
    [0.245, -139, -6, 158, 13, 80, -22],
    [0.41, -142, -1, 160, 13, 81, -24],
    [0.468, -122, -37, 94, 7, 69, -9],
    [0.51, -199, -38, 66, 20, 47, 74],
    [0.575, -270, 71, 110, 44, 57, 156],
    [0.657, -265, 54, 111, 42, 56, 151],
    [0.793, -256, 54, 119, 41, 55, 149],
    [0.835, -190, -34, 66, 31, 50, 109],
    [0.917, -14, -121, -8, -8, 4, 11],
    [0.96, 5, 5, -9, 1, -1, -2],
    end,
  ],
  2: [
    idle,
    [0.064, -29, -39, 24, -5, 5, 7],
    [0.133, 93, 58, 89, 15, 58, -9],
    [0.18, 157, 75, 87, 7, 69, -10],
    [0.248, 151, 82, 82, 7, 67, -6],
    [0.365, 157, 82, 87, 7, 69, -8],
    [0.427, -42, -20, 75, 11, 32, 18],
    [0.515, -136, 1, 128, 19, 44, 129],
    [0.60, -131, -14, 119, 15, 49, 118],
    [0.806, -119, -8, 130, 17, 52, 121],
    [0.866, -132, -47, 70, 7, 44, 83],
    [0.944, -2, -31, -15, -4, -2, 6],
    end,
  ],
}
const refresh = {
  1: [
    idle,
    [0.087, 30, -18, 20, 6, 5, 19],
    [0.16, 46, 44, -41, 22, 10, 33],
    [0.215, 58, 25, -64, 19, 10, 27],
    [0.36, 79, 72, -37, 34, 5, 20],
    [0.48, 57, 33, 3, 22, 9, 32],
    [0.576, 29, 73, -16, 34, 8, 30],
    [0.62, 32, 43, 27, 28, 7, 19],
    [0.7, 8, 28, 48, 37, -1, 6],
    [0.784, 9, -3, 74, 29, -4, -11],
    [0.839, 18, 16, 39, 35, -1, 4],
    [0.952, -9, -17, -9, -3, 1, 3],
    end,
  ],
  2: [
    idle,
    [0.092, 23, 58, 43, 28, 24, 18],
    [0.171, 42, 56, 61, 40, -1, 5],
    [0.27, -28, -15, 111, 11, -8, 55],
    [0.35, -22, 27, 116, 8, -6, 71],
    [0.435, -86, 1, 98, -5, -12, 76],
    [0.577, -65, -7, 84, -7, 1, 69],
    [0.636, -44, -29, 112, 3, 3, 61],
    [0.717, 11, 41, 81, 20, 2, 25],
    [0.783, -17, 61, 50, 38, -5, -4],
    [0.932, -13, -19, -4, -5, 1, 2],
    end,
  ],
}
export function applyDisplay(node, m, pose) {
  const track = (m.reload ? refresh : display)[m.slot || 1]
  if (!track || (!m.reload && !m.inspect)) return
  interpolate(track, m.reload || m.inspect, 6, pose)
  node.position.x += 0.001 * pose[0]
  node.position.y += 0.001 * pose[1]
  node.position.z += 0.001 * pose[2]
  node.rotation.x += pose[3] * rad
  node.rotation.y += pose[4] * rad
  node.rotation.z += pose[5] * rad
}
