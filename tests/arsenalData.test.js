import test from 'node:test'
import assert from 'node:assert/strict'
import { byId, weapons } from '../src/gameplay/arsenal.js'

test('each shop item belongs to one slot and has a stable identifier', () => {
  const groups = {}
  assert.equal(weapons.length, 20)
  assert.equal(Object.keys(byId).length, 20)
  assert.equal(new Set(weapons.map((w) => w.name)).size, 20)
  for (const w of weapons) {
    assert.equal(byId[w.id], w)
    assert.equal(w.slot, w.category === 'sidearm' ? 2 : 1)
    groups[w.category] = (groups[w.category] ?? 0) + 1
  }
  assert.deepEqual(groups, { sidearm: 6, smg: 2, shotgun: 2, rifle: 5, sniper: 3, heavy: 2 })
})

test('all game values are finite with increasing damage thresholds and legal zoom defaults', () => {
  for (const w of weapons) {
    assert.ok(['low', 'medium', 'high'].includes(w.penetration), w.id)
    assert.equal(typeof w.auto, 'boolean')
    for (const key of ['capacity', 'reserve', 'pellets']) {
      assert.ok(Number.isInteger(w[key]) && w[key] > 0, w.id + ' ' + key)
    }
    for (const key of ['refill', 'equip', 'rate', 'adsRate', 'speed', 'zoom', 'adsSpeedScale',
      'crouchScale', 'adsCrouchScale']) {
      assert.ok(Number.isFinite(w[key]) && w[key] > 0, w.id + ' ' + key)
    }
    assert.equal(w.moveSpread.length, 4)
    for (const value of [w.price, w.spread, w.maxSpread, w.adsSpread, w.adsMaxSpread, ...w.moveSpread]) {
      assert.ok(Number.isFinite(value) && value >= 0, w.id)
    }
    if (w.zoom === 1) {
      assert.equal(w.adsRate, w.rate)
      assert.equal(w.adsSpread, w.spread)
      assert.equal(w.adsSpeedScale, 1)
    }
    assert.equal(w.damage[0][0], 0)
    let previous = -1
    for (const row of w.damage) {
      const [start, head, body, leg] = row
      assert.equal(row.length, 4)
      assert.ok(row.every(Number.isInteger))
      assert.ok(start > previous && head >= body && body >= leg && leg > 0, w.id)
      previous = start
    }
  }
})

test('burst cadence distinguishes elapsed time inside and between groups', () => {
  const burst = weapons.filter((w) => w.burst)
  assert.deepEqual(burst.map((w) => [w.id, w.burst]), [['stinger', 4], ['bulldog', 3]])
  for (const w of burst) {
    assert.ok(w.burstRate > w.adsRate && w.zoom > 1)
    const groupPeriod = w.burst / w.adsRate
    assert.ok(groupPeriod > 0.47 && groupPeriod < 0.48)
  }
})

test('game patch changes take precedence over stale summary values', () => {
  assert.equal(byId.frenzy.spread, 0.65)
  assert.equal(byId.stinger.adsSpread, 0.35)
  assert.equal(byId.classic.reserve, 36)
  assert.equal(byId.ghost.capacity, 13)
  assert.equal(byId.frenzy.capacity, 15)
  assert.equal(byId.shorty.rate, 3)
  assert.equal(byId.bucky.spread, 3)
  assert.deepEqual(byId.bucky.damage[0], [0, 34, 17, 14])
  assert.equal(byId.judge.spread, 2.5)
  assert.equal(byId.bandit.capacity, 8)
  assert.equal(byId.bandit.recovery, 0.4)
  assert.equal(byId.outlaw.adsMaxSpread, 2.25)
  assert.equal(byId.warden.rate, 7)
  assert.equal(byId.warden.penetration, 'high')
  assert.equal(byId.warden.adsRate, byId.warden.rate)
})
