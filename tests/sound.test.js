import test from 'node:test'
import assert from 'node:assert/strict'
import { createSound, renderGlide, renderSkillCue } from '../src/sound.js'
import { castTimes, dashDuration } from '../src/gameplay/controller.js'
import { tideTimings } from '../src/gameplay/actionTrack.js'

// A graph-only audio context keeps tests independent of the user's audio device.
function fixture(t) {
  const sources = []
  const shapers = []
  const convolvers = []
  let context
  function param() {
    return {
      changes: [],
      setTargetAtTime(value, at, timeConstant) {
        this.value = value
        this.changes.push([value, at, timeConstant])
      },
      setValueAtTime(value, at) {
        this.changes.push([value, at])
      },
      linearRampToValueAtTime(value, at) {
        this.changes.push([value, at])
      },
    }
  }
  function node() {
    return {
      outputs: [],
      connect(next) {
        this.outputs.push(next)
        return next
      },
      disconnect() {
        this.outputs = []
      },
      start(...args) { this.startArgs = args },
      stop(at) {
        this.stopped = true
        this.stopAt = at
      },
    }
  }
  class AudioContext {
    constructor() {
      context = this
    }
    state = 'running'
    currentTime = 0
    sampleRate = 48000
    destination = node()
    createBuffer(channels, length, sampleRate) {
      const data = Array.from({ length: channels }, () => new Float32Array(length))
      return { getChannelData: (index) => data[index], sampleRate }
    }
    createBufferSource() {
      const source = { ...node(), playbackRate: {} }
      sources.push(source)
      return source
    }
    createGain() {
      return { ...node(), gain: param() }
    }
    createStereoPanner() {
      return { ...node(), pan: param() }
    }
    createDelay() {
      return { ...node(), delayTime: {} }
    }
    createBiquadFilter() {
      return { ...node(), frequency: param(), Q: {} }
    }
    createOscillator() {
      return { ...node(), frequency: {} }
    }
    createWaveShaper() {
      const shaper = node()
      shapers.push(shaper)
      return shaper
    }
    createConvolver() {
      const convolver = node()
      convolvers.push(convolver)
      return convolver
    }
  }
  const oldWindow = globalThis.window
  globalThis.window = { AudioContext }
  t.after(() => {
    if (oldWindow) globalThis.window = oldWindow
    else delete globalThis.window
  })
  const sound = createSound()
  sound.unlock()
  return { sources, shapers, sound, context, convolvers }
}

test('synthesised cues are finite and cached, with distinct training tools and floor surfaces', (t) => {
  const { sound, sources, shapers } = fixture(t)
  const names =
    'hit head down reload ready jump click start pause last end swap inspect interact cloud lift storm wind blade slash tideLight tideHeavy tideSpin tideCatch tideDraw tideOrbit tideBoost tideThrow tideReel cloudBloom stormReturn'
  for (const name of names.split(' ')) sound.play(name)
  for (const slot of [1, 2, 3]) sound.play('pulse', { slot })
  for (const surface of ['stone', 'wood', 'tile']) {
    sound.play('step', { surface })
    sound.play('land', { surface })
  }
  assert.equal(new Set(sources.map((source) => source.buffer)).size, names.split(' ').length + 9)
  for (const { buffer } of sources) {
    const samples = buffer.getChannelData(0)
    assert.ok(samples.every((n) => Number.isFinite(n) && Math.abs(n) < 1))
    assert.ok(samples.some((n) => Math.abs(n) > 0.02))
  }
  assert.ok(shapers[0].curve.every((n) => Math.abs(n) <= 0.91))
  const last = sources.at(-1)
  sound.play('land', { surface: 'tile' })
  assert.equal(sources.at(-1).buffer, last.buffer)
})

function power(buffer, beginMs, endMs) {
  const samples = buffer.getChannelData(0).subarray(beginMs * 32, endMs * 32)
  return samples.reduce((sum, x) => sum + x * x, 0) / samples.length
}

