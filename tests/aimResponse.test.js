import assert from 'node:assert/strict'
import test from 'node:test'
import { byId, weapons } from '../src/gameplay/arsenal.js'
import { verticalFov, turnScale } from '../src/gameplay/controller.js'
import {
  handling, dispersion, impulse, horizontalKick, offsets, sampleRadius, settleAfterLanding, playInterval,
} from '../src/gameplay/handling.js'
import { advanceSight, sightDelay } from '../src/gameplay/sights.js'
import { advance, session, spendRound, switchSlot, defaults, restoreSettings } from '../src/gameplay/training.js'
import { sightState } from '../src/ui/reticle.js'

const rad = Math.PI / 180
const near = (a, b, epsilon = 1e-8) => assert.ok(Math.abs(a - b) < epsilon, a + ' vs ' + b)
const spread = (w, h, ads = 0, crouch = 0) =>
  dispersion(h, { ads, crouch }, true, w.speed ?? byId.classic.speed, true, w).radius / rad

// Use actual shot deadlines. Sampling multiple impulses at t=0 would hide
// recovery bugs in slow single-shot and grouped-fire profiles.
function run(w, count, ads = 0, random = () => 0.7, crouch = 0, run = 0) {
  const h = handling()
  h.velocity = w.speed * run || 0
  const samples = []
  for (let index = 0; index < count; index++) {
    const angle = spread(w, h, ads, crouch)
    impulse(h, w.slot, ads, crouch, random, w)
    h.time = 1 / (ads ? w.adsRate : w.rate)
    if (ads && w.burst) h.time = (index + 1) % w.burst
      ? 1 / w.burstRate : w.burst / w.adsRate - (w.burst - 1) / w.burstRate
    samples.push({ angle, rise: h.rise, side: horizontalKick(h), direction: h.direction })
  }
  return { h, samples }
}

test('public progression samples are met at the legal cadence', () => {
  for (const [id, shot, value] of [
    ['frenzy', 5, 1.7], ['stinger', 6, 1.5], ['spectre', 8, 1.3],
    ['sheriff', 6, 2.75], ['judge', 5, 4], ['bandit', 7, 1.97],
    ['guardian', 7, 1.58], ['ares', 14, 0.7],
  ]) {
    const { samples } = run(byId[id], shot)
    near(samples.at(-1).angle, value)
    assert.notEqual(samples.at(-2).angle, samples.at(-1).angle)
  }
  const warden = run(byId.warden, 3).samples
  for (const [index, angle] of [0.15, 0.2, 0.5].entries()) near(warden[index].angle, angle)
  near(run(byId.warden, 12, 1).samples.at(-1).angle, 1.02)
  near(run(byId.guardian, 12, 1).samples.at(-1).angle, 1.48)
  near(run(byId.bandit, 8).h.rise, 3)
  const frenzy = run(byId.frenzy, 6).samples
  near(frenzy[4].rise, frenzy[5].rise)
  assert.ok(frenzy[3].rise < frenzy[4].rise)
})

const pixels1080 = (h) => Math.tan(offsets(h, 0, true).pitch) * 540 / Math.tan(verticalFov(16 / 9) * rad / 2)

test('the two views that leave the lens return at different speeds after the flash', () => {
  for (const [id, ads, peak, duration] of [
    ['marshal', 0, 39, 0.64], ['marshal', 1, 39, 0.81],
    ['operator', 0, 50, 1.64], ['operator', 1, 50, 1.64],
  ]) {
    const { h } = run(byId[id], 1, ads)
    for (const fraction of [0, 0.5, 1]) {
      h.time = fraction * duration
      near(pixels1080(h), peak * (1 - fraction), 1)
      near(offsets(h, 0, false).pitch, 0)
    }
  }
})

test('Outlaw holds the first scoped trace and carries its residual into a quick repeat', () => {
  const w = byId.outlaw
  const { h } = run(w, 1, 1)
  const pixels = () => Math.tan(offsets(h, 1, true).pitch) * 540 / Math.tan(verticalFov(16 / 9, 1, 0, w.zoom) * rad / 2)
  h.time = 0
  const first = pixels()
  near(first, 262, 3)
  h.time = 1 / 3
  near(pixels(), 137, 4)
  h.time = 1 / w.adsRate
  assert.ok(pixels() > 0)
  impulse(h, w.slot, 1, 0, Math.random, w)
  assert.ok(pixels() > first)
  h.time = 0.5
  near(pixels(), 0)
  impulse(h, w.slot, 0, 0, Math.random, w)
  near(pixels1080(h), 40, 1)
})

