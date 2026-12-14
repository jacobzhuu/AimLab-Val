import test from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, Raycaster, Vector3 } from 'three'
import { arch } from '../src/arena/arch.js'

test('the curved stone reveal is in front of the masonry at every angle', () => {
  for (const dims of [
    [1.382, 2.38, 1.52, 4.53, 3.44, 0.47],
    [1.95, 2.25, 1.92, 4.69, 6.13, 0.54],
    [6.26, 3.63, 3.62, 11.85, 21, 0.54],
  ]) {
    const faces = []
    const add = (geometry, x, y, z) => {
      const mesh = new Mesh(geometry)
      mesh.position.set(x, y, z)
      mesh.updateMatrixWorld()
      faces.push(mesh)
    }
    arch({ add, box: () => {} }, ...dims, 0xffffff)
    const [wall, trim] = faces
    const [radius, spring, rise] = dims
    for (let i = 0; i < 32; i++) {
      const angle = ((i + 0.5) * Math.PI) / 32
      const dir = new Vector3(radius * Math.cos(angle), rise * Math.sin(angle), 0).normalize()
      const ray = new Raycaster(new Vector3(0, spring, 0), dir)
      const stone = ray.intersectObject(trim)[0]
      const plaster = ray.intersectObject(wall)[0]
      assert.ok(stone && plaster && plaster.distance - stone.distance > 0.08)
    }
  }
})