// Adjacent-sample differences isolate the sharp transient from the longer
// bass and room decay. Summing all bands would penalise the intentional tail.
function edgePower(buffer, beginMs, endMs) {
  const data = buffer.getChannelData(0).subarray(beginMs * 32, endMs * 32)
  let sum = 0
  for (let i = 1; i < data.length; i++) sum += (data[i] - data[i - 1]) ** 2
  return sum / (data.length - 1)
}

test('bespoke voices rotate cached textures independently, at stable levels', (t) => {
  const { sound, sources } = fixture(t)
  const play = (weaponId) => {
    sound.play('pulse', { weaponId })
    return sources.at(-1).buffer
  }
  for (const weaponId of ['guardian', 'phantom', 'marshal', 'outlaw', 'operator', 'ares', 'odin']) {
    const takes = Array.from({ length: 3 }, (_, variant) => {
      const buffer = play(weaponId)
      const samples = buffer.getChannelData(0)
      assert.deepEqual(samples, renderSkillCue('pulse', { weaponId, variant }).samples)
      assert.ok(samples.every((v) => Math.abs(v) <= 0.781))
      play('vandal')
      return buffer
    })
    assert.equal(new Set(takes.map((b) => b.getChannelData(0).slice(0, 128).join())).size, takes.length)
    const levels = takes.map((b) => power(b, 0, 90))
    assert.ok(10 * Math.log10(Math.max(...levels) / Math.min(...levels)) < 1)
    for (const take of takes) assert.equal(play(weaponId), take)
  }
})

test('guardian keeps its second accent and dark tail, phantom peaks late and clears quickly', (t) => {
  const { sound, sources } = fixture(t)
  for (let i = 0; i < 3; i++) {
    sound.play('pulse', { weaponId: 'guardian' })
    sound.play('pulse', { weaponId: 'phantom' })
    const [g, p] = sources.slice(-2).map(({ buffer }) => buffer)
    // Compare relative windows in the dry voices, independent of the master volume and room.
    const tail = (buffer) => 10 * Math.log10(power(buffer, 220, 350) / power(buffer, 0, 90))
    assert.ok(edgePower(g, 72, 92) > 1.5 * edgePower(g, 42, 62))
    assert.ok(tail(g) > -12 && tail(g) < -6)
    assert.ok(power(p, 50, 90) > 1.35 * power(p, 0, 15))
    assert.ok(edgePower(p, 0, 15) > 8 * edgePower(p, 50, 90))
    assert.ok(tail(p) > -35 && tail(p) < -21)
  }
})

test('marshal decays early, outlaw has a second crest, operator sustains its diffuse return', (t) => {
  const { sound, sources } = fixture(t)
  for (let i = 0; i < 3; i++) {
    for (const weaponId of ['marshal', 'outlaw', 'operator']) sound.play('pulse', { weaponId })
    const [m, o, p] = sources.slice(-3).map(({ buffer }) => buffer)
    const relative = (buffer, a, b) => 10 * Math.log10(power(buffer, a, b) / power(buffer, 0, 90))
    assert.ok(relative(m, 220, 350) > -14 && relative(m, 220, 350) < -8)
    assert.ok(relative(o, 220, 350) > -5 && relative(o, 220, 350) < 0)
    assert.ok(relative(p, 220, 350) > -4 && relative(p, 220, 350) < 2)
    assert.ok(relative(p, 550, 800) > relative(o, 550, 800) + 3)
    assert.ok(edgePower(m, 0, 45) > edgePower(o, 0, 45) * 2)
  }
})

