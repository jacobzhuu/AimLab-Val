import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { presentationIds, phases, recordings, resolveFrames } from '../src/assets/first-person/catalog.js'
import { byId } from '../src/gameplay/arsenal.js'
import { shopMarkup } from '../src/ui/shop.js'
import { stowDuration } from '../src/viewmodel/equipMotion.js'
import { beginReplay, createPresentation } from '../src/viewmodel/presentation.js'
import { createFramePlayer, frameIndex, frameTransform } from '../src/viewmodel/recordedFrames.js'
import { shotClip } from '../src/viewmodel/shotMotion.js'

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

test('every 3D rig follows its simulation clock through idle, exit, equip, reload and shot', () => {
  for (const id of presentationIds) {
    const project = createPresentation()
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
    const moving = { ...m, moving: 1, airborne: 1, shotAge: 0 }
    const { duration } = shotClip(moving, m.slot)
    assert.equal(project(moving, 6).phase, 'shot', id)
    moving.shotAge = duration / 2
    const shot = project(moving, 6 + moving.shotAge)
    assert.equal(shot.id, id)
    assert.equal(shot.progress, 0.5)
    moving.shotAge = duration
    const idle = project(moving, 6 + duration)
    assert.equal(idle.phase, 'idle')
    assert.equal(idle.idleTime, 0)
  }
})

test('switching repeatedly during an interrupted reload keeps one exit and draws only the final choice', () => {
  const project = createPresentation()
  assert.equal(project(motion('warden', { reload: 0.6 }), 0).phase, 'reload')
  let progress = 0
  for (const [id, age] of [['phantom', 0.75], ['classic', 0.2], ['ghost', 0.4], ['ghost', 0.9]]) {
    const exit = project(motion(id, { equipAge: age * stowDuration }), 1)
    assert.equal(exit.id, 'warden')
    assert.equal(exit.phase, 'unequip')
    progress = Math.max(progress, age)
    assert.ok(Math.abs(exit.progress - progress) < 1e-8)
  }
  const c = project(motion('ghost', { equipAge: stowDuration }), 2)
  assert.equal(c.id, 'ghost')
  assert.equal(c.phase, 'equip')
  assert.equal(c.progress, 0)
  const next = project(motion('vandal', { equipAge: stowDuration / 4 }), 3)
  assert.equal(next.id, 'ghost')
  assert.equal(next.progress, 0.25)
})

test('a paused equip seek always uses the requested item and never borrows the outgoing pose', () => {
  const project = createPresentation()
  project(motion('guardian', { inspect: .64 }), 2)
  const start = project(motion('phantom', { equipAge: .01, seekPose: true }), 0)
  assert.equal(start.phase, 'equip')
  assert.equal(start.id, 'phantom')
  assert.equal(start.progress, 0)
})

test('hidden view never flashes back during exit, including a second switch before the first draw', () => {
  const project = createPresentation()
  const scoped = motion('operator', { sniper: true, ads: 1 })
  assert.equal(project({ ...scoped, optical: 0.73 }, 0).visible, true)
  assert.equal(project({ ...scoped, optical: 0.74 }, 0.1).visible, false)
  for (const [id, age] of [['vandal', 0.03], ['sheriff', 0.01], ['sheriff', 0.04]]) {
    const state = project(motion(id, { equipAge: age }), 0.2)
    assert.equal(state.phase, 'unequip')
    assert.equal(state.id, 'operator')
    assert.equal(state.visible, false)
  }
  assert.equal(project(motion('sheriff', { equipAge: stowDuration }), 1).visible, true)
  assert.equal(project(motion('sheriff'), 2, 1).visible, false)
  assert.equal(project(motion('ghost', { equipAge: 0.01 }), 3).visible, false)
  assert.equal(project(motion('ghost', { equipAge: stowDuration }), 4, 0.5).visible, true)
})

test('the same 3D item can interrupt a shot with ads, inspection and reload in priority order', () => {
  const project = createPresentation()
  const m = motion('vandal', { left: true, legacySkin: true, shotAge: 0.02 })
  assert.equal(project(m, 0).phase, 'shot')
  for (const [phase, progress] of [['ads', 0.55], ['inspect', 0.3], ['reload', 0.12]]) {
    m[phase] = progress
    const state = project(m, 0.1)
    assert.equal(state.id, m.weaponId)
    assert.equal(state.phase, phase)
    assert.equal(state.progress, progress)
    assert.equal(state.visible, true)
  }
})

test('abilities interrupt an exit and returning to the rig starts a fresh idle', () => {
  const project = createPresentation()
  for (const override of [{ castKind: 'lift', equipAge: 0.02 }, { volleyCount: 1, equipAge: 0.02 },
    { storm: 1, blades: 5 }, { slot: 3 }]) {
    project(motion('classic'), 0)
    assert.equal(project(motion('ghost', { equipAge: 0.01 }), 1).phase, 'unequip')
    const state = project(motion('ghost', override), 2)
    assert.equal(state.phase, 'other')
    if (override.slot === 3) assert.equal(state.id, undefined)
    const back = project(motion('ghost'), 3)
    assert.equal(back.phase, 'idle')
    assert.equal(back.idleTime, 0)
  }
})

const demo = {
  vandal: { reload: { start: 3, end: 6 } },
  ghost: { equip: { start: 8, end: 9 } },
}

test('audio keeps the recorded timing while equip and reload finish on the simulation clock', () => {
  const project = createPresentation()
  const m = motion('ghost', { equipAge: stowDuration, equipDuration: 0.5 })
  assert.equal(beginReplay(m, 'equip', 1, false, demo), 1)
  assert.deepEqual(m.replay, { id: 'ghost', phase: 'equip', start: 1 + stowDuration, duration: 1 })
  assert.equal(project(m, 1 + stowDuration).phase, 'equip')
  m.equipAge = Infinity
  const settle = project(m, 1.8 + stowDuration)
  assert.equal(settle.phase, 'idle')
  assert.equal(m.replay.duration, 1)
  const w = motion('vandal', { reload: 0.4 })
  assert.equal(beginReplay(w, 'reload', 3, false, demo), 3)
  assert.equal(w.replay.start, 3)
  assert.equal(project(w, 4.5).progress, 0.4)
  w.reload = 0
  assert.equal(project(w, 5.8).phase, 'idle')
  assert.equal(w.replay.phase, 'reload')
})

test('missing or overridden audio clears a prior take without suppressing the live animation', () => {
  const project = createPresentation()
  for (const [id, options, imported] of [['ghost'], ['vandal', { legacySkin: true }], ['vandal', {}, true]]) {
    const m = motion('vandal')
    beginReplay(m, 'reload', 0, false, demo)
    assert.ok(m.replay)
    Object.assign(m, motion(id, options), { reload: 0.6 })
    assert.equal(beginReplay(m, 'reload', 1, imported, demo), undefined)
    assert.equal(m.replay, null)
    const state = project(m, 1)
    assert.equal(state.id, id)
    assert.equal(state.phase, 'reload')
    assert.equal(state.progress, 0.6)
  }
  const equip = motion('vandal', { equipAge: 0.2 })
  assert.equal(beginReplay(equip, 'equip', 2, false, demo), undefined)
  assert.equal(project(equip, 2.2).phase, 'equip')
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
