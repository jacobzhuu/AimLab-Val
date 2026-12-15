// User gestures unlock audio. Keep only the current item's decoded takes.
// Offsets are measured from the first visible frame in source seconds.
export function createReviewAudio(takes, decode, report, create = () => new AudioContext()) {
  let context, current, active
  let samples = {}

  function stop() {
    active?.node?.stop()
    active = null
  }

  function prepare(id) {
    context ??= create()
    if (context.state === 'suspended') context.resume().catch(report)
    if (current === id) return
    stop()
    current = id
    samples = {}
    for (const [phase, take] of Object.entries(takes[id] ?? {})) {
      if (take) samples[phase] = decode(context, id, phase).catch(error => {
        if (id === current) report(error)
        return null
      })
    }
  }

  function sync(phase, elapsed, rate) {
    const take = takes[current]?.[phase]
    if (!take) return stop()
    if (active?.take === take && active.rate === rate) return
    stop()
    const cue = active = { take, rate }
    const requested = context.currentTime
    samples[phase].then(buffer => {
      if (cue !== active || !buffer) return
      const now = context.currentTime
      const offset = elapsed - (take.offset || 0) + (now - requested) * rate
      if (offset >= buffer.duration) return
      const node = cue.node = context.createBufferSource()
      node.buffer = buffer
      node.playbackRate.value = rate
      node.connect(context.destination)
      node.start(now + Math.max(0, -offset / rate), Math.max(0, offset))
    }).catch(report)
  }

  return { prepare, sync, stop }
}
