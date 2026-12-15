import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { presentationIds, phases, recordings, resolveFrames } from '../src/assets/first-person/catalog.js'
import { byId } from '../src/gameplay/arsenal.js'
import { shopMarkup } from '../src/ui/shop.js'
import { stowDuration } from '../src/viewmodel/equipMotion.js'
import { beginReplay, createPresentation } from '../src/viewmodel/presentation.js'
import { createFramePlayer, frameIndex, frameTransform } from '../src/viewmodel/recordedFrames.js'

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
    const [id, phase, filename] = key.split('/')
    assert.ok(recordings[id]?.[phase], 'Uncatalogued frame: ' + key)
    const data = readFileSync(new URL(key, folder))
    const entry = recordings[id][phase]
    const size = entry.rects[parseInt(filename, 10)].slice(2)
    if (key.endsWith('.png')) {
      assert.deepEqual([data.readUInt32BE(16), data.readUInt32BE(20)], size)
      assert.ok([4, 6].includes(data[25]) || data.includes('tRNS'), 'Expected PNG alpha')
    } else {
      const format = data.toString('ascii', 12, 16)
      if (format === 'VP8L') {
        const bits = data.readUInt32LE(21)
        assert.deepEqual([(bits & 16383) + 1, ((bits >>> 14) & 16383) + 1], size)
        assert.ok(bits & (1 << 28))
      } else {
        assert.equal(format, 'VP8X')
        assert.ok(data[20] & 16, 'Expected WebP alpha')
        assert.deepEqual([data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1], size)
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
  assert.equal(count, 2378)
  assert.deepEqual(order.filter(id => !recordings[id].idle), ['bandit', 'warden', 'outlaw'])
  assert.deepEqual(phases.map(p => order.filter(id => recordings[id][p]).length), [17, 6, 0, 17])
})

