import test from 'node:test'
import assert from 'node:assert/strict'
import { createMouseLock } from '../src/input/mouseLock.js'
import { turnScale } from '../src/gameplay/controller.js'

function fixture() {
  const doc = new EventTarget()
  const events = []
  const requests = []
  const canvas = {
    ownerDocument: doc,
    requestPointerLock(options) {
      const task = Promise.withResolvers()
      requests.push({ ...task, options })
      return task.promise
    },
  }
  function change(element) {
    doc.pointerLockElement = element
    doc.dispatchEvent(new Event('pointerlockchange'))
  }
  doc.exitPointerLock = () => change(null)
  const lock = createMouseLock(canvas, {
    ready: (mode) => events.push(mode),
    lost: () => events.push('lost'),
    denied: (reason) => events.push(reason),
  })
  return { canvas, doc, change, events, requests, lock }
}

for (const raw of [false, true]) {
  const mode = raw ? 'raw' : 'standard'
  test(mode + ' input waits for ownership and keeps the same turn after Esc', async () => {
    const { canvas, change, events, requests, lock } = fixture()
    const settings = { sensitivity: 0.4, adsScale: 1 }
    const measure = () => (lock.held ? (1000 * turnScale(settings, 0, false) * 180) / Math.PI : 0)
    lock.request(raw)
    lock.request(!raw)
    assert.equal(requests.length, 1)
    requests[0].resolve()
    await requests[0].promise
    change({})
    assert.equal(measure(), 0)
    assert.ok(lock.pending)
    change(canvas)
    const initial = measure()
    assert.ok(Math.abs(initial - 28) < 1e-9)
    change(null)
    change(null)
    assert.equal(measure(), 0)
    lock.request(raw)
    assert.deepEqual(
      requests.map((r) => r.options),
      Array(2).fill(raw ? { unadjustedMovement: true } : undefined),
    )
    change(canvas)
    requests[1].resolve()
    await requests[1].promise
    assert.equal(measure(), initial)
    lock.release()
    assert.equal(lock.held, false)
    assert.deepEqual(events, [mode, 'lost', mode])
  })
}

test('an Esc cooldown or unavailable raw input never silently switches modes', async () => {
  const { lock, requests, events } = fixture()
  for (const name of ['NotAllowedError', 'NotSupportedError']) {
    lock.request(true)
    const task = requests.at(-1)
    task.reject(new DOMException('', name))
    await assert.rejects(task.promise, { name })
    assert.equal(lock.held || lock.pending, false)
  }
  assert.deepEqual(events, ['retry', 'unsupported'])
  assert.deepEqual(
    requests.map((r) => r.options),
    Array(2).fill({ unadjustedMovement: true }),
  )
})

test('a late permission grant after blur or cancellation releases the pointer without starting', async () => {
  for (const hidden of [true, false]) {
    const { lock, doc, requests, canvas, events, change } = fixture()
    lock.request()
    if (hidden) doc.hidden = true
    else lock.release()
    change(canvas)
    requests[0].resolve()
    await requests[0].promise
    assert.equal(doc.pointerLockElement, null)
    assert.equal(lock.pending || lock.held, false)
    assert.deepEqual(events, [])
  }
})

test('old errors cannot cancel a new pending request or break an established lock', async () => {
  const { lock, requests, events, doc, canvas, change } = fixture()
  lock.request(true)
  lock.release()
  lock.request()
  requests[0].reject(new Error('canceled'))
  await assert.rejects(requests[0].promise)
  doc.dispatchEvent(new Event('pointerlockerror'))
  assert.ok(lock.pending)
  doc.pointerLockElement = canvas
  requests[1].resolve()
  await requests[1].promise
  change(canvas)
  doc.dispatchEvent(new Event('pointerlockerror'))
  assert.ok(lock.held)
  assert.deepEqual(events, ['standard'])
  lock.release()
})

test('a delayed grant cannot satisfy a different request or change the active mouse mode', async () => {
  const { lock, requests, events, canvas, change, doc } = fixture()
  lock.request(true)
  lock.release()
  lock.request(false)
  change(canvas)
  requests[0].resolve()
  await requests[0].promise
  assert.ok(lock.pending && !lock.held)
  requests[1].reject(new Error('not granted'))
  await assert.rejects(requests[1].promise)
  assert.deepEqual(events, ['retry'])
  assert.equal(doc.pointerLockElement, null)
})

test('event-only browsers rely on lock events and do not claim confirmed raw input', () => {
  const { lock, events, doc, canvas, change } = fixture()
  canvas.requestPointerLock = () => {}
  lock.request(true)
  doc.dispatchEvent(new Event('pointerlockerror'))
  assert.equal(lock.pending, false)
  lock.request(true)
  change(canvas)
  assert.ok(lock.held)
  lock.release()
  assert.deepEqual(events, ['retry', 'standard'])
})

test('missing and throwing implementations leave no pending request', () => {
  const { canvas, events, lock } = fixture()
  delete canvas.requestPointerLock
  lock.request()
  canvas.requestPointerLock = () => {
    throw new DOMException('', 'SecurityError')
  }
  lock.request()
  assert.equal(lock.held || lock.pending, false)
  assert.deepEqual(events, ['unavailable', 'retry'])
})

test('an inactive browser document prompts for focus, not a change in sensitivity', async () => {
  const { lock, requests, events } = fixture()
  lock.request()
  requests[0].reject(new DOMException('inactive', 'WrongDocumentError'))
  await assert.rejects(requests[0].promise)
  assert.deepEqual(events, ['focus'])
  assert.equal(lock.held || lock.pending, false)
})
