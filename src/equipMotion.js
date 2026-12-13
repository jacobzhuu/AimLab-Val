import { interpolate } from './curves.js'
import { devices } from './training.js'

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
export function projectEquip(m, remaining, cue) {
  const last = m.equipAge
  if (!Number.isFinite(last)) return
  const age = devices[m.slot - 1].equip - remaining
  // Cross each beat only once, including when a frame ends on the beat.
  // Skip stale sounds after a suspended tab or an unusually long frame.
  if (beats[m.slot]) {
    for (const [time, name, pan] of beats[m.slot]) {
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
    [0.103, -14, -288, 59, 9, 5, 18],
    [0.193, 45, -63, 42, 33, -1, 16],
    [0.307, 71, 21, 11, 40, -4, 13],
    [0.414, 65, 14, 32, 36, -3, 9],
    [0.51, 37, -2, 75, 33, -7, -5],
    [0.545, 28, -24, 87, 31, -8, -9],
    [0.613, 30, 8, 52, 37, -7, -4],
    [0.705, 49, 5, 26, 32, -4, 9],
    [0.801, 37, -4, 9, 16, 1, 12],
    [0.881, -4, -19, -16, -2.4, 0.6, 2],
    [0.938, 0, 4, 2, 0.8, -0.4, -1.2],
    [1, 0, 0, 0, 0, 0, 0],
  ],
  2: [
    [stowDuration, 107, -479, 42, 2, 28, -37],
    [0.106, 58, -177, 36, 31, 17, -32],
    [0.201, 18, 52, 83, 50, 7, -24],
    [0.246, -7, 76, 93, 47, 3, -19],
    [0.306, -36, 43, 99, 29, 1, -5],
    [0.357, -21, 36, 52, 35, -3, 9],
    [0.452, 29, 24, 29, 26, 1, 13],
    [0.536, 16, 7, 4, 10, 3, 5],
    [0.602, -8, -14, -18, -2.8, 0, -2.1],
    [0.676, 1, 3, 3, 0.8, -0.5, 0.45],
    [0.75, 0, 0, 0, 0, 0, 0],
  ],
}
const reach = {
  1: [
    [stowDuration, -485, -471, 56, -26, -16, 4, 0.8],
    [0.165, -401, -335, 60, -17, -9, 7, 0.91],
    [0.248, -188, -71, 40, -5, -1, 1, 0.84],
    [0.322, -24, 98, -12, 18, 6, -8, 0.32],
    [0.379, -4, 117, 3, 22, 5, -13, 0.06],
    [0.471, -12, 126, 134, 17, -1, -15, 0.04],
    [0.534, -8, 115, 224, 15, 3, -8, 0.17],
    [0.616, -61, -43, 256, 5, 7, -12, 0.69],
    [0.722, -197, -218, 184, -21, -3, -19, 0.76],
    [0.804, -76, -45, 29, -7, 1, -5, 0.45],
    [0.852, 3, 5, -2, 2, -1, 2, 0],
    [0.912, 0, 0, 0, 0, 0, 0, 0],
  ],
  2: [
    [stowDuration, -289, -474, -147, -30, 4, -9, 0.92],
    [0.153, -256, -179, -138, -13, -2, -6, 0.76],
    [0.236, -89, 32, -119, 11, -5, -9, 0.68],
    [0.288, -14, 111, -69, 29, -2, -14, 0.14],
    [0.325, -7, 97, -36, 24, -3, -12, 0.05],
    [0.409, -52, 11, -77, 6, -3, -4, 0.5],
    [0.504, -46, -52, -35, -9, 7, -7, 0.45],
    [0.58, 2, 2, 2, 1, 0, 0, 0],
    [0.651, 0, 0, 0, 0, 0, 0, 0],
  ],
}
const rad = Math.PI / 180
export function applyEquip(node, m, supporting, pose) {
  const keyframes = (supporting ? reach : rise)[m.slot]
  if (!keyframes || !Number.isFinite(m.equipAge)) return 0
  interpolate(keyframes, m.equipAge, supporting ? 7 : 6, pose)
  const scale = supporting ? 1 : 0.001
  node.position.x += pose[0] * scale
  node.position.y += pose[1] * scale
  node.position.z += pose[2] * scale
  node.rotation.x += pose[3] * rad
  node.rotation.y += pose[4] * rad
  node.rotation.z += pose[5] * rad
  return supporting ? pose[6] : 0
}
