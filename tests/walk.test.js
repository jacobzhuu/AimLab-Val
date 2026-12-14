import { test } from 'node:test'
import assert from 'node:assert/strict'
import { floorStep, surfaceAt, hallYaw, hallX, hallZ } from '../src/walk.js'
import { loading, yard, stairs, loft, dial } from '../src/layout.js'
import { lanes } from '../src/training.js'

const c = Math.cos(hallYaw),
  s = Math.sin(hallYaw)
function world(u, v) {
  return [hallX + c * u + s * v, hallZ - s * u + c * v]
}
function advance([u, v, feet = 0], dx, dz, airborne = 0) {
  const p = floorStep(...world(u + dx, v + dz), ...world(u, v), feet + airborne, true, [])
  const x = p.x - hallX,
    z = p.z - hallZ
  return [c * x - s * z, s * x + c * z, p.floor]
}
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, a + ' != ' + b)
test('the rail can be jumped or bypassed through an open side aisle', () => {
  assert.equal(floorStep(0, 8, 0, 10, 1, false).z, 9.79)
  assert.equal(floorStep(0, 8, 0, 10, 0, true).floor, 0)
  assert.ok(floorStep(0, 8, 0, 10, 0, true).z > 9)
  assert.ok(floorStep(0, 8, 0, 10, 0.87, true).floor > 1)
  assert.equal(floorStep(0, 6.7, 0, 7.3, 1, true).floor, 0)
  assert.ok(floorStep(0, 8, 0, 6.5, 0, true).z < 7.5)
  assert.ok(floorStep(0, 7.6, 0, 6.5, 0.84, true).floor > 1)
  close(advance([14, 10], 0, -4)[1], 6)
})

test('the uncovered end of each rail stops the player only at its visible face', () => {
  for (const side of [-1, 1]) {
    const x = 11 * side
    close(advance([x, 10], 0, -1.5)[1], 8.5)
    close(advance([x, 8.5], 0, -1)[1], 7.81 + 0.53 / 2 + 0.29)
    close(advance([x, 10], 0, -1.5, 1)[2], 0)
    close(advance([x, 10], 0, -2, 1)[2], 0.79)
    close(advance([x, 8.5], -side * 4, 0)[0], side * 8.68)
    close(advance([side * 14, 10], 0, -4)[1], 6)
  }
})

test('only active targets collide, at their current position', () => {
  for (const [bx, bz] of lanes) {
    const r = floorStep(bx, bz + 0.4, bx, bz + 0.7, 0, true, lanes)
    assert.ok(Math.hypot(r.x - bx, r.z - bz) > 0.67)
    close(floorStep(bx, bz + 0.4, bx, bz + 0.7, 0).z, bz + 0.4)
    close(floorStep(bx, bz + 0.4, bx, bz + 0.7, 0, true, []).z, bz + 0.4)
  }
  const r = floorStep(3, 4.14, 3, 4.7, 0, true, [[3, 4]])
  close(r.z, 4.68)
})

