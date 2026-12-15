import { roof, roofRows, remnants, trusses, girders, warehouse, shed } from './structure.js'
import { MathUtils as math } from 'three'
import {
  crates,
  pierDecks,
  stairs as a,
  yard,
  loft,
  loading,
  hall,
  dial,
  selector,
  score,
  bench,
  divider,
} from './layout.js'

// Hall and world axes coincide. Imported maps use the fallback bounds.
export const hallYaw = 0,
  hallX = 0,
  hallZ = 0
const r = 0.29
// Keep the entire near plane clear of a ceiling even when looking up at
// an angle. Crouching reduces the capsule by the same amount as the eye.
export const standingHeight = 1.86
const blocks = []
function block(x1, x2, z1, z2, min, max) {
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
block(selector.x - 0.08, selector.x + 0.14, 33.83, selector.z + 0.55, 0, 3.14)
block(15.76, 16.13, 35.87, 36.98, 1.31, 2.48)

// Walls, lintels and landings are finite intervals. A surface can be a
// ceiling from below, a wall from the side and a floor from above.
block(hall.west - 0.67, hall.west, hall.back, 15, -2, roof.top)
block(hall.east, hall.east + 0.44, hall.back, 15, -2, roof.top)
block(-21.2, 21.2, hall.back - 0.67, hall.back, -2, roof.top)
for (const x of [-20.57, -hall.pier, 0, hall.pier])
  block(x - 0.63, x + 0.63, hall.back, hall.back + 1.185, 0, 10.9)

for (const sign of [-1, 1]) {
  function side(x1, x2, z1, z2, top, low = 0) {
    block(sign === 1 ? x1 : -x2, sign === 1 ? x2 : -x1, z1, z2, low, top)
  }
  side(9.72, 10.6, 12.99, 13.85, 10.9)
  side(yard.mouth, 10.5, hall.rear, hall.rear + 0.54, roof.top)
  side(10.45, 21.2, 14.48, 15.01, roof.top)
  side(6.19, 6.55, hall.rear, yard.wall, 5.2)
  side(6.55, 6.99, hall.rear, yard.wall, 3.85)
  side(4.12, 6.5, yard.wall - 0.26, yard.wall + 0.48, 1.03)
  side(5.76, 6.5, yard.wall - 0.26, yard.wall + 0.32, 2.98)
  side(6.92, 10.49, 14.19, yard.wall, 7.62)
  side(6.19, 6.92, 14.19, yard.wall, 7.62, 3.85)
}
block(-7.53, -7.04, yard.wall, yard.quay, -1, 9.16)
block(7.04, 7.53, yard.wall, 19.4, 0, 4.86)
block(7.04, 7.53, 22.84, yard.quay, 0, 4.86)
block(7.04, 7.53, 19.4, 22.84, 3.41, 4.86)
block(8.94, 9.04, 19.4, 22.84, 0, 0.85)
block(-7.79, yard.gate - yard.radius, yard.quay - 0.27, yard.quay + 0.27, -1, 4.84)
block(yard.gate + yard.radius, 7.44, yard.quay - 0.27, yard.quay + 0.27, -1, 4.84)
block(7.38, 14.7, 23.45, 23.83, -1, 3.43)

// Vertical slices follow the arch rather than closing the passage with a box.
function arch(x, radius, spring, rise, top, near, far) {
  for (let i = -12; i < 12; i++) {
    const u = (i + 0.5) / 12
    block(
      x + (radius * i) / 12,
      x + (radius * (i + 1)) / 12,
      near,
      far,
      spring + rise * Math.sqrt(1 - u * u),
      top,
    )
  }
}
arch(0, yard.mouth, 3.63, 3.62, roof.top, hall.rear, hall.rear + 0.54)
arch(0, yard.mouth, 3.54, 3.72, 7.62, hall.rear + 0.54, yard.wall)
arch(0, 2.81, 3.27, 2.55, 7.62, yard.wall - 0.26, yard.wall + 0.26)
for (const x of [-4.6, 4.6]) block(x - 1.8, x + 1.8, 18.35, 18.89, 2.75, 8.26)
arch(yard.gate, yard.radius, 2.25, 1.92, 4.84, 23.33, 23.87)
for (const x of [-5.31, -1.44, 2.43, 6.3]) {
  for (const s of [-1, 1]) {
    const mid = x + s * 1.72
    block(mid - 0.215, mid + 0.215, 23.44, 23.86, 4.79, 8.11)
  }
  arch(x, 1.51, 5.98, 1.53, 8.11, 23.44, 23.86)
}

// Match the two 81 cm handrails and leave the top of each flight open.
for (let i = 0; i < a.steps; i++) {
  const z = a.front - (i * (a.front - a.landing)) / a.steps
  const x = a.turn + (i * (a.right - a.turn)) / a.steps
  for (const edge of [a.left, a.turn])
    block(edge, edge, z - (a.front - a.landing) / a.steps, z, 0, (a.rise * (i + 1)) / a.steps + 0.85)
  block(
    x,
    x + (a.right - a.turn) / a.steps,
    a.landing,
    a.landing,
    0,
    a.rise + ((a.height - a.rise) * (i + 1)) / a.steps + 0.85,
  )
}
block(a.left, a.left, a.back, a.landing, 0, a.rise + 0.85)
block(a.right, a.right, a.landing, loft.start, 0, a.height + 0.85)
block(loft.face, 18.8, loft.start - 0.18, loft.start + 0.12, a.height, 8.48)
block(a.right, hall.east, a.landing, loft.start, 0, a.height)
block(loft.face, hall.east, loft.start, loft.end, 3.89, a.height)
block(loft.face, loft.face + 0.24, loft.start, loft.end, 3.8, 8.4)
block(loft.face, hall.east, loft.end - 0.48, loft.end, a.height, 8.79)
block(loft.face, hall.east, loft.start, loft.end, 8.26, roof.top)
block(20.5, hall.east, -0.1, 4.57, a.height, 7.81)
block(loft.face, hall.east, loft.storeEnd - 0.09, loft.end, 0, 3.89)
block(15.86, 16.28, -7.7, 8.16, 3.2, 3.89)
for (const z of loft.posts) {
  const x = z === loft.posts[0] ? loft.face : 16.04
  block(x - 0.14, x + 0.14, z - 0.14, z + 0.14, 0, 3.89)
}

for (const { z, left, right, torn } of roofRows) {
  const half = roof.step / 2
  block(-21.24, left, z - half, z + half, roof.bottom, roof.top)
  if (right !== null) block(right, 21.2, z - half, z + half, roof.bottom, roof.top)
  if (torn) block(right - 2.46, right, z - 0.74, z + 0.74, 11.32, roof.top)
}
for (const [z, x, end, slope] of remnants)
  block(
    x,
    end,
    z - 0.84,
    z + 0.84,
    11.01 + Math.min(0, (end - x) * slope),
    11.64 + Math.max(0, (end - x) * slope),
  )
for (const z of trusses) {
  for (const x of [-20.55, -10.13, 0, 10.13, 20.55]) {
    if (x === 0 && z === 5.72) continue
    block(x - 0.285, x + 0.285, z - 0.295, z + 0.295, 7.91, 10.93)
  }
  block(-21, z === 5.72 ? 0 : 21, z - 0.355, z + 0.355, 10.405, 11.255)
  if (z === 5.72) block(9.35, 21, z - 0.355, z + 0.355, 10.405, 11.255)
}
for (const [x, start, end] of girders) block(x - 0.445, x + 0.445, start, end, 7.58, 8.44)
block(
  -2.71 * score.scale,
  2.71 * score.scale,
  score.z - 0.403,
  score.z + 0.078,
  score.y - 0.745 * score.scale,
  score.y + 0.745 * score.scale,
)
block(-0.39, 0.39, score.z - 0.585, score.z, 7.025, 7.615)

// The eaves face the water. The walkable tile height is evaluated at the
// player's current coordinates so neither roof becomes a stepped ramp.
block(warehouse.x - 5.81, warehouse.x + 5.81, warehouse.z - 0.21, warehouse.z + 0.21, -1, 6.37)
block(10.45, 18.83, 15, warehouse.z - 0.21, -1, 6.37)
block(shed.x - 2.05, shed.x + 0.33, shed.z - 7.24, shed.z + 7.24, -2, 4.63)
block(-10.56, -8.36, 23.31, 23.61, -2, 4.42)

// Queries usually span a few centimetres. Index by metres of Z once,
// falling back to the full list for large discrete moves in map checks.
const bands = new Map()
for (const item of blocks) {
  for (let z = Math.floor(item[2]) - 1; z <= Math.floor(item[3]) + 1; z++) {
    if (!bands.has(z)) bands.set(z, [])
    bands.get(z).push(item)
  }
}

const waterLevel = -1.21
function floorHeight(x, z) {
  if (z < hall.back || x < hall.west || x > hall.east) return -40
  if (z >= yard.quay) {
    if (onPier(x, z)) return 0
    if ((x >= -10.6 && x <= 10.25 && z < 36.92) || (Math.abs(x) < 5.8 && z < 42.08)) return waterLevel
    return -40
  }
  if (z > yard.wall && (x < -7.35 || x > 7.35) && !(x > 7 && x < 9.04 && Math.abs(z - 21.12) < 1.73))
    return -40
  if (z > 15 && z <= yard.wall && Math.abs(x) > 10.49) return -40
  if (x < loading.lip && z < loading.ramp)
    return loading.height * Math.min(1, (loading.ramp - z) / (loading.ramp - loading.top))
  if (x >= a.left && x <= a.turn && z <= a.front)
    return a.rise * Math.min(1, (a.front - z) / (a.front - a.landing))
  if (x > a.turn && x < a.right && z <= a.landing)
    return a.rise + ((a.height - a.rise) * (x - a.turn)) / (a.right - a.turn)
  if (x >= a.right && z < loft.start) return a.height
  return 0
}

// Keep the player on the union of the boards. Adjacent decks overlap so a
// crossing is possible in either direction, including at the narrow side jetty.
function onPier(x, z) {
  return pierDecks.some(
    ([cx, cz, w, d]) => Math.abs(x - cx) <= w / 2 + 0.035 && Math.abs(z - cz) <= d / 2 + 0.035,
  )
}
export function floorStep(
  x,
  z,
  oldX,
  oldZ,
  feet,
  builtInMap = true,
  obstacles = [],
  headroom = standingHeight,
) {
  if (!builtInMap)
    return { x: math.clamp(x, -9.85, 9.85), z: math.clamp(z, 9.79, 16.1), floor: 0, ceiling: Infinity }
  // Keep the shallow canal and the moving target rail guarded, while
  // allowing unobstructed edges of the outer pier to drop into open sky.
  if (feet === 0 && oldZ >= yard.quay && onPier(oldX, oldZ)) {
    const atRail = x > dial.x - r && Math.abs(oldZ - dial.z) < 2.84
    if (floorHeight(x, oldZ) === waterLevel || (atRail && !onPier(x, oldZ))) x = oldX
    if (z >= yard.quay && floorHeight(x, z) === waterLevel) z = oldZ
  }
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
  const head = feet + headroom
  const nearby = Math.abs(z - oldZ) <= 1 ? bands.get(Math.floor(oldZ)) || [] : blocks
  for (const [x1, x2, z1, z2, bottom, top] of nearby)
    if (feet < top - 1e-8 && head > bottom + 1e-8) slide(x1, x2, z1, z2)
  let floor = -Infinity,
    ceiling = Infinity
  const ridge = shed.ridge + 0.135 - (Math.min(shed.half, Math.abs(z - shed.z)) * shed.drop) / shed.half
  const tile = 8.23 - Math.tan(warehouse.pitch) * (z - warehouse.z + 0.77)
  function pitch(x0, z0, w, d, y) {
    const x1 = x0 - w / 2 - r,
      x2 = x0 + w / 2 + r
    const z1 = z0 - d / 2 - r,
      z2 = z0 + d / 2 + r
    if (feet < y - 0.06 && head > y - 0.41 + 1e-8) slide(x1, x2, z1, z2)
    if (x <= x1 || x >= x2 || z <= z1 || z >= z2) return
    if (feet >= y - 0.06) floor = Math.max(floor, y)
    else ceiling = Math.min(ceiling, y - 0.41)
  }
  pitch(shed.x - 0.51, shed.z, 3.19, shed.half * 2, ridge)
  pitch(warehouse.x, warehouse.z - 0.77, warehouse.width, warehouse.length, tile)
  for (const [x1, x2, z1, z2, h] of supports) if (feet < h - 1e-9) slide(x1, x2, z1, z2)
  // Entry onto the west platform is via the sloped end or a jump.
  if (oldX >= loading.lip && x < loading.lip && floorHeight(x, z) > feet + 0.08) x = loading.lip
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
  // Only contacts at the final position count. A slide along one wall
  // can move the player away from a ledge encountered earlier in the step.
  for (const [x1, x2, z1, z2, bottom, top] of nearby) {
    if (x <= x1 || x >= x2 || z <= z1 || z >= z2) continue
    if (feet >= top - 1e-8) floor = Math.max(floor, top)
    else if (feet < bottom) ceiling = Math.min(ceiling, bottom)
  }
  floor = Math.max(floor, floorHeight(x, z))
  const across = Math.abs(x)
  const inBend = across > divider.bend - r && across < divider.bendEnd + r
  if (across < rail && z > near && z < (inBend ? divider.bendDepth + r : across < bags ? deskEdge : railEdge))
    floor = Math.max(
      floor,
      inBend && z > deskEdge ? 0.79 : across < 1.74 ? 1.14 : across < 2.35 || across >= bags ? 0.79 : 0.98,
    )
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
  return { x, z, floor, ceiling }
}

export function surfaceAt(x, z, feet = 0) {
  if (feet >= roof.top - 0.01 || (feet > 7.5 && z > hall.rear + 0.54))
    return { surface: 'tile', outdoor: true }
  if (z > yard.wall) {
    const wood = z >= yard.quay && onPier(x, z)
    return { surface: wood ? 'wood' : 'stone', outdoor: true }
  }
  const wood =
    (x >= a.left && z <= a.front) ||
    (x >= loft.face && z <= loft.end) ||
    (x < loading.lip && z <= loading.ramp)
  const onCrate = supports.some(([x1, x2, z1, z2]) => x > x1 && x < x2 && z > z1 && z < z2)
  return { surface: wood || onCrate ? 'wood' : z > 7.5 ? 'tile' : 'stone', outdoor: false }
}
