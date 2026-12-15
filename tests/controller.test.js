import test from 'node:test'
import assert from 'node:assert/strict'
import {
  active,
  dashStep,
  dashReady,
  dashWindow,
  tailwindDuration,
  dashDuration,
  castTimes,
  dashDistance,
  expend,
  recover,
  skills,
  skillState,
  speed,
  trigger,
  turnScale,
  verticalFov,
} from '../src/gameplay/controller.js'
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
} from '../src/gameplay/training.js'

const near = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `Expected ${expected}, got ${actual}`)
const radians = Math.PI / 180

test('16:9 projects to 103 horizontal degrees and ADS divides the angle before projection', () => {
  const aspect = 16 / 9
  const halfHeight = (ads, focus) => Math.tan((verticalFov(aspect, ads, focus) * radians) / 2)
  near((2 * Math.atan(halfHeight(0, 0) * aspect)) / radians, 103)
  near(2 * Math.atan(halfHeight(1, 0) * aspect) / radians, 82.4)
  near(halfHeight(1, 0) / halfHeight(1, 1), 1.09)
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
  near(zoomed / base, 0.85 / 1.25)
  near(turnScale(settings, 0.5, false), (base * 0.925) / 1.125)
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

test('range skills are instantly reusable once their own action finishes', () => {
  const s = skillState()
  assert.deepEqual(skills.map((x) => x.key), ['C', 'Q', 'E', 'X'])
  assert.equal(trigger(s, -1), false)
  for (let i = 0; i < 12; i++) {
    assert.equal(trigger(s, 0), 'cloud')
    assert.equal(trigger(s, 0), false)
    assert.equal(trigger(s, 1), 'lift')
    assert.ok(active(s, 1))
    assert.equal(trigger(s, 1), false)
    recover(s, castTimes.cloudCommit)
    assert.ok(!active(s, 0))
    assert.equal(trigger(s, 0), 'cloud')
    recover(s, castTimes.lift - castTimes.cloudCommit)
    assert.ok(!active(s, 1))
  }
  for (const key of ['charges', 'timers', 'kills', 'wind']) assert.ok(!(key in s))
})

test('E has exactly one second of preparation and a 7.5 second recast window', () => {
  assert.equal(castTimes.prime, 1)
  assert.equal(dashWindow, 7.5)
  for (const fps of [20, 30, 60, 90, 144, 240]) {
    const s = skillState()
    assert.equal(trigger(s, 2, 1, 0), 'prime')
    assert.equal(s.tailwind, tailwindDuration)
    assert.ok(active(s, 2))
    for (let i = 0; i < fps; i++) {
      assert.equal(dashReady(s), false)
      assert.equal(trigger(s, 2), false)
      recover(s, 1 / fps)
    }
    assert.equal(s.tailwind, dashWindow)
    for (let i = 0; i < fps * dashWindow; i++) {
      assert.ok(dashReady(s))
      recover(s, 1 / fps)
    }
    assert.equal(dashReady(s), false)
    assert.equal(active(s, 2), false)
    assert.deepEqual(s, skillState())
    assert.equal(trigger(s, 2), 'prime')
    recover(s, tailwindDuration + 1)
    assert.deepEqual(s, skillState())
  }
})

test('the second E uses the current direction and can be prepared again without a cooldown', () => {
  const s = skillState()
  for (let n = 0; n < 12; n++) {
    assert.equal(trigger(s, 2, -1, 0), 'prime')
    recover(s, castTimes.prime)
    assert.equal(trigger(s, 2, 3, 4), 'dash')
    near(s.dash, dashDuration)
    near(s.dx, 0.6)
    near(s.dz, 0.8)
    assert.equal(trigger(s, 2), false)
    let total = 0
    for (let i = 0; i < 5; i++) total += dashStep(s, 0.057)
    near(total, dashDistance)
    assert.equal(s.dash, 0)
  }
  assert.equal(trigger(s, 2, -1, 0), 'prime')
  recover(s, castTimes.prime)
  assert.equal(trigger(s, 2, 0, 0, Math.PI / 2), 'dash')
  near(s.dx, -1)
  near(s.dz, 0)
})

test('E and Q preserve both components and share recovery instead of stacking it', () => {
  for (const order of [[1, 2], [2, 1]]) {
    const s = skillState()
    assert.equal(trigger(s, 2, -1, 0), 'prime')
    recover(s, castTimes.prime)
    for (const i of order) assert.equal(trigger(s, i, -1, 0), i === 1 ? 'lift' : 'dash')
    assert.ok(active(s, 1) && active(s, 2))
    near(s.dx, -1)
    near(s.lock, Math.max(castTimes.lift, castTimes.dash))
    recover(s, castTimes.lift)
    near(s.lock, 0)
  }
})

test('storm retains a stowed fan, refills on a single break and can be called again after a burst', () => {
  const s = skillState()
  for (let i = 0; i < 10; i++) {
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
  }
  assert.equal(trigger(s, 3), 'storm')
  for (let i = 0; i < 5; i++) expend(s, false, false)
  assert.equal(s.armed, false)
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
  advance(s, devices[1].equip)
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
  advance(s, devices[1].equip)
  const target = { hp: 100 }
  assert.equal(shoot(s, target, 'head', true).down, false) // Secondary taps differ from the primary.
  assert.equal(s.ammo, 12)
  advance(s, devices[0].delay)
  assert.equal(shoot(s, null), null)
  advance(s, devices[1].delay)
  for (let i = 0; i < 12; i++) {
    assert.ok(shoot(s, null))
    advance(s, devices[1].delay)
  }
  assert.equal(shoot(s, null), null)
  assert.deepEqual([s.ammo, s.shots, s.hits, s.kills], [0, 13, 1, 0])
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
