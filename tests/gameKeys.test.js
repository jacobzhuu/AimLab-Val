import test from 'node:test'
import assert from 'node:assert/strict'
import { guardCanvas, protectGameplayKeys } from '../src/input/gameKeys.js'

function key(code, modifiers = {}, type = 'keydown') {
  const e = Object.assign(new Event(type, { cancelable: true }), { code, ...modifiers })
  protectGameplayKeys(e)
  return e.defaultPrevented
}

test('held crouch and game bindings cancel default browser actions, including repeats', () => {
  for (const code of [
    'KeyW',
    'KeyA',
    'KeyS',
    'KeyD',
    'Digit1',
    'Digit2',
    'Digit3',
    'Tab',
    'Space',
    'KeyF',
    'KeyP',
    'KeyR',
    'F2',
    'F3',
    'ShiftLeft',
    'ArrowLeft',
    'ArrowRight',
  ]) {
    assert.ok(key(code, { ctrlKey: true, repeat: true }), code)
    assert.ok(key(code, {}, 'keyup'), code)
  }
  assert.ok(key('ArrowLeft', { altKey: true }))
  assert.ok(key('Digit2', { metaKey: true }))
  assert.ok(key('KeyR', { metaKey: true }))
})

test('unlock, unrelated shortcuts, composition, settings and editable text remain available', () => {
  assert.equal(key('Escape'), false)
  assert.equal(key('KeyN', { ctrlKey: true }), false)
  assert.equal(key('KeyQ', { metaKey: true }), false)
  assert.equal(key('Tab', { altKey: true }), false)
  assert.equal(key('KeyW', { isComposing: true }), false)
  for (const target of [{ isContentEditable: true }, { closest: () => ({}) }]) {
    const e = new Event('keydown', { cancelable: true })
    Object.defineProperty(e, 'target', { value: target })
    protectGameplayKeys(Object.assign(e, { code: 'KeyA', ctrlKey: true }))
    assert.equal(e.defaultPrevented, false)
  }
})

test('only active play suppresses canvas defaults and handlers still receive all events', () => {
  const canvas = new EventTarget()
  let active = false
  guardCanvas(canvas, () => active)
  for (const type of [
    'mousedown',
    'mouseup',
    'wheel',
    'click',
    'dblclick',
    'contextmenu',
    'auxclick',
    'selectstart',
    'dragstart',
    'gesturestart',
    'gesturechange',
    'gestureend',
  ]) {
    let received = 0
    canvas.addEventListener(type, () => received++)
    for (active of [false, true, false]) {
      const e = Object.assign(new Event(type, { cancelable: true }), { deltaX: 5, deltaY: 0 })
      canvas.dispatchEvent(e)
      assert.equal(e.defaultPrevented, active, type)
      assert.equal(e.cancelBubble, false, type)
    }
    assert.equal(received, 3, type)
  }
  active = true
  assert.ok(canvas.dispatchEvent(new Event('pointerdown', { cancelable: true })))
})
