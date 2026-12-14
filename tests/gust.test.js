import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { advanceCasting, resetCasting, startCasting } from '../src/gameplay/actionTrack.js'
import { castTimes, dashDuration, dashStep, recover, skillState, trigger } from '../src/gameplay/controller.js'
import { createGust } from '../src/viewmodel/gust.js'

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
    { castKind: 'dash', dashX: -1, dashZ: 0 },
    { castKind: 'lift' },
    { glide: 1 },
    { castKind: 'storm' },
    { volley: 1, volleyAll: true, volleyCount: 5, volleyProgress: 0.45 },
    { castKind: 'lift', glide: 0.9, surge: 0.4, volley: 1, volleyAll: true },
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

test('E and Q render their own ribbons even while the other gesture owns the hands', () => {
  const scene = new Scene()
  const gust = createGust(scene)
  const [batch] = scene.children
  for (const order of [[1, 2], [2, 1]]) {
    const skill = skillState()
    const m = {}
    resetCasting(m)
    trigger(skill, 2)
    recover(skill, castTimes.prime)
    for (const index of order) startCasting(m, trigger(skill, index, -1, 0), -1, 0)
    dashStep(skill, 0.13)
    recover(skill, 0.13)
    advanceCasting(m, 0.13, skill)
    gust.update(0.13, m)
    const combined = batch.geometry.drawRange.count
    gust.update(0.13, { ...m, liftTime: -1 })
    assert.ok(combined > batch.geometry.drawRange.count)
    assert.ok(batch.visible)
    dashStep(skill, 0.5)
    recover(skill, 0.5)
    advanceCasting(m, 0.5, skill)
    gust.update(0.63, m)
    assert.ok(!batch.visible)
  }
  gust.dispose()
})

test('lift crosses the lower screen, releases before recovery and glide flows upward at the edges', () => {
  const scene = new Scene()
  const gust = createGust(scene)
  const [batch] = scene.children
  const { position, heading } = batch.geometry.attributes
  gust.update(0.24, { castKind: 'lift', castTime: 0.24 })
  const n = position.data.updateRanges[0].count / position.data.stride
  assert.ok(batch.visible)
  let left = false,
    right = false
  for (let i = 0; i < n; i++) {
    assert.ok(position.getY(i) < 0.05)
    left ||= position.getX(i) < -0.5
    right ||= position.getX(i) > 0.5
  }
  assert.ok(left && right)
  gust.update(0.51, { castKind: 'lift', castTime: 0.51 })
  assert.ok(!batch.visible)
  gust.update(0.8, { glide: 1 })
  const samples = position.data.updateRanges[0].count / position.data.stride
  for (let i = 0; i < samples; i++) {
    assert.ok(Math.abs(position.getX(i)) > 0.71)
    assert.ok(heading.getY(i) > 0)
  }
  gust.dispose()
})

test('dash ribbons yield to a wall stop and never persist through the hand recovery', () => {
  const scene = new Scene()
  const gust = createGust(scene)
  const [batch] = scene.children
  const { style } = batch.geometry.attributes
  const m = { castKind: 'dash', castTime: dashDuration * 0.48, surge: 1 }
  gust.update(1, m)
  const power = style.getY(0)
  assert.ok(batch.visible && power > 0.3)
  gust.update(1, { ...m, dashStopped: true })
  assert.ok(style.getY(0) < power * 0.2)
  gust.update(1, { ...m, castTime: dashDuration + 0.05 })
  assert.equal(batch.visible, false)
  gust.dispose()
})

