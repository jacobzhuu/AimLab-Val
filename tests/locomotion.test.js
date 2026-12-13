import test from 'node:test'
import assert from 'node:assert/strict'
import { dashDistance, recover, skillState, trigger } from '../src/controller.js'
import { locomotion, movePlayer, requestJump } from '../src/locomotion.js'
import { platforms, stairs } from '../src/layout.js'

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' != ' + b)
const run = { right: 1 }
const forward = { forward: 1 }

function setup(x = 0, z = 13) {
  const body = locomotion(),
    position = { x, z },
    skill = skillState()
  function move(dt, input = {}) {
    const result = movePlayer(
      body,
      position,
      skill,
      { right: 0, forward: 0, yaw: 0, maxSpeed: 5.4, roam: true, obstacles: [], ...input },
      dt,
    )
    recover(skill, dt)
    return result
  }
  return { body, position, skill, move }
}

test('ground acceleration and braking have no diagonal or world-axis bias', () => {
  for (const keys of [run, { right: 1, forward: 1 }, { ...forward, yaw: 0.73 }]) {
    const { move } = setup()
    const first = move(0.04, keys)
    close(first.speed, 51 * 0.04)
    close(first.distance, 0.5 * 51 * 0.04 ** 2)
    close(move(0.1, keys).speed, 5.4)
    close(move(0.0725).speed, 5.4 * 0.275)
    close(move(0.0275).speed, 0)
    close(move(0.1).distance, 0)
  }
})

test('a brief press between frames is preserved and the reverse input crosses zero before accelerating', () => {
  const { body, move } = setup()
  close(move(0.0005, run).speed, 0.0005 * 51)
  move(0.12, run)
  close(move(5.4 / 58, { right: -1 }).speed, 0)
  move(0.05, { right: -1 })
  close(body.vx, -51 * 0.05)
})

test('irregular frame intervals preserve running, counter-movement, jump landing and braking distances', () => {
  function simulate(intervals) {
    const { body, position, move } = setup()
    let frame = 0
    function hold(time, keys) {
      while (time > 1e-12) {
        const dt = Math.min(time, intervals[frame++ % intervals.length])
        move(dt, keys)
        time -= dt
      }
    }
    hold(0.158, run)
    hold(0.179, { right: -1 })
    hold(0.073)
    hold(0.17, run)
    requestJump(body)
    hold(0.8)
    assert.ok(body.grounded)
    return position.x
  }
  const reference = simulate([1 / 60])
  for (const hz of [20, 30, 120, 144, 240, 1000]) close(simulate([1 / hz]), reference)
  close(simulate([0.0047, 0.001, 0.041, 0.0062, 0.0098]), reference)
})

test('releasing movement in the air preserves momentum, steering is limited, landing slows motion', () => {
  const { body, move } = setup()
  move(0.2, run)
  requestJump(body)
  const start = move(0.34)
  assert.ok(start.jumped)
  close(start.speed, 5.4)
  close(body.height, 1.156)
  close(move(0.1, { right: -1 }).speed, 4.7)
  const contact = move(0.24)
  assert.ok(contact.landed && body.grounded && contact.speed < 4.7)
  close(body.height, 0)
  close(move(0.1).speed, 0)
})

test('direction and jump pressed milliseconds apart produce consistent takeoff', () => {
  function jumpVelocity(delay) {
    const { body, move } = setup()
    move(delay, forward)
    requestJump(body)
    return move(0.08, forward).speed
  }
  close(jumpVelocity(0), jumpVelocity(0.002))
  close(jumpVelocity(0), jumpVelocity(0.012))
})

test('jump buffer only accepts a fresh press close to landing and crouch prevents takeoff', () => {
  const { body, move } = setup()
  requestJump(body)
  assert.equal(move(0.1, { ducking: true }).jumped, false)
  assert.equal(move(0.1).jumped, false)
  requestJump(body)
  move(0.4)
  requestJump(body)
  assert.equal(move(0.21).jumped, false)
  move(0.03)
  requestJump(body)
  const output = move(0.05)
  assert.ok(output.landed && output.jumped && !body.grounded)
  close(body.dy, 6.6)
})