test('ares has a delayed high tick and odin leaves a darker return under sustained playback', (t) => {
  const { sound, sources } = fixture(t)
  for (const [weaponId, frequency] of [['ares', 13], ['odin', 15.6]]) {
    const n = 48
    const mix = new Float32Array(Math.ceil((n / frequency + 1.2) * 32000))
    for (let i = 0; i < n; i++) {
      sound.play('pulse', { weaponId })
      const { buffer } = sources.at(-1)
      const tick = edgePower(buffer, 120, 146) / edgePower(buffer, 80, 110)
      if (weaponId === 'ares') assert.ok(tick > 6)
      else {
        assert.ok(tick < 1)
        assert.ok(power(buffer, 45, 72) > 2 * power(buffer, 0, 25))
      }
      const data = buffer.getChannelData(0)
      const offset = Math.round(i * buffer.sampleRate / frequency)
      assert.ok(offset + data.length <= mix.length)
      for (let j = 0; j < data.length; j++) mix[offset + j] += data[j]
    }
    assert.ok(mix.every((x) => Math.abs(x) < 0.8))
  }
})

test('footsteps alternate cached contacts with a scuff and keep quiet movement below normal', (t) => {
  const { sound, sources } = fixture(t)
  for (const surface of ['stone', 'wood', 'tile']) {
    const cycle = []
    for (let variant = 0; variant < 4; variant++) {
      sound.play('step', { surface })
      const { buffer, playbackRate, outputs } = sources.at(-1)
      cycle.push(buffer)
      assert.equal(Math.sign(outputs[0].pan.value), variant % 2 ? 1 : -1)
      assert.ok(Math.abs(playbackRate.value - 1) < 0.03)
      assert.deepEqual(buffer.getChannelData(0), renderSkillCue('step', { surface, variant }).samples)
      const gap = power(buffer, 30, 69)
      assert.ok(power(buffer, 0, 15) > 20 * gap)
      assert.ok(power(buffer, 80, 112) > 20 * gap)
      assert.ok(edgePower(buffer, 112, 158) > 10 * edgePower(buffer, 200, 240))
    }
    assert.equal(new Set(cycle).size, 4)
    for (const buffer of cycle) {
      sound.play('step', { surface, quiet: true })
      assert.equal(sources.at(-1).buffer, buffer)
      assert.equal(sources.at(-1).outputs[0].gain.value, 0.26)
    }
  }
})

test('spawn has a bright attack, a sustained body and a fading tail independent of defeat feedback', (t) => {
  const { sound, sources } = fixture(t)
  sound.play('down')
  sound.play('spawn', { pan: -0.5, level: 0.8 })
  const { buffer, outputs } = sources.at(-1)
  assert.notEqual(buffer, sources[0].buffer)
  assert.equal(outputs[0].gain.value, 0.8)
  assert.equal(outputs[0].outputs[0].pan.value, -0.5)
  assert.ok(edgePower(buffer, 0, 50) > 5 * edgePower(buffer, 240, 300))
  assert.ok(power(buffer, 70, 135) > power(buffer, 190, 250))
  assert.ok(power(buffer, 190, 250) > 10 * power(buffer, 360, 440))
  sound.play('spawn')
  assert.equal(sources.at(-1).buffer, buffer)
  sound.volume(0)
  sound.play('spawn')
  sound.play('step')
  assert.equal(sources.length, 3)
})

test('primary pulses retain body and headroom while the sharp attack clears before the next pulse', (t) => {
  const { sound, sources } = fixture(t)
  for (let i = 0; i < 12; i++) sound.play('pulse', { slot: 1 })
  assert.equal(sources.length, 12)
  assert.equal(new Set(sources.map((s) => s.buffer)).size, 4)
  for (const [i, { buffer, playbackRate }] of sources.entries()) {
    assert.equal(buffer, sources[i % 4].buffer)
    assert.ok(playbackRate.value >= 0.984 && playbackRate.value <= 1.016)
    assert.ok(buffer.getChannelData(0).every((s) => Math.abs(s) <= 0.781))
    const onset = edgePower(buffer, 0, 4)
    assert.ok(onset > edgePower(buffer, 45, 75) * 8)
    const next = (1000 / 9.75) * playbackRate.value
    assert.ok(onset > edgePower(buffer, next, next + 10) * 200)
    const body = power(buffer, 45, 75)
    assert.ok(body > power(buffer, 0, 4) * 0.15)
    assert.ok(body > power(buffer, next, next + 10) * 5)
    assert.ok(power(buffer, 150, 180) > power(buffer, 420, 460) * 10)
  }
})

