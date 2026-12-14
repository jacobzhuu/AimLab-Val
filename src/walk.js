import { MathUtils as math } from 'three'
import { crates, platforms, stairs as a, yard } from './layout.js'

// Rendering and collision use a single shared hall frame.
export const hallYaw = 0
const c = Math.cos(hallYaw),
  s = Math.sin(hallYaw)
export const hallX = 0,
  hallZ = 0

const r = 0.29
const blocks = []
function block(x1, x2, z1, z2, min = -Infinity, max = Infinity) {
  blocks.push([x1 - r, x2 + r, z1 - r, z2 + r, min, max])
}
// Bounds follow the lower and upper boxes in arena.js. The upper box leaves
// a small lip on each side. A single box has no fifth field in the layout.
const crateTops = []
function crateLayer(x, z, w, height) {
  const dx = w / 2 + r,
    dz = w * 0.42 + 0.16 + r
  crateTops.push([x - dx, x + dx, z - dz, z + dz, height])
}
for (const [x, z, w, h, top] of crates) {
  crateLayer(x, z, w, h)
  if (top) crateLayer(x, z, w * 0.79, h + top)
}
block(-1.88, 1.88, 26.4, 26.69) // The standalone terrace display.
block(-13.3, -11.1, -6.86, -5.69)
for (const x of [-17.9, -9.9, 0, 9.9, 17.9]) block(x - 0.62, x + 0.62, -6.9, -5.94)
for (const side of [-1, 1]) {
  for (const z of [-6.1, 1.33, 9.81]) {
    const x = side * 17.81
    block(x - 0.62, x + 0.62, z - 0.62, z + 0.62)
  }
}
for (const x of [-10, 10]) block(x - 0.62, x + 0.62, 17, 18)
block(-19, -yard.mouth, 17.94, 18.7)
block(yard.mouth, 19, 17.94, 18.7)
// Guardrails define the two stair flights. A lower corridor runs underneath
// the balcony, so its railing and posts apply to different height bands.
block(a.landing, a.end, a.front, a.front)
block(a.landing, a.landing, a.back, a.front)
block(a.landing, a.end, a.back, a.back)
block(a.start, a.end, a.split, a.split)
block(a.end, a.end, a.back, a.split, -Infinity, a.height - 0.7)
block(a.end, a.end, a.split, a.balcony, a.height - 0.7)
block(a.end, a.wall, a.balcony, a.balcony, a.height - 0.7)
for (const z of [-1.83, 1.29, 4.91]) block(15.05, 15.4, z - 0.17, z + 0.17, -Infinity, 3.7)

function stairFloor(u, v, feet) {
  const half = a.height / 2
  if (u >= a.landing && u < a.end && v >= a.back && v <= a.front) {
    const t = Math.max(0, (u - a.start) / (a.end - a.start))
    return half * (v > a.split ? 1 - t : 1 + t)
  }
  return feet >= a.height - 0.7 && u >= a.end && v <= a.balcony ? a.height : 0
}

export function floorStep(x, z, oldX, oldZ, feet, builtInMap = true, obstacles = []) {
  if (!builtInMap) return { x: math.clamp(x, -9.85, 9.85), z: math.clamp(z, 9.79, 16.1), floor: 0 }
  const prevU = c * (oldX - hallX) - s * (oldZ - hallZ)
  const prevV = s * (oldX - hallX) + c * (oldZ - hallZ)
  let u = c * (x - hallX) - s * (z - hallZ)
  let v = s * (x - hallX) + c * (z - hallZ)
  // Resolve one axis at a time to allow sliding along walls.
  const width = prevV > yard.wall ? yard.half - r : 17.56
  u = math.clamp(u, -width, width)
  v = math.clamp(v, -6.21, yard.back - r)
  function slide(x1, x2, z1, z2) {
    if (prevV > z1 && prevV < z2) {
      if (prevU <= x1 + 1e-6 && u > x1) u = x1
      else if (prevU >= x2 - 1e-6 && u < x2) u = x2
    }
    if (u > x1 && u < x2) {
      if (prevV <= z1 + 1e-6 && v > z1) v = z1
      else if (prevV >= z2 - 1e-6 && v < z2) v = z2
    }
  }
  for (const [x1, x2, z1, z2, min, max] of blocks) {
    if (feet >= min && feet < max) slide(x1, x2, z1, z2)
  }
  for (const [x1, x2, z1, z2, h] of crateTops) {
    if (feet < h - 1e-9) slide(x1, x2, z1, z2)
  }
  // Only the desk and sandbags extend towards the player. The exposed
  // ends of the rail use the 53 cm post caps, leaving both aisles open.
  const near = 7.19,
    deskEdge = 9.37,
    railEdge = 7.81 + 0.53 / 2 + r,
    bags = 8.68,
    rail = 12.85
  if (feet < 0.72) {
    slide(-bags, bags, near, deskEdge)
    slide(-rail, rail, near, railEdge)
  }
  let floor = stairFloor(u, v, feet)
  const across = Math.abs(u)
  if (across < rail && v > near && v < (across < bags ? deskEdge : railEdge)) {
    floor = across < 1.74 ? 1.14 : across < 2.35 || across >= bags ? 0.79 : 0.98
  }
  // Adjacent crates can overlap within the player's radius. Resolve the
  // highest supporting deck only after the side collisions have settled.
  for (const [x1, x2, z1, z2, h] of crateTops) {
    if (u > x1 && u < x2 && v > z1 && v < z2) floor = Math.max(floor, h)
  }
  if (v > yard.wall) {
    for (const [px, pz, w, d, h] of platforms) {
      const dx = w / 2 + 0.12,
        dz = d / 2 + 0.12
      if (feet < h - 0.08) slide(px - dx, px + dx, pz - dz, pz + dz)
      else if (Math.abs(u - px) < dx && Math.abs(v - pz) < dz) floor = h
    }
  }
  x = hallX + c * u + s * v
  z = hallZ - s * u + c * v
  if (feet < 1.94)
    for (const [bx, bz] of obstacles) {
      const dx = x - bx,
        dz = z - bz,
        d = Math.hypot(dx, dz)
      if (d < 0.68) {
        x = bx + (d > 1e-6 ? (0.68 * dx) / d : 0)
        z = bz + (d > 1e-6 ? (0.68 * dz) / d : 0.68)
      }
    }
  return { x, z, floor }
}

export function surfaceAt(x, z) {
  const u = c * (x - hallX) - s * (z - hallZ)
  const v = s * (x - hallX) + c * (z - hallZ)
  if (v > yard.wall) {
    const index = platforms.findIndex(
      ([px, pz, w, d]) => Math.abs(u - px) < w / 2 + 0.12 && Math.abs(v - pz) < d / 2 + 0.12,
    )
    return {
      surface: index >= 0 ? 'wood' : 'stone',
      outdoor: true,
      checkpoint: index >= 0 && index % 3 === 0 ? index / 3 + 1 : undefined,
    }
  }
  const wood = u >= a.landing && v >= a.back && (v <= a.front || (u >= a.end && v <= a.balcony))
  const onCrate = crateTops.some(([x1, x2, z1, z2]) => u > x1 && u < x2 && v > z1 && v < z2)
  return { surface: wood || onCrate ? 'wood' : v > 7.5 ? 'tile' : 'stone', outdoor: false }
}
