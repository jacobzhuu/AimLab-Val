import test from 'node:test'
import assert from 'node:assert/strict'
import {
  advanceVitals,
  buyArmor,
  fallDamage,
  resolveFall,
  respawnDelay,
  takeDamage,
  vitals,
} from '../src/gameplay/vitals.js'
import { vitalEffects } from '../src/ui/vitalEffects.js'

test('buying, switching and replacing armour never stacks points or heals HP', () => {
  const p = vitals()
  assert.equal(p.shield, 0)
  assert.equal(buyArmor(p, 'unknown'), false)
  assert.ok(buyArmor(p, 'light'))
  assert.equal(buyArmor(p, 'light'), false)
  takeDamage(p, 30)
  assert.deepEqual([p.hp, p.shield], [90, 5])
  assert.ok(buyArmor(p, 'light'))
  assert.deepEqual([p.hp, p.shield], [90, 25])
  buyArmor(p, 'regen')
  buyArmor(p, 'heavy')
  assert.deepEqual([p.hp, p.shield, p.pool], [90, 50, 0])
  takeDamage(p, 80)
  assert.deepEqual([p.hp, p.shield], [60, 0])
  takeDamage(p, 5)
  assert.equal(p.hp, 55)
})

test('regen waits after the latest damage and draws exactly 50 points across frame sizes', () => {
  for (const dt of [1 / 30, 1 / 144, 0.7, 12]) {
    const p = vitals()
    buyArmor(p, 'regen')
    takeDamage(p, 10)
    advanceVitals(p, 2)
    takeDamage(p, 20)
    advanceVitals(p, 3)
    assert.deepEqual([p.hp, p.shield, p.pool], [95, 0, 50])
    for (let i = 0; i < 3; i++) {
      for (let t = 0; t < 6; t += dt) advanceVitals(p, dt)
      assert.equal(p.shield, i < 2 ? 25 : 0)
      assert.equal(p.pool, i === 0 ? 25 : 0)
      takeDamage(p, 25)
    }
    buyArmor(p, 'regen')
    assert.deepEqual([p.hp, p.shield, p.pool], [70, 25, 50])
  }
})

test('fall damage starts at eight metres, bypasses all defence, and adds across falls', () => {
  assert.deepEqual([0, 1.15, 5, 7.99, 8, 10, 16.99, 17, 25].map(fallDamage),
    [0, 0, 0, 0, 15, 34, 99, 100, 100])
  for (const id of ['light', 'heavy', 'regen']) {
    const p = vitals()
    buyArmor(p, id)
    const { shield, pool } = p
    assert.equal(resolveFall(p, { landed: false, fallHeight: 17 }), false)
    for (const hp of [66, 32, 0]) {
      assert.ok(resolveFall(p, { landed: true, fallHeight: 10 }))
      assert.deepEqual([p.hp, p.shield, p.pool], [hp, shield, pool])
    }
    assert.equal(p.cause, 'fall')
  }
})

test('one death, one respawn and continuous blackout across the camera reset', () => {
  for (const voided of [true, false]) {
    const p = vitals()
    buyArmor(p, 'heavy')
    assert.equal(vitalEffects(p), null)
    resolveFall(p, { voided, landed: !voided, fallHeight: 18 })
    assert.equal(p.hp, 0)
    assert.ok(vitalEffects(p).flash > 0)
    assert.ok(!buyArmor(p, 'light'))
    assert.ok(!advanceVitals(p, 0.7))
    const pose = vitalEffects(p)
    assert.ok(pose.dead && pose.message && pose.hands && pose.collapse)
    assert.equal(pose.voided, voided)
    assert.equal(resolveFall(p, { voided: true }), false)
    assert.ok(!advanceVitals(p, respawnDelay - 0.71))
    assert.equal(vitalEffects(p).fade, 1)
    assert.ok(advanceVitals(p, 0.01))
    assert.equal(vitalEffects(p).fade, 1)
    assert.ok(!advanceVitals(p, 0.4))
    assert.equal(vitalEffects(p), null)
    assert.deepEqual([p.hp, p.shield, p.pool, p.armor], [100, 0, 0, ''])
  }
})

test('nonlethal feedback settles without resetting hit points', () => {
  const p = vitals()
  resolveFall(p, { landed: true, fallHeight: 8 })
  advanceVitals(p, 0.06)
  const pose = vitalEffects(p)
  assert.ok(pose.flash && pose.kick && !pose.dead && !pose.fade && pose.loss === 15)
  advanceVitals(p, 1)
  assert.equal(vitalEffects(p), null)
  assert.equal(p.hp, 85)
})
