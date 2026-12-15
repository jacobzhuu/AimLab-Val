import test from 'node:test'
import assert from 'node:assert/strict'
import { castTimes, dashDistance, recover, skillState, trigger } from '../src/gameplay/controller.js'
import { locomotion, movePlayer, requestJump } from '../src/gameplay/locomotion.js'
import { buyArmor, resolveFall, vitals } from '../src/gameplay/vitals.js'
import { yard, stairs } from '../src/arena/layout.js'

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
      { right: 0, forward: 0, yaw: 0, maxSpeed: 5.4, ...input },
      dt,
    )
    recover(skill, dt)
    return result
  }
  return { body, position, skill, move }
}

function prime(skill) {
  assert.equal(trigger(skill, 2), 'prime')
  recover(skill, castTimes.prime)
}

test('both side aisles are reachable from the desk on foot, with a two-way dash into the target area', () => {
  for (const side of [-1, 1]) {
    const { body, move, position, skill } = setup(0, 10.34)
    const obstacles = [[0, -3.9]]
    const leg = (duration, right, forward) => {
      move(duration, { right, forward, obstacles })
      move(0.15, { obstacles })
      assert.ok(body.grounded)
      close(body.height, 0)
    }
    leg(2.5, side, 0)
    assert.ok(position.x * side > 13)
    const aisle = position.x
    leg(2, 0, 1)
    assert.ok(position.z < 0)
    close(position.x, aisle)
    leg(2, 0, -1)
    close(position.z, 10.34)
    for (const dz of [-1, 1]) {
      prime(skill)
      trigger(skill, 2, 0, dz)
      assert.equal(move(castTimes.dash, { obstacles }).dashStopped, false)
      close(position.z, 10.34 - (dz === -1 ? dashDistance : 0))
    }
    leg(2.5, -side, 0)
    close(position.x, 0)
    close(position.z, 10.34)
  }
})

test('only custom maps keep the fallback rectangle, including jumping and dashing', () => {
  const { body, move, position, skill } = setup(0, 10.34)
  const map = { customMap: true }
  requestJump(body)
  move(0.8, { ...map, forward: 1 })
  close(position.z, 9.79)
  prime(skill)
  trigger(skill, 2, 1, 0)
  assert.ok(move(castTimes.dash, map).dashStopped)
  close(position.x, 9.85)
  move(2, { ...map, forward: -1 })
  close(position.z, 16.1)
  move(4, { ...map, right: -1 })
  close(position.x, -9.85)
})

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
  const braking = move(0.1, { right: -1 })
  assert.ok(body.vx > 0 && braking.speed < 2)
  const contact = move(0.24)
  assert.ok(contact.landed && body.grounded && contact.speed < braking.speed)
  close(contact.landingSpeed, 6.8)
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
  close(body.dy, -1.65)
  move(0.05)
  close(body.dy, -2.65)
  const result = move(0.8, { glide: true })
  assert.ok(result.landed && body.grounded && !result.drifting && !result.jumped)
  close(result.landingSpeed, 1.65)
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

