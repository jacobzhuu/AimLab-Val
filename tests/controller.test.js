import test from 'node:test'
import assert from 'node:assert/strict'
import {
  active,
  dashStep,
  dashWindow,
  dashDistance,
  onBreak,
  expend,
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

test('Jett has two smokes, one lift and separate timers without shared energy', () => {
  const s = skillState()
  assert.deepEqual(
    skills.map((x) => x.key),
    ['C', 'Q', 'E', 'X'],
  )
  assert.equal(trigger(s, -1), false)
  assert.equal(trigger(s, 0), 'cloud')
  assert.equal(trigger(s, 0), false)
  assert.equal(trigger(s, 1), 'lift')
  assert.ok(active(s, 1))
  recover(s, 0.65)
  assert.ok(!active(s, 1))
  assert.equal(trigger(s, 0), 'cloud')
  recover(s, 30)
  assert.equal(trigger(s, 1), false)
  assert.equal(trigger(s, 0), false)
  assert.deepEqual(s.charges, [0, 0, 1, 8])
  recover(s, 4, true)
  assert.deepEqual(s.charges, [2, 1, 1, 8])
})
test('Tailwind requires a second press, integrates over uneven frames, refreshes on two breaks', () => {
  const s = skillState()
  assert.equal(trigger(s, 2), 'prime')
  recover(s, 0.87)
  assert.equal(trigger(s, 2), false)
  recover(s, 0.13)
  near(s.wind, dashWindow)
  assert.equal(trigger(s, 2, 3, 4), 'dash')
  near(s.dx, 0.6)
  near(s.dz, 0.8)
  let total = 0
  for (let i = 0; i < 12; i++) total += dashStep(s, 0.057)
  near(total, dashDistance)
  assert.equal(s.dash, 0)
  onBreak(s)
  assert.equal(trigger(s, 2), false)
  onBreak(s)
  assert.equal(trigger(s, 2), 'prime')
  recover(s, 1.1)
  assert.equal(trigger(s, 2, 0, 0, Math.PI / 2), 'dash')
  near(s.dx, -1)
  near(s.dz, 0)
})
test('expired wind cannot dash, and two breaks during windup carry a new charge', () => {
  const s = skillState()
  trigger(s, 2)
  recover(s, 8.51)
  assert.equal(trigger(s, 2), false)
  onBreak(s)
  onBreak(s)
  assert.equal(trigger(s, 2), 'prime')
  onBreak(s)
  onBreak(s)
  recover(s, 1.1)
  assert.equal(trigger(s, 2), 'dash')
  dashStep(s, 0.5)
  assert.equal(trigger(s, 2), 'prime')
})
test('storm retains remaining blades while stowed, single breaks reset five, volley does not', () => {
  const s = skillState()
  assert.equal(trigger(s, 3), 'storm')
  assert.equal(trigger(s, 3), false)
  expend(s, false, false)
  assert.equal(s.blades, 4)
  s.armed = false
  assert.equal(trigger(s, 3), 'storm')
  assert.equal(s.blades, 4)
  expend(s, false, true)
  assert.equal(s.blades, 5)
  expend(s, true, true)
  assert.equal(s.blades, 0)
  assert.equal(s.armed, false)
  for (let i = 0; i < 7; i++) onBreak(s)
  assert.equal(trigger(s, 3), false)
  onBreak(s)
  assert.equal(trigger(s, 3), 'storm')
  for (let i = 0; i < 5; i++) expend(s, false, false)
  assert.equal(s.armed, false)
  recover(s, 4, true)
  assert.equal(trigger(s, 3), 'storm')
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

test('the melee slot cannot emit standard pulses or reload', () => {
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

test('re-enabling automatic refill does not charge a second active storm', () => {
  const s = skillState()
  trigger(s, 3)
  expend(s, true, false)
  recover(s, 5, false)
  for (let i = 0; i < 8; i++) onBreak(s)
  assert.equal(s.timers[3], 0)
  assert.equal(trigger(s, 3), 'storm')
  recover(s, 5, true)
  assert.equal(s.charges[3], 0)
  assert.equal(s.blades, 5)
})
