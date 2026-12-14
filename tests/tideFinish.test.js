import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { buildTide } from '../src/viewmodel/tides.js'
import { linkGeometry } from '../src/viewmodel/tideFinish.js'

test('the split chevron stays open through both faces and closes only at its far point', () => {
  const { node } = buildTide((root, material, draw) => {
    const surfaces = new Group()
    draw({
      piece(geometry) {
        if (geometry.type === 'BufferGeometry') surfaces.add(new Mesh(geometry, material))
      },
      panel() {},
      disc() {},
    })
    root.add(surfaces)
    return surfaces
  })
  node.updateMatrixWorld(true)
  const arch = node.getObjectByName('Breaker')
  const face = node.getObjectByName('Crest')
  for (const side of [-1, 1]) {
    const hits = (y, z, group) =>
      new Raycaster(new Vector3(90 * side, y, z), new Vector3(-side, 0, 0)).intersectObject(group).length
    assert.ok(hits(27, -264, arch))
    assert.ok(hits(-16, -264, face))
    for (const y of [-2, 5, 13]) {
      assert.equal(hits(y, -264, arch), 0)
      assert.equal(hits(y, -264, face), 0)
    }
    assert.ok(hits(64.75, -120, arch))
    assert.equal(hits(39, -120, arch), 0)
    assert.equal(hits(39, -120, face), 0)
    for (const [y, z] of [
      [0.5, -395],
      [0, -405],
    ]) {
      assert.ok(hits(y, z, face))
      assert.ok(hits(y, z, arch))
    }
  }
})

test('a link has a continuous chamfer and a real opening', () => {
  const shape = linkGeometry()
  const { normal } = shape.attributes
  const n = new Vector3()
  for (let i = 0; i < normal.count; i++) {
    assert.ok(Math.abs(n.fromBufferAttribute(normal, i).length() - 1) < 1e-5)
  }
  const loop = new Mesh(shape, new MeshBasicMaterial())
  for (const side of [-1, 1]) {
    const probe = (x, y) =>
      new Raycaster(new Vector3(x, y, side * 8), new Vector3(0, 0, -side)).intersectObject(loop)
    assert.equal(probe(0, 0).length, 0)
    for (const [x, y] of [
      [7, 0],
      [0, 11],
      [-7, 0],
      [0, -11],
    ]) {
      const first = probe(x, y)[0]
      assert.ok(first)
      assert.ok(first.face.normal.z * side > 0.9)
    }
  }
})
