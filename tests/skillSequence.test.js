import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, PerspectiveCamera } from 'three'
import { createClouds } from '../src/wind.js'
import { skillState, castTimes, dashWindow, dashDistance, expend } from '../src/controller.js'
import { beginSkill, advanceSkills, startVolley, deferSkill, takeSkill } from '../src/skillSequence.js'
import { resetCasting } from '../src/actionTrack.js'
import { locomotion, movePlayer } from '../src/locomotion.js'
import { playInterval } from '../src/handling.js'

const close = (x, y) => assert.ok(Math.abs(x - y) < 1e-7, x + ' != ' + y)
function fixture() {
  const camera = new PerspectiveCamera(),
    scene = new Scene()
  const state = skillState(),
    m = {},
    body = locomotion(),
    cues = []
  resetCasting(m)
  camera.position.set(0, 1.66, 12)
  const clouds = createClouds(
    scene,
    camera,
    () => undefined,
    () => cues.push('bloom'),
  )
  const cast = (index, right = 0, forward = 0, yaw = 0) => {
    if (deferSkill(state, m, index, right, forward, yaw)) return 'buffer'
    return beginSkill(state, m, clouds, index, right, forward, yaw)
  }
  function run(dt, held = false) {
    playInterval(
      dt,
      (h) => {
        const dash = !!state.dash
        const step = movePlayer(
          body,
          camera.position,
          state,
          { right: 0, forward: 0, yaw: 0, maxSpeed: 5.4, roam: true, obstacles: [] },
          h,
        )
        if (step.dashStopped) m.dashStopped = true
        camera.position.y = 1.66 + body.height
        advanceSkills(state, m, clouds, h, held, false, dash, (name) => cues.push(name))
        const buffered = takeSkill(m, h)
        if (buffered) cast(buffered.index, buffered.right, buffered.forward, buffered.yaw)
      },
      () => Math.min(m.cloudDelay || Infinity, m.queuedSkill?.delay ?? Infinity, state.dash || Infinity),
      () => {},
    )
  }
  return { state, m, body, cues, camera, clouds, cast, run }
}

test('a held cloud keeps the hand extended and the action locked until release or impact', () => {
  const { cast, run, m, state, cues, clouds } = fixture()
  cast(0)
  run(0.149, true)
  assert.deepEqual(cues, [])
  run(0.72, true)
  assert.deepEqual(cues, ['cloudRelease'])
  assert.ok(m.cloudSteering && state.guiding && clouds.steering())
  close(m.castTime, 0.15)
  close(state.lock, 0.25)
  assert.equal(cast(0), false)
  run(0.12)
  assert.ok(!m.cloudSteering)
  close(state.lock, 0.13)
  run(0.13, true)
  assert.equal(state.lock, 0)
  assert.equal(m.castKind, '')
  assert.equal(clouds.steering(), false)
  assert.equal(cast(0), 'cloud')
  run(2.45, true)
  assert.equal(state.guiding, false)
  assert.equal(state.lock, 0)
  assert.equal(cues.filter((x) => x === 'bloom').length, 2)
})

test('a quick tap releases after 150ms and restores the original loadout after 400ms', () => {
  const { cast, run, m, cues, state } = fixture()
  cast(0)
  run(0.15)
  assert.deepEqual(cues, ['cloudRelease'])
  assert.equal(m.cloudSteering, false)
  run(0.25)
  assert.equal(m.castKind, '')
  assert.equal(state.lock, 0)
  assert.equal(cast(0), 'cloud')
})

test('an overlapping lift waits for cloud commitment, not a whole recovery animation', () => {
  const { cast, run, m, state, cues, body } = fixture()
  cast(0)
  run(0.05, true)
  assert.equal(cast(1), 'buffer')
  run(0.099, true)
  assert.equal(m.castKind, 'cloud')
  run(0.001, true)
  assert.equal(m.castKind, 'lift')
  assert.deepEqual(cues, ['cloudRelease'])
  assert.equal(state.guiding, false)
  run(0.1)
  close(body.height, 0)
  run(0.5)
  close(body.height, 5)
  assert.equal(state.lock, 0)
})

test('hands-free priming coexists with guided flight, including the ready cue', () => {
  const { cast, run, m, state, cues } = fixture()
  cast(0)
  run(0.16, true)
  assert.equal(cast(2), 'prime')
  run(1, true)
  close(m.primeTime, 1)
  close(state.wind, dashWindow)
  assert.equal(m.castKind, 'cloud')
  assert.equal(m.cloudSteering, true)
  assert.equal(cast(2, -1), 'dash')
  assert.equal(state.guiding, false)
  run(0.25, true)
  assert.deepEqual(cues, ['cloudRelease', 'gustReady', 'windStop'])
})

test('last 105ms of the prime store direction, including yaw, on the actual input edge', () => {
  for (const fps of [30, 60, 90, 144, 240]) {
    const { cast, run, m, camera, state, cues } = fixture()
    cast(2)
    run(0.86)
    assert.equal(cast(2, 1), false)
    run(0.09)
    assert.equal(cast(2, -1, 0, Math.PI / 24), 'buffer')
    for (let i = 0; i < fps; i++) run(1 / fps)
    close(camera.position.x, -dashDistance * Math.cos(Math.PI / 24))
    close(camera.position.z, 12 + dashDistance * Math.sin(Math.PI / 24))
    assert.equal(m.queuedSkill, null)
    assert.equal(state.wind, 0)
    assert.deepEqual(cues, ['gustReady', 'windStop'])
  }
})

test('wall contact cuts motion immediately, without skipping hand recovery', () => {
  const { cast, run, m, state, camera, cues } = fixture()
  cast(2)
  run(1)
  cast(2)
  run(0.1)
  close(camera.position.z, 9.37)
  assert.equal(state.dash, 0)
  assert.equal(m.dashStopped, true)
  close(state.lock, 0.5)
  run(0.51)
  assert.equal(m.castKind, '')
  assert.deepEqual(cues, ['gustReady', 'windStop'])
})

test('summon keeps its own clock under an early lift and the last volley gets its full release', () => {
  const { cast, run, m, state } = fixture()
  cast(3)
  run(0.04)
  cast(1)
  run(0.6)
  close(m.summon, 0.64 / 1.02)
  close(state.lock, 0.38)
  run(0.38)
  close(m.summon, 1)
  assert.equal(state.lock, 0)
  for (let i = 0; i < 2; i++) {
    const interval = startVolley(state, m, false)
    close(interval, 0.167)
    expend(state, false, i === 0)
    assert.equal(m.volleySide, i === 0 ? 1 : -1)
    run(interval)
    assert.equal(m.volleyCount, 0)
  }
  const delay = startVolley(state, m, true)
  expend(state, true, false)
  run(0.1)
  assert.equal(cast(0), 'buffer')
  run(delay - 0.101)
  assert.equal(m.volleyCount, 4)
  run(0.001)
  assert.equal(m.castKind, 'cloud')
  close(m.cloudDelay, castTimes.cloudCommit)
  assert.equal(state.blades, 0)
})
