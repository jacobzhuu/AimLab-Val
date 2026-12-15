import test from 'node:test'
import assert from 'node:assert/strict'
import { individualBeat } from '../src/viewmodel/individualMotion.js'
import { cycleCues, individualReloadCues } from '../src/viewmodel/cycleCues.js'
import { createSound, renderSkillCue } from '../src/sound.js'
import { weapons } from '../src/gameplay/arsenal.js'
import takes from '../src/assets/first-person/audio/takes.json' with { type: 'json' }

const playing = { weaponId: 'bucky', slot: 1, equipAge: Infinity, shotCount: 1 }

test('the two hand accents cross once at the same simulation times at different display rates', () => {
  for (const [id, settle] of [['bucky', 0.53], ['marshal', 0.51]]) {
    for (const fps of [24, 30, 60, 120, 144]) {
      const hits = []
      const m = { ...playing, weaponId: id }
      for (let i = 0; i < fps; i++) {
        const end = (i + 1) / fps
        const cue = (name, pan) => {
          assert.ok(pan > 0 && pan <= 1)
          hits.push([name, end])
        }
        cycleCues(m, i / fps, end, cue)
        cycleCues(m, end, end, cue)
      }
      assert.deepEqual(hits, [
        [id + 'Sweep', Math.ceil(0.32 * fps) / fps],
        [id + 'Settle', Math.ceil(settle * fps) / fps],
      ])
    }
  }
})

test('stale frames, timeline seeks, hidden hands and interrupted poses never schedule delayed accents', () => {
  for (const change of [
    { weaponId: 'judge' }, { shotCount: 0 }, { seekPose: true }, { reload: 0.01 }, { inspect: 0.01 },
    { blades: 5, storm: 1 }, { slot: 2 }, { equipAge: 0 }, { castKind: 'dash' }, { volleyCount: 1 },
  ]) cycleCues({ ...playing, ...change }, 0.31, 0.33, assert.fail)
  cycleCues(playing, 0, 0.92, assert.fail)
  cycleCues(playing, 0.54, 0.2, assert.fail)
  const events = []
  cycleCues(playing, 0.31, 0.54, name => events.push(name))
  cycleCues(playing, 0.54, 0.65, name => events.push(name))
  assert.deepEqual(events, ['buckySettle'])
})

test('each missing entrance gets a distinct dry accent, the six recorded entrances keep their fallback', () => {
  const signatures = new Set()
  const normal = renderSkillCue('equipSnap').samples
  for (const { id: weaponId, slot } of weapons) {
    const { samples } = renderSkillCue('equipSnap', { weaponId, slot })
    if (takes[weaponId]?.equip) assert.deepEqual(samples, normal)
    else {
      assert.ok(samples.every(x => Math.abs(x) < 0.4))
      signatures.add(samples.slice(0, 160).join())
    }
  }
  assert.equal(signatures.size, 14)
})

test('both hand accents are audible below the opening beat with headroom in the combined waveform', () => {
  const energy = (samples, window) => samples.subarray(0, window).reduce((sum, x) => sum + x * x, 0)
  for (const weaponId of ['marshal', 'bucky']) {
    const { samples, rate } = renderSkillCue('pulse', { weaponId })
    const mix = new Float32Array(Math.max(samples.length, rate))
    mix.set(samples)
    const opening = energy(samples, 0.07 * rate)
    let last
    for (let i = 0; i < 100; i++) {
      cycleCues({ ...playing, weaponId }, i / 100, (i + 1) / 100, name => {
        const dry = renderSkillCue(name).samples
        const relative = energy(dry, 0.07 * rate) / opening
        assert.ok(relative > 0.01 && relative < 0.2)
        assert.notDeepEqual(dry, last)
        last = dry
        const at = Math.round((i + 1) * rate / 100)
        for (let j = 0; j < dry.length; j++) mix[at + j] += dry[j]
      })
    }
    assert.ok(last && mix.every(x => Math.abs(x) < 0.8))
  }
})

test('cached entrance and hand accents release with stopAction without cutting the main voice', t => {
  const sources = [], previous = globalThis.window
  t.after(() => {
    if (previous === undefined) delete globalThis.window
    else globalThis.window = previous
  })
  const connect = next => next
  class AudioContext {
    state = 'running'
    currentTime = 1
    createGain() { return { connect, gain: { setTargetAtTime() {} } } }
    createBuffer(_, length) {
      const data = new Float32Array(length)
      return { getChannelData: () => data }
    }
    createBufferSource() {
      const source = { connect, playbackRate: {}, start() {}, stop(at) { this.end = at } }
      sources.push(source)
      return source
    }
  }
  globalThis.window = { AudioContext }
  const sound = createSound()
  sound.unlock()
  sound.play('pulse', playing)
  for (let pass = 0; pass < 2; pass++) {
    sound.play('equipSnap', { slot: 2, weaponId: 'bandit' })
    for (const id of ['bucky', 'marshal']) {
      sound.play(id + 'Sweep')
      sound.play(id + 'Settle')
    }
    sound.stopAction()
  }
  assert.equal(sources.length, 11)
  assert.equal(sources[0].end, undefined)
  for (const voice of sources.slice(1)) assert.equal(voice.end, 1.018)
  for (let i = 1; i <= 5; i++) assert.equal(sources[i].buffer, sources[i + 5].buffer)
})

test('individual reload accents follow the corresponding pose for every partial count and skip the full recording', () => {
  assert.equal(individualReloadCues({ ...playing, weaponId: 'judge' }, 0, 0.1, assert.fail), false)
  for (const w of weapons.filter(w => ['bucky', 'marshal'].includes(w.id))) {
    for (let count = 1; count <= w.capacity; count++) {
      const duration = count * w.refill / w.capacity
      const m = { ...playing, weaponId: w.id, reloadDuration: duration }
      const seen = []
      for (let i = 1; i <= Math.ceil(duration * 120); i++) {
        const from = (i - 1) / 120, to = i / 120
        const cue = event => {
          const beat = individualBeat(w.id, to / duration, duration, {})
          assert.ok(beat.press > 0.97)
          assert.equal(beat.index, seen.length + 1)
          seen.push(event)
        }
        assert.equal(individualReloadCues(m, from, to, cue), true)
        individualReloadCues({ ...m, replay: { phase: 'reload' } }, from, to, assert.fail)
        individualReloadCues({ ...m, seekPose: true }, from, to, assert.fail)
      }
      const name = w.id === 'bucky' ? 'reloadBucky' : 'reloadMarshal'
      assert.deepEqual(seen, Array(count).fill(name))
      const { samples } = renderSkillCue(name)
      assert.ok(samples.some(x => Math.abs(x) > 0.08))
      assert.ok(samples.every(x => Math.abs(x) < 0.4))
    }
  }
})
