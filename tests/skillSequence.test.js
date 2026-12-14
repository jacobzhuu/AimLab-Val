import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, PerspectiveCamera } from 'three'
import { createClouds } from '../src/viewmodel/wind.js'
import { skillState, castTimes, dashDuration, dashDistance, expend } from '../src/gameplay/controller.js'
import { beginSkill, advanceSkills, startVolley, deferSkill, takeSkills } from '../src/gameplay/skillSequence.js'
import { resetCasting } from '../src/gameplay/actionTrack.js'
import { locomotion, movePlayer } from '../src/gameplay/locomotion.js'
import { playInterval } from '../src/gameplay/handling.js'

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
  const cast = (index, right = 0, forward = 0, yaw = 0, release = false) => {
    if (!release && deferSkill(state, m, index, right, forward, yaw)) return 'buffer'
    return beginSkill(state, m, clouds, index, right, forward, yaw, release)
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
          { right: 0, forward: 0, yaw: 0, maxSpeed: 5.4, obstacles: [] },
          h,
        )
        if (step.dashStopped) m.dashStopped = true
        if (step.dashResumed) {
          m.dashTime = 0
          m.dashStopped = false
        }
        camera.position.y = step.eyeHeight
        advanceSkills(state, m, clouds, h, held, dash, (name) => cues.push(name))
        const buffered = takeSkills(m, h)
        if (buffered) for (const event of buffered) cast(event.index, event.right, event.forward, event.yaw, event.release)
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
  run(castTimes.liftDelay)
  close(body.height, 0)
  run(castTimes.lift - castTimes.liftDelay)
  close(body.height, 5)
  assert.equal(state.lock, 0)
})

test('a prepared dash releases a guided cloud, moves immediately and restores the hands', () => {
  const { cast, run, m, state, camera, cues } = fixture()
  assert.equal(cast(2), 'prime')
  run(castTimes.prime)
  cast(0)
  run(0.16, true)
  assert.equal(cast(2, -1), 'dash')
  assert.equal(state.guiding, false)
  run(0.005, true)
  assert.ok(camera.position.x < -0.2)
  run(castTimes.dash - 0.005, true)
  assert.equal(m.castKind, '')
  assert.deepEqual(cues, ['cloudRelease', 'windStop'])
})

test('either chord order survives a pending cloud and retains the direction of the E press', () => {
  for (const fps of [20, 30, 60, 90, 144, 240])
    for (const order of [[1, 2], [2, 1]]) {
      const { cast, run, m, camera, state, cues, body } = fixture()
      camera.position.z = 0 // Clear floor, away from the stacked crates by the arch.
      assert.equal(cast(2), 'prime')
      run(castTimes.prime)
      cast(0)
      run(0.05)
      for (const index of order)
        assert.equal(cast(index, index === 2 ? -1 : 0, 0, index === 2 ? Math.PI / 24 : 0), 'buffer')
      run(0.1)
      close(state.dash, dashDuration)
      close(state.lift, castTimes.lift)
      for (let i = 0; i < fps; i++) run(1 / fps)
      close(camera.position.x, -dashDistance * Math.cos(Math.PI / 24))
      close(camera.position.z, dashDistance * Math.sin(Math.PI / 24))
      assert.ok(body.height > 2.8)
      assert.equal(m.queuedSkill, null)
      assert.deepEqual(cues, ['cloudRelease', 'windStop', 'bloom'])
    }
})

test('the front desk does not eat a simultaneous Q/E in either order', () => {
  for (const order of [[1, 2], [2, 1]]) {
    for (const lag of [0, 0.015, 0.045, 0.09]) {
      const { cast, run, m, camera, state, body } = fixture()
      camera.position.z = 10.34
      assert.equal(cast(2), 'prime')
      run(castTimes.prime)
      cast(order[0])
      run(lag)
      cast(order[1])
      run(0.54)
      close(camera.position.z, 10.34 - dashDistance)
      assert.ok(body.height > 4.9)
      assert.equal(state.lock, 0)
      assert.equal(m.dashStopped, false)
    }
  }
})