test('inspection speed changes keep the same orbit sample and respect the hand and volume', (t) => {
  const { sound, sources } = fixture(t)
  sound.play('tideOrbit', { level: 0 })
  assert.equal(sources.length, 0)
  let previousSpeed = 0
  for (const tier of [1, 2, 3]) {
    sound.play('tideOrbit', { tier, pan: -0.48, level: 0.6 })
    const src = sources.at(-1)
    assert.equal(src.buffer, sources[0].buffer)
    assert.ok(src.playbackRate.value > previousSpeed)
    previousSpeed = src.playbackRate.value
    const gain = src.outputs[0]
    assert.equal(gain.gain.value, 0.6)
    const points = gain.outputs[0].pan.changes
    assert.equal(points.length, 3)
    assert.ok(points.every(([p]) => p < 0))
    assert.ok(points[1][0] > points[0][0])
    assert.equal(points[0][0], points[2][0])
    assert.ok(src.buffer.getChannelData(0).length / 32000 / previousSpeed < 1 / 2.7)
  }
  sound.play('tideBoost', { tier: 3 })
  assert.notEqual(sources.at(-1).buffer, sources[0].buffer)
  assert.ok(sources.at(-1).playbackRate.value > 1.16)
})

test('consecutive turns and the first paired catch use their own textures', (t) => {
  const { sound, sources } = fixture(t)
  for (let turn = 1; turn <= 6; turn++) sound.play('tideOrbit', { turn, tier: 3 })
  assert.equal(new Set(sources.map((s) => s.buffer)).size, 3)
  for (let i = 0; i < 3; i++) assert.equal(sources[i].buffer, sources[i + 3].buffer)
  for (const event of ['tideReel', 'tideCatch']) {
    sound.play(event, { clip: 'draw' })
    sound.play(event, { clip: 'light' })
    assert.notEqual(sources.at(-1).buffer, sources.at(-2).buffer)
  }
  sound.stopAction()
  assert.ok(sources.every((s) => s.stopped))
})

test('both slot animations have distinct, interruptible reload and inspection accents', (t) => {
  const { sound, sources } = fixture(t)
  for (const event of [
    'reload',
    'reloadLift',
    'reloadTurn',
    'reloadSnap',
    'reloadReturn',
    'inspect',
    'inspectTurn',
    'inspectReturn',
  ]) {
    for (const slot of [1, 2]) sound.play(event, { slot })
  }
  assert.equal(sources.length, 16)
  assert.equal(new Set(sources.map((s) => s.buffer)).size, sources.length)
  for (const { buffer, playbackRate } of sources) {
    const samples = buffer.getChannelData(0)
    assert.ok(samples.every((x) => Math.abs(x) < 0.9))
    assert.ok(samples.some((x) => Math.abs(x) > 0.015))
    assert.ok(playbackRate.value > 0.98 && playbackRate.value < 1.02)
  }
  sound.stopAction()
  assert.ok(sources.every((s) => s.stopped))
})

test('outward and return passes retrace one another on either stereo side', (t) => {
  const { sound, sources } = fixture(t)
  for (const pan of [-0.43, 0.43]) {
    sound.play('tideThrow', { pan })
    sound.play('tideReel', { pan })
    const [outward, inward] = sources.slice(-2)
    const points = (src) => src.outputs[0].pan.changes.map(([p]) => p)
    assert.deepEqual(points(outward), [pan, pan * 0.12])
    assert.deepEqual(points(inward), points(outward).reverse())
    assert.ok(power(outward.buffer, 45, 75) > 2 * power(inward.buffer, 45, 75))
  }
})

