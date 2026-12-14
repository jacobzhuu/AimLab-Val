import test from 'node:test'
import assert from 'node:assert/strict'
import { devices } from '../src/gameplay/training.js'
import { reloadCues, inspectCues } from '../src/viewmodel/gestureCues.js'
import { inspectDuration } from '../src/viewmodel/equipMotion.js'
import { fingerRelease, samplePose, clipLength } from '../src/viewmodel/tideMotion.js'
import { createTrack, advanceTrack, startTrack, tideTimings } from '../src/gameplay/actionTrack.js'

for (const slot of [1, 2]) {
  test('display and refill sounds ring once, even across pauses, for slot ' + slot, () => {
    for (const fps of [30, 60, 120, 144, 240]) {
      const events = []
      const cue = (name, pan) => {
        assert.ok(Math.abs(pan) <= 1)
        events.push(name)
      }
      for (let i = 0; i < Math.ceil(fps * devices[slot - 1].refill); i++) {
        reloadCues(slot, i / fps, i / fps, cue)
        reloadCues(slot, i / fps, (i + 1) / fps, cue)
      }
      const ticks = Math.ceil(inspectDuration[slot] * fps)
      for (let i = 0; i < ticks; i++) {
        inspectCues(slot, i / ticks, i / ticks, cue)
        inspectCues(slot, i / ticks, (i + 1) / ticks, cue)
      }
      assert.deepEqual(events, [
        'reloadLift',
        'reloadTurn',
        'reloadSnap',
        'reloadReturn',
        'inspectTurn',
        'inspectReturn',
      ])
    }
  })
}
test('the final backhand travels in the reverse direction from the first diagonal', () => {
  const dx = (name) =>
    samplePose(name, 1, 0.205 / clipLength(name), [])[0] -
    samplePose(name, 1, 0.125 / clipLength(name), [])[0]
  assert.ok(dx('right') < -440)
  assert.ok(dx('flat') > 440)
  for (const name of ['right', 'left', 'flat']) {
    for (const i of [0, 1]) assert.ok(samplePose(name, i, 0.54 / clipLength(name), [])[1] < -530)
  }
})
test('only the returning palm opens and it is closed at the catch', () => {
  for (const name of ['right', 'left', 'flat', 'heavy']) {
    const hand = +(name !== 'left')
    const t = name === 'heavy' ? 1.5 : 1.1
    const catchTime = tideTimings[name === 'heavy' ? 'heavy' : 'light'].cues.at(-1)[0]
    assert.ok(fingerRelease(name, hand, t) > 0.88)
    assert.equal(fingerRelease(name, 1 - hand, t), 0)
    assert.equal(fingerRelease(name, hand, catchTime), 0)
  }
})
test('inspection has an open-hand pickup before turning and re-draw resets spin', () => {
  const q = createTrack(),
    cue = () => {}
  startTrack(q, 'inspect', cue)
  advanceTrack(q, 0.15, cue)
  assert.equal(q.turns, 0)
  assert.equal(fingerRelease('inspect', 0, q.time), 0)
  assert.ok(fingerRelease('inspect', 1, q.time) > 0.9)
  advanceTrack(q, 0.32, cue)
  assert.ok(q.turns > 0)
  assert.equal(fingerRelease('inspect', 1, q.time), 0)
  startTrack(q, 'draw', cue)
  const emitted = []
  advanceTrack(q, 0.76, (e) => emitted.push(e))
  assert.ok(!emitted.includes('tideOrbit'))
  assert.equal(q.turns, 0)
})
