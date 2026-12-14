import { interpolate } from './curves.js'
import { MathUtils } from 'three'

// Normalised time, wrist X in the hand's own half-plane, Y, Z (mm),
// pitch, inward yaw, roll, curl, finger spread, flick, light, elbow Y.
// The 0.43 s hand clock keeps running after the 0.23 s displacement.
// Forward brings the two hands together in separate depth planes, then
// slides the upper palm past the lower one as both arms pull apart.
// prettier-ignore
const forward = [
  [0,    315,-602,-616, .14, .68,-.48, .4,.34,  0,  0,-514],
  [.052, 246,-402,-615, .18, .95,-.63,.29,.37,.04,.34,-395],
  [.105,  90,-177,-612, .08,1.32,-.84,.13,.23,.08,.91,-258],
  [.185,  81,-165,-611, .08,1.36,-.92,.09,.14,.04,  1,-244],
  [.275, 156,-154,-615, .13,1.31,-.96,.04,.06,.03,  1,-242],
  [.355, 303,-168,-637, .12,1.34,-.71,.01,.03,.01,.92,-249],
  [.448, 590,-268,-662, .06,1.35,-.51,.03,.07,  0,.43,-351],
  [.545, 771,-585,-656,-.08,1.22,-.49,.21,.27,  0,.04,-572],
  [.67,  695,-685,-671,-.06, .91,-.46,.27,.29,  0,  0,-643],
]
// The travelling side sweeps across the body while the other hand
// drops away. A vertical offset alone would leave both palms visible.
// prettier-ignore
const across = [
  [0,     512,-624,-661, .33, .24,-.46,.35,.48,.07,  0,-451],
  [.052,  454,-296,-688, .49, .46,-.39,.23,.67,.17,.47,-296],
  [.101,  287,-137,-724, .41, .71,-.43,.16,.73,.23,.88,-278],
  [.174,   29,-137,-713, .31, .96,-.55,.12,.66,.13,  1,-221],
  [.245, -151,-174,-668, .24,1.16,-.64,.09,.59,.07,  1,-219],
  [.331, -298,-230,-649, .17,1.29,-.71,.07,.43,.04,.97,-244],
  [.411, -396,-308,-661, .11,1.34,-.65,.14,.41,.03,.81,-305],
  [.519, -489,-493,-696, .09,1.36,-.58,.25,.35,.01,.28,-448],
  [.62,  -514,-660,-653,-.05,1.27,-.51,.32,.28,  0,  0,-560],
  [.76,   214,-756,-621,-.08, .71,-.54,.28,.25,  0,  0,-613],
]
// prettier-ignore
const trailing = [
  [0,    362,-653,-475, .16,.48,-.38,.36,.22,0,0,-538],
  [.131, 456,-501,-519, .09,.82,-.61,.25,.31,0,0,-441],
  [.354, 579,-554,-501,-.13,.97,-.55,.32,.21,0,0,-523],
  [.64,  571,-746,-453,-.14,.74,-.27,.37,.22,0,0,-674],
]
// Retreat leads with the heels of the palms, then opens the fingers
// and reaches away from the camera as the body pulls back.
// prettier-ignore
const retreat = [
  [0,    481,-610,-489,.43, .73,-.65,.39,.24,  0,  0,-527],
  [.055, 461,-374,-484,.76, .59,-.52,.37,.31,.03,.36,-445],
  [.115, 308,-175,-522,.88, .37,-.23,.22,.57,.13,.94,-401],
  [.19,  236,-148,-652,.69, .14,-.08,.05,.74,.12,  1,-353],
  [.28,  206,-129,-787,.48,-.04, .15,.01,.96,.04,  1,-328],
  [.369, 262,-157,-866,.38,-.16, .21,.05,.85,.07,.96,-346],
  [.451, 403,-319,-835,.25,-.23, .17,.17,.69,.03,.75,-423],
  [.554, 521,-574,-715,.13, .05,-.11,.31,.49,  0,.32,-536],
  [.68,  566,-679,-653,.06, .44,-.24,.41,.34,  0,  0,-591],
]

export function createDashGesture() {
  const pose = new Float64Array(forward[0].length - 1)
  const cross = new Float64Array(pose.length)
  return (m, side) => {
    // Work in the unmirrored view rig. The scene mirrors that rig once
    // afterwards, so left input still sweeps from the left in either mode.
    const x = (m.dashX || 0) * (m.left ? -1 : 1)
    const z = m.dashZ ?? 1
    const t = m.castProgress || 0
    const lateral = x * x / (x * x + z * z || 1)
    const lead = side * x > 0
    const front = z >= 0
    interpolate(front ? forward : retreat, t, pose.length, pose)
    if (front) {
      pose[1] -= 47 * side
      pose[2] -= 101 * side
      pose[10] -= 30 * side
    }
    if (lateral) {
      interpolate(lead ? across : trailing, t, cross.length, cross)
      for (let i = 0; i < pose.length; i++) pose[i] = MathUtils.lerp(pose[i], cross[i], lateral)
    }
    pose[0] *= side
    return pose
  }
}
