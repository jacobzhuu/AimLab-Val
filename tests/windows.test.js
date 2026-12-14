import test from 'node:test'
import assert from 'node:assert/strict'
import { BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, Scene } from 'three'
import { hallDepth, isWindows, setDragListener } from '../src/input/windows.js'

test('the Windows path requires a positive platform match', () => {
  for (const platform of ['Win32', 'Win64', 'Windows']) assert.ok(isWindows({ platform }))
  for (const platform of ['MacIntel', 'iPhone', 'Linux x86_64', '']) assert.ok(!isWindows({ platform }))
  assert.ok(!isWindows({ platform: 'Win32', userAgentData: { platform: 'macOS' } }))
  assert.ok(isWindows({ userAgentData: { platform: 'Windows' } }))
})

test('locked motion skips drag callbacks and switching back restores a single listener', () => {
  const canvas = new EventTarget()
  let drags = 0, moves = 0
  const drag = () => drags++
  canvas.addEventListener('pointermove', drag)
  canvas.addEventListener('mousemove', () => moves++)
  const pointer = new Event('pointermove')
  const mouse = new Event('mousemove')
  for (const mode of ['raw', 'standard']) {
    setDragListener(canvas, drag, mode)
    for (let i = 0; i < 8000; i++) {
      canvas.dispatchEvent(pointer)
      canvas.dispatchEvent(mouse)
    }
    assert.equal(drags, 0)
  }
  assert.equal(moves, 16000)
  for (const mode of ['touch', 'touch', 'window']) setDragListener(canvas, drag, mode)
  canvas.dispatchEvent(pointer)
  assert.equal(drags, 1)
})

test('hall depth reuses exact large faces without changing collision, colour or shadows', () => {
  const hall = new Group()
  new Scene().add(hall)
  hall.rotation.y = 0.19
  hall.position.set(1, 0, -4)
  const geometry = new BufferGeometry()
  const vertices = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0.1, 0]
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setIndex([2, 1, 0, 0, 1, 3])
  const wall = new Mesh(geometry, new MeshBasicMaterial())
  const shifted = wall.clone()
  shifted.position.x = 2
  const overlay = new Mesh(geometry, new MeshBasicMaterial({ transparent: true }))
  const hidden = wall.clone()
  hidden.visible = false
  hall.add(wall, shifted, overlay, hidden)
  const depth = hallDepth(hall, hall.children)
  hall.parent.add(depth)
  hall.parent.updateMatrixWorld()
  assert.deepEqual([...depth.geometry.attributes.position.array], [0, 1, 0, 1, 0, 0, 0, 0, 0])
  assert.deepEqual([...geometry.index.array], [2, 1, 0, 0, 1, 3])
  assert.ok(depth.matrixWorld.equals(wall.matrixWorld))
  assert.equal(hall.children.length, 4)
  assert.equal(depth.material.colorWrite, false)
  assert.equal(depth.material.depthWrite, true)
  assert.equal(depth.castShadow, false)
  assert.ok(depth.renderOrder < wall.renderOrder)
})