test('heavy camera pulses subside quickly while a sustained sequence returns more slowly', () => {
  for (const [id, peaks, short, duration] of [
    ['ares', [9.3, 10.2, 12.8, 17, 21.8, 25.6, 34.1, 39.2], 3.3, 0.717],
    ['odin', [9, 12, 16.4, 21.7, 26.9, 31, 35.9], 3.2, 0.7],
  ]) {
    for (const [i, peak] of peaks.entries()) {
      const { h } = run(byId[id], i + 1)
      h.time = 0
      near(pixels1080(h), peak, 2)
      if (!i) {
        h.time = 1 / 15
        near(pixels1080(h), short, 0.35)
      }
      h.time = 0.34
      if (!i) near(pixels1080(h), 0)
      if (i >= 6) assert.ok(pixels1080(h) > 9)
      h.time = duration
      near(pixels1080(h), 0)
    }
    const { h } = run(byId[id], peaks.length, 1)
    h.time = 0
    const { dx, dy } = offsets(h, 1, true)
    near(dx, 0)
    near(dy, 0)
  }
})

test('scoped heavy sequences follow distinct recorded peaks at the centre of the 1080p view', () => {
  for (const [id, peaks] of [
    ['ares', [13.1, 20.1, 27.6, 33.6, 35.8, 40.6, 45.7, 49.3]],
    ['odin', [13.6, 15.7, 19.2, 23.3, 26.5, 31.8, 35.1, 38.1]],
  ]) {
    const w = byId[id]
    const projection = 540 / Math.tan(verticalFov(16 / 9, 1, 0, w.zoom) * rad / 2)
    for (const [i, peak] of peaks.entries()) {
      const { h } = run(w, i + 1, 1)
      h.time = 0
      near(Math.tan(offsets(h, 1, true).pitch) * projection, peak, 1.3)
    }
  }
})

test('the six sidearm views follow separate single-shot traces against a fixed background', () => {
  for (const [id, peak, frames] of [
    ['sheriff', 51, 11], ['bandit', 21.3, 9], ['classic', 9.3, 7],
    ['ghost', 15, 7], ['shorty', 46.7, 9], ['frenzy', 5.3, 6],
  ]) {
    const { h } = run(byId[id], 1)
    h.time = 0
    near(pixels1080(h), peak, 1.2)
    let last = pixels1080(h)
    for (let i = 1; i <= frames; i++) {
      h.time = i / 30
      const now = pixels1080(h)
      assert.ok(last > now && now >= 0, id)
      last = now
    }
    near(last, 0)
  }
})

test('a valid second tap still carries camera motion and spread independently of refresh rate', () => {
  for (const [id, gap, second, centered, reset] of [
    ['sheriff', 0.25, 0.75, 11 / 30, 0.48], ['bandit', 1 / 5.1, 0.5462, 0.3, 0.4],
  ]) {
    const w = byId[id]
    for (const fps of [30, 60, 144, 240]) {
      const s = session('free', 1, ['vandal', id])
      switchSlot(s, 2)
      advance(s, s.cooldown)
      const h = handling()
      const wait = (seconds) => {
        while (seconds > 1e-9) {
          const dt = Math.min(1 / fps, seconds)
          h.time += dt
          advance(s, dt)
          seconds -= dt
        }
      }
      const click = () => {
        assert.ok(spendRound(s))
        impulse(h, 2, 0, 0, () => 0.6, w)
        return offsets(h, 0, true).pitch
      }
      const peak = click()
      wait(gap - 0.001)
      assert.equal(spendRound(s), null)
      wait(0.001)
      const residual = offsets(h, 0, true).pitch
      assert.ok(residual > 0)
      near(spread(w, h), second)
      near(click(), peak + residual)
      wait(id === 'sheriff' ? 0.535 : reset)
      near(click(), peak)
      wait(centered)
      near(pixels1080(h), 0)
      assert.ok(spread(w, h) > w.spread && spread(w, h) < second)
      wait(reset - centered)
      near(spread(w, h), w.spread)
    }
  }
})

