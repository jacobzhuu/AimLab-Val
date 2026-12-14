import test from 'node:test'
import assert from 'node:assert/strict'
import { primeReaction, reactionGap } from '../src/gameplay/reaction.js'
import { advance, lifetimes, session, shoot } from '../src/gameplay/training.js'

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} vs ${b}`)
function start(level = 2) {
  const s = session('reflex', level)
  primeReaction(s)
  return s
}

test('a fresh reaction test gives time to aim and starts with all 30 targets remaining', () => {
  const s = start()
  assert.equal(advance(s, 1.49), undefined)
  assert.equal(s.round, 0)
  near(s.delay, 0.01)
  assert.equal(advance(s, 0.017), 'spawn')
  assert.equal(s.round, 1)
  near(s.age, 0.007)
})

test('replaying the recording’s 30 hit times reproduces target appearances to within one frame', () => {
  // 30 Hz, zero-based. The start tile activates at frame 21.
  const arrivals = [
    66, 96, 120, 143, 166, 192, 216, 241, 268, 296, 325, 355, 381, 410, 436, 461, 487, 513, 536, 562, 589,
    619, 642, 669, 693, 723, 746, 771, 798, 823,
  ]
  const hits = [
    79, 104, 127, 150, 176, 200, 225, 252, 280, 309, 338, 365, 394, 420, 445, 471, 497, 520, 546, 573, 603,
    626, 653, 677, 706, 730, 754, 782, 807, 831,
  ]
  const s = start()
  for (const [i, frame] of hits.entries()) {
    assert.equal(advance(s, (frame - 21) / 30 - s.elapsed), 'spawn')
    assert.equal(s.round, i + 1)
    assert.ok(Math.abs(frame - s.age * 30 - arrivals[i]) < 1)
    assert.ok(shoot(s, { hp: 100 }, 'head', true).down)
    assert.equal(s.delay, reactionGap)
  }
  assert.equal(advance(s, reactionGap), 'end')
  assert.deepEqual([s.round, s.kills, s.combo], [30, 30, 30])
})

test('the empty interval after an early hit cannot count as a timeout', () => {
  const s = start()
  advance(s, 1.5 + 0.1)
  shoot(s, { hp: 100 }, 'head', true)
  assert.equal(advance(s, reactionGap - 0.001), undefined)
  assert.equal(s.combo, 1)
  assert.equal(advance(s, 0.004), 'spawn')
  near(s.age, 0.003)
  assert.equal(advance(s, lifetimes[s.level] - 0.003), 'expired')
  assert.equal(s.combo, 0)
  assert.equal(s.round, 2)
})

test('timeouts consume complete and fractional intervals without frame-rate drift or a 31st target', () => {
  for (const [level, duration] of lifetimes.entries()) {
    const interval = duration + reactionGap
    for (const rate of [30, 60, 144, 240]) {
      const s = start(level)
      const counts = { spawn: 0, expired: 0, end: 0 }
      for (let f = 0; f < rate * 100 && !s.finished; f++) {
        const event = advance(s, 1 / rate)
        if (event) counts[event]++
      }
      assert.deepEqual(counts, { spawn: 30, expired: 30, end: 1 })
      near(s.elapsed, 1.5 + 30 * interval)
      assert.equal(advance(s, 1), undefined)
    }
    const stalled = start(level)
    assert.equal(advance(stalled, 1.5 + 4 * interval + 0.04), 'spawn')
    assert.equal(stalled.round, 5)
    near(stalled.age, 0.04)
    assert.equal(advance(stalled, 100), 'end')
    near(stalled.elapsed, 1.5 + 30 * interval)
  }
})
