import test from 'node:test'
import assert from 'node:assert/strict'
import {
  BufferGeometry,
  Float32BufferAttribute,
  LinearMipmapLinearFilter,
  NoColorSpace,
  Raycaster,
  Vector3,
} from 'three'
import { solsticeShell } from '../src/viewmodel/solsticeShell.js'
import { createViewmodel } from '../src/viewmodel/viewmodel.js'

test('the two enamel halves, gold bands and end faces close without gaps or reversed seams', () => {
  const shell = solsticeShell()
  const edges = new Map()
  let volume = 0
  const cross = new Vector3()
  function collect(geo, tint, x = 0, y = 0, z = 0, rx = 0, ry = 0) {
    assert.ok(tint > 0)
    geo.rotateX(rx).rotateY(ry).translate(x, y, z)
    const { position, normal } = geo.attributes
    const points = []
    for (let i = 0; i < position.count; i++) {
      const point = new Vector3().fromBufferAttribute(position, i)
      assert.ok(Number.isFinite(point.length()))
      assert.ok(Math.abs(new Vector3().fromBufferAttribute(normal, i).length() - 1) < 1e-5)
      points.push(point)
    }
    const ids = geo.index?.array || points.map((_, i) => i)
    for (let i = 0; i < ids.length; i += 3) {
      const vertices = [points[ids[i]], points[ids[i + 1]], points[ids[i + 2]]]
      volume += vertices[0].dot(cross.crossVectors(vertices[1], vertices[2])) / 6
      const keys = vertices.map((v) =>
        v
          .toArray()
          .map((t) => Math.round(t * 1000))
          .join(','),
      )
      for (let k = 0; k < 3; k++) {
        const a = keys[k],
          b = keys[(k + 1) % 3]
        assert.notEqual(a, b)
        const key = [a, b].sort().join('/')
        const winding = edges.get(key) || []
        winding.push(a < b ? 1 : -1)
        edges.set(key, winding)
      }
    }
  }
  shell.bands(collect, false)
  shell.bands(collect, true)
  assert.ok(volume > 0, 'shell needs outward winding')
  for (const [key, winding] of edges) {
    assert.equal(winding.length, 2, key)
    assert.equal(winding[0], -winding[1], key)
  }
})

test('mirrored pearl sides share a mipmapped lacquer and the fluting stays on the violet surface', () => {
  const shell = solsticeShell()
  const map = shell.lacquer()
  assert.equal(map.minFilter, LinearMipmapLinearFilter)
  assert.ok(map.generateMipmaps)
  assert.equal(map.colorSpace, NoColorSpace)
  const { data, width, height } = map.image
  assert.deepEqual(data, shell.lacquer().image.data)
  const samples = []
  for (let y = -150; y < -100; y++) {
    samples.push(-46, y, 50, 46, y, 50, 50, y + 147, -130)
  }
  const geometry = new BufferGeometry()
  const xyz = new Float32BufferAttribute(samples, 3)
  const uv = new Float32BufferAttribute(new Float32Array(xyz.count * 2), 2)
  geometry.setAttribute('position', xyz)
  geometry.setAttribute('uv', uv)
  shell.project(geometry)
  const read = (i) => {
    const x = uv.getX(i) * width,
      y = uv.getY(i) * height
    assert.ok(x > 0 && x < width && y > 0 && y < height)
    return data[4 * (Math.round(y) * width + Math.round(x))]
  }
  const enamel = [],
    fluting = []
  for (let i = 0; i < xyz.count; i += 3) {
    assert.equal(uv.getX(i), uv.getX(i + 1))
    assert.equal(uv.getY(i), uv.getY(i + 1))
    fluting.push(read(i))
    enamel.push(read(i + 2))
  }
  const contrast = (values) => Math.max(...values) - Math.min(...values)
  assert.ok(contrast(fluting) > 60)
  assert.ok(contrast(enamel) < 32)
})

test('both sides show the reference enamel, gold borders and light windows without filling negative space', (t) => {
  const previous = globalThis.document
  const ctx = {
    fillRect() {},
    clearRect() {},
    fillText() {},
    createRadialGradient: () => ({ addColorStop() {} }),
  }
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  t.after(() => {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  })
  const rig = createViewmodel()
  rig.update(0, 0, { slot: 2 })
  const model = rig.equipped()[1].clone()
  model.updateMatrixWorld(true)
  const ray = new Raycaster()
  for (const sign of [-1, 1]) {
    // Sample through the *assembled* mesh at landmarks in the supplied
    // 1509 × 809 artwork. A hidden decal or blocked opening must fail.
    const at = (u, v) => {
      ray.set(new Vector3(sign * 300, (302 - v) * 0.95, (u - 878) * 0.95), new Vector3(-sign, 0, 0))
      return ray.intersectObject(model)[0]?.object.material
    }
    assert.ok(at(719, 283)?.isMeshPhongMaterial)
    assert.ok(at(904, 438)?.isMeshPhongMaterial)
    assert.ok(at(569, 298)?.isMeshMatcapMaterial)
    assert.ok(at(704, 298)?.isMeshMatcapMaterial)
    assert.ok(at(711, 382)?.isMeshMatcapMaterial)
    assert.ok(at(900, 288)?.isMeshBasicMaterial)
    assert.ok(at(978, 505)?.isMeshBasicMaterial)
    assert.ok(!at(740, 380))
    assert.ok(!at(810, 378))
    assert.ok(!at(970, 373))
    assert.ok(!at(648, 240))
  }
})
