import { test } from 'node:test'
import assert from 'node:assert/strict'
import { floorStep, hallYaw, hallX, hallZ } from '../src/walk.js'
import { lanes } from '../src/training.js'

test('only free practice allows walking over the rail and into the target bay', () => {
  assert.equal(floorStep(0, 8, 0, 10, 1, false).z, 9.79)
  assert.equal(floorStep(0, 8, 0, 10, 0, true).floor, 0)
  assert.ok(floorStep(0, 8, 0, 10, 0, true).z > 9)
  assert.ok(floorStep(0, 8, 0, 10, 0.87, true).floor > 1)
  assert.equal(floorStep(0, 6.7, 0, 7.3, 1, true).floor, 0)
  assert.ok(floorStep(0, 8, 0, 6.5, 0, true).z < 7.5)
  assert.ok(floorStep(0, 7.6, 0, 6.5, 0.84, true).floor > 1)
})
test('free practice keeps the camera within rotated walls and out of bots', () => {
  const r = floorStep(30, -32, 8, 0, 0, true)
  const x = r.x - hallX,
    z = r.z - hallZ
  assert.ok(Math.abs(Math.cos(hallYaw) * x - Math.sin(hallYaw) * z - 9.42) < 1e-5)
  assert.ok(Math.abs(Math.sin(hallYaw) * x + Math.cos(hallYaw) * z + 5.12) < 1e-5)
  for (const [bx, bz] of lanes) {
    const r = floorStep(bx, bz + 0.4, bx, bz + 0.7, 0, true)
    assert.ok(Math.hypot(r.x - bx, r.z - bz) > 0.67)
  }
})
