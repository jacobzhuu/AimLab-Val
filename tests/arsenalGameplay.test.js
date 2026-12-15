import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Raycaster, Vector2 } from 'three'
import { byId, weapons } from '../src/gameplay/arsenal.js'
import { speed, turnScale, verticalFov } from '../src/gameplay/controller.js'
import { hitDamage, splitDistance } from '../src/gameplay/damage.js'
import { dispersion, handling, impulse, playInterval } from '../src/gameplay/handling.js'
import {
  advance, beginReload, cancelBurst, defaults, equipped, refillAll, session, spendRound, switchSlot,
} from '../src/gameplay/training.js'
import { setShotRay } from '../src/targets/shotRay.js'

function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} vs ${expected}`)
}

function start(id, mode = 'free') {
  const s = session(mode, 1, [id, id])
  if (byId[id].slot === 2) switchSlot(s, 2)
  advance(s, byId[id].equip)
  return s
}

test('every shop choice drives the active slot, cooldown, reserve and range bands', () => {
  for (const w of weapons) {
    const s = start(w.id)
    assert.equal(equipped(s), w)
    assert.equal(s.ammo, w.capacity)
    assert.equal(spendRound(s), true)
    assert.equal(s.ammo, w.capacity - 1)
    near(s.cooldown, 1 / w.rate)
    assert.equal(spendRound(s), null)
    assert.equal(switchSlot(s, w.slot, w.id), false)
    near(s.cooldown, 1 / w.rate)
    advance(s, s.cooldown)
    assert.equal(beginReload(s, false), true)
    advance(s, s.reload)
    assert.equal(s.ammo, w.capacity)
    assert.equal(s.reserve[w.slot - 1], w.reserve - 1)
    for (const [i, row] of w.damage.entries()) {
      for (const [j, zone] of ['head', 'body', 'leg'].entries()) {
        assert.equal(hitDamage(w.id, zone, { distance: row[0] }), row[j + 1])
        if (i) assert.equal(hitDamage(w.id, zone, { distance: row[0] - 0.001 }), w.damage[i - 1][j + 1])
      }
    }
  }
})

test('movement, lens scale and first-shot error use the selected item', () => {
  const halfFov = (ads, zoom) => Math.atan(16 / 9 * Math.tan(verticalFov(16 / 9, ads, 0, zoom) * Math.PI / 360))
  for (const w of weapons) {
    const h = handling()
    for (const ads of [0, 1]) {
      const motion = { ads, crouch: 0 }
      const error = dispersion(h, motion, true, w.speed, true, w)
      near(error.radius, (ads ? w.adsSpread : w.spread) * Math.PI / 180)
      near(speed(w.slot, false, false, ads, false, w), w.speed * (ads ? w.adsSpeedScale : 1))
      near(halfFov(0, 1) / halfFov(ads, w.zoom), ads ? w.zoom : 1)
      near(turnScale(defaults, 0, false) / turnScale(defaults, ads, false, w.zoom), ads ? w.zoom : 1)
      assert.equal(dispersion(h, motion, false, w.speed, false, w).radius, 0)
    }
  }
})

test('invalid saved slots fall back, challenges preserve ammunition across replacements', () => {
  const s = session('time', 1, ['classic', 'operator'])
  assert.deepEqual(s.loadout.slice(0, 2), [byId.vandal, byId.classic])
  assert.equal(switchSlot(s, 2, 'vandal'), false)
  assert.equal(switchSlot(s, 1, 'missing'), false)
  spendRound(s)
  beginReload(s, false)
  advance(s, s.reload)
  spendRound(s)
  switchSlot(s, 1, 'phantom')
  assert.equal(s.ammo, byId.phantom.capacity)
  switchSlot(s, 2)
  advance(s, s.cooldown)
  spendRound(s)
  switchSlot(s, 1, 'vandal')
  assert.equal(s.ammo, byId.vandal.capacity - 1)
  assert.equal(s.reserve[0], byId.vandal.reserve - 1)
  switchSlot(s, 2)
  assert.equal(s.ammo, byId.classic.capacity - 1)
  refillAll(s)
  assert.equal(s.ammo, byId.classic.capacity)
  assert.equal(s.reserve[0], byId.vandal.reserve)
})

test('a complete, cancelled or truncated group owes the same total time', () => {
  for (const w of [byId.stinger, byId.bulldog]) {
    for (const stop of ['complete', 'cancel', 'empty']) {
      const s = start(w.id)
      const period = w.burst / w.adsRate
      const startTime = s.elapsed
      if (stop === 'empty') s.ammo = 2
      assert.ok(spendRound(s, false, 1))
      assert.equal(beginReload(s, false), false)
      if (stop === 'cancel') {
        advance(s, 0.015)
        cancelBurst(s)
      }
      while (s.burstLeft) {
        near(s.cooldown, 1 / w.burstRate)
        advance(s, s.cooldown)
        assert.ok(spendRound(s))
      }
      near(s.elapsed - startTime + s.cooldown, period)
      assert.equal(s.ammo, stop === 'empty' ? 0 : w.capacity - (stop === 'cancel' ? 1 : w.burst))
      assert.equal(spendRound(s, true), null)
      advance(s, s.cooldown)
      assert.ok(spendRound(s, true))
    }
  }
})

test('individual reload steps survive long frames and can be interrupted', () => {
  for (const id of ['bucky', 'marshal']) {
    const s = start(id)
    s.ammo = 0
    assert.ok(beginReload(s, false))
    advance(s, 0.49)
    assert.equal(s.ammo, 0)
    assert.equal(spendRound(s), null)
    advance(s, 1.01)
    assert.equal(s.ammo, 3)
    assert.equal(s.reserve[0], byId[id].reserve - 3)
    assert.ok(spendRound(s))
    assert.equal(s.reload, 0)
    assert.equal(s.ammo, 2)
  }
  for (const ammo of [0, 1]) {
    const s = start('outlaw')
    s.ammo = ammo
    beginReload(s, false)
    near(s.reload, ammo ? 2.3 : 3.8)
    advance(s, s.reload - 0.01)
    assert.equal(s.ammo, ammo)
    advance(s, 0.01)
    assert.equal(s.ammo, 2)
  }
})

test('classic alternate caps the volley and scatter shares an off-centre split point', () => {
  const s = start('classic')
  assert.equal(spendRound(s, false, 0, true), true)
  assert.equal(s.ammo, 9)
  near(s.cooldown, 1 / byId.classic.alternate.rate)
  advance(s, s.cooldown)
  s.ammo = 2
  spendRound(s, false, 0, true)
  assert.equal(s.ammo, 0)
  const camera = new PerspectiveCamera(65, 16 / 9, 0.1, 120)
  camera.position.set(1, 1.6, 8)
  camera.rotation.y = 0.3
  camera.updateMatrixWorld()
  const ray = new Raycaster(), ndc = new Vector2(), split = { dx: 0.1, dy: -0.02 }
  setShotRay(ray, ndc, camera, split.dx, split.dy)
  const expected = ray.ray.at(splitDistance, camera.position.clone())
  const center = ray.ray.direction.clone()
  setShotRay(ray, ndc, camera, 0.2, 0.1, split)
  near(expected.distanceTo(ray.ray.origin), 0)
  assert.ok(center.angleTo(ray.ray.direction) > 0.01)
  setShotRay(ray, ndc, camera, 0, 0)
  near(camera.position.distanceTo(ray.ray.origin), 0)
})

test('heavy profiles tighten or accelerate independently of refresh rate', () => {
  const w = byId.ares, h = handling(), motion = { ads: 0, crouch: 0 }
  const radius = () => dispersion(h, motion, true, w.speed, true, w).radius
  const first = radius()
  for (let i = 0; i < 12; i++) impulse(h, 1, 0, 0, () => 0.5, w)
  assert.ok(radius() < first)
  function simulate(hz) {
    const s = start('odin')
    spendRound(s)
    near(s.cooldown, 1 / byId.odin.rate)
    for (let i = 0; i < hz; i++) {
      playInterval(1 / hz, (dt) => advance(s, dt), () => s.cooldown, () => spendRound(s))
    }
    assert.equal(s.spin, 1)
    const result = [s.ammo, s.cooldown]
    advance(s, 0.5)
    assert.equal(s.spin, 0)
    return result
  }
  const [count, delay] = simulate(30)
  for (const hz of [60, 144, 240]) {
    const [ammo, cooldown] = simulate(hz)
    assert.equal(ammo, count)
    near(cooldown, delay)
  }
})