test('paired gestures cross the centre on time, with an audible attack and a weightier second pass', (t) => {
  const { sound, sources } = fixture(t)
  function pass(key, start) {
    sound.play(key, { pan: start })
    const source = sources.at(-1)
    const points = source.outputs[0].pan.changes
    const clip = key === 'tideLight' ? tideTimings.light : tideTimings.heavy
    const trigger = clip.cues.find(([, name]) => name === key)[0]
    assert.deepEqual(points[0], [start, 0])
    assert.equal(points[1][0], 0)
    assert.ok(Math.abs(points[1][1] + trigger - clip.contact) < 0.0001)
    assert.ok(points[2][0] * start < 0)
    assert.ok(points[2][1] > points[1][1])
    return source.buffer
  }
  const light = pass('tideLight', 0.48)
  assert.equal(pass('tideLight', -0.48), light)
  const heavy = pass('tideHeavy', -0.48)
  assert.notEqual(light, heavy)
  for (const buffer of [light, heavy]) {
    assert.ok(power(buffer, 85, 115) > power(buffer, 0, 30) * 3)
    assert.ok(power(buffer, 85, 115) > power(buffer, 300, 340) * 5)
  }
  assert.ok(power(heavy, 105, 160) > power(light, 105, 160) * 1.5)
})

test('hover brightens the looping ambience once and releases it on landing or pause', (t) => {
  const { sound, sources } = fixture(t)
  sound.ambience(true)
  const filter = sources[0].outputs[0]
  const level = filter.outputs[0].gain
  const whisper = sources[0].outputs[1].outputs[0].gain
  assert.equal(whisper.value, 0)
  const baseHz = filter.frequency.value
  const baseGain = level.value
  for (let frame = 0; frame < 120; frame++) sound.ambience(true, false, true)
  assert.equal(sources.length, 1)
  assert.equal(level.changes.length, 2)
  assert.equal(whisper.changes.length, 2)
  assert.ok(whisper.value > 0)
  assert.ok(level.value > baseGain)
  assert.ok(filter.frequency.value > baseHz)
  sound.ambience(true, false, false)
  assert.equal(whisper.value, 0)
  assert.equal(level.value, baseGain)
  assert.equal(filter.frequency.value, baseHz)
  sound.ambience(true, false, true)
  sound.ambience(false)
  assert.equal(whisper.value, 0)
  assert.equal(level.value, 0)
  assert.equal(filter.frequency.value, baseHz)
})

test('cloud, lift and dash states have separate, time-aligned cues', (t) => {
  const { sound, sources } = fixture(t)
  function play(event, options) {
    sound.play(event, options)
    const source = sources.at(-1)
    assert.equal(source.playbackRate.value, 1)
    return source.buffer
  }
  const hand = play('cloud')
  const release = play('cloudRelease')
  const bloom = play('cloudBloom')
  assert.ok(power(hand, 80, 125) > power(hand, 155, 195) * 5)
  assert.ok(power(release, 0, 37) > power(hand, 0, 37) * 3)
  assert.ok(power(bloom, 220, 275) > power(release, 220, 275) * 6)
  const lift = play('lift')
  const liftStart = castTimes.liftDelay * 1000
  assert.ok(power(lift, liftStart, liftStart + 50) > power(lift, 0, liftStart - 5) * 5)
  assert.ok(power(lift, liftStart + 165, liftStart + 205) > power(lift, 530, 585) * 4)
  const dash = play('wind')
  const brake = play('windStop')
  assert.ok(power(dash, 0, 75) > power(dash, 235, 265) * 6)
  assert.ok(power(brake, 0, 45) > power(brake, 175, 220) * 5)
})

