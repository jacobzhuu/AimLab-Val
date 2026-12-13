// Only the document can confirm that the pointer belongs to this canvas.
// Escape, a failed request and a normal menu exit are separate transitions.
export function createMouseLock(canvas, { ready, lost, denied }) {
  const doc = canvas.ownerDocument
  let attempt = null
  let active = false
  const ownsPointer = () => doc.pointerLockElement === canvas

  function settle() {
    if (attempt) clearTimeout(attempt.timeout)
    attempt = null
  }
  function release() {
    settle()
    active = false
    if (ownsPointer()) doc.exitPointerLock()
  }
  function changed() {
    if (!ownsPointer()) {
      if (active) {
        active = false
        lost()
      }
      return
    }
    if (active) return
    // Permission may finish after blur, cancellation or a timeout.
    if (!attempt || doc.hidden) return release()
    if (attempt.promise && !attempt.granted) return
    const mode = attempt.mode
    settle()
    active = true
    ready(mode)
  }
  function fail(ticket, reason) {
    if (attempt !== ticket) return
    settle()
    if (ownsPointer()) doc.exitPointerLock()
    denied(reason)
  }
  function request(raw = false) {
    if (attempt || active) return
    if (!canvas.requestPointerLock) return denied('unavailable')
    if (ownsPointer() || doc.hidden) return denied('retry')
    const ticket = { mode: raw ? 'raw' : 'standard', promise: false }
    attempt = ticket
    ticket.timeout = setTimeout(() => fail(ticket, 'retry'), 4000)
    const reject = (error) => {
      if (error?.name === 'WrongDocumentError') return fail(ticket, 'focus')
      fail(ticket, raw && error?.name === 'NotSupportedError' ? 'unsupported' : 'retry')
    }
    try {
      // Never change the mouse acceleration policy to recover from an Esc
      // cooldown. The next click retries exactly the selected mode.
      const result = raw
        ? canvas.requestPointerLock({ unadjustedMovement: true })
        : canvas.requestPointerLock()
      if (result?.then) {
        ticket.promise = true
        result.then(() => {
          ticket.granted = true
          if (attempt === ticket && ownsPointer()) changed()
        }, reject)
      } else {
        // Event-only implementations can silently ignore the raw option.
        ticket.mode = 'standard'
      }
    } catch (error) {
      reject(error)
    }
  }
  doc.addEventListener('pointerlockchange', changed)
  doc.addEventListener('pointerlockerror', () => {
    // An old event cannot identify which request failed. Prefer the current
    // request's own rejection when the browser supplies a Promise.
    if (attempt && !attempt.promise) fail(attempt, 'retry')
  })
  return {
    request,
    release,
    get pending() {
      return !!attempt
    },
    get held() {
      return active && ownsPointer()
    },
  }
}
