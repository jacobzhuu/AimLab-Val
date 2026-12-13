import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, MathUtils, Vector3 } from 'three'
import { buildTide } from '../src/tides.js'

// Skip the static metal fittings. These checks exercise the actual indexed
// surface, uniforms and all instance matrices of the animated ornaments.
const tide = () => buildTide(() => new Group())

test('both faces of the curved crest have outward normals and end exactly on the wake', () => {
  const { node, hang } = tide()
  const crest = node.getObjectByName('Crest')
  const { position, normal } = crest.geometry.attributes
  const tip = new Vector3(0, 0, -429)
  const p = new Vector3(),
    n = new Vector3()
  let tips = 0
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i)
    n.fromBufferAttribute(normal, i)
    assert.ok(Math.abs(n.length() - 1) < 1e-5)
    if (p.x !== 0) assert.ok(p.x * n.x > 0)
    if (p.z === -429) {
      assert.ok(p.equals(tip))
      tips++
    }
  }
  assert.ok(tips >= 2)
  hang(2, 0.83, 0, 0.52, 1)
  const { pulse, study } = crest.material.uniforms
  assert.equal(pulse.value, 0.83)
  assert.equal(study.value, 0.52)
  assert.equal(node.getObjectByName('Sea mist').material.uniforms.pulse, pulse)
})

test('a moving wrist drags its pendant, overshoots on stop, and settles across frame rates', () => {
  for (const fps of [30, 60, 120, 240]) {
    const { node, hang } = tide()
    const chain = node.getObjectByName('pendant')
    const tip = () => new Vector3().fromArray(chain.instanceMatrix.array, 12 + 16 * (chain.count - 1))
    for (let i = 0; i <= 3 * fps; i++) {
      const time = i / fps
      node.position.x = 240 * MathUtils.smoothstep(time, 1, 1.2)
      hang(time)
      if (i === fps * 1.2) assert.ok(tip().x < -100)
      if (i === fps * 1.5) assert.ok(tip().x > 15)
    }
    assert.ok(Math.abs(tip().x) < 5)
    const still = tip()
    hang(3)
    assert.ok(tip().equals(still))
    node.rotation.set(0.05, 0.37, -0.52)
    hang(9)
    assert.ok(
      tip()
        .sub(new Vector3(0, 0, 124))
        .applyQuaternion(node.quaternion).y < -207,
    )
  }
})
