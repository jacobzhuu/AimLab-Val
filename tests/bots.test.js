import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Raycaster, Vector3 } from 'three'
import { createBot, setBotColor } from '../src/targets/bots.js'
import { lanes } from '../src/gameplay/training.js'

function cast(hitboxes, x, y) {
  const ray = new Raycaster(new Vector3(x, y, 10), new Vector3(0, 0, -1))
  return ray.intersectObjects(hitboxes, false)[0]?.object.userData.zone
}

test('invisible hit meshes distinguish each zone and gaps in the silhouette', () => {
  const { group, hitboxes } = createBot()
  group.updateMatrixWorld()
  assert.ok(hitboxes.every((mesh) => mesh.isMesh && !mesh.visible))
  assert.equal(cast(hitboxes, 0, 2.14), 'head')
  assert.equal(cast(hitboxes, 0, 1.6), 'body')
  for (const side of [-1, 1]) {
    // The diagonal shoulder wheel projects further than the narrow upper arm.
    assert.equal(cast(hitboxes, side * 0.44, 1.75), undefined)
    assert.equal(cast(hitboxes, side * 0.31, 1.75), 'body')
    assert.equal(cast(hitboxes, side * 0.39, 1.96), 'body')
    assert.equal(cast(hitboxes, side * 0.155, 1.49), undefined)
    assert.equal(cast(hitboxes, side * 0.12, 2.22), undefined)
    assert.equal(cast(hitboxes, side * 0.33, 1.9), 'body')
    assert.equal(cast(hitboxes, side * 0.228, 0.75), 'leg')
    assert.equal(cast(hitboxes, side * 0.29, 0.42), 'leg')
    assert.equal(cast(hitboxes, side * 0.32, 0.05), 'leg')
  }
  assert.equal(cast(hitboxes, 0, 0.42), undefined)
  assert.equal(cast(hitboxes, 0, 2.5), undefined)
})

test('all ten starting lanes have a clear sightline to the intended head', () => {
  const eye = new Vector3(0, 1.66, 12)
  const scale = 1.66 / 2.17
  assert.equal(lanes.length, 10)
  const bots = lanes.map(([x, z], i) => {
    const bot = createBot(i)
    bot.group.scale.setScalar(scale)
    bot.group.position.set(x, 0, z)
    bot.group.rotation.y = Math.atan2(-x, eye.z - z)
    bot.update(0, 0, 0, 1)
    bot.group.updateMatrixWorld()
    return bot
  })
  const meshes = bots.flatMap((bot) => bot.hitboxes)
  for (const bot of bots) {
    const aim = bot.group.position.clone().setY(eye.y).sub(eye).normalize()
    const hit = new Raycaster(eye, aim).intersectObjects(meshes, false)[0]?.object
    assert.ok(bot.hitboxes.includes(hit))
    assert.equal(hit.userData.zone, 'head')
  }
})

test('strafing in both directions keeps the boots grounded and the head hittable', () => {
  const bot = createBot(4)
  const bounds = new Box3()
  for (let i = 0; i < 90; i++) {
    bot.update(1 / 60, i / 60, i < 45 ? 3 : -3, 1)
    bot.group.updateMatrixWorld()
    bounds.setFromObject(bot.group, true)
    assert.ok(Math.abs(bounds.min.y) < 0.001)
    assert.equal(cast(bot.hitboxes, 0, 2.13), 'head')
  }
})

test('the new silhouette keeps the single visor on the eye plane with long segmented legs', () => {
  const { group, hitboxes } = createBot()
  group.updateMatrixWorld(true)
  const all = new Box3().setFromObject(group, true)
  const visor = hitboxes.find((m) => m.userData.zone === 'head')
  const mask = new Box3().setFromObject(visor, true)
  const legTop = Math.max(
    ...hitboxes.filter((m) => m.userData.zone === 'leg').map((m) => new Box3().setFromObject(m, true).max.y),
  )
  assert.ok(Math.abs(all.max.y - 2.35) < 0.01)
  assert.ok(Math.abs((mask.max.y + mask.min.y) / 2 - 2.17) < 0.025)
  assert.ok(mask.max.x - mask.min.x < 0.26)
  assert.ok(legTop / all.max.y > 0.56 && legTop / all.max.y < 0.62)
  for (const mesh of hitboxes) {
    const visible = mesh.parent.children.find((m) => m.visible && m.material === mesh.material)
    assert.equal(visible.geometry, mesh.geometry)
    assert.ok(visible.matrixWorld.equals(mesh.matrixWorld))
    assert.ok(mesh.geometry.attributes.contour.array.every(Number.isFinite))
  }
})

test('accent colours are shared by all lanes and restore without moving the target', () => {
  const a = createBot(0),
    b = createBot(1)
  const arm = a.hitboxes[2].geometry
  const pos = arm.attributes.position.array.slice()
  const colors = arm.attributes.color.array
  const yellow = colors.slice()
  try {
    assert.equal(arm, b.hitboxes[2].geometry)
    for (const name of ['red', 'violet']) {
      setBotColor(name)
      assert.notDeepEqual(colors, yellow)
      assert.deepEqual(arm.attributes.position.array, pos)
      assert.equal(arm.attributes.color.array, colors)
    }
  } finally {
    setBotColor('yellow')
  }
  assert.deepEqual(colors, yellow)
})

test('indexed outlines preserve every face, vertex and contour direction', () => {
  for (const part of createBot().hitboxes) {
    const rim = part.parent.children.find((m) => m.material?.isShaderMaterial).geometry
    assert.equal(rim.index.count, part.geometry.attributes.position.count)
    assert.ok(rim.attributes.position.count < rim.index.count)
    for (const attribute of ['position', 'contour']) {
      const src = part.geometry.attributes[attribute].array
      const packed = rim.attributes[attribute].array
      for (let i = 0; i < src.length; i++) {
        const vertex = rim.index.getX(Math.floor(i / 3))
        assert.equal(packed[vertex * 3 + (i % 3)], src[i])
      }
    }
  }
})
