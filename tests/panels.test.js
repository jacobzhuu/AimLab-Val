import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, PerspectiveCamera, Vector3 } from 'three'
import { verticalFov } from '../src/controller.js'
import { createPanels } from '../src/panels.js'
import { advance, defaults, lifetimes, session, shoot } from '../src/training.js'
import { hallX, hallYaw, hallZ } from '../src/walk.js'

// Record the visible text of each canvas, leaving Three.js projection, ray casts
// and texture upload versions intact. Each full background fill starts a new frame.
function canvas() {
  const texts = []
  const context = {
    createLinearGradient: () => ({ addColorStop() {} }),
    fillText(text) {
      texts.push(text)
    },
    fillRect(x, y, w, h) {
      if (!x && !y && w === surface.width && h === surface.height) texts.length = 0
    },
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
    strokeRect() {},
    setLineDash() {},
  }
  const surface = { texts, getContext: () => context }
  return surface
}

function fixture() {
  const camera = new PerspectiveCamera(verticalFov(16 / 9), 16 / 9, 0.04, 410)
  camera.position.set(0, 1.66, 10.34)
  camera.updateMatrixWorld()
  const hall = new Group()
  hall.position.set(hallX, 0, hallZ)
  hall.rotation.y = hallYaw
  const previous = globalThis.document
  globalThis.document = { createElement: canvas }
  try {
    const panels = createPanels(hall, 4.61, -1.02 + 0.243)
    const [board, desk] = hall.children
    const settings = { ...defaults, sensitivity: 0.33, challenge: 'reflex' }
    return {
      panels,
      camera,
      board,
      desk,
      settings,
      score: board.material.map.image.texts,
      controls: desk.material.map.image.texts,
      versions: () => [board.material.map.version, desk.material.map.version],
    }
  } finally {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  }
}

test('entry camera reaches all seven desk buttons but not the scoreboard or a distant desk', () => {
  const { panels, camera, desk, board } = fixture()
  function project(u, v) {
    const point = new Vector3((u / 1024 - 0.5) * 1.88, (0.5 - v / 400) * 0.736, 0)
    return desk.localToWorld(point).project(camera)
  }
  for (const [u, v, command] of [
    [512, 108, 'start'],
    [512, 217, 'practice'],
    [77, 342, 'slower'],
    [221, 342, 'less'],
    [512, 342, 'settings'],
    [803, 342, 'more'],
    [947, 342, 'faster'],
  ]) {
    const point = project(u, v)
    assert.ok(Math.abs(point.x) < 1 && Math.abs(point.y) < 1, command + ' is visible')
    assert.equal(panels.interact(camera, point), command)
  }
  assert.equal(panels.interact(camera, board.localToWorld(new Vector3()).project(camera)), '')
  assert.equal(panels.interact(camera, { x: 0, y: 0 }), '')
  camera.position.z = 18
  camera.updateMatrixWorld()
  assert.equal(panels.interact(camera, project(512, 108)), '')
})

test('score columns and desk actions follow practice, time limits and target goals', () => {
  const { panels, settings, score, controls } = fixture()
  for (const [mode, columns] of [
    ['free', ['命中率', '75%']],
    ['move', ['命中率', '75%']],
    ['time', ['倒计时', '00:48']],
    ['drill', ['倒计时', '00:33']],
    ['fifty', ['用时', '00:12', '剩余', '48']],
    ['century', ['用时', '00:12', '剩余', '98']],
  ]) {
    const s = { ...session(mode), kills: 2, hits: 3, shots: 4, elapsed: 12.2 }
    panels.refresh(s, settings, 'playing', '')
    assert.deepEqual(score, ['击破', '02', ...columns], mode)
    assert.ok(controls.includes(mode === 'free' || mode === 'move' ? '开始' : '退出'))
    assert.ok(controls.includes('练习'))
  }
})

test('reaction scoreboard counts each resolved target once, including hits, timeouts and final delay', () => {
  const { panels, settings, score, controls, versions } = fixture()
  const s = session('reflex')
  panels.refresh(s, settings, 'playing', '')
  assert.deepEqual(score, ['击破', '00', '剩余', '30'])
  assert.ok(controls.includes('退出'))
  const digits = (n) => String(n).padStart(2, '0')
  for (let i = 1; i <= 30; i++) {
    if (i % 2) shoot(s, { hp: 100 }, 'head', true)
    else assert.equal(advance(s, lifetimes[s.level]), 'expired')
    panels.refresh(s, settings, 'playing', '')
    assert.deepEqual(score, ['击破', digits(Math.ceil(i / 2)), '剩余', digits(30 - i)])
    const [before] = versions()
    assert.equal(advance(s, s.delay), i === 30 ? 'end' : 'spawn')
    panels.refresh(s, settings, s.finished ? 'done' : 'playing', '')
    assert.equal(versions()[0], before)
  }
  assert.deepEqual(score, ['击破', '15', '剩余', '00'])
  assert.ok(controls.includes('开始'))
})

test('only changed screens request texture uploads on hover, edits and score changes', () => {
  const { panels, settings, controls, score, versions } = fixture()
  const s = session('free')
  const draw = (hover = '') => panels.refresh(s, settings, 'playing', hover)
  draw()
  const [board, desk] = versions()
  advance(s, 2)
  draw()
  assert.deepEqual(versions(), [board, desk])
  draw('practice')
  assert.ok(controls.includes('重置练习'))
  assert.deepEqual(versions(), [board, desk + 1])
  settings.sensitivity = 0.34
  settings.challenge = 'fifty'
  draw('practice')
  assert.ok(controls.includes('50 靶'))
  assert.ok(controls.some((text) => text.includes('0.34')))
  assert.deepEqual(versions(), [board, desk + 2])
  shoot(s, { hp: 100 }, 'head', true)
  draw('practice')
  assert.deepEqual(score, ['击破', '01', '命中率', '100%'])
  assert.deepEqual(versions(), [board + 1, desk + 2])
})
