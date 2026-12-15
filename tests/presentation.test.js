import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { presentationIds, phases, recordings, resolveFrames } from '../src/assets/first-person/catalog.js'
import { byId } from '../src/gameplay/arsenal.js'
import { shopMarkup } from '../src/ui/shop.js'
import { stowDuration } from '../src/viewmodel/equipMotion.js'
import { createPresentation } from '../src/viewmodel/presentation.js'
import { createFramePlayer } from '../src/viewmodel/recordedFrames.js'

function motion(id, values) {
  const item = byId[id]
  return { weaponId: id, slot: item.slot, equipDuration: item.equip, equipAge: Infinity, ...values }
}

test('asset manifest follows the live shop, with an explicit entry for all four phases', () => {
  const order = [...shopMarkup().matchAll(/data-weapon="(\w+)"/g)].map((m) => m[1])
  assert.deepEqual(presentationIds, order)
  assert.equal(new Set(order).size, 20)
  const folder = new URL('../src/assets/first-person/', import.meta.url)
  const files = {}
  for (const name of readdirSync(folder, { recursive: true })) {
    const key = name.replaceAll('\\', '/')
    if (!/^\w+\/(idle|equip|unequip|reload)\/.*\.(png|webp)$/.test(key)) continue
    const [id, phase] = key.split('/')
    assert.ok(recordings[id]?.[phase], 'Uncatalogued frame: ' + key)
    const data = readFileSync(new URL(key, folder))
    if (key.endsWith('.png')) {
      assert.deepEqual([data.readUInt32BE(16), data.readUInt32BE(20)], [1920, 1080])
      assert.ok([4, 6].includes(data[25]) || data.includes('tRNS'), 'Expected PNG alpha')
    } else {
      const format = data.toString('ascii', 12, 16)
      if (format === 'VP8L') {
        const bits = data.readUInt32LE(21)
        assert.deepEqual([(bits & 16383) + 1, ((bits >>> 14) & 16383) + 1], [1920, 1080])
        assert.ok(bits & (1 << 28))
      } else {
        assert.equal(format, 'VP8X')
        assert.ok(data[20] & 16, 'Expected WebP alpha')
        assert.deepEqual([data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1], [1920, 1080])
      }
    }
    files['./' + key] = 'data:image/' + key.split('.').at(-1) + ';base64,verified'
  }
  const clips = resolveFrames(recordings, files)
  let count = 0
  for (const id of order) {
    assert.deepEqual(Object.keys(recordings[id]), phases)
    for (const phase of phases) {
      if (!clips[id]?.[phase]) assert.equal(recordings[id][phase], null)
      else count += clips[id][phase].frames.length
    }
  }
  assert.equal(count, Object.keys(files).length)
})

test('every shop item goes through a simulation-driven cycle, including suspension and a dropped frame', () => {
  const project = createPresentation()
  for (const id of presentationIds) {
    const m = motion(id)
    assert.equal(project(m, 1).phase, 'idle')
    assert.equal(project(m, 1.5).idleTime, 0.5)
    assert.equal(project(m, 1.5).idleTime, 0.5)
    const exit = project({ ...m, equipAge: stowDuration / 2 }, 2)
    assert.equal(exit.phase, 'unequip')
    assert.equal(exit.progress, 0.5)
    const draw = project({ ...m, equipAge: (m.equipDuration + stowDuration) / 2 }, 3)
    assert.equal(draw.phase, 'equip')
    assert.ok(Math.abs(draw.progress - 0.5) < 1e-8)
    const reload = project({ ...m, reload: 0.27 }, 5)
    assert.equal(reload.phase, 'reload')
    assert.equal(reload.progress, 0.27)
    assert.equal(project(m, 7).idleTime, 0)
  }
})

test('multiple purchases during exit keep the original item, then jump directly to the final choice', () => {
  const project = createPresentation()
  project(motion('warden', { reload: 0.6 }), 0)
  const a = project(motion('phantom', { equipAge: 0.034 }), 1)
  const b = project(motion('classic', { equipAge: 0.01 }), 2)
  assert.equal(a.id, 'warden')
  assert.equal(b.id, 'warden')
  assert.equal(b.progress, a.progress)
  const c = project(motion('ghost', { equipAge: 0.1 }), 3)
  assert.equal(c.id, 'ghost')
  assert.equal(c.phase, 'equip')
  assert.equal(project(motion('ghost', { castKind: 'lift', equipAge: 0.02 }), 4).phase, 'other')
  assert.equal(project(motion('ghost'), 5).phase, 'idle')
})

