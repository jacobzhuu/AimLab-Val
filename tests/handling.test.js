import test from 'node:test'
import assert from 'node:assert/strict'
import {
  handling,
  impulse,
  dispersion,
  offsets,
  smooth,
  transition,
  projectError,
  recovery,
  releaseKick,
  deadzone,
  playInterval,
} from '../src/handling.js'
import { locomotion, movePlayer } from '../src/locomotion.js'
import { turnScale, speed, skillState, verticalFov } from '../src/controller.js'
import { session, shoot, advance, devices, beginReload, switchSlot, defaults } from '../src/training.js'

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, actual + ' vs ' + expected)
const rad = Math.PI / 180
const pose = { ads: 0, crouch: 0 }
const zero = { radius: 0, movement: 0, repeat: 0 }

test('16:10 laptop and 16:9 desktop give the same horizontal view, no zoom-dependent gain jump', () => {
  for (const aspect of [16 / 10, 16 / 9, 4 / 3]) {
    const half = (ads) => Math.tan((verticalFov(aspect, ads) * rad) / 2) * aspect
    close((Math.atan(half(0)) * 2) / rad, 103)
    for (const ads of [0, 0.16, 0.5, 0.99, 1]) {
      close(turnScale(defaults, ads, false) / half(ads), turnScale(defaults, 0, false) / half(0))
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

test('first tap has no accumulated spread, sustained input rises, then returns to exact original aim', () => {
  const h = handling()
  const error = () => dispersion(h, pose, true, speed(1), true)
  const resting = offsets(h, 0, true)
  assert.deepEqual(error(), zero)
  let previous = 0
  for (let i = 0; i < 12; i++) {
    impulse(h, 1, 0, 0, () => 0.8)
    h.time += devices[0].delay
    const kick = offsets(h, 0, true)
    assert.ok(kick.pitch > 0 && kick.dy > 0)
    assert.ok(error().repeat >= previous)
    previous = error().repeat
    close(offsets(h, 1, true).dy, 0)
  }
  assert.ok(h.side > 0 && h.side < 1.6)
  assert.deepEqual(offsets(h, 0, false), resting)
  h.time = h.duration
  close(recovery(h), 0)
  assert.deepEqual(error(), zero)
  assert.deepEqual(offsets(h, 0, true), resting)
  impulse(h, 1, 0, 0)
  releaseKick(h)
  assert.deepEqual(error(), zero)
  assert.deepEqual(offsets(h, 0, true), resting)
})

test('movement error follows actual speed rather than otherwise unsettled hand or jump poses', () => {
  const h = handling(),
    b = locomotion(),
    skill = skillState(),
    p = { x: 0, z: 12 }
  const run = speed(1)
  const sample = (dt, right) => {
    h.velocity = movePlayer(b, p, skill, { right, forward: 0, yaw: 0, maxSpeed: run, roam: false }, dt).speed
    return dispersion(h, { ...pose, moving: 1, airborne: 1 }, true, run, true)
  }
  assert.ok(sample(0.15, 1).movement > 0)
  assert.ok(sample(0.071, 0).movement > 0)
  assert.deepEqual(sample(0.003, 0), zero)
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
    const period = devices[0].delay / (1 - 0.1 * ads)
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
  const { calibratedSensitivity } = await import('../src/handling.js')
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
