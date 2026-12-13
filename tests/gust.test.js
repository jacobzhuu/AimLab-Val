import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { createGust } from '../src/gust.js'

test('wind uses one recycled transparent batch and releases its draw when the ability ends', () => {
  const scene = new Scene()
  const gust = createGust(scene)
  const [batch] = scene.children
  assert.equal(batch.visible, false)
  assert.equal(batch.material.depthWrite, false)
  assert.equal(batch.material.transparent, true)
  const geometry = batch.geometry
  const { position, style } = geometry.attributes
  for (const state of [
    { castKind: 'prime' },
    { primed: 1 },
    { castKind: 'dash', dashX: -1, dashZ: 0 },
    { castKind: 'lift' },
    { glide: 1 },
    { castKind: 'storm' },
    { volley: 1, volleyAll: true, volleyCount: 5, volleyProgress: 0.45 },
    { castKind: 'lift', primed: 1, glide: 0.9, surge: 0.4, volley: 1, volleyAll: true },
  ]) {
    gust.update(2, { castProgress: 0.39, castTime: 0.23, ...state })
    assert.equal(scene.children.length, 1)
    assert.equal(batch.geometry, geometry)
    assert.equal(batch.visible, true)
    assert.ok(geometry.drawRange.count > 0 && geometry.drawRange.count <= geometry.index.count)
    const { start, count } = position.data.updateRanges[0]
    assert.equal(start, 0)
    assert.ok(position.data.array.subarray(start, count).every(Number.isFinite))
    for (let n = 0; n < count / position.data.stride; n++) {
      // Minimum clear radius of the peripheral mask in clip coordinates.
      assert.ok(style.getW(n) >= 0.3)
    }
  }
  gust.update(3, {})
  assert.equal(geometry.drawRange.count, 0)
  assert.equal(batch.visible, false)
  gust.dispose()
  assert.equal(scene.children.length, 0)
})

test('dash flow tracks camera-relative direction while the single release follows handedness', () => {
  const scene = new Scene()
  const gust = createGust(scene)
  const { position, heading } = scene.children[0].geometry.attributes
  function sample(state) {
    gust.update(1.2, state)
    return [position.getX(0), position.getY(0), heading.getX(0), heading.getY(0)]
  }
  const dash = { castKind: 'dash', castProgress: 0.46, castTime: 0.18, surge: 1, dashZ: 0 }
  const right = sample({ ...dash, dashX: 1 })
  const left = sample({ ...dash, dashX: -1 })
  assert.ok(right[2] < 0 && left[2] > 0)
  const forward = sample({ ...dash, dashZ: 1 })
  const backward = sample({ ...dash, dashZ: -1 })
  assert.ok(forward[0] * forward[2] + forward[1] * forward[3] > 0)
  assert.ok(backward[0] * backward[2] + backward[1] * backward[3] < 0)
  const toss = { volley: 0.9, volleySide: 1, volleyProgress: 0.38 }
  const [x, y] = sample(toss)
  assert.ok(x > 0)
  assert.deepEqual(sample({ ...toss, left: true }).slice(0, 2), [-x, y])
  assert.deepEqual(sample({ ...toss, volleySide: -1 }).slice(0, 2), [-x, y])
  gust.dispose()
})