test('rear opening, courtyard walls and the offset gate match the floor plan', () => {
  close(advance([0, 17], 0, 3)[1], 20)
  assert.ok(advance([7, 11], 0, 6)[1] < 14)
  assert.ok(advance([0, 16], 8, 0)[0] < yard.mouth)
  // The east arch opens onto a short balcony. Its railing is at the
  // outside edge, not across the mouth of the arch.
  close(advance([0, 21], 9, 0)[0], 8.94 - 0.29)
  assert.ok(advance([0, 19.2], 9, 0)[0] < 7.04)
  assert.ok(advance([0, 21], 0, 5)[1] < yard.quay)
  close(advance([yard.gate, 21], 0, 5)[1], 26)
  close(advance([yard.gate, 26], 0, -5)[1], 21)
  assert.ok(advance([0, -8], 0, -4)[1] > -9.5)
  assert.equal(surfaceAt(0, 12).surface, 'tile')
  assert.equal(surfaceAt(0, 22).outdoor, true)
})
test('both stair flights work in both directions without breaching the rail or the gallery wall', () => {
  let p = [13.48, -6.8, 0]
  const walk = (dx, dz, count) => {
    for (let i = 0; i < count; ++i) {
      const q = advance(p, dx, dz)
      assert.ok(Math.abs(q[2] - p[2]) < 0.13)
      p = q
    }
  }
  walk(0, -0.1, 16)
  assert.ok(advance(p, 3, 0)[0] < stairs.turn)
  walk(0, -0.1, 14)
  close(p[2], stairs.rise)
  walk(0.1, 0, 40)
  assert.ok(advance(p, 0, 4)[1] < loft.start)
  walk(0.1, 0, 22)
  close(p[2], stairs.height)
  walk(0, 0.1, 218)
  close(p[2], stairs.height)
  assert.ok(advance(p, -3, 0)[0] > loft.face)
  assert.ok(advance(p, 0, 4)[1] < loft.end)
  assert.equal(surfaceAt(...p).surface, 'wood')
  walk(0, -0.1, 218)
  walk(-0.1, 0, 62)
  walk(0, 0.1, 30)
  close(p[2], 0)
  close(p[0], 13.48)
  close(advance([14, 2], 3, 0)[0], 17)
  assert.ok(advance([14, 4.15], 3, 0)[0] < 16.04)
})
test('the west ramp climbs gradually and the tall lip blocks side entry', () => {
  let p = [-19.5, 7.5, 0]
  for (let i = 0; i < 35; i++) {
    const q = advance(p, 0, -0.1)
    assert.ok(q[2] >= p[2] && q[2] - p[2] < 0.04)
    p = q
  }
  close(p[2], loading.height)
  close(advance([-17, 3.5], -3, 0)[0], loading.lip)
  close(advance([-17, 3.5], -3, 0, 1.3)[2], loading.height)
})
test('wooden walkways join at corners, support three milestones and stop at the water', () => {
  for (const [i, [x, z]] of [
    [4.37, 25],
    [1, 27],
    [4.37, 35],
  ].entries()) {
    assert.equal(surfaceAt(x, z).surface, 'wood')
    assert.equal(surfaceAt(x, z).checkpoint, i + 1)
  }
  close(advance([4.37, 25], -1, 0)[0], 3.37)
  close(advance([2.5, 25], -0.2, 0)[0], 2.5)
  let p = [4.37, 27.5, 0]
  for (let i = 0; i < 128; i++) p = advance(p, -0.1, 0)
  assert.ok(p[0] < -7.3)
  close(advance(p, 0, 3)[1], 30.5)
  close(advance([-8.36, 32.75], 3, 0)[0], -5.36)
})
test('the landing turns toward the table and stops before the moving rail', () => {
  let p = advance([4.37, 25], 0, 11.9)
  close(p[1], 36.9)
  p = advance(p, 10, 0)
  assert.ok(p[0] > 10 && p[0] < 12)
  close(advance([9.1, 37], 0, 3)[1], 40)
  let edge = [14, dial.z]
  for (let i = 0; i < 40; i++) edge = advance(edge, 0.1, 0)
  assert.ok(edge[0] > 16 && edge[0] < dial.x)
})
test('crate collision includes stacked boxes and the raised base of the loading bay', () => {
  const x = 8.25,
    z = 12.27
  close(advance([x, z - 2], 0, 2, 1.55)[1], z - 1.61 * 0.42 - 0.16 - 0.29)
  close(advance([x, z - 2], 0, 2, 1.56)[2], 1.56)
  assert.equal(surfaceAt(x, z).surface, 'wood')
  const lip = 11.95 - 2.38 * 0.79 * 0.42 - 0.16 - 0.29
  const step = advance([-11.79, 9], 0, 3, 2.25)
  close(step[1], lip)
  close(step[2], 2.25)
  close(advance(step, 0, 0.6, 2.18)[2], 4.43)
  close(advance([-19.64, -4.85, 4.53], 0, 0)[2], loading.height + 1.93 + 1.39)
})
