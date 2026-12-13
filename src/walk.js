import { MathUtils as math } from 'three'
import { lanes } from './training.js'

// The architecture is slightly angled relative to the original viewing axis.
// Use the same transform for render geometry, rail collision and room limits.
export const hallYaw = -0.087
const c = Math.cos(hallYaw),
  s = Math.sin(hallYaw)
export const hallX = 0.42 - 12 * s,
  hallZ = 12 * (1 - c)

export function floorStep(x, z, oldX, oldZ, feet, roam) {
  if (!roam) return { x: math.clamp(x, -9.85, 9.85), z: math.clamp(z, 9.79, 16.1), floor: 0 }
  let u = math.clamp(c * (x - hallX) - s * (z - hallZ), -9.42, 9.42)
  let v = math.clamp(s * (x - hallX) + c * (z - hallZ), -5.12, 15.2)
  // Hit the near face until the player clears the rail, then stand on top.
  const near = 7.19,
    far = 9.37
  let floor = 0
  if (v > near && v < far) {
    const prev = s * (oldX - hallX) + c * (oldZ - hallZ)
    if (feet < 0.72 && (prev <= near + 0.00001 || prev >= far - 0.00001)) v = prev < 8 ? near : far
    else floor = Math.abs(u) < 1.74 ? 1.14 : Math.abs(u) < 2.35 ? 0.79 : 0.98
  }
  x = hallX + c * u + s * v
  z = hallZ - s * u + c * v
  for (const [bx, bz] of lanes) {
    const dx = x - bx,
      dz = z - bz,
      d = Math.hypot(dx, dz)
    if (d < 0.68 && d > 0.00001) {
      x = bx + (0.68 * dx) / d
      z = bz + (0.68 * dz) / d
    }
  }
  return { x, z, floor }
}