test('interrupted dash, summon and pause release only the corresponding voices', (t) => {
  const { sound, context, sources } = fixture(t)
  sound.ambience(true)
  for (const event of ['lift', 'storm', 'wind', 'down']) sound.play(event)
  const [, rise, summon, dash, contact] = sources
  context.currentTime = 0.07
  sound.play('windStop')
  const brake = sources.at(-1)
  assert.equal(dash.stopAt, 0.07 + 0.018)
  assert.ok([rise, summon, contact, brake].every((s) => !s.stopped))
  context.currentTime = 0.13
  sound.stopAction()
  assert.equal(summon.stopAt, 0.13 + 0.018)
  assert.ok([rise, contact, brake].every((s) => !s.stopped))
  context.currentTime = 0.2
  sound.ambience(false)
  assert.equal(dash.stopAt, 0.07 + 0.018)
  assert.equal(summon.stopAt, 0.13 + 0.018)
  assert.ok(rise.stopped && brake.stopped)
  assert.ok(!contact.stopped)
})

test('summoning, returning and short releases use different cached envelopes', (t) => {
  const { sound, sources } = fixture(t)
  sound.play('storm')
  sound.play('storm', { resume: true })
  sound.play('blade')
  for (const count of [1, 2, 5]) sound.play('blade', { burst: true, count })
  sound.play('stormReturn')
  assert.equal(sources.length, 7)
  const [whole, partial, single, last, pair, fan, refill] = sources.map((s) => s.buffer)
  assert.ok(power(whole, 855, 890) > power(whole, 790, 820) * 3)
  assert.ok(power(partial, 415, 460) > power(partial, 565, 600) * 6)
  assert.equal(single, last)
  assert.equal(pair, fan)
  assert.notEqual(single, fan)
  assert.ok(power(fan, 0, 50) > power(single, 0, 50) * 2)
  assert.ok(power(single, 0, 32) > power(single, 150, 167) * 50)
  assert.equal(power(refill, 0, 45), 0)
  assert.ok(power(refill, 100, 150) > power(refill, 230, 260) * 10)
})

test('cloud and throw converge from either hand, lateral dash follows its travel', (t) => {
  const { sound, sources } = fixture(t)
  for (const pan of [-0.5, 0.5]) {
    for (const event of ['cloudRelease', 'blade', 'windStop']) {
      sound.play(event, { pan })
      const points = sources.at(-1).outputs[0].pan.changes
      assert.ok(points[0][0] * pan > 0)
      assert.equal(points.at(-1)[0], 0)
    }
    sound.play('wind', { pan })
    const points = sources.at(-1).outputs[0].pan.changes
    assert.equal(points[1][0], pan)
    assert.ok(points.every(([v]) => v * pan > 0))
    assert.equal(points.at(-1)[1], dashDuration)
  }
})

test('dry preview stems match live cue selection, amplitude and nominal timing', (t) => {
  const { sound, sources } = fixture(t)
  for (const [event, options] of [
    ['cloudRelease'],
    ['windStop'],
    ['storm'],
    ['storm', { resume: true }],
    ['blade', { burst: true, count: 2, level: 0.81 }],
    ['land', { surface: 'wood', quiet: true }],
  ]) {
    sound.play(event, options)
    const source = sources.at(-1)
    const { samples, rate } = renderSkillCue(event, options)
    const gain = source.outputs[0].gain.value ?? 1
    assert.equal(rate, source.buffer.sampleRate)
    assert.deepEqual(
      samples,
      source.buffer.getChannelData(0).map((x) => x * gain),
    )
  }
  const { samples, rate } = renderGlide(3.4)
  assert.equal(samples.length, rate * 3.4)
  assert.ok(samples.every((x) => Math.abs(x) < 0.3))
  assert.equal(samples[0], 0)
  assert.equal(samples.at(-1), 0)
  assert.ok(samples.slice(3 * rate).some((x) => Math.abs(x) > 0.05))
  assert.throws(() => renderGlide(-1), RangeError)
})

