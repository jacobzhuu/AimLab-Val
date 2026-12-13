import test from 'node:test'
import assert from 'node:assert/strict'
import { createSound } from '../src/sound.js'

// A graph-only audio context keeps tests independent of the user's audio device.
function fixture(t) {
  const sources = []
  const shapers = []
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
      start() {},
      stop() {
        this.stopped = true
      },
    }
  }
  class AudioContext {
    state = 'running'
    currentTime = 0
    destination = node()
    createBuffer(channels, length) {
      const data = Array.from({ length: channels }, () => new Float32Array(length))
      return { getChannelData: (index) => data[index] }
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
  }
  const oldWindow = globalThis.window
  globalThis.window = { AudioContext }
  t.after(() => {
    if (oldWindow) globalThis.window = oldWindow
    else delete globalThis.window
  })
  const sound = createSound()
  sound.unlock()
  return { sources, shapers, sound }
}

test('synthesised cues are finite and cached, with distinct training tools and floor surfaces', (t) => {
  const { sound, sources, shapers } = fixture(t)
  const names =
    'hit head down reload ready jump click start pause last end swap inspect interact cloud lift gust storm wind blade slash checkpoint tideLight tideHeavy tideSpin tideCatch tideDraw tideOrbit tideBoost tideThrow tideReel cloudBloom stormReturn'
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

test('primary pulses vary in texture, retain attack headroom and clear before the next pulse', (t) => {
  const { sound, sources } = fixture(t)
  for (let i = 0; i < 12; i++) sound.play('pulse', { slot: 1 })
  assert.equal(sources.length, 12)
  assert.equal(new Set(sources.map((s) => s.buffer)).size, 4)
  for (const [i, { buffer, playbackRate }] of sources.entries()) {
    assert.equal(buffer, sources[i % 4].buffer)
    assert.ok(playbackRate.value >= 0.984 && playbackRate.value <= 1.016)
    assert.ok(buffer.getChannelData(0).every((s) => Math.abs(s) <= 0.781))
    const onset = power(buffer, 0, 4)
    assert.ok(onset > power(buffer, 45, 75) * 8)
    const next = (1000 / 9.75) * playbackRate.value
    assert.ok(onset > power(buffer, next, next + 10) * 200)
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
    assert.deepEqual(points[0], [start, 0])
    assert.deepEqual(points[1], [0, 0.07])
    assert.ok(points[2][0] * start < 0)
    assert.ok(points[2][1] > 0.07)
    return source.buffer
  }
  const light = pass('tideLight', 0.48)
  assert.equal(pass('tideLight', -0.48), light)
  const heavy = pass('tideHeavy', -0.48)
  assert.notEqual(light, heavy)
  for (const buffer of [light, heavy]) {
    assert.ok(power(buffer, 55, 85) > power(buffer, 0, 30) * 3)
    assert.ok(power(buffer, 55, 85) > power(buffer, 300, 340) * 5)
  }
  assert.ok(power(heavy, 105, 160) > power(light, 105, 160) * 1.5)
})

test('hover brightens the looping ambience once and releases it on landing or pause', (t) => {
  const { sound, sources } = fixture(t)
  sound.ambience(true)
  const filter = sources[0].outputs[0]
  const level = filter.outputs[0].gain
  const baseHz = filter.frequency.value
  const baseGain = level.value
  for (let frame = 0; frame < 120; frame++) sound.ambience(true, false, true)
  assert.equal(sources.length, 1)
  assert.equal(level.changes.length, 2)
  assert.ok(level.value > baseGain)
  assert.ok(filter.frequency.value > baseHz)
  sound.ambience(true, false, false)
  assert.equal(level.value, baseGain)
  assert.equal(filter.frequency.value, baseHz)
  sound.ambience(true, false, true)
  sound.ambience(false)
  assert.equal(level.value, 0)
  assert.equal(filter.frequency.value, baseHz)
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
