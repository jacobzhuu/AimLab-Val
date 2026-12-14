import { MathUtils as math } from 'three'
import {
  crates,
  pierDecks,
  stairs as a,
  yard,
  loft,
  loading,
  hall,
  selector,
  bench,
  divider,
} from './layout.js'

// Hall and world axes coincide. Imported maps use the fallback bounds.
export const hallYaw = 0,
  hallX = 0,
  hallZ = 0
const r = 0.29
const blocks = []
function block(x1, x2, z1, z2, min = -Infinity, max = Infinity) {
  blocks.push([x1 - r, x2 + r, z1 - r, z2 + r, min, max])
}
const supports = []
function deck(x, z, w, d, h) {
  supports.push([x - w / 2 - r, x + w / 2 + r, z - d / 2 - r, z + d / 2 + r, h])
}
for (const [x, z, w, h, top, base = 0] of crates) {
  deck(x, z, w, w * 0.84 + 0.32, h + base)
  if (top) deck(x, z, w * 0.79, w * 0.79 * 0.84 + 0.32, h + base + top)
}
deck(-17.66, -7.21, 2.31, 1.1, 1.55)
deck(-19.58, -7.23, 2.47, 1.1, 2.21)
deck(19.74, 1.03, 1.67, 5.9, 0.82)
for (const z of [-2.91, 4.61, 5.79, 6.92]) deck(19.79, z, 1.3, 1.41, 1.22)
for (const [x, z, n] of [
  [17.15, -6.45, 1],
  [17.21, -5.53, 2],
  [18.18, -5.1, 1],
  [16.65, -7.52, 1],
])
  deck(x, z, 0.86, 0.86, 1.19 * n)
deck(...bench)
block(selector.x - 0.08, selector.x + 0.14, 33.83, selector.z + 0.55)
block(15.76, 16.13, 35.87, 36.98, 1.31, 2.48)
block(-11, -10.22, 23.5, 36.8)
for (const x of [-20.57, -hall.pier, 0, hall.pier]) block(x - 0.63, x + 0.63, hall.back, hall.back + 1.185)

for (const sign of [-1, 1]) {
  function side(x1, x2, z1, z2, max) {
    block(sign === 1 ? x1 : -x2, sign === 1 ? x2 : -x1, z1, z2, -Infinity, max)
  }
  side(9.72, 10.6, 12.72, hall.rear)
  side(yard.mouth, loft.face, hall.rear, yard.wall + 0.25)
  side(loft.face, 22, hall.rear, yard.wall + 0.25, sign === 1 ? 3.89 : Infinity)
  side(4.12, 7.35, yard.wall - 0.26, yard.wall + 0.48, 1.03)
  side(7.04, 22, yard.wall, yard.quay)
}
block(-7.3, yard.gate - yard.radius, yard.quay - 0.27, yard.quay + 0.27)
block(yard.gate + yard.radius, 7.3, yard.quay - 0.27, yard.quay + 0.27)

// The landing is open only on the two sides that meet a flight.
block(a.left, a.left, a.back, a.front)
block(a.turn, a.turn, a.landing, a.front)
block(a.turn, a.right, a.landing, a.landing)
block(a.right, a.right, a.landing, loft.start)
block(loft.face, 18.8, loft.start - 0.18, loft.start + 0.12, 2.88)
block(a.right, hall.east, a.back, loft.start, -Infinity, 3.89)
block(loft.face, loft.face + 0.24, loft.start, loft.end, 2.19)
block(loft.face, hall.east, loft.end - 0.48, loft.end, 2.88)
block(20.5, hall.east, -0.1, 4.57, 2.88)
block(loft.face, hall.east, loft.storeEnd - 0.09, loft.end, -Infinity, 3.89)
for (const z of loft.posts) {
  const x = z === loft.posts[0] ? loft.face : 16.04
  block(x - 0.14, x + 0.14, z - 0.14, z + 0.14, -Infinity, 3.89)
}

