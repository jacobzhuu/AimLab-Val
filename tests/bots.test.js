import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Raycaster, Vector3 } from 'three'
import { createBot } from '../src/bots.js'
import { lanes } from '../src/training.js'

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
    // The widest edge of the raised shoulder sits just below the collar.
    assert.equal(cast(hitboxes, side * 0.44, 1.75), 'body')
    assert.equal(cast(hitboxes, side * 0.33, 1.9), 'body')
    assert.equal(cast(hitboxes, side * 0.24, 0.42), 'leg')
  }
  assert.equal(cast(hitboxes, 0, 0.42), undefined)
  assert.equal(cast(hitboxes, 0, 2.5), undefined)
})

test('all ten starting lanes have a clear sightline to the intended head', () => {
  const eye = new Vector3(0, 1.66, 12)
  const scale = 0.84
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
    const aim = bot.group.position
      .clone()
      .setY(2.14 * scale)
      .sub(eye)
      .normalize()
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
