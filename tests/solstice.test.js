import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { cutSolsticePrism } from '../src/solsticePrism.js'

test('the removable prism stays closed across its tips and tinted facet seams', () => {
  const edges = new Map()
  const point = new Vector3()
  const normal = new Vector3()
  cutSolsticePrism((geometry) => {
    const { position, normal: normals } = geometry.attributes
    for (let i = 0; i < position.count; i += 3) {
      const loop = [0, 1, 2].map((j) => {
        point.fromBufferAttribute(position, i + j)
        normal.fromBufferAttribute(normals, i + j)
        assert.ok(point.dot(normal) > 0, 'inward or degenerate face')
        return point.toArray().join(',')
      })
      for (let j = 0; j < 3; j++) {
        const a = loop[j],
          b = loop[(j + 1) % 3]
        const id = [a, b].sort().join('/')
        const directions = edges.get(id) || []
        directions.push(a < b ? 1 : -1)
        edges.set(id, directions)
      }
    }
  })
  assert.ok(edges.size > 0)
  for (const [key, directions] of edges) {
    assert.equal(directions.length, 2, 'open or overlapping edge at ' + key)
    assert.equal(directions[0], -directions[1], 'inconsistent winding at ' + key)
  }
})