function floorHeight(x, z, feet) {
  if (x < loading.lip && z < loading.ramp)
    return loading.height * Math.min(1, (loading.ramp - z) / (loading.ramp - loading.top))
  if (x >= a.left && x <= a.turn && z <= a.front)
    return a.rise * Math.min(1, (a.front - z) / (a.front - a.landing))
  if (x > a.turn && x < a.right && z <= a.landing)
    return a.rise + ((a.height - a.rise) * (x - a.turn)) / (a.right - a.turn)
  if (x >= loft.face && feet >= a.height - 0.7 && z <= loft.end) return a.height
  return 0
}

// Keep the player on the union of the boards. Adjacent decks overlap so a
// crossing is possible in either direction, including at the narrow side jetty.
function onPier(x, z) {
  return pierDecks.some(
    ([cx, cz, w, d]) => Math.abs(x - cx) <= w / 2 + 0.035 && Math.abs(z - cz) <= d / 2 + 0.035,
  )
}
export function floorStep(x, z, oldX, oldZ, feet, builtInMap = true, obstacles = []) {
  if (!builtInMap) return { x: math.clamp(x, -9.85, 9.85), z: math.clamp(z, 9.79, 16.1), floor: 0 }
  x = math.clamp(x, hall.west + r, hall.east - r)
  z = math.clamp(z, hall.back + r, yard.back - r)
  function slide(x1, x2, z1, z2) {
    if (oldZ > z1 && oldZ < z2) {
      if (oldX <= x1 + 1e-6 && x > x1) x = x1
      else if (oldX >= x2 - 1e-6 && x < x2) x = x2
    }
    if (x > x1 && x < x2) {
      if (oldZ <= z1 + 1e-6 && z > z1) z = z1
      else if (oldZ >= z2 - 1e-6 && z < z2) z = z2
    }
  }
  for (const [x1, x2, z1, z2, min, max] of blocks) if (feet >= min && feet < max) slide(x1, x2, z1, z2)
  for (const [x1, x2, z1, z2, h] of supports) if (feet < h - 1e-9) slide(x1, x2, z1, z2)
  if (oldZ >= yard.quay && !onPier(x, oldZ)) x = oldX
  if (z >= yard.quay && !onPier(x, z)) z = oldZ
  // Entry onto the west platform is via the sloped end or a jump.
  if (oldX >= loading.lip && x < loading.lip && floorHeight(x, z, feet) > feet + 0.08) x = loading.lip
  const near = divider.near - r,
    deskEdge = divider.depth + r,
    railEdge = divider.cap + r,
    bags = divider.bags + r,
    rail = divider.half + r
  if (feet < 0.72) {
    slide(-bags, bags, near, deskEdge)
    slide(-rail, rail, near, railEdge)
    for (const side of [-1, 1]) {
      const centre = (side * (divider.bend + divider.bendEnd)) / 2,
        size = (divider.bendEnd - divider.bend) / 2 + r
      slide(centre - size, centre + size, near, divider.bendDepth + r)
    }
  }
  let floor = floorHeight(x, z, feet)
  const across = Math.abs(x)
  const inBend = across > divider.bend - r && across < divider.bendEnd + r
  if (across < rail && z > near && z < (inBend ? divider.bendDepth + r : across < bags ? deskEdge : railEdge))
    floor =
      inBend && z > deskEdge ? 0.79 : across < 1.74 ? 1.14 : across < 2.35 || across >= bags ? 0.79 : 0.98
  for (const [x1, x2, z1, z2, h] of supports)
    if (x > x1 && x < x2 && z > z1 && z < z2) floor = Math.max(floor, h)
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
  if (z > yard.wall) {
    const wood = z >= yard.quay && onPier(x, z)
    return {
      surface: wood ? 'wood' : 'stone',
      outdoor: true,
      checkpoint: wood ? (z < 26.16 ? 1 : z < 32.6 ? 2 : 3) : undefined,
    }
  }
  const wood =
    (x >= a.left && z <= a.front) ||
    (x >= loft.face && z <= loft.end) ||
    (x < loading.lip && z <= loading.ramp)
  const onCrate = supports.some(([x1, x2, z1, z2]) => x > x1 && x < x2 && z > z1 && z < z2)
  return { surface: wood || onCrate ? 'wood' : z > 7.5 ? 'tile' : 'stone', outdoor: false }
}
