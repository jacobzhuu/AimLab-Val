import assert from 'node:assert/strict'
import test from 'node:test'
import { byId } from '../src/gameplay/arsenal.js'
import { advanceSight, afterShotSight, aimTime, sightDelay, zoomProgress } from '../src/gameplay/sights.js'
import { advance, beginReload, session, spendRound } from '../src/gameplay/training.js'

const rates = [30, 60, 144, 240]
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' vs ' + b)

test('raising the model and changing the field of view have independent timing', () => {
  for (const w of [byId.marshal, byId.outlaw, byId.operator, byId.ares, byId.odin]) {
    near(zoomProgress(0, w), 0)
    near(zoomProgress(1, w), 1)
    const m = {}
    advanceSight({ adsProgress: 0 }, m, w, true, 0, aimTime(w) / 2)
    near(m.ads, 0.5)
    if (w.id === 'odin') assert.ok(m.optical > 0 && m.optical < m.ads)
    else near(m.optical, 0)
  }
})

function scopedShot(w, ammo, unlimited = false) {
  const s = session('free', 1, [w.id])
  const h = { adsProgress: 1 }
  const m = { shotAge: 0, ads: 1, optical: 1 }
  s.ammo = ammo
  assert.ok(spendRound(s, unlimited, 1))
  afterShotSight(h, m, w, s)
  const staysOpen = w.id === 'outlaw' && s.ammo > 0
  for (const x of [h.adsProgress, m.ads, m.optical]) near(x, staysOpen ? 1 : 0)
  // Match simulate(): sample clocks, advance inventory, then apply the
  // held aim input, including a reload that started inside this step.
  function step(dt) {
    const delay = sightDelay(w, s, m, 0, 0)
    advance(s, dt)
    if (!s.ammo && !s.reload && !s.cooldown) assert.ok(beginReload(s, unlimited))
    m.shotAge += dt
    advanceSight(h, m, w, true, Math.max(delay, s.reload ? dt : 0), dt)
  }
  return { s, h, m, step }
}

for (const w of [byId.marshal, byId.operator, byId.outlaw]) {
  test(w.id + ' stays unscoped from the final shot through automatic reload, then resumes held aim', () => {
    for (const hz of rates) {
      const { s, h, m, step } = scopedShot(w, 1)
      const dt = 1 / hz
      while (s.cooldown > 0 || s.reload > 0) {
        const previous = m.optical
        const remaining = s.reload
        step(dt)
        if (s.reload || s.cooldown) {
          assert.ok(m.optical <= previous, 'unexpected zoom at ' + m.shotAge + ' s, ' + hz + ' Hz')
          if (s.reload) near(h.adsProgress, 0)
        } else {
          near(h.adsProgress, Math.max(0, dt - remaining) / aimTime(w))
        }
      }
      assert.equal(s.ammo, w.capacity)
      for (let i = 0; i < Math.ceil(hz * aimTime(w)); i++) step(dt)
      near(m.optical, 1)
    }
  })

  test(w.id + ' retains its normal cycle with ammunition left or unlimited mode enabled', () => {
    for (const hz of rates) {
      for (const unlimited of [false, true]) {
        const { s, m, step } = scopedShot(w, unlimited ? 1 : 2, unlimited)
        let lowest = 1
        while (s.cooldown > 0) {
          step(Math.min(s.cooldown, 1 / hz))
          lowest = Math.min(lowest, m.optical)
        }
        near(m.shotAge, 1 / w.adsRate)
        near(lowest, w.id === 'outlaw' ? 1 : 0)
        near(m.optical, 1)
        assert.equal(s.reload, 0)
        assert.equal(s.ammo, 1)
      }
    }
  })
}
