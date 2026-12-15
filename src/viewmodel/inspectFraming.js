import { MathUtils } from 'three'

const { smoothstep, lerp } = MathUtils

// Two camera-space offsets for the two inspection holds. Keep the offsets
// steady during each hold so that the authored movement remains visible.
// Moving the entire rig preserves both hand contacts and the wrist rotation.
export function frameInspection(group, motion, shell, aspect = 16 / 9, handFovScale = 1) {
  const t = motion.inspect
  if (!t || motion.reload || !shell) return
  const hold = smoothstep(t, 0.05, 0.17) * (1 - smoothstep(t, 0.81, 0.95))
  const narrow = Math.max(0, (16 / 9) / (aspect * handFovScale) - 1)
  if (motion.slot === 2) {
    group.position.x -= hold * (0.05 + narrow * 0.18)
    group.position.y += hold * 0.08
    return
  }

  // Signed length difference in metres from the existing broadside sweep's
  // 983 mm pivot. That sweep already adds 0.70 m/m beyond the pivot.
  const extra = (shell.length - 983) * 0.001
  const settle = 1 - smoothstep(t, 0.17, 0.25)
  const broadX = Math.max(-0.27, -0.193 + 0.5 * extra) + 0.04 * settle
  const broadY = 0.14 - 0.2 * extra
  const broadDepth = Math.max(0.03, 0.107 + 0.47 * extra - 0.7 * Math.max(0, extra)) +
    narrow * (0.78 + 0.46 * extra)

  // The limiting axis changes from width to height during the roll.
  // Use only part of the extra vertical FOV to keep the nearer palm clear.
  // Leave room for the broader circular silhouette during the return.
  const clearance = motion.weaponId === 'judge' ? .095 : 0
  const reverseDepth = (1.03 + 0.58 * extra + clearance) / Math.sqrt(handFovScale) - 0.586
  const turn = smoothstep(t, 0.41, 0.575)
  const lift = 0.34 * turn * (1 - turn)
  group.position.x += hold * lerp(broadX, -0.115 + 0.24 * extra, turn)
  group.position.y += hold * (lerp(broadY, 0.081 - 0.27 * extra, turn) + lift)
  group.position.z -= hold * lerp(broadDepth, reverseDepth, turn)
}
