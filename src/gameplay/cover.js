import { profileFor } from './damage.js'
import { Matrix3, Matrix4, Vector3 } from 'three'

// Game tuning in scene units. Public stats give three tiers, not
// a per-material falloff curve. Only explicitly tagged scenery is eligible.
const budgets = { low: 0.42, medium: 1, high: 1.6 }
const resistance = { wood: 0.78, crate: 0.41, partition: 2.2, sack: 1.48 }

// Store one range per primitive before batching. Three's faceIndex stays
// relative to the full index buffer even on the field's drawRange proxies.
export function tagCover(ranges, start, count, kind, matrix) {
  ranges.push({ start: start / 3, end: (start + count) / 3, kind, inverse: matrix.clone().invert() })
}

function findCover({ object, faceIndex }) {
  const ranges = object.geometry.userData.cover
  if (!ranges || !Number.isInteger(faceIndex)) return
  let low = 0, high = ranges.length
  while (low < high) {
    const i = (low + high) >>> 1
    const part = ranges[i]
    if (faceIndex < part.start) high = i
    else if (faceIndex >= part.end) low = i + 1
    else return part
  }
}

const transform = new Matrix4()
const linear = new Matrix3()
const origin = new Vector3()
const direction = new Vector3()
const axes = ['x', 'y', 'z']

function overlap(ray, world, part, distance) {
  transform.copy(world).invert().premultiply(part.inverse)
  origin.copy(ray.origin).applyMatrix4(transform)
  // Preserve world distance along the ray through rotated, scaled boxes.
  direction.copy(ray.direction).applyMatrix3(linear.setFromMatrix4(transform))
  let entry = 0, exit = distance
  for (const axis of axes) {
    const d = direction[axis], o = origin[axis]
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(o) > 0.50001) return 0
      continue
    }
    const a = (-0.5 - o) / d, b = (0.5 - o) / d
    entry = Math.max(entry, Math.min(a, b))
    exit = Math.min(exit, Math.max(a, b))
  }
  return Math.max(0, exit - entry)
}

export function coverScale(ray, contacts, type, distance) {
  if (!contacts.length) return 1
  const budget = budgets[profileFor(type)?.penetration]
  if (!budget) return 0
  let cost = 0
  const seen = new Set()
  for (const hit of contacts) {
    const part = findCover(hit)
    if (!part || !Object.hasOwn(resistance, part.kind)) return 0
    if (seen.has(part)) continue
    seen.add(part)
    const length = overlap(ray, hit.object.matrixWorld, part, distance)
    cost += Math.max(0.02, length) * resistance[part.kind]
    if (cost >= budget) return 0
  }
  return 1 - 0.75 * (cost / budget)
}
