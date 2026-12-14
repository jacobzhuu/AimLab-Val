import test from 'node:test'
import assert from 'node:assert/strict'
import {
  advance,
  beginReload,
  capacity,
  formatTime,
  lifetimes,
  percent,
  refill,
  second,
  session,
  shoot,
} from '../src/gameplay/training.js'

test('free and moving practice have no round or time limit', () => {
  for (const mode of ['free', 'move']) {
    const s = session(mode)
    for (let i = 0; i < 35; i++) {
      assert.ok(shoot(s, { hp: 100 }, 'head', true).down)
      assert.equal(advance(s, 3), undefined)
    }
    assert.equal(s.finished, false)
    assert.equal(s.kills, 35)
    assert.equal(s.ammo, capacity)
  }
})

test('zone damage, missed shots and scoring streaks stay consistent', () => {
  const s = session('free')
  const target = { hp: 100 }
  assert.equal(shoot(s, target, 'leg').down, false)
  assert.equal(shoot(s, target, 'head'), null) // still cooling down
  advance(s, 0.2)
  assert.equal(shoot(s, target, 'body').down, false)
  advance(s, 0.2)
  assert.equal(shoot(s, target, 'body').down, true)
  advance(s, 0.2)
  assert.ok(shoot(s, { hp: 100 }, 'head').down)
  advance(s, 0.2)
  assert.equal(shoot(s, null).hit, false)
  assert.deepEqual([s.shots, s.hits, s.kills, s.heads], [5, 4, 2, 1])
  assert.deepEqual([s.combo, s.bestCombo], [0, 2])
  assert.equal(percent(s.hits, s.shots), 80)
  assert.equal(percent(0, 0), 0)
})

test('empty magazine and reload block input until reload completes', () => {
  const s = session('move')
  assert.equal(beginReload(s, false), false)
  for (let i = 0; i < capacity; i++) {
    shoot(s, null)
    advance(s, 0.2)
  }
  assert.equal(s.ammo, 0)
  assert.equal(shoot(s, null), null)
  assert.equal(beginReload(s, true), false)
  assert.equal(beginReload(s, false), true)
  advance(s, refill * 0.75)
  assert.equal(beginReload(s, false), false)
  assert.equal(shoot(s, null), null)
  advance(s, refill * 0.3)
  assert.equal(s.ammo, capacity)
  assert.ok(shoot(s, null))
  assert.equal(s.shots, capacity + 1)
})

test('timed mode spawns after a kill and ends exactly once at 60 seconds', () => {
  const s = session('time')
  shoot(s, { hp: 100 }, 'head')
  assert.equal(advance(s, 0.3), 'spawn')
  advance(s, 59.6)
  assert.equal(s.finished, false)
  shoot(s, { hp: 100 }, 'head')
  assert.equal(advance(s, 0.4), 'end') // completion wins over a pending spawn
  assert.equal(s.elapsed, 60)
  assert.equal(formatTime(s.elapsed), '01:00')
  assert.equal(advance(s, 2), undefined)
  assert.equal(shoot(s, { hp: 100 }, 'head'), null)
  assert.equal(s.kills, 2)
})

test('single-target drill counts down from 45 and ends before a pending respawn', () => {
  const s = session('drill')
  assert.equal(second(s), 45)
  assert.ok(shoot(s, { hp: 100 }, 'head').down)
  assert.equal(advance(s, s.delay), 'spawn')
  assert.equal(second(s), 45)
  assert.equal(advance(s, 44.625), undefined)
  assert.equal(second(s), 1)
  assert.ok(shoot(s, { hp: 100 }, 'head').down)
  assert.equal(advance(s, 0.5), 'end')
  assert.deepEqual([s.elapsed, second(s), s.kills, s.round], [45, 0, 2, 2])
  assert.equal(advance(s, 0.5), undefined)
  assert.equal(shoot(s, { hp: 100 }, 'head'), null)
})

for (const [mode, goal] of [
  ['fifty', 50],
  ['century', 100],
]) {
  test(`${goal}-target challenge stops the clock on the final hit without another respawn`, () => {
    const s = session(mode)
    assert.equal(shoot(s, null, null, true).hit, false)
    assert.equal(advance(s, 1), undefined)
    for (let n = 1; n < goal; n++) {
      assert.ok(shoot(s, { hp: 100 }, 'head', true).down)
      assert.equal(advance(s, 0.5), 'spawn')
    }
    const time = s.elapsed
    assert.ok(shoot(s, { hp: 100 }, 'head', true).down)
    assert.equal(advance(s, 0.5), 'end')
    assert.deepEqual([s.finished, s.kills, s.round, s.elapsed], [true, goal, goal, time])
    assert.equal(advance(s, 1), undefined)
    assert.equal(shoot(s, { hp: 100 }, 'head', true), null)
  })
}

test('armor changes body and leg damage while preserving head and score rules', () => {
  for (const armor of [0, 1]) {
    const s = session('free')
    s.armor = armor
    const counts = { body: 3 + armor, leg: 3 + 2 * armor, head: 1 }
    for (const [zone, hits] of Object.entries(counts)) {
      const target = { hp: 100 }
      for (let n = 1; n <= hits; n++) {
        assert.equal(shoot(s, target, zone).down, n === hits)
        advance(s, 0.2)
      }
    }
    assert.deepEqual([s.kills, s.heads, s.hits], [3, 1, 7 + armor * 3])
  }
})

test('each difficulty expires a target on its own timer, then resets target age', () => {
  assert.ok(lifetimes[0] > lifetimes[1] && lifetimes[1] > lifetimes[2])
  for (const [level, lifetime] of lifetimes.entries()) {
    const s = session('reflex', level)
    assert.equal(advance(s, lifetime - 0.05), undefined)
    assert.equal(advance(s, 0.1), 'expired')
    assert.equal(advance(s, 0.1), undefined)
    assert.equal(advance(s, s.delay), 'spawn')
    assert.deepEqual([s.round, s.age, s.kills], [2, 0, 0])
  }
})

test('reflex mode counts both kills and expirations toward the 30-target limit', () => {
  const s = session('reflex')
  for (let i = 1; i <= 30; i++) {
    assert.equal(s.round, i)
    if (i % 2) assert.ok(shoot(s, { hp: 100 }, 'head').down)
    else assert.equal(advance(s, lifetimes[s.level]), 'expired')
    assert.equal(advance(s, s.delay), i === 30 ? 'end' : 'spawn')
  }
  assert.equal(s.finished, true)
  assert.deepEqual([s.kills, s.heads, s.bestCombo, s.combo], [15, 15, 1, 0])
})