test('interrupted gestures fade once and preserve shot and break tails', (t) => {
  const { sound, sources, context } = fixture(t)
  const actions = [
    'swap',
    'equipLift',
    'equipSnap',
    'equipSettle',
    'tideDraw',
    'tideCatch',
    'tideOrbit',
    'inspect',
    'reload',
  ]
  for (const event of actions) sound.play(event, { level: event === 'tideOrbit' ? 0.7 : 1 })
  sound.play('pulse')
  sound.play('down')
  context.currentTime = 1
  sound.stopAction()
  context.currentTime = 1.01
  sound.stopAction()
  assert.equal(sources.length, actions.length + 2)
  for (const source of sources.slice(0, -2)) {
    assert.deepEqual(source.outputs[0].gain.changes, [[0, 1, 0.003]])
    assert.equal(source.stopAt, 1.018)
    source.onended()
    assert.equal(source.outputs.length, 0)
  }
  assert.ok(sources.slice(-2).every((s) => !s.stopped))
})

test('three passes, alternate pulse and slot accents use separate cached sounds', (t) => {
  const { sound, sources } = fixture(t)
  for (let pass = 0; pass < 2; pass++) {
    for (const stroke of [0, 1, 2]) sound.play('tideLight', { stroke })
    for (const burst of [false, true]) sound.play('pulse', { slot: 2, burst })
    for (const slot of [1, 2]) {
      sound.play('equipSnap', { slot })
      sound.play('equipSettle', { slot })
    }
  }
  assert.equal(sources.length, 18)
  assert.equal(new Set(sources.map((s) => s.buffer)).size, 9)
  sources.slice(0, 9).forEach(({ buffer }, index) => {
    assert.equal(buffer, sources[index + 9].buffer)
    assert.ok(buffer.getChannelData(0).every((s) => Math.abs(s) < 0.9))
  })
})

test('blade contact rings distinctly from an ordinary hit and outlives a cancelled swing', (t) => {
  const { sound, context, sources } = fixture(t)
  for (const fx of [undefined, 'slash', 'heavy']) {
    context.currentTime += 0.5
    sound.play('hit', { fx })
  }
  sound.stopAction()
  const [hit, light, heavy] = sources
  assert.notEqual(hit.buffer, light.buffer)
  assert.equal(light.buffer, heavy.buffer)
  assert.ok(heavy.playbackRate.value < light.playbackRate.value)
  assert.ok(sources.every((s) => !s.stopped))
})

test('simultaneous contacts share the break transient and the streak pitch is bounded', (t) => {
  const { sound, context, sources } = fixture(t)
  for (const combo of [1, 2, 3, 4, 5, 99]) {
    context.currentTime += 0.12
    for (let n = 0; n < 3; n++) sound.play('down', { combo })
  }
  assert.equal(sources.length, 6)
  const pitch = sources.map((s) => s.playbackRate.value)
  assert.ok(pitch.slice(1, 5).every((v, i) => v > pitch[i]))
  assert.equal(pitch[4], pitch[5])
  assert.ok(pitch[5] < 1.3)
  const { buffer } = sources[0]
  assert.equal(power(buffer, 0, 20), 0)
  assert.ok(power(buffer, 45, 75) > 5 * power(buffer, 150, 250))
})

test('one shared stereo room tail uses the current sample rate without delaying direct sound', (t) => {
  const { context, sound, convolvers } = fixture(t)
  for (let i = 0; i < 12; i++) sound.play('pulse')
  assert.equal(convolvers.length, 1)
  const { buffer, normalize } = convolvers[0]
  assert.equal(normalize, false)
  assert.equal(buffer.sampleRate, context.sampleRate)
  const left = buffer.getChannelData(0)
  const right = buffer.getChannelData(1)
  assert.ok(left.subarray(0, 0.04 * context.sampleRate).every((v) => v === 0))
  assert.ok(left.some((v, index) => v !== right[index]))
  for (const samples of [left, right]) {
    const energy = samples.reduce((sum, x) => sum + x * x, 0)
    assert.ok(energy > 0.01 && energy < 0.1)
  }
})

