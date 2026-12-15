import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { recordings } from '../src/assets/first-person/catalog.js'
import takes from '../src/assets/first-person/audio/takes.json' with { type: 'json' }
import { createRecordedAudio } from '../src/recordedAudio.js'

test('capture WAVs are local, non-silent, untruncated 48 kHz stereo takes for registered clips', () => {
  const root = new URL('../src/assets/first-person/audio/', import.meta.url)
  const files = new Set(readdirSync(root, { recursive: true })
    .filter(f => f.endsWith('.wav')).map(f => f.replaceAll('\\', '/')))
  for (const [id, set] of Object.entries(takes)) {
    assert.ok(recordings[id]?.idle)
    for (const [phase, take] of Object.entries(set)) {
      const key = id + '/' + phase + '.wav'
      assert.ok(files.delete(key), key)
      assert.ok(Number.isFinite(take.offset) && take.end > take.start && take.start >= 0, key)
      if (phase !== 'fire') {
        const video = recordings[id][phase]
        assert.ok(video && take.end - take.start + take.offset <= video.end - video.start + 1 / 48000, key)
      }
      const wav = readFileSync(new URL(key, root))
      assert.equal(wav.toString('ascii', 0, 4), 'RIFF')
      assert.equal(wav.toString('ascii', 8, 16), 'WAVEfmt ')
      assert.equal(wav.readUInt16LE(20), 1)
      assert.equal(wav.readUInt16LE(22), 2)
      assert.equal(wav.readUInt32LE(24), 48000)
      assert.equal(wav.readUInt16LE(34), 16)
      assert.equal(wav.toString('ascii', 36, 40), 'data')
      const bytes = (Math.round(take.end * 48000) - Math.round(take.start * 48000)) * 4
      assert.equal(wav.readUInt32LE(40), bytes)
      assert.equal(wav.length, bytes + 44)
      let peak = 0
      for (let i = 44; i < wav.length; i += 2) peak = Math.max(peak, Math.abs(wav.readInt16LE(i)))
      assert.ok(peak > 0 && peak < 32767, key)
    }
  }
  assert.equal(files.size, 0)
})

const settled = () => new Promise(resolve => setImmediate(resolve))
const action = (id, phase, start) => {
  const { start: a, end: b } = recordings[id][phase]
  return { id, phase, start, duration: b - a }
}

function fixture(load = async (_, take) => ({ take, duration: take.end - take.start })) {
  const sources = []
  const bus = {}
  function node() {
    return {
      connect(output) { this.output = output; return output },
      disconnect() { this.output = null },
    }
  }
  const ctx = {
    currentTime: 1,
    createGain: () => ({ ...node(), gain: { setTargetAtTime() {} } }),
    createBufferSource() {
      const source = {
        ...node(),
        start(time, offset) { this.time = time; this.offset = offset },
        stop(time) { this.stopped = time },
      }
      sources.push(source)
      return source
    },
  }
  return { sources, ctx, bus, player: createRecordedAudio(ctx, bus, takes, load) }
}

test('stow delay and measured offsets are scheduled once, pause resumes at simulation time', async () => {
  const { player, sources, ctx, bus } = fixture()
  player.warm('shorty')
  await settled()
  const draw = action('shorty', 'equip', 10.046)
  player.sync(draw, 10)
  assert.ok(Math.abs(sources[0].time - 1.046) < 1e-9)
  assert.equal(sources[0].offset, 0)
  assert.equal(sources[0].output.output, bus)
  ctx.currentTime += 0.2
  player.sync(draw, 10.2)
  assert.equal(sources.length, 1)
  const reload = action('shorty', 'reload', 10.2)
  player.sync(reload, 10.2)
  assert.ok(sources[0].stopped)
  assert.equal(sources[1].time, ctx.currentTime + takes.shorty.reload.offset)
  player.stopAction()
  assert.ok(sources[1].stopped)
  ctx.currentTime += 15
  player.sync(reload, 11.2)
  assert.ok(Math.abs(sources[2].offset - (1 - takes.shorty.reload.offset)) < 1e-9)
  sources[1].onended()
  assert.equal(sources[1].output, null)
  player.sync(null, 11.2)
  assert.ok(sources[2].stopped)
  player.sync(reload, reload.start + reload.duration)
  assert.equal(sources.length, 3)
})

test('switching while decoding drops outdated audio and catches up with the final clip', async () => {
  const pending = new Map()
  const { player, sources, ctx } = fixture((_, take) => new Promise(resolve => pending.set(take, resolve)))
  player.sync(action('vandal', 'reload', 0), 0)
  player.sync(action('ghost', 'equip', 0), 0)
  pending.get(takes.vandal.reload)({ duration: 2 })
  await settled()
  assert.equal(sources.length, 0)
  ctx.currentTime += 0.13
  pending.get(takes.ghost.equip)({ duration: 1 })
  await settled()
  assert.equal(sources.length, 1)
  assert.ok(Math.abs(sources[0].offset - 0.13) < 1e-9)
})

test('a stalled audio clock waits for recovery and seeks at most once per uninterrupted action', async () => {
  const { player, sources, ctx } = fixture()
  const replay = action('odin', 'reload', 0)
  player.sync(replay, 0)
  await settled()
  for (let i = 1; i <= 20; i++) {
    ctx.currentTime += 0.005
    player.sync(replay, i * 0.05)
  }
  assert.equal(sources.length, 1)
  for (let i = 1; i <= 10; i++) {
    ctx.currentTime += 0.03
    player.sync(replay, 1 + i * 0.03)
  }
  assert.equal(sources.length, 2)
  assert.ok(sources[0].stopped && sources[1].offset > 1)
  for (let i = 0; i < 10; i++) {
    ctx.currentTime += 0.1
    player.sync(replay, 2 + i * 0.1)
  }
  assert.equal(sources.length, 2)
})

test('original fire takes are cached, bounded, and never substituted for other modes', async () => {
  const { player, sources } = fixture()
  player.warm('classic')
  await settled()
  assert.equal(player.fire({ weaponId: 'classic', burst: true }), false)
  assert.equal(player.fire({ weaponId: 'classic', legacySkin: true }), false)
  assert.equal(player.fire({ weaponId: 'bandit' }), false)
  for (let i = 0; i < 10; i++) assert.equal(player.fire({ weaponId: 'classic' }), true)
  assert.equal(new Set(sources.map(source => source.buffer)).size, 1)
  assert.equal(sources[0].buffer.take, takes.classic.fire)
  assert.equal(sources.filter(s => s.stopped).length, 2)
  player.stopAll()
  assert.ok(sources.every(s => s.stopped))
})

test('failed takes release the procedural fallback and stale fire events never arrive after pause', async () => {
  const { player, sources } = fixture(async (_, take) => {
    if (take === takes.ghost.equip) throw Error('Decode error')
    return { duration: 0.35 }
  })
  const replay = action('ghost', 'equip', 0)
  player.sync(replay, 0)
  player.fire({ weaponId: 'ghost' })
  player.stopAll()
  await settled()
  assert.equal(player.has(replay), false)
  assert.equal(sources.length, 0)
})
