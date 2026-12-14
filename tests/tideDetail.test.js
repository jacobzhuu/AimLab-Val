import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Mesh, Vector3 } from 'three'
import { buildTide } from '../src/viewmodel/tides.js'

// Retain the individual custom surfaces before the viewmodel merges them.
// The stock panels, cylinders and torus are unrelated to these checks.
function details() {
  return buildTide((node, material, build) => {
    const group = new Group()
    build({
      piece(geometry) {
        if (geometry.type === 'BufferGeometry') group.add(new Mesh(geometry, material))
      },
      panel() {},
      disc() {},
    })
    node.add(group)
    return group
  })
}

test('the angled wrap stays within the grasp and both sides of the inset sign face out', () => {
  const { node, hang } = details()
  const mount = node.getObjectByName('Breaker')
  const eye = node.getObjectByName('Undertow')
  const p = new Vector3(),
    n = new Vector3()
  const sides = new Set()
  assert.equal(eye.children.length, 22)
  let winding = 0
  for (const part of [...mount.children, ...eye.children]) {
    const { position, normal } = part.geometry.attributes
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i)
      n.fromBufferAttribute(normal, i)
      assert.ok(Math.abs(n.length() - 1) < 1e-5)
      if (part.parent === eye) {
        sides.add(Math.sign(p.x))
        assert.ok(p.y < 0 && p.y > -36 && p.z < -110 && p.z > -143)
        assert.ok(n.x * p.x > 0)
      } else if (Math.abs(p.z) < 65) {
        assert.ok(Math.hypot(p.x, p.y) <= 24.6)
        assert.ok(p.x * n.x + p.y * n.y > 0)
        winding++
      }
    }
  }
  assert.ok(winding > 0)
  assert.deepEqual(sides, new Set([-1, 1]))
  hang(1.5, 0.8, 0, 0.74)
  assert.equal(eye.children[0].material.uniforms, node.getObjectByName('Crest').material.uniforms)
})

test('both sides of the halo follow the complete curved silhouette', () => {
  const { node } = details()
  const p = node.getObjectByName('Crest').geometry.attributes.position
  const edges = new Map()
  for (let i = 0; i < p.count; i++) {
    if (p.getX(i) !== 0) continue
    const z = p.getZ(i)
    const y = p.getY(i)
    const [a, b] = edges.get(z) || [y, y]
    edges.set(z, [Math.min(a, y), Math.max(b, y)])
  }
  const m = node.getObjectByName('Sea mist').geometry.attributes.position
  assert.equal(m.count, edges.size * 4)
  for (let i = 0; i < m.count; i += 2) {
    const [lower, upper] = edges.get(m.getZ(i))
    const y = m.getY(i)
    assert.ok(i < m.count / 2 ? y >= lower && y <= lower + 3 : y <= upper && y >= upper - 3)
  }
})