test('world blur only runs during travel, reuses the texture and restores the renderer', () => {
  const gust = createGust(new Scene())
  const m = { castKind: 'dash', castTime: dashDuration * 0.5, dashX: 1, dashZ: 0 }
  const frames = []
  const flows = []
  let width = 1280
  const renderer = {
    autoClear: true,
    capabilities: { maxTextureSize: 4096 },
    getDrawingBufferSize: (size) => size.set(width, 720),
    copyFramebufferToTexture: (frame) => frames.push(frame),
    render(mesh) {
      assert.equal(this.autoClear, false)
      assert.equal(mesh.material.depthWrite, false)
      assert.equal(mesh.material.uniforms.sourceMap.value, frames.at(-1))
      flows.push(mesh.material.uniforms.flow.value.clone())
    },
  }
  gust.blur(renderer, m, 0)
  gust.blur(renderer, { ...m, castKind: 'lift' }, 1)
  gust.blur(renderer, { ...m, dashStopped: true }, 2)
  gust.blur(renderer, { ...m, castTime: dashDuration }, 2)
  assert.equal(frames.length, 0)
  gust.blur(renderer, m, 1)
  assert.equal(renderer.autoClear, true)
  assert.ok(flows[0].x < 0 && flows[0].y === 0)
  gust.blur(renderer, { ...m, dashX: 0, dashZ: 1 }, 2)
  assert.ok(flows[1].y > 0 && flows[1].x === 0)
  assert.equal(frames[0], frames[1])
  let freed = 0
  frames[0].addEventListener('dispose', () => freed++)
  width = 1440
  gust.blur(renderer, m, 2)
  assert.equal(freed, 1)
  assert.equal(frames[2].image.width, width)
  frames[2].addEventListener('dispose', () => freed++)
  gust.blur(renderer, m, 0)
  assert.equal(freed, 2)
  renderer.render = () => {
    throw new Error('simulated draw failure')
  }
  assert.throws(() => gust.blur(renderer, m, 1), /simulated draw failure/)
  assert.equal(renderer.autoClear, true)
  frames[3].addEventListener('dispose', () => freed++)
  gust.dispose()
  assert.equal(freed, 3)
})

test('single releases follow the remaining fan rows, a burst only flashes occupied sockets', () => {
  const scene = new Scene()
  const gust = createGust(scene)
  const [batch] = scene.children
  const position = batch.geometry.attributes.position
  function draw(volleyCount, volleyAll = false) {
    gust.update(0.8, { volley: 1, volleyCount, volleyAll, volleyProgress: 0.4 })
    const n = position.data.updateRanges[0].count / position.data.stride
    let x = 0,
      y = 0
    for (let i = 0; i < n; i++) {
      x += position.getX(i)
      y += position.getY(i)
    }
    return { x: x / n, y: y / n, n }
  }
  const [middle, lowerLeft, lowerRight, upperLeft, upperRight] = [1, 2, 3, 4, 5].map((n) => draw(n))
  assert.ok(Math.abs(middle.x) < 0.01)
  assert.ok(lowerLeft.x < 0 && lowerRight.x > 0 && upperLeft.x < 0 && upperRight.x > 0)
  assert.ok(upperRight.y > lowerRight.y && lowerLeft.y > middle.y)
  for (let n = 1; n <= 5; n++) assert.equal(draw(n, true).n, n * middle.n)
  gust.dispose()
})

test('preparation and ready wind use the skill clock and leave no ribbons on expiry', () => {
  const scene = new Scene()
  const gust = createGust(scene)
  const [batch] = scene.children
  const { position, style } = batch.geometry.attributes
  for (const tailwind of [8.35, 7.8, 7.45, 4, 1.95, 0.12]) {
    gust.update(2, { tailwind })
    assert.ok(batch.visible)
    const { count } = position.data.updateRanges[0]
    const before = position.data.array.slice(0, count)
    for (let i = 0; i < count / position.data.stride; i++) assert.ok(style.getW(i) >= 0.3)
    gust.update(102, { tailwind })
    assert.deepEqual(position.data.array.slice(0, count), before)
  }
  gust.update(103, { tailwind: 0 })
  assert.equal(batch.geometry.drawRange.count, 0)
  assert.equal(batch.visible, false)
  gust.dispose()
})
