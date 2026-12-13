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

function center(node, mesh, i) {
  return new Vector3()
    .fromArray(mesh.instanceMatrix.array, i * 16 + 12)
    .applyQuaternion(node.quaternion)
    .add(node.position)
}

test('the loop feeds links continuously through the palm and retracts into the idle strand', () => {
  const { node, hang } = tide()
  const tail = node.getObjectByName('pendant')
  const span = node.getObjectByName('tether')
  const buffer = span.instanceMatrix.array
  assert.equal(span.visible, false)
  assert.equal(span.geometry, tail.geometry)
  assert.equal(span.material, tail.material)
  const palm = new Vector3(205, -41, -631)
  const origin = palm.clone()
  const direction = new Vector3(0.67, -0.25, 0.84).normalize()
  for (let frame = 0; frame <= 160; frame++) {
    const distance = 430 * Math.sin((frame * Math.PI) / 160) ** 2
    const loop = palm.clone().addScaledVector(direction, distance)
    node.rotation.set(0.73, -0.45, -0.2 + frame * 0.044)
    node.position.set(0, 0, -124).applyQuaternion(node.quaternion).add(loop)
    hang(1 + frame / 120, 0.8, 0, 0, 1, palm)
    assert.ok(palm.equals(origin))
    assert.equal(span.instanceMatrix.array, buffer)
    assert.equal(span.visible, distance > 1e-5)
    assert.equal(tail.count, 13)
    assert.ok(Math.abs(center(node, tail, 0).distanceTo(palm) - 9) < 1e-4)
    assert.ok(center(node, tail, 12).y < palm.y - 207)
    let previous = loop
    for (let i = 0; i < span.count; i++) {
      const p = center(node, span, i)
      // The matrix's local Y column is the link direction times its stretch.
      const half = new Vector3()
        .fromArray(buffer, i * 16 + 4)
        .applyQuaternion(node.quaternion)
        .multiplyScalar(8.55)
      assert.ok(p.clone().sub(half).distanceTo(previous) < 0.001)
      assert.ok(half.length() > 0 && half.length() < 10)
      previous = p.add(half)
    }
    assert.ok(previous.distanceTo(palm) < 0.001)
  }
  hang(3)
  assert.equal(span.count, 0)
  assert.equal(span.visible, false)
})

test('a stationary grasp remains the pivot through repeated rotations and paused redraws', () => {
  const { node, hang } = tide()
  const tail = node.getObjectByName('pendant')
  const span = node.getObjectByName('tether')
  const palm = new Vector3(190, -119, -640)
  let previous
  for (let i = 0; i <= 180; i++) {
    const angle = (i * Math.PI) / 18
    node.rotation.set(0, angle, angle * 0.5)
    node.position.set(0, 0, -124).applyQuaternion(node.quaternion).add(palm)
    hang(1 + i / 120, 0, 0, 1, 1, palm)
    assert.equal(span.visible, false)
    const tip = center(node, tail, tail.count - 1)
    if (previous) assert.ok(previous.distanceTo(tip) < 1)
    previous = tip
  }
  // Exactly vertical, then repainted at the same timestamp.
  node.position.y += 300
  hang(2.5, 0, 0, 1, 1, palm)
  const frozen = span.instanceMatrix.array.slice()
  hang(2.5, 0, 0, 1, 1, palm)
  assert.deepEqual(span.instanceMatrix.array, frozen)
  assert.ok(span.visible && frozen.every(Number.isFinite))
  hang(2.5)
  assert.equal(span.visible, false)
  assert.ok(Math.abs(center(node, tail, 0).distanceTo(palm.clone().setY(palm.y + 300)) - 9) < 1e-4)
})
