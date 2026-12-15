import test from 'node:test'
import assert from 'node:assert/strict'
import {
  handling,
  impulse,
  dispersion,
  offsets,
  horizontalKick,
  smooth,
  transition,
  projectError,
  recovery,
  releaseKick,
  deadzone,
  playInterval,
} from '../src/gameplay/handling.js'
import { locomotion, movePlayer } from '../src/gameplay/locomotion.js'
import { turnScale, speed, skillState, verticalFov } from '../src/gameplay/controller.js'
import { session, shoot, advance, devices, beginReload, switchSlot, defaults } from '../src/gameplay/training.js'

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, actual + ' vs ' + expected)
const rad = Math.PI / 180
const pose = { slot: 1, ads: 0, crouch: 0 }
const zero = { radius: 0, movement: 0, repeat: 0 }
const baseline = { ...zero, radius: 0.25 * rad }

test('16:10 laptop and 16:9 desktop give the same horizontal view, angular gain follows the reference FOV ratio', () => {
  for (const aspect of [16 / 10, 16 / 9, 4 / 3]) {
    const half = (ads) => Math.tan((verticalFov(aspect, ads) * rad) / 2) * aspect
    close((Math.atan(half(0)) * 2) / rad, 103)
    for (const ads of [0, 0.16, 0.5, 0.99, 1]) {
      close(turnScale(defaults, ads, false) / Math.atan(half(ads)), turnScale(defaults, 0, false) / Math.atan(half(0)))
    }
  }
  close((1000 * turnScale({ ...defaults, sensitivity: 0.323 }, 0, false)) / rad, 22.61)
})

test('scope transition reverses mid-way and finishes at a definite time', () => {
  let t = transition(0, true, 0.08, 0.16)
  close(smooth(t), 0.5)
  t = transition(t, false, 0.02, 0.16)
  assert.ok(smooth(t) < 0.5 && t > 0)
  close(transition(t, false, 0.06, 0.16), 0)
  close(transition(0, true, 0.16, 0.16), 1)
})

test('primary base spread affects sampling and projection but stays out of the error chart', () => {
  const h = handling()
  for (const [ads, crouch, degrees] of [
    [0, 0, 0.25],
    [0, 1, 0.25 * 0.85],
    [1, 0, 0.157],
    [1, 1, 0.157 * 0.85],
    [0.5, 0.5, 0.2035 * 0.925],
  ]) {
    const error = dispersion(h, { slot: 1, ads, crouch }, true, speed(1), true)
    close(error.radius, degrees * rad)
    close(error.movement, 0)
    close(error.repeat, 0)
  }
})

test('primary camera pulse falls before the remaining burst error starts recovering', () => {
  const h = handling()
  const error = () => dispersion(h, pose, true, speed(1), true)
  const resting = offsets(h, 0, true)
  assert.deepEqual(error(), baseline)
  impulse(h, 1, 0, 0, () => 0.8)
  const tap = offsets(h, 0, true)
  close(tap.pitch / rad, 0.6683)
  const first = error().repeat
  assert.ok(first > 0)
  h.time = 0.0465
  close(offsets(h, 0, true).pitch / rad, 0.3583)
  h.time = devices[0].delay
  close(offsets(h, 0, true).pitch / rad, 0.0483)
  close(error().repeat, first)
  h.time = (0.114 + 0.375) / 2
  close(recovery(h), 0.5)
  assert.ok(error().repeat > 0 && error().repeat < first)
  impulse(h, 1, 0, 0)
  close(h.stack, 1.5)
  assert.ok(h.rise > 0.105 && h.rise < 0.44)
  h.time = 0.375
  close(recovery(h), 0)
  assert.deepEqual(error(), baseline)
  assert.deepEqual(offsets(h, 0, true), resting)
  impulse(h, 1, 0, 0)
  close(h.stack, 1)
  assert.deepEqual(offsets(h, 0, true), tap)
  releaseKick(h)
  assert.deepEqual(h, handling())
})

test('primary sustained response settles into bounded horizontal runs and reverses in either direction', () => {
  for (const sign of [-1, 1]) {
    const h = handling()
    const random = () => h.sequence === 1 ? (sign < 0 ? 0.2 : 0.8) : 0.04
    const direction = []
    let previous = 0
    for (let i = 0; i < 25; i++) {
      impulse(h, 1, 0, 0, random)
      h.time = devices[0].delay
      const kick = offsets(h, 0, true)
      const error = dispersion(h, pose, true, speed(1), true)
      assert.ok(kick.pitch > 0 && kick.dy > 0)
      assert.ok(error.repeat >= previous)
      previous = error.repeat
      close(offsets(h, 1, true).dy, 0)
      close(offsets(h, 1, true).dx, 0)
      close(kick.dx - kick.yaw, horizontalKick(h) * rad)
      assert.ok(Math.abs(h.side) <= 1.54)
      direction.push(Math.sign(horizontalKick(h)))
    }
    assert.deepEqual(direction.slice(0, 6), [0, 0, sign, sign, sign, sign])
    assert.ok(direction.slice(6, 12).includes(-sign))
    assert.ok(direction.slice(12, 18).includes(sign))
    close(h.rise, 4.45)
    close(previous, 0.75 * rad)
  }
})

test('primary speed penalty ramps through walk and run, with an additional landing penalty and an airborne cap', () => {
  const h = handling()
  const sample = (ratio, ground = true) => {
    h.velocity = speed(1) * ratio
    return dispersion(h, pose, ground, speed(1), true)
  }
  for (const [ratio, degrees] of [
    [0.275, 0],
    [0.3075, 0.4],
    [0.34, 0.8],
    [0.52, 3],
    [0.76, 4.5],
    [1, 6],
    [1.1, 6],
  ]) {
    const error = sample(ratio)
    close(error.movement, degrees * rad)
    close(error.radius, baseline.radius + error.movement)
  }
  h.landing = 0.1
  close(sample(0).movement, 7 * rad)
  close(sample(1).movement, 13 * rad)
  close(sample(0, false).movement, 10 * rad)
})

