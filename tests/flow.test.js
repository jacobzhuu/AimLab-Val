import test from 'node:test'
import assert from 'node:assert/strict'
import { frameIndex } from '../src/viewmodel/recordedFrames.js'
import { recordings, resolveFrames } from '../src/assets/first-person/catalog.js'
import vectors from '../src/assets/motion-flow/vectors.json' with { type: 'json' }
import { createFlowMesh } from '../src/viewmodel/flow.js'

test('capture flow is timestamped, stays inside each action and cannot fold the texture', () => {
  const clips = Object.values(recordings).flatMap(c => [c.equip, c.reload]).filter(Boolean)
  assert.equal(Object.keys(vectors.tracks).length, clips.length)
  let covered = 0, intervals = 0
  for (const clip of clips) {
    const samples = vectors.tracks[clip.firstFrame]
    assert.ok(samples?.length)
    let last = 0
    intervals += clip.times.length - 1
    for (const [i, j, unit, encoded] of samples) {
      assert.ok(i >= last && i < j && clip.times[j] > clip.times[i])
      last = j
      covered += j - i
      const data = new Int8Array(Buffer.from(encoded, 'base64'))
      const stride = (vectors.x + 1) * 2
      assert.equal(data.length, stride * (vectors.y + 1))
      assert.ok(unit > 0)
      for (let frame = i; frame < j; frame++) {
        const [x, y, w, h] = clip.rects[frame]
        // Every horizontal/vertical vector component changes by less than
        // half its edge length, so the determinant stays positive at all t.
        let maxX = 0, maxY = 0
        for (let k = 0; k < data.length; k++) {
          if (k % stride >= 2) maxX = Math.max(maxX, Math.abs(data[k] - data[k - 2]))
          if (k >= stride) maxY = Math.max(maxY, Math.abs(data[k] - data[k - stride]))
        }
        assert.ok(maxX * unit < .5 * w / vectors.x && maxY * unit < .5 * h / vectors.y)
        for (let k = 0; k < data.length; k += stride) {
          if (x === 0) assert.ok(data[k] <= 0)
          if (x + w === clip.width) assert.ok(data[k + stride - 2] >= 0)
        }
        for (let k = 1; k < stride; k += 2) {
          if (y === 0) assert.ok(data[k] <= 0)
          if (y + h === clip.height) assert.ok(data[data.length - stride + k] >= 0)
        }
      }
    }
  }
  assert.ok(covered / intervals > .95)
})

test('mesh advances between source frames and resets on clip changes without accumulating drift', () => {
  const { geometry, update, dispose } = createFlowMesh()
  const p = geometry.attributes.position
  const rest = p.array.slice()
  const clip = recordings.vandal.reload
  const [i, j] = vectors.tracks[clip.firstFrame][0]
  const sample = t => update(clip, i, t, clip.rects[i])
  sample(clip.times[i])
  assert.deepEqual(p.array, rest)
  const middle = (clip.times[i] + clip.times[j]) / 2
  sample(middle)
  const half = p.array.slice()
  const revision = p.version
  assert.notDeepEqual(half, rest)
  sample(middle)
  assert.equal(p.version, revision)
  sample(clip.times[j])
  const final = p.array.slice()
  assert.ok(final.every((v, k) => Math.abs(v + rest[k] - 2 * half[k]) < 1e-6))
  sample(20)
  assert.deepEqual(p.array, final)
  sample(middle)
  assert.deepEqual(p.array, half)
  update(recordings.vandal.idle, 0, 0)
  assert.deepEqual(p.array, rest)
  sample(middle)
  update(clip, clip.times.length - 1, clip.end - clip.start)
  assert.deepEqual(p.array, rest)
  dispose()
})

test('a duplicate exposure carries the same displacement across its internal boundary', () => {
  const clip = recordings.spectre.reload
  const [i, j] = vectors.tracks[clip.firstFrame].find(([a, b]) => b - a > 1)
  const mesh = createFlowMesh()
  const p = mesh.geometry.attributes.position
  const rest = p.array.slice()
  mesh.update(clip, i, clip.times[i + 1] - 1e-7, clip.rects[i])
  const prev = p.array.slice()
  assert.notDeepEqual(prev, rest)
  mesh.update(clip, i + 1, clip.times[i + 1], clip.rects[i + 1])
  assert.ok(p.array.every((v, k) => Math.abs(v - prev[k]) < 1e-3))
  mesh.update(clip, j, clip.times[j], clip.rects[j])
  assert.deepEqual(p.array, rest)
  mesh.dispose()
})

test('at 120 Hz the measured mesh moves through repeated source exposures', () => {
  const clips = resolveFrames(recordings, () => null)
  const mesh = createFlowMesh()
  const positions = mesh.geometry.attributes.position.array
  const previous = new Float32Array(positions.length)
  let repeated = 0, stationary = 0
  for (const set of Object.values(clips)) {
    for (const phase of ['equip', 'reload']) {
      const clip = set[phase]
      if (!clip) continue
      const duration = clip.end - clip.start
      let last = -1
      for (let n = 0; n < duration * 120; n++) {
        const t = n / 120
        const i = frameIndex(clip, { phase, progress: t / duration })
        mesh.update(clip, i, t, clip.rects[i])
        if (i === last) {
          repeated++
          if (positions.every((v, k) => v === previous[k])) stationary++
        }
        previous.set(positions)
        last = i
      }
    }
  }
  mesh.dispose()
  assert.ok(repeated > 0 && stationary < repeated * .05)
})
