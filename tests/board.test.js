import { dial } from '../src/layout.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, PerspectiveCamera, Vector3 } from 'three'
import { createBoard } from '../src/board.js'

// Only the drawing surface is stubbed. Projections, the screen and the dock crate
// intersections use the same Three.js classes as the game.
function fixture(t) {
  const original = globalThis.document
  const noop = () => {}
  const context = {
    createLinearGradient: () => ({ addColorStop: noop }),
    beginPath: noop,
    arc: noop,
    fill: noop,
    stroke: noop,
    fillRect: noop,
    strokeRect: noop,
    fillText: noop,
    translate: noop,
    rotate: noop,
    drawImage: noop,
  }
  globalThis.document = { createElement: () => ({ getContext: () => context }) }
  t.after(() => {
    if (original === undefined) delete globalThis.document
    else globalThis.document = original
  })

  const hall = new Group()
  hall.position.set(1.25, 0, -2)
  hall.rotation.y = -0.087
  const board = createBoard(hall)
  const camera = new PerspectiveCamera(70, 16 / 9, 0.04, 410)
  const centre = hall.localToWorld(new Vector3(0, dial.y, dial.z))
  function place(x, y, z) {
    camera.position.copy(hall.localToWorld(new Vector3(x, y, z)))
    camera.lookAt(centre)
    camera.updateMatrixWorld()
  }
  place(0, dial.y, 28)
  // Express offsets as fractions of the displayed dial's radius, then project
  // them independently of the board's raycast code.
  function hit(x = 0, y = 0) {
    const radius = (3.66 * 294) / 1024
    const ndc = hall.localToWorld(new Vector3(x * radius, dial.y + y * radius, dial.z)).project(camera)
    return board.hit(camera, ndc.x, ndc.y)
  }
  return { board, camera, hall, place, hit }
}

test('all ten dial bands score correctly and misses leave the tally untouched', (t) => {
  const { hit } = fixture(t)
  assert.equal(hit(0.8, 0.8), null)
  for (let i = 0; i < 10; i++) {
    const result = hit(0, (i + 0.5) / 10)
    assert.equal(result.points, 10 - i)
    assert.equal(result.count, i + 1)
    assert.equal(result.mean, 10 - i / 2)
  }
  assert.equal(hit(-1.01), null)
  assert.equal(hit().total, 65)
})

test('dispersion uses only the most recent 20 marks while total and mean are cumulative', (t) => {
  const { hit, board } = fixture(t)
  hit(-0.75)
  assert.deepEqual(hit(0.75), { points: 3, count: 2, total: 6, mean: 3, spread: 75 })
  for (let i = 0; i < 18; i++) hit()
  assert.ok(hit().spread > 0)
  assert.deepEqual(hit(), { points: 10, count: 22, total: 206, mean: 206 / 22, spread: 0 })
  board.reset()
  assert.deepEqual(hit(), { points: 10, count: 1, total: 10, mean: 10, spread: 0 })
})

test('interaction range, facing, hidden maps and courtyard obstacles gate the board', (t) => {
  const { board, camera, hall, place } = fixture(t)
  assert.equal(board.near(camera), false)
  place(0, dial.y, 12)
  assert.equal(board.hit(camera), null)
  place(0, dial.y, 36)
  assert.equal(board.near(camera), false)
  assert.equal(board.hit(camera), null)
  place(5.06, 0.9, 30) // The right side crate obscures the centre.
  assert.equal(board.hit(camera), null)
  place(0, dial.y, 32)
  assert.equal(board.near(camera), true)
  camera.rotateY(Math.PI)
  assert.equal(board.hit(camera), null)
  place(0, dial.y, 32)
  hall.visible = false
  assert.equal(board.near(camera), false)
  assert.equal(board.hit(camera), null)
  hall.visible = true
  assert.equal(board.hit(camera).count, 1)
})