test('hidden view never flashes back during exit, including a second switch before the first draw', () => {
  const project = createPresentation()
  assert.equal(project(motion('operator', { sniper: true, optical: 1 }), 0).visible, false)
  for (const t of [0.007, 0.017, 0.03, 0.01, 0.04]) {
    const state = project(motion('sheriff', { equipAge: t }), t)
    assert.equal(state.visible, false)
    assert.equal(state.allowFrames, false)
  }
  assert.equal(project(motion('sheriff', { equipAge: 0.1 }), 1).visible, true)
  assert.equal(project(motion('sheriff'), 2, 1).visible, false)
})

test('overrides, movement and other gestures never receive an idle overlay', () => {
  const project = createPresentation()
  for (const blocking of [{ legacySkin: true }, { left: true }, { moving: 1 }, { castKind: 'dash' },
    { inspect: 0.3 }, { ads: 0.5 }, { shotAge: 0.01 }, { slot: 3 }, { storm: 1, blades: 5 }]) {
    assert.equal(project(motion('vandal', blocking), 1).allowFrames, false)
  }
  assert.equal(project(motion('vandal'), 2).allowFrames, true)
  assert.equal(project(motion('vandal'), 3, 0.2).allowFrames, false)
})

test('media entries reject missing frames, external URLs and invalid source timings', () => {
  const input = { classic: { idle: { source: 'capture', start: 2, end: 2.1, fps: 10, width: 1920, height: 1080, ext: 'png' } } }
  const path = './classic/idle/0000.png'
  assert.throws(() => resolveFrames(input, {}), /Missing local/)
  assert.throws(() => resolveFrames(input, { [path]: 'https://invalid.example/image.png' }), /Missing local/)
  const files = { [path]: 'data:image/png;base64,test' }
  assert.equal(resolveFrames(input, files).classic.idle.frames.length, 1)
  input.classic.idle.end = 1
  assert.throws(() => resolveFrames(input, files), /Invalid recording/)
})

const set = (id) => Object.fromEntries(phases.map(phase => [
  phase, { fps: 10, frames: Array.from({ length: 20 }, (_, i) => id + '-' + phase + '-' + i) },
]))
const frame = (id, phase = 'idle', progress = 0, idleTime = 0) => ({ id, phase, progress, idleTime, allowFrames: true })
const settle = () => new Promise(resolve => setImmediate(resolve))

test('frame player holds only the current clip, loops idles and ignores stale decodes', async () => {
  const pending = new Map()
  const player = createFramePlayer({ a: set('a'), b: set('b') }, key => new Promise(resolve => pending.set(key, resolve)))
  player.prepare('a')
  pending.get('a-idle-0')('A')
  await settle()
  assert.equal(player.sample(frame('a')), 'A')
  assert.equal(player.sample(frame('a', 'idle', 0, 0.1)), 'A')
  player.prepare('b')
  pending.get('b-idle-0')('B')
  await settle()
  assert.equal(player.sample(frame('b')), 'B')
  pending.get('a-idle-1')('late')
  await settle()
  assert.equal(player.sample(frame('b', 'idle', 0, 2)), 'B')
  assert.equal(player.sample({ ...frame('b'), allowFrames: false }), null)
  assert.equal(player.sample(frame('missing')), null)
})

test('a late first action frame never takes over a running 3D action', async () => {
  const player = createFramePlayer({ a: set('a') }, async src => src)
  assert.equal(player.sample(frame('a', 'reload')), null)
  await settle()
  assert.equal(player.sample(frame('a', 'reload')), null)
  player.prepare('a')
  await settle()
  assert.equal(player.sample(frame('a')), 'a-idle-0')
  assert.equal(player.sample(frame('a', 'reload')), 'a-reload-0')
  await settle()
  assert.equal(player.sample(frame('a', 'reload', 0.15)), 'a-reload-3')
  assert.equal(player.sample(frame('a', 'equip', 0.8)), null)
})

test('incomplete sets are not mixed into play and speculative requests stay bounded', () => {
  const requests = []
  const clips = Object.fromEntries(presentationIds.map(id => [id, set(id)]))
  delete clips.classic.unequip
  const player = createFramePlayer(clips, url => { requests.push(url); return new Promise(() => {}) })
  player.prepare('classic')
  assert.equal(requests.length, 0)
  for (const id of presentationIds) player.prepare(id)
  assert.ok(requests.length > 0 && requests.length <= 12)
})
