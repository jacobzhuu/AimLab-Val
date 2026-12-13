import test from 'node:test'
import assert from 'node:assert/strict'
import {
  active,
  errorRadius,
  recover,
  skills,
  skillState,
  speed,
  trigger,
  turnScale,
  velocity,
  verticalFov,
} from '../src/controller.js'
import {
  advance,
  beginReload,
  capacity,
  defaults,
  devices,
  refill,
  session,
  shoot,
  switchSlot,
} from '../src/training.js'

const near = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `Expected ${expected}, got ${actual}`)
const radians = Math.PI / 180

test('16:9 projects to 103 horizontal degrees and zoom factors compose in projection space', () => {
  const aspect = 16 / 9
  const halfHeight = (ads, focus) => Math.tan((verticalFov(aspect, ads, focus) * radians) / 2)
  near((2 * Math.atan(halfHeight(0, 0) * aspect)) / radians, 103)
  near(halfHeight(0, 0) / halfHeight(1, 0), 1.23)
  near(halfHeight(0, 0) / halfHeight(1, 1), 1.23 * 1.09)
  near(verticalFov(21 / 9), verticalFov(aspect))
  assert.ok(verticalFov(9 / 16) > verticalFov(aspect))
  near(verticalFov(9 / 16), verticalFov(0.1))
})

test('mouse turn uses degree calibration, separate zoom scale and continuous interpolation', () => {
  const settings = { ...defaults, sensitivity: 0.4, adsScale: 0.85 }
  const base = turnScale(settings, 0, false)
  near((1000 * base) / radians, 28)
  near(turnScale({ ...settings, sensitivity: 0.8 }, 0, false), 2 * base)
  const zoomed = turnScale(settings, 1, false)
  near(zoomed / base, 0.85 / 1.23)
  near(turnScale(settings, 0.5, false), (base + zoomed) / 2)
  assert.ok(turnScale(settings, 0, true) > base)
})

test('walking slows each slot, crouch takes precedence and boost scales movement', () => {
  assert.ok(speed(1) < speed(2) && speed(2) < speed(3))
  for (const { id } of devices) {
    const walk = speed(id, true)
    const crouch = speed(id, false, true)
    assert.ok(crouch < walk && walk < speed(id, false, false, true))
    assert.ok(speed(id, false, false, true) < speed(id))
    near(speed(id, true, true, true), crouch)
    near(speed(id, true, false, false, true), walk * 1.23)
  }
})

test('movement takes time to stop, has less air control and never overshoots', () => {
  const initial = speed(1)
  const braking = velocity(initial, 0, true, 1 / 60)
  assert.ok(braking > 0 && braking < initial)
  assert.ok(velocity(initial, 0, false, 1 / 60) > braking)
  assert.ok(velocity(initial, -initial, true, 1 / 60) < braking)
  near(velocity(braking, 0, true, 1 / 60), velocity(initial, 0, true, 1 / 30))
  near(velocity(initial, 0, true, 1), 0)
  near(velocity(initial, -initial, true, 1), -initial)
})

test('optional accuracy error responds to motion, jumps, burst, zoom and crouch', () => {
  const still = { moving: 0, airborne: 0, burst: 0, ads: 0, crouch: 0 }
  near(errorRadius({ ...still, moving: 0.25 }, true), 0)
  for (const key of ['moving', 'airborne', 'burst']) {
    const motion = { ...still, [key]: 1 }
    const radius = errorRadius(motion, true)
    assert.ok(radius > 0)
    assert.ok(errorRadius({ ...motion, ads: 1 }, true) < radius)
    assert.ok(errorRadius({ ...motion, crouch: 1 }, true) < radius)
    near(errorRadius(motion, false), 0)
  }
})

