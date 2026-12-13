import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Box3, Vector3 } from 'three'
import { createGrove } from '../src/grove.js'

// Evaluate the custom shell separately from the other painted parts. These
// checks don't need a browser, a canvas or the rest of the view model.
test('the ash shell keeps its silhouette and shares baked detail across animation frames', () => {
  const root = new Group()
  function part(parent, material) {
    const stub = new Group()
    stub.material = material
    parent.add(stub)
    return stub
  }
  const animate = createGrove(root, part)
  const shell = root.getObjectByName('ash filigree')
  const { material, geometry } = shell
  const { uniforms } = root.getObjectByName('garnet windows').material
  const field = uniforms.contact.value
  const bounds = new Box3().setFromBufferAttribute(geometry.attributes.position)
  assert.ok(new Box3(new Vector3(-91, -285, -973), new Vector3(91, 131, 465)).containsBox(bounds))
  assert.ok(geometry.index.count / 3 < 45000)
  assert.ok(geometry.attributes.normal.array.every(Number.isFinite))
  assert.equal(material.map, material.bumpMap)
  assert.ok(material.map.generateMipmaps)
  assert.ok(field.isData3DTexture)
  const { data, width, height, depth } = field.image
  assert.ok(Math.max(width, height, depth) <= 256)
  assert.equal(data.length, width * height * depth)
  assert.ok(data.includes(0) && data.includes(255))
  animate(2, 0.45, 1, 0.6)
  assert.equal(uniforms.time.value, 2)
  assert.ok(uniforms.flare.value > 0)
  assert.equal(uniforms.contact.value, field)
  assert.equal(shell.geometry, geometry)
})