test('wall contact cuts motion immediately, without skipping hand recovery', () => {
  const { cast, run, m, state, camera, cues } = fixture()
  assert.equal(cast(2), 'prime')
  run(castTimes.prime)
  cast(2)
  run(0.1)
  close(camera.position.z, 9.37)
  assert.equal(state.dash, 0)
  assert.equal(m.dashStopped, true)
  close(state.lock, castTimes.dash - 0.1)
  run(0.51)
  assert.equal(m.castKind, '')
  assert.deepEqual(cues, ['windStop'])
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

test('a burst starts quickly, does not truncate the last gesture and can flow into a fresh X', () => {
  const { cast, run, m, state } = fixture()
  cast(3)
  run(castTimes.storm)
  for (let i = 0; i < 2; i++) {
    startVolley(state, m, false)
    assert.equal(m.stormChain, i !== 0)
    expend(state, false, false)
    run(castTimes.single)
    assert.equal(m.stormRecover, 0)
    run(0.03)
  }
  const span = startVolley(state, m, true)
  assert.equal(m.stormChain, true)
  close(m.stormCarry, 0.03)
  expend(state, true, false)
  run(0.1)
  assert.equal(cast(3), 'buffer')
  run(span - 0.1)
  assert.equal(state.armed, true)
  assert.equal(state.blades, 5)
  assert.equal(m.volleyCount, 0)
  assert.equal(m.stormChain, false)
  close(state.lock, castTimes.storm)
})

test('preparing E leaves guided C and its hand pose intact, with no motion or impact on expiry', () => {
  const { cast, run, m, state, camera, cues } = fixture()
  cast(0)
  run(0.2, true)
  assert.equal(cast(2, -1), 'prime')
  run(0.2, true)
  assert.ok(state.guiding && m.cloudSteering)
  assert.equal(m.castKind, 'cloud')
  close(m.tailwind, 8.3)
  run(8.3)
  assert.equal(m.tailwind, 0)
  assert.equal(state.tailwind, 0)
  assert.deepEqual(camera.position.toArray(), [0, 1.66, 12])
  assert.deepEqual(cues, ['cloudRelease', 'bloom'])
  assert.equal(cast(2), 'prime')
  assert.equal(state.dash, 0)
})

test('an early tap is discarded even when C will release after E becomes ready', () => {
  const { cast, run, m, state } = fixture()
  cast(2)
  run(0.95)
  cast(0)
  run(0.04)
  assert.equal(cast(2), false)
  run(0.2)
  assert.equal(m.queuedSkill, null)
  assert.equal(state.dash, 0)
  assert.equal(cast(2), 'dash')
  assert.equal(m.tailwind, 0)
})

test('a valid final 10ms tap survives a pending release and is only consumed once', () => {
  const { cast, run, m, state, camera, cues } = fixture()
  camera.position.z = 0
  cast(2, -1)
  run(8.45)
  cast(0)
  run(0.04)
  assert.equal(cast(2, 1), 'buffer')
  assert.equal(m.tailwind, 0)
  assert.equal(cast(2, -1), 'buffer')
  run(0.5)
  assert.equal(state.tailwind, 0)
  close(camera.position.x, dashDistance)
  assert.deepEqual(cues, ['cloudRelease', 'windStop'])
})

test('preparing E does not cancel the final volley', () => {
  const { cast, run, m, state } = fixture()
  cast(3)
  run(castTimes.storm)
  startVolley(state, m, true)
  expend(state, true, false)
  assert.equal(cast(2), 'prime')
  run(0.1)
  assert.equal(m.volleyCount, 5)
  assert.equal(m.queuedSkill, null)
  close(state.tailwind, 8.4)
})