test('the existing rig still follows the simulation for every item when recordings are unavailable', () => {
  const project = createPresentation({})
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
  const project = createPresentation({})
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

const demo = {
  vandal: { idle: { start: 0, end: 0.2 }, reload: { start: 3.1, end: 6.1 } },
  ghost: { idle: { start: 1, end: 1.1 }, equip: { start: 8.2, end: 9.2 } },
}

test('recordings stay visible during movement and regular hip fire but never cover overrides or other gestures', () => {
  const project = createPresentation(demo)
  for (const blocking of [{ legacySkin: true }, { left: true }, { castKind: 'dash' },
    { inspect: 0.3 }, { ads: 0.5 }, { slot: 3 }, { storm: 1, blades: 5 }]) {
    assert.equal(project(motion('vandal', blocking), 1).allowFrames, false)
  }
  assert.equal(project(motion('vandal'), 1, 0, true).allowFrames, false)
  assert.equal(project(motion('vandal'), 2).allowFrames, true)
  const moving = project(motion('vandal', { moving: 1, shotAge: 0.01, airborne: 1, land: 1 }), 2.5)
  assert.equal(moving.allowFrames, true)
  assert.equal(moving.idleTime, 0.5)
  assert.equal(project(motion('vandal'), 3, 0.2).allowFrames, false)
})

test('captured cut-in and reload follow source seconds even when the simulation unlocks earlier', () => {
  const project = createPresentation(demo)
  const m = motion('ghost', { equipAge: 0.1 })
  assert.equal(beginReplay(m, 'equip', 1, false, demo), 1)
  assert.equal(project(m, 1.1).phase, 'equip')
  m.equipAge = Infinity
  const settle = project(m, 1.8 + stowDuration)
  assert.equal(settle.phase, 'equip')
  assert.ok(Math.abs(settle.progress - 0.8) < 1e-8)
  assert.equal(project(m, 1.8 + stowDuration).progress, settle.progress)
  assert.equal(project(m, 2 + stowDuration).phase, 'idle')
  const w = motion('vandal', { reload: 0.4 })
  beginReplay(w, 'reload', 3, false, demo)
  assert.ok(Math.abs(project(w, 4.5).progress - 0.5) < 1e-8)
  w.reload = 0
  assert.equal(project(w, 5.8).phase, 'reload')
  w.replay = null
  assert.equal(project(w, 5.81).phase, 'idle')
})

test('interrupted real actions hold the last rendered image across retargets and skip missing footage', () => {
  const project = createPresentation(demo)
  const m = motion('vandal', { reload: 0.5 })
  beginReplay(m, 'reload', 1, false, demo)
  project(m, 2.5).recorded = true
  for (const [id, age] of [['ghost', 0.031], ['warden', 0.014], ['ghost', 0.022]]) {
    const next = motion(id, { equipAge: age })
    beginReplay(next, 'equip', 2.5, false, demo)
    const state = project(next, 2.5 + age)
    assert.equal(state.phase, 'unequip')
    assert.equal(state.id, 'vandal')
    assert.equal(state.holdLast, true)
    assert.equal(state.allowFrames, true)
    state.recorded = true
  }
  for (const [id, phase, action] of [['ghost', 'reload', { reload: 0.6 }], ['vandal', 'equip', { equipAge: 0.2 }]]) {
    const next = motion(id, action)
    assert.equal(beginReplay(next, phase, 3, false, demo), undefined)
    const state = project(next, 3.2)
    assert.equal(state.phase, 'idle')
    assert.equal(state.allowFrames, true)
    assert.equal(state.id, id)
  }
  assert.equal(project(motion('warden'), 4).allowFrames, false)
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

test('source timestamps drive irregular exposures and a clipped idle holds its last pose', () => {
  const clip = { frames: [1, 2, 3], start: 2, end: 3, times: [0, 0.01, 0.75] }
  assert.equal(frameIndex(clip, frame('a', 'reload', 0.01)), 1)
  assert.equal(frameIndex(clip, frame('a', 'reload', 0.74)), 1)
  assert.equal(frameIndex(clip, frame('a', 'reload', 1)), 2)
  assert.equal(frameIndex(clip, frame('a', 'idle', 0, 2)), 2)
  for (const bad of [[0.1], [0, 0.1, 0.1], [0, 0.9, 0.1], [0, 1]]) {
    const idle = { ...recordings.classic.idle, start: 2, end: 3, times: bad, rects: null }
    assert.throws(() => resolveFrames({ classic: { idle } }, {}), /Invalid recording/)
  }
})

test('rectangles preserve physical image aspect, original origin and bottom edge', () => {
  for (const aspect of [4/3, 16/9, 21/9]) {
    const [x, y, w, h] = frameTransform(3024, 1701, [2016, 1134, 1008, 567], aspect)
    assert.ok(Math.abs(w * aspect / h - 1008/567) < 1e-9)
    assert.ok(Math.abs(y-h+1) < 1e-9)
    if (aspect >= 16/9) assert.ok(Math.abs(x+w-1) < 1e-9)
  }
})

test('a late decoded action can only replace a hold for that same weapon', async () => {
  const a = set('a')
  delete a.unequip
  const player = createFramePlayer({ a, b: set('b') }, async src => src)
  await player.prepare('a')
  assert.equal(player.sample(frame('a')), 'a-idle-0')
  assert.equal(player.sample(frame('a', 'reload')), 'a-reload-0')
  await settle()
  assert.equal(player.sample(frame('a', 'reload', 0.15)), 'a-reload-3')
  assert.equal(player.sample({ ...frame('a', 'unequip'), holdLast: true }), 'a-reload-3')
  assert.equal(player.sample(frame('a', 'equip', 0.80)), 'a-idle-0')
  await player.prepare('b')
  assert.equal(player.sample(frame('b')), 'b-idle-0')
  await settle()
  assert.equal(player.sample(frame('b')), 'b-idle-0')
})

test('speculative requests and bitmap lifetime remain bounded during interrupted playback', async () => {
  const requests = [], closed = []
  const clips = Object.fromEntries(presentationIds.map(id => [id, set(id)]))
  const player = createFramePlayer(clips, key => new Promise(resolve => {
    requests.push(() => resolve({ close() { closed.push(key) } }))
  }))
  for (const id of presentationIds) player.prepare(id)
  assert.ok(requests.length > 0 && requests.length <= presentationIds.length + 12)
  player.dispose()
  for (const resolve of requests) resolve()
  await settle()
  assert.equal(closed.length, requests.length)
  assert.equal(player.sample(frame('classic')), null)
})

test('a slow decoder advances to the latest ready exposure without replaying stale results', async () => {
  const waiting = new Map()
  const player = createFramePlayer({ a: set('a') }, key => new Promise(resolve => waiting.set(key, resolve)))
  player.prepare('a')
  waiting.get('a-reload-0')('first')
  await settle()
  assert.equal(player.sample(frame('a', 'reload', 0)), 'first')
  waiting.get('a-reload-2')('second')
  await settle()
  assert.equal(player.sample(frame('a', 'reload', 0.20)), 'second')
  waiting.get('a-reload-1')('late')
  await settle()
  assert.equal(player.sample(frame('a', 'reload', 0.20)), 'second')
  waiting.get('a-reload-4')('fourth')
  await settle()
  assert.equal(player.sample(frame('a', 'reload', 0.20)), 'fourth')
  player.dispose()
})

test('playing an entire clip releases evicted images and keeps the displayed frame alive', async () => {
  const freed = new Set()
  const player = createFramePlayer({ a: set('a') }, async key => ({ key, close: () => freed.add(key) }))
  await player.prepare('a')
  for (let i = 0; i < 20; i++) {
    const image = player.sample(frame('a', 'reload', i/20))
    assert.ok(!freed.has(image.key))
    await settle()
  }
  assert.ok(freed.size >= 8)
  player.dispose()
  assert.ok(freed.has('a-reload-19'))
})
