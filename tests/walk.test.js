import { test } from 'node:test'
import assert from 'node:assert/strict'
import { floorStep, surfaceAt, hallYaw, hallX, hallZ } from '../src/walk.js'
import { platforms, yard, stairs } from '../src/layout.js'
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

test('the rear opening leads to the courtyard with bounded sides, through solid rest walls', () => {
  close(advance([0, 17], 0, 3)[1], 20)
  assert.ok(advance([5, 17], 0, 3)[1] < yard.wall)
  assert.ok(advance([9, 22], 4, 0)[0] < yard.half)
  assert.ok(advance([0, 31], 0, 5)[1] < yard.back)
  assert.ok(advance([6, 20], 0, -4)[1] > yard.wall)
  assert.ok(advance([0, 20], 0, -4)[1] < yard.wall)
  assert.ok(advance([-12, -1], -4, 0)[0] > -16)
  assert.ok(advance([0, -4], 0, -3)[1] > -6)
  assert.ok(advance([16, 6], 14, 0)[0] < 18)
  assert.equal(surfaceAt(...world(0, 12)).surface, 'tile')
  assert.equal(surfaceAt(...world(0, 22)).outdoor, true)
})

test('switchback stairs can be ascended, turned on and descended without crossing guardrails', () => {
  let p = [16, -3.17, 0]
  const walk = (dx, dz, count) => {
    for (let i = 0; i < count; ++i) {
      const q = advance(p, dx, dz)
      assert.ok(Math.abs(q[2] - p[2]) < 0.1)
      p = q
    }
  }
  walk(-0.1, 0, 25)
  assert.ok(advance(p, 0, -2)[1] > stairs.split)
  walk(-0.1, 0, 25)
  close(p[2], stairs.height / 2)
  walk(0, -0.1, 18)
  walk(0.1, 0, 50)
  close(p[2], stairs.height)
  walk(0, 0.1, 80)
  close(p[2], stairs.height)
  assert.ok(advance(p, -3, 0)[0] > stairs.end)
  assert.ok(advance(p, 0, 4)[1] < stairs.balcony)
  assert.equal(surfaceAt(...world(p[0], p[1])).surface, 'wood')
  walk(0, -0.1, 80)
  walk(-0.1, 0, 50)
  walk(0, 0.1, 18)
  walk(0.1, 0, 50)
  close(p[2], 0)
  close(p[0], 16)
})

test('terrace platforms block side entry and support jumps and three milestones', () => {
  for (const [i, [x, z, w, d, h]] of platforms.entries()) {
    const start = [x, z - d / 2 - 0.5, 0]
    assert.ok(advance(start, 0, 0.8)[1] < z - d / 2)
    close(advance(start, 0, 0.8, h - 0.05)[2], h)
    close(advance([x, z, h], w, 0)[2], 0)
    assert.equal(surfaceAt(...world(x, z)).checkpoint, i % 3 === 0 ? 1 + i / 3 : undefined)
  }
})

test('the outdoor board stops pedestrians on the terrace and leaves room on both sides', () => {
  assert.ok(advance([0, 25.8], 0, 1)[1] < 26.4)
  assert.ok(advance([0, 27.4], 0, -1)[1] > 26.69)
  close(advance([2.5, 25.8], 0, 1)[1], 26.8)
  close(advance([-2.5, 25.8], 0, 1)[1], 26.8)
})

test('crate sides and decks match both box sizes, including boxes without a second layer', () => {
  const x = 8.25,
    z = 16.91
  const entrance = z - 1.61 * 0.42 - 0.16 - 0.29
  close(advance([x, z - 2], 0, 2, 1.55)[1], entrance)
  close(advance([x, z - 2], 0, 2, 1.56)[2], 1.56)
  assert.equal(surfaceAt(x, z).surface, 'wood')
  const [u, v] = [-16.54, -0.97]
  const lip = v + 1.87 * 0.79 * 0.42 + 0.16 + 0.29
  const step = advance([u + 2, v], -2, 0, 1.56)
  close(step[0], u + (1.87 * 0.79) / 2 + 0.29)
  close(step[2], 1.56)
  close(advance([u, lip], 0, -0.6, 2.81)[2], 2.81)
})
