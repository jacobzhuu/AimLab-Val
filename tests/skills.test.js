import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Scene, Vector3 } from 'three'
import { createClouds } from '../src/viewmodel/wind.js'
import { registerHit, session } from '../src/gameplay/training.js'

test('guided smoke turns, releases into gravity, expands on surface and clears', () => {
  const scene = new Scene(),
    camera = new PerspectiveCamera()
  camera.position.set(0, 1.66, 0)
  let stop = false
  const clouds = createClouds(scene, camera, () => (stop ? { point: new Vector3(0, 0, -4) } : undefined))
  clouds.launch()
  const sphere = scene.children.find((n) => n.visible)
  camera.rotation.y = -0.52
  clouds.update(0.05, true)
  assert.ok(sphere.position.x > 0)
  clouds.release()
  clouds.update(0.05, true)
  assert.ok(sphere.position.y < 1.66)
  stop = true
  clouds.update(0.05, false)
  assert.deepEqual(sphere.position.toArray(), [0, 0, -4])
  clouds.update(0.6, false)
  assert.ok(Math.abs(sphere.scale.x - 3.35) < 0.001)
  clouds.update(1.91, false)
  assert.ok(!sphere.visible)
  clouds.launch()
  clouds.clear()
  assert.ok(scene.children.every((n) => !n.visible))
})
test('storm and close-range actions share the round score without using slot ammunition', () => {
  const s = session('reflex')
  const bot = { hp: 100 }
  s.armor = 1
  assert.equal(registerHit(s, bot, 'body', 'storm').down, false)
  assert.equal(registerHit(s, bot, 'body', 'storm').down, false)
  assert.equal(registerHit(s, bot, 'body', 'storm').down, true)
  assert.equal(s.delay, 0.54)
  assert.equal(s.ammo, 25)
  assert.equal(registerHit(s, { hp: 100 }, 'head', 'storm').down, true)
  assert.equal(registerHit(s, { hp: 100 }, 'body', 'heavy', { back: true }).down, true)
  assert.deepEqual([s.shots, s.hits, s.kills, s.heads], [5, 5, 3, 1])
})

test('melee scores the facing bonus without awarding a headshot, including armored targets', () => {
  for (const [type, front, rear] of [['slash', 50, 100], ['heavy', 75, 150]]) {
    for (const back of [false, true]) {
      for (const armor of [0, 1]) {
        const round = session('free')
        round.armor = armor
        const damage = back ? rear : front
        const result = registerHit(round, { hp: 100 }, 'head', type, { back })
        assert.equal(result.damage, damage)
        assert.equal(result.back, back)
        assert.equal(result.down, damage >= (armor ? 150 : 100))
        assert.equal(result.head, false)
        assert.equal(round.heads, 0)
      }
    }
  }
})

test('direct damage uses the game distance bands before cover loss and armor', () => {
  const round = session('free')
  round.armor = 1
  const values = (type, distance) => ['head', 'body', 'leg'].map(
    zone => registerHit(round, { hp: 100 }, zone, type, { distance }).damage,
  )
  for (const type of ['side', 'burst']) {
    assert.deepEqual(values(type, 29.99), [78, 26, 22])
    assert.deepEqual(values(type, 30), [66, 22, 18])
    assert.deepEqual(values(type, 50), [66, 22, 18])
  }
  assert.deepEqual(values('pulse', 50), [160, 40, 34])
  const bot = { hp: 100 }
  const result = registerHit(round, bot, 'head', 'pulse', { damageScale: 0.75 })
  assert.ok(result.penetrated && !result.down)
  assert.equal(result.damage, 120)
  assert.equal(bot.hp, 20)
})