test('protected counts, direction probability and turn duration are independent', () => {
  for (const [id, protect, turn] of [['phantom', 8, 0.6], ['vandal', 6, 0.6], ['spectre', 5, 0.28]]) {
    const w = byId[id]
    const { h, samples } = run(w, protect + 1, 0, () => 0)
    assert.ok(samples.slice(0, protect).every((s) => s.direction === -1))
    assert.equal(h.direction, 1)
    assert.ok(samples.at(-1).side < 0)
    near(h.turnDuration, turn)
    assert.equal(run(w, 40, 0, () => 0.66).h.direction, 1)
  }
  assert.equal(run(byId.vandal, 7, 0, () => 0.099).h.direction, 1)
  assert.equal(run(byId.vandal, 7, 0, () => 0.101).h.direction, -1)
})

test('movement multipliers, sniper stability, and the landing penalty use the actual state', () => {
  for (const id of ['phantom', 'vandal', 'spectre', 'frenzy']) {
    const w = byId[id]
    const rest = run(w, 4).h
    const moving = run(w, 4, 0, undefined, 0, 1).h
    near(moving.rise / rest.rise, id === 'frenzy' ? 1.5 : 1.8)
  }
  for (const w of [byId.odin, byId.ares]) {
    const rest = run(w, 7).h
    const lower = run(w, 7, 0, undefined, 1).h
    near(lower.rise / rest.rise, 0.6)
    near(lower.side / rest.side, 0.6)
  }
  const h = handling()
  for (const w of [byId.marshal, byId.outlaw, byId.operator]) {
    h.velocity = 0.2 * w.speed
    assert.equal(spread(w, h, 1) > 0, w.id === 'operator')
  }
  near(settleAfterLanding, 0.225)
  h.velocity = 0
  h.landing = settleAfterLanding
  near(spread(byId.operator, h, 1), 7)
  near(sampleRadius(0.25, 1), 0.5)
  assert.ok(sampleRadius(0.25, 0) < 0.5)
})

test('alternate timing, scoped follow-up and group handling have distinct recovery', () => {
  const { samples } = run(byId.classic.alternate, 4)
  for (const [i, angle] of [1.9, 2.5, 5.78, 5.78].entries()) near(samples[i].angle, angle)
  near(byId.classic.alternate.queue, 0.225)
  near(byId.bucky.splitSpread, 2)
  const { h } = run(byId.outlaw, 1, 1)
  near(spread(byId.outlaw, h, 1), 2.14, 0.01)
  h.time = 0
  near(spread(byId.outlaw, h, 1), 2.25)
  near(h.rise, 4)
  h.time = h.duration
  near(spread(byId.outlaw, h, 1), 0)
  for (const w of [byId.stinger, byId.bulldog]) {
    const a = run(w, 2 * w.burst, 1).samples
    assert.ok(a[w.burst].angle > a[0].angle)
    assert.ok(a[w.burst].rise > a[0].rise)
  }
})

test('every profile returns to baseline and each scoped centre tracks the view exactly once', () => {
  for (const w of weapons) {
    for (const ads of w.zoom > 1 ? [0, 1] : [0]) {
      const { h } = run(w, w.capacity, ads)
      const kick = offsets(h, ads, true)
      assert.ok(Object.values(kick).every(Number.isFinite))
      assert.ok(h.duration > h.hold && h.decay > 0, w.id)
      if (ads) {
        near(kick.dx, 0)
        near(kick.dy, 0)
      }
      h.time = h.duration
      near(spread(w, h, ads), ads ? w.adsSpread : w.spread)
      assert.deepEqual(offsets(h, ads, true), { pitch: 0, yaw: 0, dx: 0, dy: 0 })
    }
  }
})

