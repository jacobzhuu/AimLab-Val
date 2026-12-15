import assert from 'node:assert/strict'
import test from 'node:test'
import { Object3D } from 'three'
import { weapons } from '../src/gameplay/arsenal.js'
import { applyEquip, projectEquip, stowDuration } from '../src/viewmodel/equipMotion.js'
import { equipStyles } from '../src/viewmodel/equipStyles.js'

function pose(w, progress, supporting) {
  const node = new Object3D()
  const equipAge = stowDuration + progress * (w.equip - stowDuration)
  const motion = { slot: w.slot, weaponId: w.id, equipDuration: w.equip, equipAge }
  const spread = applyEquip(node, motion, supporting, new Float64Array(7))
  return { position: node.position, quaternion: node.quaternion, spread }
}

test('all entries have distinct body and wrist paths even after removing timing and idle offsets', () => {
  assert.deepEqual(Object.keys(equipStyles).sort(), weapons.map(w => w.id).sort())
  for (const supporting of [false, true]) {
    const signatures = new Set()
    for (const w of weapons) {
      const signature = []
      for (const t of [.17, .28, .37, .49, .62, .77]) {
        const { position, quaternion, spread } = pose(w, t, supporting)
        signature.push(...position.toArray(), ...quaternion.toArray(), spread)
      }
      signatures.add(signature.map(n => n.toFixed(3)).join('/'))
    }
    assert.equal(signatures.size, weapons.length)
  }
})

test('entrance tracks stay continuous and arrive exactly at the old gameplay deadline', () => {
  for (const w of weapons) {
    const motion = { slot: w.slot, weaponId: w.id, equipDuration: w.equip, equipAge: 0 }
    const cues = []
    const count = Math.ceil((w.equip - stowDuration) * 240)
    let previous
    for (let i = 0; i <= count; i++) {
      const t = i / count
      const body = pose(w, t, false)
      const hand = pose(w, t, true)
      if (!i) assert.ok(body.position.y < -.45, w.id)
      assert.ok(hand.spread >= 0 && hand.spread <= 1, w.id)
      if (previous) {
        assert.ok(previous.body.position.distanceTo(body.position) < .044, w.id)
        assert.ok(previous.body.quaternion.angleTo(body.quaternion) < .067, w.id)
        assert.ok(previous.hand.position.distanceTo(hand.position) < 52, w.id)
        assert.ok(previous.hand.quaternion.angleTo(hand.quaternion) < .1, w.id)
      }
      projectEquip(motion, (1 - t) * (w.equip - stowDuration), name => cues.push(name))
      previous = { body, hand }
    }
    assert.equal(motion.equipAge, Infinity)
    assert.deepEqual(cues, ['equipLift', 'equipSnap', 'equipSettle'])
    for (const node of Object.values(previous)) {
      assert.ok(node.position.length() < 1e-8, w.id)
      assert.ok(Math.abs(node.quaternion.w - 1) < 1e-8, w.id)
      assert.equal(node.spread, 0)
    }
  }
})

test('the two special entrances follow different screen arcs and independent wrist timing', () => {
  const bucky = weapons.find(w => w.id === 'bucky')
  const marshal = weapons.find(w => w.id === 'marshal')
  const raised = pose(bucky, .34, false)
  const rolled = pose(marshal, .34, false)
  assert.ok(raised.quaternion.angleTo(rolled.quaternion) > .65)
  const hand = (w, t) => pose(w, t, true).position
  // Bucky's moving trim and its sleeve reach the same display beat.
  assert.ok(hand(bucky, .36).length() < .01)
  assert.equal(hand(bucky, .515).z, 118)
  assert.ok(hand(bucky, .64).length() < .01)
  assert.ok(hand(marshal, .515).length() < .01)
})