test('outdoor audio bypasses reflections, pan is bounded and voices are released', (t) => {
  const { sound, sources } = fixture(t)
  sound.ambience(true)
  sound.ambience(true, true)
  sound.ambience(false)
  assert.equal(sources.length, 1)
  assert.ok(sources[0].loop)
  sound.play('step', { pan: 2, quiet: true, outdoor: true })
  const source = sources.at(-1)
  const gain = source.outputs[0]
  const pan = gain.outputs[0]
  const mix = pan.outputs[0]
  assert.ok(gain.gain.value < 1)
  assert.equal(pan.pan.value, 1)
  sound.play('pulse', { outdoor: false })
  assert.equal(sources.at(-1).outputs[0].outputs[0], mix)
  source.onended()
  for (const part of [source, gain, pan]) assert.equal(part.outputs.length, 0)
  for (let i = 0; i < 100; i++) sound.play('click')
  assert.equal(sources.filter((s) => s.onended).length, 24)
  assert.ok(sources[2].stopped)
  sound.volume(0)
  const n = sources.length
  sound.play('start')
  assert.equal(sources.length, n)
})

test('the E bed ends on time, survives other actions and resumes at the remaining time', (t) => {
  const { sound, context, sources } = fixture(t)
  sound.ambience(true)
  sound.tailwind(8.5)
  const first = sources.at(-1)
  const { buffer } = first
  assert.deepEqual(first.startArgs, [0, 0])
  const samples = buffer.getChannelData(0)
  assert.equal(samples.length, buffer.sampleRate * 8.5)
  assert.equal(samples.at(-1), 0)
  for (let i = 0; i < 8400; i += 200) assert.ok(power(buffer, i, i + 200) > 1e-7)
  assert.ok(power(buffer, 8100, 8200) > 10 * power(buffer, 8480, 8500))
  sound.stopAction()
  assert.ok(!first.stopped)
  context.currentTime = 6
  sound.ambience(false)
  assert.equal(first.stopAt, 6.018)
  sound.ambience(true)
  sound.tailwind(2.5)
  const resumed = sources.at(-1)
  assert.equal(resumed.buffer, buffer)
  assert.deepEqual(resumed.startArgs, [0, 6])
  first.onended()
  const n = sources.length
  sound.tailwind(2.5)
  assert.equal(sources.length, n)
  sound.tailwind(0)
  assert.ok(resumed.stopped)
})

test('takeoff ends with a scuff and the two landing contacts vary by floor', (t) => {
  const { sound, sources } = fixture(t)
  const buffers = new Set()
  for (const surface of ['stone', 'wood', 'tile']) {
    sound.play('jump', { surface })
    const jump = sources.at(-1).buffer
    sound.play('land', { surface })
    const land = sources.at(-1).buffer
    for (const [key, buffer] of [['jump', jump], ['land', land]]) {
      buffers.add(buffer)
      assert.deepEqual(buffer.getChannelData(0), renderSkillCue(key, { surface }).samples)
    }
    assert.ok(edgePower(jump, 90, 135) > 4 * edgePower(jump, 40, 65))
    assert.ok(power(land, 0, 110) > 2 * power(jump, 0, 110))
    for (const offset of [0, 52])
      assert.ok(edgePower(land, offset, offset + 12) > 3 * edgePower(land, 36, 50))
    sound.play('land', { surface, level: 0.55 })
    assert.equal(sources.at(-1).buffer, land)
    assert.equal(sources.at(-1).outputs[0].gain.value, 0.55)
  }
  assert.equal(buffers.size, 6)
})
