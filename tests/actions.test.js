import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createTrack,
  cancelTrack,
  startTrack,
  advanceTrack,
  projectTrack,
  resetCasting,
  startCasting,
  advanceCasting,
  tideTimings,
} from '../src/actionTrack.js'
import { samplePose, flourish } from '../src/tideMotion.js'
import { playInterval } from '../src/handling.js'
import { skillState, dashStep, trigger, dashDistance, dashDuration, dashWindow } from '../src/controller.js'

test('held animations follow the same beats at 30 to 240Hz and on mixed frames', () => {
  for (const name of ['light', 'heavy']) {
    const { duration, contact } = tideTimings[name]
    for (const frame of [[1 / 30], [1 / 60], [1 / 120], [1 / 144], [1 / 240], [0.044, 0.014, 0.021, 0.085]]) {
      const q = createTrack()
      let wait = startTrack(q, name),
        now = 0,
        i = 0
      const crossings = [],
        cues = []
      const until = () => Math.min(wait, (tideTimings[q.clip]?.cues[q.index]?.[0] ?? Infinity) - q.time)
      const simulate = (dt) => {
        now += dt
        wait -= dt
        advanceTrack(q, dt, (event, side) => {
          if (event === 'contact') crossings.push([now, side])
          if (event === 'tideLight' || event === 'tideHeavy') cues.push(now)
        })
      }
      while (now < duration * 5 - 1e-9)
        playInterval(Math.min(duration * 5 - now, frame[i++ % frame.length]), simulate, until, () => {
          wait = startTrack(q, name)
        })
      assert.equal(crossings.length, 5)
      assert.equal(cues.length, 5)
      crossings.forEach(([t, side], i) => {
        assert.ok(Math.abs(t - contact - i * duration) < 1e-8)
        assert.ok(Math.abs(t - cues[i] - 0.07) < 1e-8)
        assert.equal(side, name === 'heavy' || i % 2 === 0 ? 1 : -1)
      })
    }
  }
})
test('switching mid-gesture cancels all future cues and a new gesture starts on the lead hand', () => {
  const q = createTrack(),
    events = []
  const cue = (name) => events.push(name)
  for (const clip of ['heavy', 'light', 'draw', 'inspect']) {
    startTrack(q, clip)
    advanceTrack(q, 0.1, cue)
    cancelTrack(q)
    advanceTrack(q, 1, cue)
    assert.ok(!events.includes('contact'))
  }
  startTrack(q, 'light')
  advanceTrack(q, 0.62, cue)
  assert.equal(events.filter((x) => x === 'contact').length, 1)
  startTrack(q, 'light')
  assert.equal(q.side, -1)
  advanceTrack(q, 0.97, cue)
  startTrack(q, 'light')
  assert.equal(q.side, 1)
  const m = {}
  advanceTrack(q, 0.14, cue)
  projectTrack(q, m)
  assert.equal(m.tideClip, 'light')
  assert.ok(Math.abs(m.tidePhase - 0.14 / 0.46) < 1e-8)
})
test('the animated edges cross the sightline on the contact frame and the heavy gesture forms an X', () => {
  const deg = Math.PI / 180
  for (const clip of ['right', 'left', 'heavy']) {
    const timing = tideTimings[clip === 'heavy' ? 'heavy' : 'light']
    const slopes = []
    for (const i of clip === 'heavy' ? [0, 1] : [Number(clip === 'right')]) {
      const [x, y, z, a, e] = samplePose(clip, i, timing.contact / timing.duration, [])
      const dx = Math.cos(a * deg) * Math.sin(e * deg),
        dy = Math.sin(a * deg) * Math.sin(e * deg)
      const d = -x / dx
      assert.ok(d > 150 && d < 415)
      assert.ok(Math.abs(y + d * dy) < 7)
      assert.ok(z < -600)
      slopes.push(dy / dx)
    }
    if (clip === 'heavy') assert.ok(slopes[0] * slopes[1] < -0.25)
  }
})
test('inspection turns each ornament separately and brings the pair back to rest', () => {
  let turns = [false, false]
  for (let frame = 0; frame < 500; frame++) {
    const p = frame / 500
    const l = flourish('inspect', 0, p),
      r = flourish('inspect', 1, p)
    if (l > 0) turns[0] = true
    if (r > 0) turns[1] = true
    assert.ok(!l || !r)
    for (const clip of ['light', 'heavy', 'draw', 'inspect', 'right', 'left']) {
      for (const i of [0, 1]) {
        const pose = samplePose(clip, i, p, [])
        assert.ok(pose.every(Number.isFinite))
        assert.ok(pose[2] < -500)
      }
    }
  }
  assert.ok(turns.every(Boolean))
  for (const i of [0, 1]) {
    for (const clip of ['heavy', 'right', 'left', 'draw', 'inspect']) {
      assert.deepEqual(samplePose(clip, i, 1, []), samplePose('idle', i, 0, []))
    }
  }
})
test('summon, last release and stow leave no stray flight states, and re-equipping is shorter', () => {
  const m = {},
    s = skillState()
  resetCasting(m)
  s.armed = true
  startCasting(m, 'storm', 0, 0, false)
  advanceCasting(m, 0.51, s, dashWindow)
  assert.equal(m.summon, 0.5)
  advanceCasting(m, 0.52, s, dashWindow)
  assert.equal(m.castKind, '')
  assert.equal(m.summon, 1)
  s.armed = false
  m.volleyCount = 5
  m.volleyProgress = 0
  m.volleyAll = true
  advanceCasting(m, 0.11, s, dashWindow)
  assert.equal(m.volleyCount, 5)
  assert.equal(m.volley, 1)
  advanceCasting(m, 0.12, s, dashWindow)
  assert.equal(m.volleyCount, 0)
  startCasting(m, 'storm', 0, 0, true)
  assert.equal(m.castDuration, 0.5)
  startCasting(m, 'dash', -1, 1)
  assert.ok(Math.abs(m.dashX + Math.SQRT1_2) < 1e-8)
  assert.ok(Math.abs(m.dashZ - Math.SQRT1_2) < 1e-8)
  resetCasting(m)
  assert.equal(m.castKind, '')
  assert.equal(m.surge, 0)
})
test('dash is front-loaded but retains the same total distance on uneven frame times', () => {
  const s = skillState()
  s.wind = 3
  trigger(s, 2, 1, 0)
  const first = dashStep(s, dashDuration * 0.5)
  assert.ok(first > dashDistance * 0.6 && first < dashDistance * 0.7)
  const last = dashStep(s, 0.1) + dashStep(s, 0.071) + dashStep(s, 0.333)
  assert.ok(Math.abs(first + last - dashDistance) < 1e-9)
})