test('reference field of view matches the Vandal clip and both Operator magnifications', () => {
  const half = (zoom) => Math.tan(verticalFov(16 / 9, 1, 0, zoom) * rad / 2)
  near(half(1) / half(1.25), 1.436, 0.001)
  for (const [zoom, expected] of [[1.25, 82.4], [2, 51.5], [2.5, 41.2], [5, 20.6]]) {
    near(2 * Math.atan(half(zoom) * 16 / 9) / rad, expected)
  }
  const settings = restoreSettings({ adsScale: 0.9 })
  near(settings.scopeScale, 0.9)
  settings.scopeScale = 0.6
  const base = turnScale(settings, 0, false)
  near(turnScale(settings, 1, false, 2, false) / base, 0.9 / 2)
  near(turnScale(settings, 1, false, 2.5, true) / base, 0.6 / 2.5)
})

test('sniper cycle and partial draw or reload steps agree across frame rates', () => {
  const advanceFor = (w, fps, time, wait = 0) => {
    const h = handling()
    const motion = { shotAge: wait ? Infinity : 0 }
    const s = { reload: wait, cooldown: wait ? 0 : 1 / w.adsRate, ammo: w.capacity - 1 }
    h.adsProgress = wait ? 0 : 1
    while (time > 1e-9) {
      const dt = Math.min(1 / fps, time)
      advanceSight(h, motion, w, true, sightDelay(w, s, motion, 0, 0), dt)
      s.reload = Math.max(0, s.reload - dt)
      s.cooldown = Math.max(0, s.cooldown - dt)
      motion.shotAge += dt
      time -= dt
    }
    return h.adsProgress
  }
  for (const fps of [30, 60, 144, 240]) {
    near(advanceFor(byId.outlaw, fps, 0.25), 1)
    near(advanceFor(byId.vandal, fps, 0.153, 0.073), 0.5)
    for (const w of [byId.marshal, byId.operator]) {
      near(advanceFor(w, fps, 0.24), 0)
      near(advanceFor(w, fps, 1 / w.adsRate), 1)
    }
  }
})

test('round, open and full-screen reticles keep distinct states and scale once', () => {
  const camera = { fov: 60, aspect: 16 / 9 }
  const err = { radius: 0.04 }
  const state = (w, ads, prefs = {}) => sightState(w, { ads, optical: ads }, err, camera, { ...defaults, ...prefs }, 720)
  for (const w of weapons) {
    assert.equal(state(w, 0).ring, ['bucky', 'shorty', 'judge'].includes(w.id))
    if (w.category === 'sniper') {
      assert.equal(state(w, 1).lens, 1)
      assert.equal(state(w, 1).frame, 0)
      assert.equal(state(w, 1).ready, false)
    } else if (w.zoom > 1) {
      assert.equal(state(w, 1).frame, 1)
      assert.equal(state(w, 1).optical, w.id)
      near(state(w, 1, { dynamic: 1, size: 200 }).bloom * 2, Math.round(Math.tan(0.04) * 360 * Math.sqrt(3)))
    }
  }
  assert.equal(state(byId.shorty, 0, { scatterReticle: 1 }).primary, 1)
  const clear = sightState(byId.operator, { ads: 1, optical: 1 }, { radius: 0 }, camera, defaults, 720)
  assert.equal(clear.ready, true)
  assert.equal(state(null, 0).primary, 1)
})

test('live fire timelines at 30 and 240 Hz agree across all automatic profiles', () => {
  const simulate = (w, hz) => {
    const s = session('free', 1, [w.id, w.id]), h = handling()
    if (w.slot === 2) switchSlot(s, 2)
    advance(s, s.cooldown)
    const click = () => {
      assert.ok(spendRound(s, true))
      impulse(h, w.slot, 0, 0, () => 0.07, w)
    }
    click()
    for (let i = 0; i < hz; i++) playInterval(1 / hz, (dt) => {
      advance(s, dt)
      h.time += dt
    }, () => s.cooldown, click)
    return [h.sequence, spread(w, h), offsets(h, 0, true).pitch, horizontalKick(h)]
  }
  for (const w of weapons.filter((w) => w.auto)) {
    const base = simulate(w, 30)
    for (const hz of [60, 144, 240]) {
      simulate(w, hz).forEach((x, i) => near(x, base[i]))
    }
  }
})