test('each ability expires before it can be cast again and charges only on success', () => {
  for (const [i, skill] of skills.entries()) {
    const state = skillState()
    assert.equal(active(state, i), false)
    assert.equal(trigger(state, i), true)
    assert.equal(active(state, i), true)
    assert.equal(trigger(state, i), false)
    assert.equal(state.energy, 100 - skill.cost)
    recover(state, skill.duration)
    assert.equal(active(state, i), false)
    assert.equal(trigger(state, i), false)
    recover(state, skill.cooldown - skill.duration)
    near(state.timers[i], 0)
    assert.equal(trigger(state, i), true)
  }
})

test('abilities share energy, have independent timers and recover within bounds', () => {
  const state = skillState()
  state.energy = 25
  assert.equal(trigger(state, 1), true)
  assert.equal(trigger(state, 0), false)
  assert.equal(trigger(state, -1), false)
  assert.equal(trigger(state, 2), true)
  assert.equal(state.energy, 0)
  recover(state, 1)
  assert.equal(state.energy, 6)
  assert.deepEqual(state.timers, [0, 8, 0, 0])
  assert.deepEqual(skillState().timers, [0, 0, 0, 0])
  recover(state, 100)
  assert.deepEqual(state, skillState())
})

test('switching slots preserves independent charges and cancels an incomplete refill', () => {
  const s = session('free')
  assert.deepEqual([s.slot, s.ammo, s.capacity], [1, capacity, capacity])
  assert.deepEqual(s.charges, [25, 12, 0])
  assert.ok(shoot(s, null))
  assert.equal(beginReload(s, false), true)
  advance(s, refill / 2)
  assert.equal(switchSlot(s, 2), true)
  assert.deepEqual([s.slot, s.ammo, s.capacity, s.reload], [2, 12, 12, 0])
  assert.equal(s.charges[0], capacity - 1)
  assert.equal(shoot(s, null), null)
  advance(s, 0.25)
  assert.ok(shoot(s, null))
  assert.equal(s.cooldown, devices[1].delay)
  advance(s, refill)
  assert.equal(s.ammo, 11)
  assert.equal(switchSlot(s, 1), true)
  assert.deepEqual([s.ammo, s.capacity, s.shots], [capacity - 1, capacity, 2])
  assert.equal(switchSlot(s, 2), true)
  assert.equal(s.ammo, 11)
  assert.deepEqual(session('free').charges, [25, 12, 0])
})

test('invalid or repeated slot selections leave a pending refill untouched', () => {
  const s = session('move')
  shoot(s, null)
  beginReload(s, false)
  const before = structuredClone(s)
  for (const id of [0, 1, 4]) {
    assert.equal(switchSlot(s, id), false)
    assert.deepEqual(s, before)
  }
})

test('second slot respects its own cooldown, capacity and unlimited setting', () => {
  const s = session('free')
  switchSlot(s, 2)
  advance(s, 0.25)
  const target = { hp: 100 }
  assert.ok(shoot(s, target, 'head', true).down)
  assert.equal(s.ammo, 12)
  advance(s, devices[0].delay)
  assert.equal(shoot(s, null), null)
  advance(s, devices[1].delay)
  for (let i = 0; i < 12; i++) {
    assert.ok(shoot(s, null))
    advance(s, devices[1].delay)
  }
  assert.equal(shoot(s, null), null)
  assert.deepEqual([s.ammo, s.shots, s.hits, s.kills], [0, 13, 1, 1])
  assert.equal(beginReload(s, true), false)
  assert.equal(beginReload(s, false), true)
  advance(s, refill)
  assert.equal(s.ammo, 12)
})

test('relay cannot consume charges or change scores even with unlimited enabled', () => {
  const s = session('free')
  assert.equal(switchSlot(s, 3), true)
  advance(s, 1)
  assert.deepEqual([s.slot, s.capacity, s.ammo], [3, 0, 0])
  const before = structuredClone(s)
  const target = { hp: 100 }
  for (const unlimited of [false, true]) {
    assert.equal(shoot(s, target, 'head', unlimited), null)
    assert.equal(beginReload(s, unlimited), false)
  }
  assert.equal(target.hp, 100)
  assert.deepEqual(s, before)
})
