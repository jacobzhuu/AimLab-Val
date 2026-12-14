import { consoleFace, hall, score, startView } from '../src/arena/layout.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, PerspectiveCamera, Raycaster, Vector3 } from 'three'
import { verticalFov } from '../src/gameplay/controller.js'
import { createPanels, deskCommand } from '../src/arena/panels.js'
import { advance, defaults, lifetimes, session, shoot, spendRound } from '../src/gameplay/training.js'
import { hallX, hallYaw, hallZ } from '../src/arena/walk.js'

test('console impacts use the normal firing interval and inventory without scoring a missed target', () => {
  const s = session('century')
  Object.assign(s, { combo: 3, shots: 4, hits: 3, ammo: 1 })
  assert.ok(spendRound(s))
  assert.equal(s.ammo, 0)
  assert.ok(s.cooldown > 0)
  assert.equal(spendRound(s, true), null)
  advance(s, s.cooldown)
  assert.equal(spendRound(s), null)
  assert.ok(spendRound(s, true))
  assert.deepEqual([s.ammo, s.combo, s.shots, s.hits], [0, 3, 4, 3])
  advance(s, s.cooldown)
  s.slot = 3
  assert.equal(spendRound(s, true), null)
})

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
  camera.position.set(0, 1.66, startView.z)
  camera.rotation.x = startView.pitch
  camera.updateMatrixWorld()
  const hall = new Group()
  hall.position.set(hallX, 0, hallZ)
  hall.rotation.y = hallYaw
  const previous = globalThis.document
  globalThis.document = { createElement: canvas }
  try {
    const panels = createPanels(hall, score.y, score.z, score.scale)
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

test('the opening view keeps the displays and rear posts aligned with reference frame 200', () => {
  const { camera, board, desk } = fixture()
  // Coordinates are read on a 1280 by 720 copy, without the housing or bevels.
  function near(point, u, v) {
    const ndc = point.project(camera)
    closeToPixel((1 + ndc.x) * 640, u)
    closeToPixel((1 - ndc.y) * 360, v)
  }
  function closeToPixel(actual, expected) {
    assert.ok(Math.abs(actual - expected) <= 5, actual + ' px vs ' + expected + ' px')
  }
  for (const [mesh, left, top, right, bottom] of [
    [board, 557, 296, 722, 338],
    [desk, 566, 468, 713, 527],
  ]) {
    const pos = mesh.geometry.attributes.position
    near(mesh.localToWorld(new Vector3().fromBufferAttribute(pos, 0)), left, top)
    near(mesh.localToWorld(new Vector3().fromBufferAttribute(pos, 3)), right, bottom)
  }
  near(new Vector3(-hall.pier, 0, hall.back + 0.57), 437, 450)
  near(new Vector3(hall.pier, 0, hall.back + 0.57), 842, 450)
})
test('only impacts on the visible front of the panel resolve its six controls and readout', () => {
  const { camera, desk, board } = fixture()
  const ray = new Raycaster()
  function sample(point) {
    ray.setFromCamera(point, camera)
    return deskCommand(ray.intersectObjects([board, desk])[0])
  }
  function project(u, v) {
    const point = new Vector3((u / 1024 - 0.5) * consoleFace.width, (0.5 - v / 400) * consoleFace.height, 0)
    return desk.localToWorld(point).project(camera)
  }
  for (const [u, v, command] of [
    [512, 108, 'start'],
    [512, 217, 'practice'],
    [77, 342, 'slower'],
    [221, 342, 'less'],
    [512, 342, 'display'],
    [803, 342, 'more'],
    [947, 342, 'faster'],
  ]) {
    const point = project(u, v)
    assert.ok(Math.abs(point.x) < 1 && Math.abs(point.y) < 1, command + ' is visible')
    assert.equal(sample(point), command)
  }
  assert.equal(sample(board.localToWorld(new Vector3()).project(camera)), undefined)
  assert.equal(sample({ x: 0, y: 0 }), undefined)
  camera.position.z = 18
  camera.updateMatrixWorld()
  assert.equal(sample(project(512, 108)), 'start')
  camera.position.set(0, 1.66, 4)
  camera.lookAt(desk.position)
  camera.updateMatrixWorld()
  assert.equal(sample(project(512, 108)), undefined)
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

test('aiming at a panel cannot highlight or redraw it, while settings and scores still update', () => {
  const { panels, settings, controls, score, versions } = fixture()
  const s = session('free')
  const draw = (hover = '') => panels.refresh(s, settings, 'playing', hover)
  draw()
  const [board, desk] = versions()
  advance(s, 2)
  draw()
  assert.deepEqual(versions(), [board, desk])
  draw('practice')
  assert.ok(controls.includes('练习'))
  assert.deepEqual(versions(), [board, desk])
  settings.sensitivity = 0.34
  settings.challenge = 'fifty'
  draw('practice')
  assert.ok(controls.includes('50 靶'))
  assert.ok(controls.some((text) => text.includes('0.34')))
  assert.deepEqual(versions(), [board, desk + 1])
  shoot(s, { hp: 100 }, 'head', true)
  draw('practice')
  assert.deepEqual(score, ['击破', '01', '命中率', '100%'])
  assert.deepEqual(versions(), [board + 1, desk + 1])
})