test('the two flights, upper gallery and quay are accessible on foot', () => {
  const stairsRun = setup(13.48, -6.3)
  stairsRun.move(0.65, forward)
  stairsRun.move(0.18)
  close(stairsRun.body.height, stairs.rise)
  stairsRun.move(1.16, run)
  stairsRun.move(0.18)
  stairsRun.move(3.72, { forward: -1 })
  close(stairsRun.body.height, stairs.height)
  assert.ok(stairsRun.position.z > 9)
  const { body, position, move } = setup(yard.gate, 21)
  move(1.2, { forward: -1 })
  move(0.2)
  assert.ok(position.z > 27 && position.z < 28)
  move(1.73, { forward: -1 })
  move(0.2)
  move(1.05, { right: 1 })
  assert.ok(body.grounded && position.x > 9 && position.z > 36 && position.z < 38)
})
test('the lower storage bay has a solid ceiling', () => {
  const { body, skill, move } = setup(17.7, 2)
  trigger(skill, 1)
  const output = move(castTimes.lift)
  assert.ok(output.eyeHeight < 3.9 && body.height > 0)
  move(1)
  close(body.height, 0)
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
  const open = setup(0, 0)
  prime(open.skill)
  trigger(open.skill, 2, 1, 0)
  open.move(0.28)
  open.move(0.22)
  close(open.position.x, dashDistance)
  const byCrates = setup(0, 12)
  prime(byCrates.skill)
  trigger(byCrates.skill, 2, 1, 0)
  assert.ok(byCrates.move(0.46).dashStopped)
  close(byCrates.position.x, 8.25 - 1.61 / 2 - 0.29)
  const blocked = setup()
  prime(blocked.skill)
  trigger(blocked.skill, 2, 0, -1)
  blocked.move(0.46)
  close(blocked.position.z, 9.37)
  const both = setup(0, 0)
  prime(both.skill)
  trigger(both.skill, 1)
  trigger(both.skill, 2, 1, 0)
  both.move(castTimes.lift - 0.11)
  both.move(0.12)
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

test('walk has a controlled start and stop, including diagonal input', () => {
  const speed = 5.4 * 0.52
  const keys = { right: 1, forward: 1, walk: true, maxSpeed: speed }
  const { move, body } = setup()
  const starting = move(0.05, keys)
  assert.ok(starting.speed > 1.7 && starting.speed < 2.1)
  close(move(0.04, keys).speed, speed)
  close(body.vx, -body.vz)
  assert.ok(move(0.04, { walk: true }).speed > 0)
  close(move(0.04, { walk: true }).speed, 0)
})

test('a rotating jump can clear the corner and return before landing', () => {
  for (const fps of [20, 30, 60, 144, 240]) {
    for (const sign of [-1, 1]) {
      const { body, position, move } = setup(0, 14)
      move(0.2, forward)
      const start = position.z
      requestJump(body)
      let nearest = start
      for (let i = 1; i <= fps / 2; i++) {
        const yaw = sign * Math.PI * ((i * 2) / fps)
        const step = move(1 / fps, { forward: 1, yaw })
        nearest = Math.min(nearest, position.z)
        assert.ok(step.speed <= 5.4 + 1e-8)
      }
      assert.ok(!body.grounded && body.vz > 5)
      assert.ok(nearest < start - 0.8)
      assert.ok(-sign * position.x > 1.7)
      move(0.16, { forward: 1, yaw: sign * Math.PI })
      assert.ok(position.z > start + 0.8 && !body.grounded)
    }
  }
})

test('opposite strafe reverses in flight and rotating without input retains world momentum', () => {
  const { body, position, move } = setup()
  move(0.2, run)
  const origin = position.x
  requestJump(body)
  move(0.11, { yaw: Math.PI / 2 })
  close(body.vx, 5.4)
  close(position.z, 13)
  move(0.31, { right: -1 })
  close(body.vx, -5.4)
  move(0.24, { right: -1 })
  assert.ok(position.x < origin && !body.grounded)
})

test('tucking lifts the feet onto a real crate, with no change to the airborne eye or horizontal speed', () => {
  for (const fps of [20, 30, 60, 144, 240]) {
    for (const ducking of [true, false]) {
      const { body, position, move } = setup(8.25, 9.51)
      body.vz = 5.4
      requestJump(body)
      const hold = (seconds, input) => {
        let step
        while (seconds > 1e-10) {
          const dt = Math.min(1 / fps, seconds)
          step = move(dt, input)
          seconds -= dt
        }
        return step
      }
      hold(0.145, { forward: -1 })
      const input = { ducking, maxSpeed: 5.4 * (ducking ? 0.34 : 1), airSpeed: 5.4 }
      const apex = hold(0.195, { ...input, forward: -1 })
      close(apex.eyeHeight, 1.66 + 1.156)
      close(body.height, 1.156 + (ducking ? 0.58 : 0))
      if (ducking) close(apex.speed, 5.4)
      const grounded = hold(0.45, input)
      assert.ok(body.grounded)
      close(body.height, ducking ? 1.56 : 0)
      close(grounded.eyeHeight, ducking ? 1.56 + 1.08 : 1.66)
      if (ducking) {
        assert.ok(Math.abs(position.z - 12.27) < 0.5)
        close(move(0.2).eyeHeight, 1.56 + 1.66)
      }
    }
  }
})

test('extending on a ledge cannot clip into the crate or pump the player upwards', () => {
  const { body, move } = setup(8.25, 9.51)
  body.vz = 5.4
  requestJump(body)
  move(0.12, { forward: -1 })
  move(0.22, { forward: -1, ducking: true })
  close(body.floor, 1.56)
  for (let frame = 0; frame < 50; frame++) {
    const result = move(1 / 120)
    assert.ok(body.height >= 1.56 && body.height <= 1.736 + 1e-9)
    assert.ok(result.eyeHeight <= 1.56 + 1.66)
  }
  close(body.height, 1.56)
  assert.ok(body.grounded)
  const free = setup()
  requestJump(free.body)
  for (let i = 1; i <= 76; i++) {
    const t = i / 120
    const step = free.move(1 / 120, { ducking: i > 1 && i % 10 < 5 })
    close(step.eyeHeight, 1.66 + 6.8 * t - 10 * t * t)
    assert.ok(free.body.height <= 1.736 + 1e-9)
  }
})

test('both skill orders can clear the spawn desk without exceeding the horizontal budget', () => {
  for (const fps of [20, 30, 60, 144, 240]) {
    for (const delay of [-0.08, -0.015, 0, 0.013, 0.04, 0.1]) {
      const { body, skill, position, move } = setup(0, 10.34)
      let resumed = 0
      function advance(duration) {
        while (duration > 1e-10) {
          const dt = Math.min(duration, 1 / fps)
          if (move(dt).dashResumed) resumed++
          if (position.z < 9.37 && position.z > 7.19) assert.ok(body.height >= 1.14)
          duration -= dt
        }
      }
      prime(skill)
      trigger(skill, delay < 0 ? 1 : 2)
      advance(Math.abs(delay))
      trigger(skill, delay < 0 ? 2 : 1)
      advance(castTimes.lift)
      close(position.z, 10.34 - dashDistance)
      assert.ok(body.height > 4.8)
      assert.equal(resumed, delay > 0.02 ? 1 : 0)
      assert.equal(skill.dash, 0)
    }
  }
})

test('late lift and full-height obstructions never bank dash distance', () => {
  for (const [z, delay, end] of [
    [10.34, 0.101, 9.37],
    [-9, 0, -10.36],
  ]) {
    const { body, skill, position, move } = setup(3, z)
    prime(skill)
    trigger(skill, 2)
    move(delay)
    trigger(skill, 1)
    move(castTimes.lift)
    close(position.z, end)
    close(body.height, 5)
    assert.equal(skill.dash, 0)
    assert.equal(body.blockedDash, null)
  }
})

test('diagonal dash retains its heading while waiting for lift above the desk', () => {
  for (const side of [-1, 1]) {
    for (const delay of [0, 0.075]) {
      const { position, move, skill } = setup(0, 10.34)
      prime(skill)
      trigger(skill, 2, side, -1)
      move(delay)
      trigger(skill, 1)
      for (let i = 0; i < 70; i++) {
        move(1 / 120)
        close(side * position.x, 10.34 - position.z)
      }
      close(side * position.x, dashDistance / Math.SQRT2)
    }
  }
})

test('chained lifts clear the broken bay, land on the roof and fall through the opening again', () => {
  const { body, skill, move, position } = setup(4.5, 3)
  for (let i = 1; i <= 3; i++) {
    assert.equal(trigger(skill, 1), 'lift')
    move(castTimes.lift, i === 3 ? run : {})
    close(body.height, 5 * i)
  }
  move(1.15, { ...run, glide: true })
  move(0.7)
  assert.ok(body.grounded && position.x > 11)
  close(body.height, 11.935)
  move(1.42, { right: -1 })
  move(1.8)
  assert.ok(body.grounded && position.x > 1 && position.x < 7)
  close(body.height, 0)
})

test('intact ceilings stop ascent but do not push a player down from a higher floor', () => {
  for (const [x, z, ceiling] of [
    [-5, 2, 11.745],
    [0, 2, 7.58],
    [0, 16, 7.25],
    [18, 1, 8.26],
  ]) {
    const { body, skill, move } = setup(x, z)
    if (x === 18) body.floor = body.height = stairs.height
    for (let n = 0; n < 3; n++) {
      trigger(skill, 1)
      const result = move(castTimes.lift)
      assert.ok(result.eyeHeight < ceiling && body.height >= body.floor)
    }
    move(2)
    close(body.height, x === 18 ? stairs.height : 0)
  }
})

test('Q clears the low stair rail and can reach the quay cornice from a bridge', () => {
  const stairsRun = setup(11.5, -8.3)
  trigger(stairsRun.skill, 1)
  stairsRun.move(castTimes.lift, run)
  stairsRun.move(0.21, run)
  assert.ok(stairsRun.position.x > stairs.left)
  const dock = setup(1, 27.54)
  trigger(dock.skill, 1)
  dock.move(castTimes.lift, forward)
  dock.move(0.53, { ...forward, glide: true })
  assert.ok(dock.position.z < 25 && dock.body.height > 3.8)
})

test('crossing the water in flight reaches both sloped roofs and stays grounded on their incline', () => {
  for (const [x, z, direction] of [
    [-7.15, 27.49, -1],
    [5.2, 19.54, 1],
  ]) {
    const { skill, body, move, position } = setup(x, z)
    for (let n = 0; n < 2; n++) {
      trigger(skill, 1)
      move(castTimes.lift)
    }
    move(direction < 0 ? 0.65 : 0.91, { right: direction, glide: true })
    move(0.7)
    assert.ok(body.grounded, JSON.stringify({ position, body }))
    assert.ok(body.height > 4.9 && body.height < 8.9, JSON.stringify({ position, body }))
    const start = body.height
    move(0.23, { forward: direction })
    move(0.12)
    assert.ok(body.grounded && body.height > start + 0.1)
  }
})

test('walking or drifting off the last platform is a void death, not a landing or dock teleport', () => {
  for (const glide of [false, true]) {
    const { body, position, move } = setup(10, 41)
    if (glide) requestJump(body)
    const result = move(4.5, { forward: -1, glide })
    assert.ok(result.voided)
    assert.ok(!result.landed && !body.grounded && body.height < -4 && position.z > 42)
    const player = vitals()
    buyArmor(player, 'heavy')
    assert.ok(resolveFall(player, result))
    assert.equal(player.hp, 0)
    assert.equal(player.cause, 'void')
  }
})

test('a single lift is safe, stacked lifts can injure or kill, independent of frame rate', () => {
  for (const hz of [30, 60, 144, 240]) {
    for (const [casts, hp] of [[1, 100], [2, 66], [4, 0]]) {
      const { body, skill, move } = setup(4.5, 3)
      const player = vitals()
      for (let i = 0; i < casts; i++) {
        trigger(skill, 1)
        move(castTimes.lift)
      }
      close(body.height, casts * 5)
      for (let i = 0; i < 2 * hz; i++) resolveFall(player, move(1 / hz))
      assert.ok(body.grounded)
      assert.equal(player.hp, hp)
    }
  }
})

test('drifting just before touchdown cancels a lethal fall, releasing high up starts a new fall', () => {
  for (const [release, hp] of [[0, 100], [0.3, 100], [10, 65]]) {
    const { body, move } = setup(4.5, 3)
    Object.assign(body, { height: 20, grounded: false })
    const player = vitals()
    move(0.96)
    assert.ok(body.dy < -19)
    const landing = move((body.height - release) / 1.65 + 1e-8, { glide: true })
    if (release === 0) {
      assert.ok(landing.landed && !landing.drifting)
      assert.equal(landing.fallHeight, 0)
    }
    resolveFall(player, landing)
    resolveFall(player, move(1.6))
    assert.ok(body.grounded)
    assert.equal(player.hp, hp)
  }
})
