import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Box3, Raycaster, Vector3 } from 'three'
import { createGrove } from '../src/viewmodel/grove.js'

// Evaluate the custom shell separately from the other painted parts. These
// checks don't need a browser, a canvas or the rest of the view model.
function grove() {
  const root = new Group()
  function part(parent, material) {
    const stub = new Group()
    stub.material = material
    parent.add(stub)
    return stub
  }
  const animate = createGrove(root, part)
  return { root, animate, shell: root.getObjectByName('ash filigree') }
}

test('the ash shell keeps its silhouette and shares baked detail across animation frames', () => {
  const { animate, root, shell } = grove()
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

test('pale faces keep a quiet grain and cool reflected light along their underside', () => {
  const { shell } = grove()
  const pixels = shell.material.map.image.data
  const luminance = pixels.filter((_, i) => i % 4 === 1).sort()
  const quantile = (q) => luminance[Math.floor(luminance.length * q)]
  // Allow faint veins but reject the old high-contrast striped finish.
  assert.ok(quantile(0.1) > 220)
  assert.ok(quantile(0.95) - quantile(0.01) > 24)
  const { normal, color } = shell.geometry.attributes
  const upper = new Vector3(),
    lower = new Vector3(),
    sample = new Vector3()
  let bright = 0,
    dark = 0
  for (let i = 0; i < normal.count; i++) {
    const y = normal.getY(i)
    sample.fromBufferAttribute(color, i)
    if (y > 0.7) {
      upper.add(sample)
      bright++
    } else if (y < -0.7) {
      lower.add(sample)
      dark++
    }
  }
  assert.ok(bright > 0 && dark > 0)
  upper.divideScalar(bright)
  lower.divideScalar(dark)
  assert.ok(upper.y > lower.y * 3)
  assert.ok(lower.z > lower.x * 1.5)
  assert.ok(Math.abs(upper.x - upper.z) < 0.08)
})

test('the curved rear separates into open roots with a curled lower tip', () => {
  const { root, shell } = grove()
  const roots = root.getObjectByName('woven roots')
  const leaves = root.getObjectByName('scarlet leaves')
  assert.equal(roots.material, shell.material)
  assert.ok(roots.geometry.attributes.normal.array.every(Number.isFinite))
  assert.ok(leaves.geometry.attributes.position.array.every(Number.isFinite))
  const ray = new Raycaster()
  for (const side of [-1, 1]) {
    function crosses(z, y) {
      ray.set(new Vector3(side * 150, y, z), new Vector3(-side, 0, 0))
      return ray.intersectObjects([roots, shell]).length > 0
    }
    // Check both returns of the curl and open air between each branch.
    for (const y of [-157, -115, -75, -33, 44]) assert.ok(crosses(555, y))
    for (const y of [-128, -96, -52, 12]) assert.ok(!crosses(555, y))
    assert.ok(crosses(410, 36))
    assert.ok(!crosses(410, -22))
  }
})
