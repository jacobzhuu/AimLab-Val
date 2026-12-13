import test from 'node:test'
import assert from 'node:assert/strict'
import { Object3D, Vector3 } from 'three'
import { devices, session, switchSlot, advance } from '../src/training.js'
import {
  createTrack,
  advanceTrack,
  startTrack,
  projectTrack,
  cancelTrack,
  tideTimings,
} from '../src/actionTrack.js'
import { projectEquip, applyEquip, stowDuration } from '../src/equipMotion.js'
import { createViewmodel } from '../src/viewmodel.js'

const noop = () => {}
function createRig() {
  const previous = globalThis.document
  const ctx = {
    fillRect: noop,
    clearRect: noop,
    fillText: noop,
    createRadialGradient: () => ({ addColorStop: noop }),
  }
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  try {
    return createViewmodel()
  } finally {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  }
}

test('one cue per beat at 30, 60, 144 and 240 Hz with repeated paused paints', () => {
  for (const [slot, beats] of [
    [1, [0.14, 0.536, 0.85]],
    [2, [0.1, 0.305, 0.582]],
  ]) {
    for (const hz of [30, 60, 144, 240]) {
      const s = session('free')
      if (s.slot === slot) switchSlot(s, 2)
      switchSlot(s, slot)
      const m = { slot, equipAge: 0 }
      const cues = []
      const duration = s.cooldown
      while (s.cooldown > 0) {
        advance(s, 1 / hz)
        for (let i = 0; i < 3; i++)
          projectEquip(m, s.cooldown, (name, pan) => cues.push([name, duration - s.cooldown, pan]))
      }
      assert.equal(m.equipAge, Infinity)
      assert.deepEqual(
        cues.map((c) => c[0]),
        ['equipLift', 'equipSnap', 'equipSettle'],
      )
      cues.forEach(([, t, pan], i) => {
        assert.ok(t >= beats[i] - 1e-8 && t <= beats[i] + 1 / hz + 1e-8)
        assert.ok(pan > 0 && pan < 1)
      })
    }
  }
})

test('rapid reversals discard future sounds, and a time skip never replays stale beats', () => {
  const m = { slot: 1, equipAge: 0 },
    cues = []
  function log(name) {
    cues.push([m.slot, name])
  }
  projectEquip(m, 0.84, log)
  Object.assign(m, { slot: 2, equipAge: 0 })
  projectEquip(m, 0.62, log)
  Object.assign(m, { slot: 3, equipAge: 0 })
  projectEquip(m, 0, log)
  Object.assign(m, { slot: 1, equipAge: 0 })
  projectEquip(m, 0.04, log)
  projectEquip(m, 0, log)
  assert.deepEqual(cues, [
    [1, 'equipLift'],
    [2, 'equipLift'],
    [1, 'equipSettle'],
  ])
})

test('the two rigid poses rise in the first quarter, move the supporting glove separately and finish neutral', () => {
  const scratch = new Float64Array(7)
  for (const slot of [1, 2]) {
    const duration = devices[slot - 1].equip
    let prev
    for (let frame = 0; frame <= duration * 240; frame++) {
      const m = { slot, equipAge: frame / 240 }
      const model = new Object3D(),
        hand = new Object3D()
      applyEquip(model, m, false, scratch)
      const fingers = applyEquip(hand, m, true, scratch)
      assert.ok(fingers >= 0 && fingers <= 1)
      if (prev) {
        assert.ok(prev.position.distanceTo(model.position) < 0.03)
        assert.ok(prev.quaternion.angleTo(model.quaternion) < 0.066)
      }
      if (m.equipAge <= stowDuration) assert.ok(model.position.y < -0.45)
      if (frame === 45) {
        assert.ok(model.rotation.x > 0.45 && model.position.y > -0.13)
        assert.ok(hand.position.length() > 120 && fingers > 0.5)
      }
      if (frame === duration * 240) {
        for (const node of [model, hand]) {
          assert.ok(node.position.length() < 1e-8)
          assert.equal(node.quaternion.w, 1)
        }
        assert.equal(fingers, 0)
      }
      prev = model
    }
  }
})

test('the crossed hands open in flight, close at independent catches, and uncross by input readiness', () => {
  const rig = createRig(),
    q = createTrack(),
    m = { slot: 3 }
  const l = rig.group.getObjectByName('Forward grip'),
    r = rig.group.getObjectByName('Reverse grip')
  const wakes = rig.group.getObjectsByProperty('name', 'Wake')
  const pair = rig.group.getObjectsByProperty('name', 'Tide')
  const catches = []
  const ready = startTrack(q, 'draw')
  assert.equal(ready, 0.6)
  assert.equal(ready, devices[2].equip)
  assert.ok(ready < tideTimings.draw.duration)
  let at = 0
  const sample = (t) => {
    const dt = t - at
    advanceTrack(q, dt, (name, side) => {
      if (name === 'tideCatch') catches.push(side)
    })
    projectTrack(q, m)
    rig.update(dt, t, m)
    at = t
    rig.group.updateMatrixWorld(true)
  }
  for (let i = 0; i <= 30; i++) sample(i / 120)
  assert.ok(l.position.x > 240 && r.position.x < -200)
  assert.ok(wakes.every((w) => w.visible))
  for (const wrist of [l, r])
    for (const mesh of wrist.children) {
      assert.equal(mesh.morphTargetInfluences[0], 1)
      for (const key of ['position', 'normal']) {
        const geo = mesh.geometry,
          open = geo.morphAttributes[key][0]
        assert.equal(open.count, geo.attributes[key].count)
        assert.ok(open.array.every(Number.isFinite))
      }
    }
  sample(0.34)
  sample(0.409)
  assert.deepEqual(catches, [-1])
  assert.ok(l.position.distanceTo(pair[0].position) < 1e-6)
  assert.ok(r.position.distanceTo(pair[1].position) > 1)
  sample(0.48)
  assert.deepEqual(catches, [-1, 1])
  for (const wrist of [l, r]) assert.ok(wrist.children.every((g) => g.morphTargetInfluences[0] === 0))
  assert.ok(wakes.every((w) => !w.visible))
  sample(0.549)
  sample(ready)
  assert.ok(l.position.x < -200 && r.position.x > 240)
  const before = r.getWorldPosition(new Vector3())
  startTrack(q, 'light')
  sample(ready + 0.004)
  assert.ok(r.getWorldPosition(new Vector3()).distanceTo(before) < 0.005)
  assert.ok(wakes.every((w) => !w.visible))
  cancelTrack(q)
  advanceTrack(q, 1, () => assert.fail('no old sounds after cancel'))
})
