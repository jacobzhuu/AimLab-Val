import test from 'node:test'
import assert from 'node:assert/strict'
import { Object3D } from 'three'
import { byId } from '../src/gameplay/arsenal.js'
import { createIndividualMotion, individualSteps } from '../src/viewmodel/individualMotion.js'
import { shotClip } from '../src/viewmodel/shotMotion.js'
import { stowDuration } from '../src/viewmodel/equipMotion.js'
import takes from '../src/assets/first-person/audio/takes.json' with { type: 'json' }

const ids = ['bucky', 'marshal']
function rig(id) {
  const trim = new Object3D(), cell = new Object3D()
  const model = new Object3D(), lead = new Object3D(), support = new Object3D()
  const track = createIndividualMotion(id, trim, cell)
  const nodes = [trim, cell, model, lead, support]
  const sample = m => {
    for (const node of [model, lead, support]) {
      node.position.set(0, 0, 0)
      node.quaternion.identity()
    }
    track.sample(m)
    track.display(model)
    track.lead(lead)
    track.support(support)
    for (const node of nodes) {
      node.updateMatrix()
      assert.ok(node.matrix.elements.every(Number.isFinite))
    }
  }
  const snapshot = () => nodes.flatMap(n => n.matrix.toArray())
  return { sample, snapshot, cell, trim, lead, support, track }
}

test('one continuous return per accepted shot, using different hands, with no accumulated offsets', () => {
  for (const id of ids) {
    const { sample, snapshot, trim, lead, support } = rig(id)
    sample({})
    const idle = snapshot()
    const duration = shotClip({ weaponId: id, shotAge: 0 }, 1).duration
    assert.ok(duration <= 1 / byId[id].rate)
    const bucky = id === 'bucky'
    for (const fps of [30, 60, 144]) {
      let active = false, pulses = 0, previous = 0
      for (let i = 0; i <= Math.ceil(duration * fps); i++) {
        sample({ shotAge: i / fps })
        const value = bucky ? trim.position.z / 118 : -trim.rotation.x / .82
        if (value > .5 && !active) pulses++
        assert.ok(Math.abs(value - previous) * fps < 11, id)
        previous = value
        active = value > .5
        if (bucky) assert.equal(trim.position.z, support.position.z)
        if (value > .95) assert.ok(bucky ? !lead.position.length() : lead.position.y > 100)
      }
      assert.equal(pulses, 1)
      assert.deepEqual(snapshot(), idle)
    }
    sample({ shotAge: .32 })
    const middle = snapshot()
    sample({ shotAge: .52 })
    sample({ shotAge: .32 })
    assert.deepEqual(snapshot(), middle)
    for (const other of [{ reload: .46 }, { inspect: .2 }, { ads: 1 }, { castKind: 'dash' }]) {
      sample({ shotAge: .32, ...other })
      assert.equal(trim.position.length() + Math.abs(trim.rotation.x), 0)
    }
    sample({ equipAge: stowDuration + (byId[id].equip - stowDuration) * .52 })
    assert.ok(bucky ? trim.position.z > 100 : Math.abs(trim.rotation.x) > .78)
    sample({})
    assert.deepEqual(snapshot(), idle)
  }
})

test('the visible hand carries exactly one coloured insert per missing count or recorded beat', () => {
  assert.equal(individualSteps('judge', 2.5), 0)
  for (const id of ids) {
    const { sample, cell, snapshot } = rig(id)
    sample({})
    const idle = snapshot()
    const w = byId[id], { start, end } = takes[id].reload
    const lengths = Array.from({ length: w.capacity }, (_, i) => (i + 1) * w.refill / w.capacity)
    for (const duration of [...lengths, end - start]) {
      const frames = Math.ceil(duration * 120)
      let shown = false, pulses = 0
      for (let frame = 0; frame <= frames; frame++) {
        sample({ reload: frame / frames, reloadDuration: duration })
        const visible = cell.scale.x > .75
        if (visible && !shown) pulses++
        shown = visible
      }
      assert.equal(pulses, duration === end - start ? 5 : lengths.indexOf(duration) + 1, id + ' ' + duration)
      assert.deepEqual(snapshot(), idle)
    }
  }
})
