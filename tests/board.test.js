import { dial, selector, floaters } from '../src/arena/layout.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, PerspectiveCamera, Vector3 } from 'three'
import { createBoard } from '../src/targets/board.js'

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
    clearRect: noop,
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
  const centre = hall.localToWorld(new Vector3(dial.x, dial.y, dial.z))
  function place(x, y, z) {
    camera.position.copy(hall.localToWorld(new Vector3(x, y, z)))
    camera.lookAt(centre)
    camera.updateMatrixWorld()
  }
  place(7, dial.y, dial.z)
  // Express offsets as fractions of the displayed dial's radius, then project
  // them independently of the board's raycast code.
  function hit(x = 0, y = 0) {
    const radius = dial.radius
    const ndc = hall
      .localToWorld(new Vector3(dial.x, dial.y + y * radius, dial.z + x * radius))
      .project(camera)
    return board.hit(camera, ndc.x, ndc.y)
  }
  function aim(x, y, z, type) {
    const point = hall.localToWorld(new Vector3(x, y, z)).project(camera)
    return board.hit(camera, point.x, point.y, type)
  }
  const press = (row) => aim(selector.x, selector.y + (3 - row) * selector.h * 0.136, selector.z)
  return { board, camera, hall, place, hit, aim, press }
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
  const { hit, board, place } = fixture(t)
  place(11.4, 1.75, dial.z) // Clear the near edge of the table.
  hit(0, -0.75)
  assert.deepEqual(hit(0, 0.75), { points: 3, count: 2, total: 6, mean: 3, spread: 75 })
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
  place(17, dial.y, dial.z)
  assert.equal(board.near(camera), false)
  assert.equal(board.hit(camera), null)
  place(10.5, 0.9, 41.5) // The right side crate obscures the centre.
  assert.equal(board.hit(camera), null)
  place(11, dial.y, dial.z)
  assert.equal(board.near(camera), true)
  camera.rotateY(Math.PI)
  assert.equal(board.hit(camera), null)
  place(11, dial.y, dial.z)
  hall.visible = false
  assert.equal(board.near(camera), false)
  assert.equal(board.hit(camera), null)
  hall.visible = true
  assert.equal(board.hit(camera).count, 1)
})

test('the independent panel moves the entire carriage, holds the marks and clears on request', (t) => {
  const { board, hit, place, press, aim } = fixture(t)
  place(10.35, 1.66, 37.95)
  assert.equal(hit().points, 10)
  for (const [i, d] of [5, 10, 20, 30, 50].entries()) {
    assert.deepEqual(press(i), { kind: 'control', distance: d, robot: false })
    board.update(2, 1)
    assert.equal(aim(dial.x + d - 5, dial.y, dial.z).points, 10)
  }
  assert.equal(aim(dial.x + 45, dial.y, dial.z).count, 7)
  press(5)
  assert.equal(aim(dial.x + 45, dial.y, dial.z).count, 1)
  press(1)
  assert.equal(press(6).robot, true)
  board.update(2, 3)
  const bot = () => aim(dial.x + 5 - 0.58, 1.85, dial.z + 2.66)
  assert.equal(bot().kind, 'robot')
  assert.equal(bot().combo, 2)
  board.update(2.1, 5.1)
  assert.equal(bot().combo, 1)
  press(6)
  assert.equal(bot(), null)
  board.restart()
  assert.equal(hit().count, 1)
})
test('aerial targets disappear individually and return after a delay', (t) => {
  const { board, aim, place, hit } = fixture(t)
  place(9.75, 1.66, 36.9)
  const attempt = () => aim(...floaters[1].slice(0, 3))
  assert.equal(attempt().kind, 'floating')
  assert.equal(attempt(), null)
  assert.equal(hit().count, 1)
  board.update(2.51, 4)
  assert.equal(attempt().kind, 'floating')
})

test('the five hanging plates are independent from the seven patrolling drones', (t) => {
  const { board, hall } = fixture(t)
  const plates = hall.getObjectsByProperty('name', 'floating')
  const drones = hall.getObjectsByProperty('name', 'drone')
  assert.equal(plates.length, 5)
  assert.equal(drones.length, 7)
  const start = drones.map((d) => d.position.clone())
  const rotor = drones[0].getObjectByName('rotor')
  board.update(1.3, 1.3)
  assert.notEqual(rotor.rotation.y, 0)
  const later = drones.map((d) => d.position.clone())
  for (const [i, p] of later.entries()) assert.ok(Math.hypot(p.x - start[i].x, p.z - start[i].z) > 0.5)
  for (const [i, plate] of plates.entries()) {
    const [x, y, z] = floaters[i]
    assert.equal(plate.position.x, x)
    assert.equal(plate.position.z, z)
    assert.ok(Math.abs(plate.position.y - y) < 0.061)
  }
  board.update(0, 60)
  for (const [i, drone] of drones.entries()) assert.ok(drone.position.equals(later[i]))
  board.restart()
  for (const [i, drone] of drones.entries()) assert.ok(drone.position.equals(start[i]))
  for (let n = 0; n < 156; n++) board.update(1 / 120, n / 120)
  for (const [i, drone] of drones.entries()) assert.ok(drone.position.distanceTo(later[i]) < 1e-8)
})

test('the moving drone, its selectable mesh and its respawn stay in sync', (t) => {
  const { board, hall, aim, place } = fixture(t)
  place(8, 2.5, 37)
  const drone = hall.getObjectByName('drone')
  const old = drone.position.toArray()
  board.update(2, 2)
  assert.equal(aim(...old), null)
  assert.equal(aim(...drone.position.toArray())?.kind, 'drone')
  assert.equal(drone.visible, false)
  board.update(2, 4)
  assert.equal(aim(...drone.position.toArray()), null)
  board.update(0.51, 4.51)
  assert.equal(drone.visible, true)
  assert.equal(aim(...drone.position.toArray())?.kind, 'drone')
})

test('the carriage counts the selected mode and range instead of assuming primary damage', (t) => {
  const { board, place, press, aim } = fixture(t)
  place(10.35, 1.66, 37.95)
  press(6)
  const bot = (d, type) => aim(dial.x + d - 5 - 0.58, 1.85, dial.z + 2.66, type)
  assert.equal(bot(5, 'side').damage, 78)
  assert.equal(bot(5, 'burst').damage, 156)
  press(4)
  board.update(2.2, 3)
  assert.equal(bot(50, 'side').damage, 66)
  assert.equal(bot(50, 'pulse').damage, 226)
})

test('nearby melee hits respect carriage facing without activating distant controls', (t) => {
  const { place, press, aim, camera, hall } = fixture(t)
  place(10.35, 1.66, 37.95)
  press(6)
  const x = dial.x - 0.58
  const z = dial.z + 2.66
  const bot = () => aim(x, 1.85, z, 'heavy')
  assert.equal(bot(), null)
  place(x - 1.45, 1.66, z)
  assert.equal(bot().damage, 75)
  place(x + 0.4, 1.66, z)
  camera.lookAt(hall.localToWorld(new Vector3(x, 1.85, z)))
  camera.updateMatrixWorld()
  assert.equal(bot().damage, 225)
  place(selector.x - 1, selector.y, selector.z)
  assert.equal(aim(selector.x, selector.y, selector.z, 'slash'), null)
})