test('secondary retains its own response, and disabling errors hides both base and accumulated terms', () => {
  const h = handling()
  const side = { ...pose, slot: 2 }
  assert.deepEqual(dispersion(h, side, true, speed(2), true), { ...zero, radius: 0.4 * rad })
  impulse(h, 1, 1, 1)
  close(h.impulse, 0.62 * 0.8 * 0.88)
  for (const state of [pose, side]) {
    if (state.slot === 2) {
      impulse(h, 2, 0, 0)
      assert.equal(h.weaponId, 'classic')
      close(h.stack, 1)
      close(h.heat, 0.2 ** 1.45)
      close(h.duration, 0.31)
      close(dispersion(h, side, true, speed(2), true).radius, (0.4 + 1.4 * 0.2 ** 1.45) * rad)
    }
    assert.deepEqual(dispersion(h, state, false, speed(state.slot), false), zero)
    assert.deepEqual(offsets(h, 0, false), offsets(handling(), 0, true))
  }
  h.time = h.duration
  assert.deepEqual(dispersion(h, side, true, speed(2), true), { ...zero, radius: 0.4 * rad })
  impulse(h, 1, 0, 0)
  close(h.stack, 1)
})

test('movement error follows actual speed rather than otherwise unsettled hand or jump poses', () => {
  const h = handling(),
    b = locomotion(),
    skill = skillState(),
    p = { x: 0, z: 12 }
  const run = speed(1)
  const sample = (dt, right) => {
    h.velocity = movePlayer(b, p, skill, { right, forward: 0, yaw: 0, maxSpeed: run }, dt).speed
    return dispersion(h, { ...pose, moving: 1, airborne: 1 }, true, run, true)
  }
  assert.ok(sample(0.15, 1).movement > 0)
  assert.ok(sample(0.071, 0).movement > 0)
  assert.deepEqual(sample(0.003, 0), baseline)
  assert.ok(h.velocity > 0 && h.velocity < run * deadzone)
  assert.ok(dispersion(h, pose, false, run, true).movement > 0)
  h.landing = 0.2
  const base = dispersion(h, pose, true, run, true).radius
  assert.ok(base > 0)
  assert.ok(dispersion(h, { ...pose, ads: 1 }, true, run, true).radius < base)
  assert.ok(dispersion(h, { ...pose, crouch: 1 }, true, run, true).radius < base)
  assert.deepEqual(dispersion(h, pose, false, run, false), zero)
})

test('equal angular offsets stay circular and independent of aspect and zoom', () => {
  for (const aspect of [4 / 3, 16 / 9, 21 / 9])
    for (const ads of [0, 1]) {
      const fov = verticalFov(aspect, ads)
      const { dx, dy } = projectError({ aspect, fov }, rad, rad)
      close(dx * aspect, dy)
      close(Math.atan(dy * Math.tan((fov * rad) / 2)), rad)
    }
})

test('held input uses the same deadlines under 30 to 240 Hz, mixed intervals and between-frame taps', () => {
  for (const ads of [0, 1]) {
    const period = 1 / (ads ? 8.775 : 9.75)
    for (const pattern of [
      [1 / 30],
      [1 / 60],
      [1 / 120],
      [1 / 144],
      [1 / 240],
      [0.003, 0.012, 0.049, 0.002, 0.076],
    ]) {
      const s = session('free'),
        times = []
      const fire = () => {
        assert.ok(shoot(s, null, 'body', true, ads))
        times.push(s.elapsed)
      }
      const tick = (dt) =>
        playInterval(
          dt,
          (part) => advance(s, part),
          () => s.cooldown,
          fire,
        )
      fire()
      let i = 0
      while (s.elapsed < 2 - 1e-9) tick(Math.min(2 - s.elapsed, pattern[i++ % pattern.length]))
      assert.equal(times.length, 1 + Math.floor(2 / period))
      times.forEach((t, i) => close(t, period * i))
    }
  }
})

test('holding through reload or equip uses the correct remaining time and slot', () => {
  for (const slot of [1, 2]) {
    const s = session('free')
    switchSlot(s, slot === 2 ? 1 : 2)
    switchSlot(s, slot)
    const d = devices[slot - 1]
    const times = []
    const tick = (dt) =>
      playInterval(
        dt,
        (part) => advance(s, part),
        () => Math.max(s.cooldown, s.reload),
        () => {
          assert.ok(shoot(s, null))
          times.push(s.elapsed)
        },
      )
    tick(d.equip - 0.01)
    assert.equal(times.length, 0)
    tick(0.01)
    assert.equal(times.length, 1)
    assert.ok(beginReload(s, false))
    assert.equal(s.reload, d.refill)
    tick(d.refill + 0.02)
    close(times[1], d.refill + d.equip)
    assert.equal(s.ammo, d.capacity - 1)
  }
})

test('manual calibration matches either swipe direction and never applies invalid measurements', async () => {
  const { calibratedSensitivity } = await import('../src/gameplay/handling.js')
  close(calibratedSensitivity(0.4, 120, 90), 0.3)
  close(calibratedSensitivity(0.4, -120, 90), 0.3)
  close(calibratedSensitivity(0.35, 95, 90), 0.332)
  for (const [measured, target] of [
    [0, 90],
    [0.5, 90],
    [1, 360],
    [90, NaN],
    [Infinity, 90],
    [30, 0],
  ])
    assert.equal(calibratedSensitivity(0.4, measured, target), null)
})