test('glide caps the descent and does not cause an automatic jump', () => {
  const { body, move } = setup()
  requestJump(body)
  assert.equal(move(0.32, { glide: true }).drifting, false)
  assert.equal(move(0.3, { glide: true }).drifting, true)
  close(body.dy, -2.35)
  move(0.05)
  close(body.dy, -3.35)
  const result = move(0.8, { glide: true })
  assert.ok(result.landed && body.grounded && !result.drifting && !result.jumped)
})

test('a normal jump climbs the central divider from spawn, at a run or flush against its side', () => {
  for (const [start, vz] of [
    [10.34, 0],
    [10.34, -5.4],
    [9.37, 0],
  ]) {
    const { body, move, position } = setup(0, start)
    body.vz = vz
    requestJump(body)
    for (let i = 0; i < 48; i++) {
      const previous = body.height
      move(1 / 120, forward)
      assert.ok(body.height - previous <= 6.8 / 120)
    }
    assert.ok(body.grounded)
    close(body.height, 1.14)
    move(1, forward)
    assert.ok(position.z < 7.19 && body.grounded)
    close(body.height, 0)
  }
})

test('a jump started too far away hits the side without snapping up or storing momentum', () => {
  const { body, move, position } = setup(0, 12)
  body.vz = -5.4
  requestJump(body)
  const result = move(0.8, forward)
  close(position.z, 9.37)
  close(body.height, 0)
  close(result.speed, 0)
  assert.ok(move(0.01, { forward: -1 }).distance > 0)
})

test('switchback stairs and all courtyard platforms are traversable without special abilities', () => {
  const stairsRun = setup(16, -3.17)
  stairsRun.move(0.92, { right: -1 })
  stairsRun.move(0.18)
  close(stairsRun.body.height, stairs.height / 2)
  stairsRun.move(0.34, forward)
  stairsRun.move(0.2)
  stairsRun.move(0.96, run)
  close(stairsRun.body.height, stairs.height)
  const { body, position, move } = setup(-4.2, 19.1)
  for (const [x, z, , , height] of platforms) {
    const dx = x - position.x,
      dz = z - position.z
    const length = Math.hypot(dx, dz)
    requestJump(body)
    move(length / 5.4 + 0.16, { right: dx / length, forward: -dz / length })
    move(0.25)
    assert.ok(body.grounded)
    close(body.height, height)
  }
})

test('a brief grace period after leaving a ledge allows one takeoff', () => {
  const { body, move } = setup(0, 7.2)
  body.floor = body.height = 1.14
  body.vz = -5.4
  move(0.02, forward)
  assert.equal(body.grounded, false)
  requestJump(body)
  assert.equal(move(0.01, forward).jumped, true)
  requestJump(body)
  assert.equal(move(0.01, forward).jumped, false)
})

test('a dash stops at walls, uses its exact travel budget in the open and can overlap lift', () => {
  const open = setup()
  open.skill.wind = 1
  trigger(open.skill, 2, 1, 0)
  open.move(0.28)
  open.move(0.22)
  close(open.position.x, dashDistance)
  const blocked = setup()
  blocked.skill.wind = 1
  trigger(blocked.skill, 2, 0, -1)
  blocked.move(0.46)
  close(blocked.position.z, 9.37)
  const both = setup()
  trigger(both.skill, 1)
  both.skill.wind = 1
  trigger(both.skill, 2, 1, 0)
  both.move(0.43)
  both.move(0.18)
  close(both.position.x, dashDistance)
  close(both.body.height, 5 - 10 * 0.01 ** 2)
  close(both.body.dy, -0.2)
})

test('touchdown exposes the exact remainder for the accuracy and landing animation clocks', () => {
  for (const fps of [24, 30, 60, 144, 240]) {
    const { body, move } = setup()
    requestJump(body)
    let elapsed = 0,
      result
    do {
      result = move(1 / fps)
      elapsed += 1 / fps
    } while (!result.landed && elapsed < 1)
    assert.ok(result.landed)
    close(elapsed - result.sinceLanding, 0.68)
  }
})
