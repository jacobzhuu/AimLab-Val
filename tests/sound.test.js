import test from 'node:test'
import assert from 'node:assert/strict'
import { createSound } from '../src/sound.js'

// A graph-only audio context keeps tests independent of the user's audio device.
function fixture(t) {
  const sources = []
  const shapers = []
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
      return {
        ...node(),
        gain: {
          setTargetAtTime(v) {
            this.value = v
          },
        },
      }
    }
    createStereoPanner() {
      return { ...node(), pan: {} }
    }
    createDelay() {
      return { ...node(), delayTime: {} }
    }
    createBiquadFilter() {
      return { ...node(), frequency: {}, Q: {} }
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
    'hit head down reload ready jump click start pause last end swap inspect interact cloud lift gust storm wind blade slash checkpoint'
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
