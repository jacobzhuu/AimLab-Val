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
  orbitRates,
} from '../src/gameplay/actionTrack.js'
import { samplePose, flourish, loosePose } from '../src/viewmodel/tideMotion.js'
import { playInterval } from '../src/gameplay/handling.js'
import { skillState, dashStep, recover, trigger, dashDistance, dashDuration, castTimes } from '../src/gameplay/controller.js'

test('held animations follow the same beats at 30 to 240Hz and on mixed frames', () => {
  for (const name of ['light', 'heavy']) {
    const { ready: duration, contact } = tideTimings[name]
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
        assert.ok(Math.abs(t - cues[i] - (name === 'heavy' ? 0.098 : 0.102)) < 1e-8)
        assert.equal(side, name === 'heavy' || i % 3 !== 1 ? 1 : -1)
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
  assert.ok(Math.abs(m.tidePhase - 0.14 / tideTimings.light.duration) < 1e-8)
})
test('a diagonal pair, a horizontal pass and a single heavy stroke cross the sightline on contact', () => {
  const slopes = []
  for (const name of ['right', 'left', 'flat', 'heavy']) {
    const index = Number(name !== 'left')
    const timing = tideTimings[name === 'heavy' ? 'heavy' : 'light']
    const u = timing.contact / timing.duration
    const [x, y, z] = samplePose(name, index, u, [])
    const [a, e, r, w] = loosePose(name, index, u, 0, [])
    assert.equal(w, 1)
    const dx = Math.cos(a) * Math.sin(e),
      dy = Math.sin(a) * Math.sin(e)
    const dist = -x / dx - r
    assert.ok(dist > 156 && dist < 429)
    assert.ok(Math.abs(y + (dist + r) * dy) < 3)
    assert.ok(z < -600)
    const offhand = samplePose(name, 1 - index, u, [])
    assert.ok(offhand[1] < -495)
    assert.equal(loosePose(name, 1 - index, u, 0, [])[3], 0)
    slopes.push(dy / dx)
  }
  assert.ok(slopes[0] > 0.3 && slopes[1] < -0.3 && Math.abs(slopes[2]) < 0.06 && slopes[3] < -0.45)
})
test('the follow-through can play out or be interrupted at the next input, with just one contact', () => {
  for (const clip of ['light', 'heavy']) {
    const q = createTrack()
    const cues = []
    const log = (event) => cues.push(event)
    const ready = startTrack(q, clip)
    advanceTrack(q, ready, log)
    assert.equal(q.clip, clip)
    assert.equal(cues.filter((n) => n === 'contact').length, 1)
    assert.ok(!cues.includes('tideCatch'))
    startTrack(q, 'inspect')
    advanceTrack(q, 5, log)
    assert.equal(q.clip, 'inspect')
    assert.ok(!cues.includes('tideCatch'))
    startTrack(q, clip)
    advanceTrack(q, 2, log)
    assert.equal(cues.filter((n) => n === 'tideCatch').length, 1)
    assert.equal(cues.filter((n) => n === 'contact').length, 2)
    assert.equal(q.clip, '')
  }
})
test('inspection holds a steady left wrist, right prop circles continuously with a short chain and no toss', () => {
  let last = 0,
    rotated = 0
  for (let frame = 0; frame <= 500; frame++) {
    const p = frame / 500
    assert.equal(flourish('inspect', 0, p), 0)
    assert.equal(loosePose('inspect', 0, 1, p, [])[3], 0)
    const [a, e, r, w] = loosePose('inspect', 1, 1, p, [])
    assert.ok(e > 0 && w === 1 && r > 191 && r < 211)
    if (frame > 0) {
      const d = Math.atan2(Math.sin(a - last), Math.cos(a - last))
      assert.ok(d > 0 && d < 0.03)
      rotated += d
    }
    last = a
    for (const clip of ['right', 'left', 'flat', 'heavy', 'draw', 'inspect']) {
      for (const i of [0, 1]) {
        const pose = samplePose(clip, i, p, [])
        assert.ok(pose.every(Number.isFinite))
        assert.ok(pose[2] < -500)
      }
    }
  }
  assert.ok(Math.abs(rotated - 2 * Math.PI) < 1e-9)
  for (const i of [0, 1]) {
    const rest = samplePose('idle', i, 0, [])
    for (const clip of ['heavy', 'right', 'left', 'flat', 'draw']) {
      const end = samplePose(clip, i, 1, [])
      for (const [k, v] of end.entries()) assert.ok(Math.abs((v - rest[k]) % (k === 3 ? 360 : 1000)) < 1e-8)
    }
    assert.notDeepEqual(samplePose('inspect', i, 1, []), rest)
  }
})
test('Y increases spin rate without a pose jump or restart, independent of frame rate, until interrupted', () => {
  const results = []
  for (const fps of [30, 60, 120, 144, 240]) {
    const q = createTrack(),
      m = {},
      cues = []
    const log = (e) => cues.push(e)
    const run = (seconds) => {
      for (let i = 0; i < seconds * fps; i++) advanceTrack(q, 1 / fps, log)
    }
    assert.equal(startTrack(q, 'inspect', log), 0)
    run(6)
    assert.equal(q.clip, 'inspect')
    const id = q.serial
    for (const tier of [2, 3, 3]) {
      const { time, turns, rate } = q
      startTrack(q, 'inspect', log)
      assert.equal(q.tier, tier)
      assert.equal(q.serial, id)
      assert.equal(q.time, time)
      assert.equal(q.turns, turns)
      assert.equal(q.rate, rate)
      run(1)
      assert.ok(Math.abs(q.rate - orbitRates[tier]) < 0.00001)
    }
    projectTrack(q, m)
    assert.equal(m.tidePhase, 1)
    assert.equal(m.tideTurns, q.turns)
    assert.equal(cues.filter((n) => n === 'tideBoost').length, 2)
    assert.equal(cues.filter((n) => n === 'tideOrbit').length, Math.floor(q.turns + 0.5))
    results.push(q.turns)
    startTrack(q, 'heavy', log)
    run(1)
    assert.equal(q.turns, 0)
    assert.equal(q.tier, 0)
    assert.equal(cues.at(-1), 'contact')
    startTrack(q, 'inspect', log)
    assert.equal(q.tier, 1)
    cancelTrack(q)
    run(1)
    assert.equal(q.time, 0)
    assert.equal(q.tier, 0)
  }
  assert.ok(Math.max(...results) - Math.min(...results) < 1e-8)
})
test('summon, last release and stow leave no stray flight states, and re-equipping is shorter', () => {
  const m = {},
    s = skillState()
  resetCasting(m)
  s.armed = true
  startCasting(m, 'storm', 0, 0, false)
  advanceCasting(m, 0.51, s)
  assert.equal(m.summon, 0.5)
  advanceCasting(m, 0.52, s)
  assert.equal(m.castKind, '')
  assert.equal(m.summon, 1)
  s.armed = false
  m.volleyCount = 5
  m.volleyProgress = 0
  m.volleyAll = true
  advanceCasting(m, castTimes.burst / 2, s)
  assert.equal(m.volleyCount, 5)
  assert.equal(m.volley, 1)
  advanceCasting(m, 0.23, s)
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
test('dash cruises and then brakes, retaining the same total distance on uneven frame times', () => {
  const s = skillState()
  trigger(s, 2)
  recover(s, castTimes.prime)
  trigger(s, 2, 1, 0)
  const first = dashStep(s, dashDuration * 0.5)
  assert.ok(first > dashDistance * 0.5 && first < dashDistance * 0.53)
  const last = dashStep(s, 0.1) + dashStep(s, 0.071) + dashStep(s, 0.333)
  assert.ok(Math.abs(first + last - dashDistance) < 1e-9)
})
