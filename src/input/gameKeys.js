// Physical bindings work across keyboard layouts, including Ctrl + movement
// when Ctrl is held for crouching. Do not blanket-block all browser shortcuts.
const bindings = new Set([
  ...Array.from('WASDVYRFGTCQEXMBOPLKZ', (letter) => 'Key' + letter),
  'Digit1',
  'Digit2',
  'Digit3',
  'F2',
  'F3',
  'Tab',
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ShiftLeft',
  'ShiftRight',
  'ControlLeft',
  'ControlRight',
  'AltLeft',
  'AltRight',
])

export function protectGameplayKeys(e) {
  if (
    !bindings.has(e.code) ||
    e.isComposing ||
    e.target?.isContentEditable ||
    e.target?.closest?.('input, textarea, select, [role="textbox"]')
  )
    return
  if ((e.altKey && e.code === 'Tab') || (e.metaKey && ['Tab', 'Space', 'KeyQ', 'KeyM'].includes(e.code)))
    return
  if (e.cancelable) e.preventDefault()
}

export function guardCanvas(canvas, active) {
  // Keep event delivery intact for multi-button presses and window mouseup.
  // In particular, canceling pointerdown would suppress compatibility mouse events.
  function guard(e) {
    if (active() && e.cancelable) e.preventDefault()
  }
  for (const type of [
    'mousedown',
    'mouseup',
    'click',
    'dblclick',
    'auxclick',
    'contextmenu',
    'selectstart',
    'dragstart',
    'wheel',
    'gesturestart',
    'gesturechange',
    'gestureend',
  ])
    canvas.addEventListener(type, guard, { capture: true, passive: false })
}
