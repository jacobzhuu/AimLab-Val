import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reviewTrack, indexAt } from '../scripts/audit/motion-review-track.js'
import { createReviewAudio } from '../scripts/audit/motion-review-audio.js'

const idle = { start: 12, end: 12.06, times: [0] }
const reload = { start: 3, end: 4, times: [0, 0.027, 0.154, 0.2, 0.899] }

test('review uses capture timestamps and returns to idle without inventing missing phases', () => {
  const { frames, starts, duration } = reviewTrack({ idle, reload })
  assert.equal(duration, 0.65 + 1 + 0.65)
  assert.deepEqual(starts, { idle: 0, reload: 1 })
  assert.equal(frames.length, 7)
  for (const [i, t] of reload.times.entries()) {
    assert.equal(indexAt(frames, 0.65 + t), i + 1)
    assert.equal(indexAt(frames, 0.65 + t - 1e-5), i)
  }
  assert.equal(frames[indexAt(frames, 1.649)].phase, 'reload')
  assert.equal(frames[indexAt(frames, 1.65)].phase, 'idle')
  assert.equal(indexAt(frames, duration), 6)
})

test('review handles missing, still-only and animated-idle captures', () => {
  assert.deepEqual(reviewTrack({}), { frames: [], starts: {}, duration: 0 })
  assert.deepEqual(reviewTrack({ idle }).frames, [{ time: 0, phase: 'idle', index: 0 }])
  const { frames, starts } = reviewTrack({ idle: reload, equip: reload, reload })
  assert.deepEqual(starts, { idle: 0, equip: 5, reload: 15 })
  assert.equal(frames[indexAt(frames, 2)].phase, 'idle')
  assert.equal(frames[indexAt(frames, 4.9)].index, 4)
})

test('review audio respects seek, speed, onset and interruption even during decode', async () => {
  const starts = []
  let stops = 0
  const context = {
    currentTime: 0,
    createBufferSource: () => ({
      playbackRate: {}, connect() {},
      start(at, offset) { starts.push([at, offset, this.playbackRate.value]) },
      stop() { stops++ },
    }),
  }
  const takes = { a: { equip: { offset: 0.25 }, reload: { offset: 0 } }, b: {} }
  const pending = {}
  const player = createReviewAudio(takes, (ctx, id, p) => new Promise(resolve => { pending[p] = resolve }), assert.fail, () => context)
  const settle = () => new Promise(resolve => setImmediate(resolve))
  player.prepare('a')
  player.sync('equip', 0, 0.5)
  context.currentTime = 0.125
  pending.equip({ duration: 1 })
  await settle()
  assert.deepEqual(starts, [[0.5, 0, 0.5]])
  player.sync('equip', 0.2, 0.5)
  player.sync('equip', 0.75, 1)
  await settle()
  assert.equal(stops, 1)
  assert.deepEqual(starts[1], [0.125, 0.5, 1])
  player.sync('reload', 0, 1)
  player.prepare('b')
  pending.reload({ duration: 1 })
  await settle()
  assert.equal(stops, 2)
  assert.equal(starts.length, 2)
})
