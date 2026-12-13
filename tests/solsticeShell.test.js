import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { solsticeShell } from '../src/solsticeShell.js'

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
