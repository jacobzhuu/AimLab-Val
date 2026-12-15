// The captured mix already includes its stereo placement and room tail.
// Play it once through the existing master bus, at its original rate.
async function decode(context, take) {
  const url = take.url
  let bytes
  if (url.startsWith('data:') && Uint8Array.fromBase64) {
    bytes = Uint8Array.fromBase64(url.slice(url.indexOf(',') + 1)).buffer
  } else {
    const response = await fetch(url)
    if (!response.ok) throw Error('Missing audio')
    bytes = await response.arrayBuffer()
  }
  return context.decodeAudioData(bytes)
}

export function createRecordedAudio(context, bus, catalog, load = decode) {
  const cache = new Map()
  const shots = new Set()
  let playing, generation = 0

  // Bound decoded memory by distinct takes, not the number of key presses.
  // An active source retains its own buffer even after cache eviction.
  function prepare(take) {
    if (!take) return
    let entry = cache.get(take)
    if (entry) cache.delete(take)
    else {
      entry = {}
      entry.ready = load(context, take).then(
        buffer => { entry.buffer = buffer },
        () => { entry.failed = true },
      )
    }
    cache.set(take, entry)
    if (cache.size > 12) cache.delete(cache.keys().next().value)
    return entry
  }

  function warm(id) {
    const set = catalog[id]
    if (set) for (const take of Object.values(set)) prepare(take)
  }

  function start(buffer, take, anchor, done) {
    const now = context.currentTime
    const when = anchor + (take.offset ?? 0)
    // Late decodes and resumes seek directly to the matching video time.
    const offset = Math.max(0, now - when)
    if (offset >= buffer.duration) return
    const source = context.createBufferSource()
    const gate = context.createGain()
    gate.gain.value = take.gain ?? 1
    source.buffer = buffer
    source.connect(gate).connect(bus)
    function stop() {
      gate.gain.setTargetAtTime(0, context.currentTime, 0.002)
      source.stop(context.currentTime + 0.012)
    }
    source.onended = () => {
      source.onended = null
      source.disconnect()
      gate.disconnect()
      done(stop)
    }
    source.start(Math.max(now, when), offset)
    return stop
  }

  function stopAction() {
    generation++
    playing?.stop?.()
    playing = null
  }

  function stopAll() {
    stopAction()
    for (const stop of shots) stop()
    shots.clear()
  }

  function has(replay) {
    const take = catalog[replay?.id]?.[replay?.phase]
    return !!take && !cache.get(take)?.failed
  }

  function sync(replay, clock) {
    if (!has(replay) || clock >= replay.start + replay.duration) {
      if (playing) stopAction()
      return
    }
    const now = context.currentTime
    const anchor = now - (clock - replay.start)
    const continuing = playing?.replay === replay
    if (continuing) {
      // Wait for the output clock to recover before seeking. Rescheduling
      // on every render during a stalled audio callback makes a stutter.
      const drift = Math.abs(anchor - playing.anchor)
      if (playing.corrected || drift < 0.075) return
      const elapsed = now - playing.checkTime
      if (elapsed < 0.08) return
      const stable = Math.abs(anchor - playing.checkAnchor) < 0.025
      playing.checkTime = now
      playing.checkAnchor = anchor
      if (!stable) return
    }
    stopAction()
    const action = playing = { replay, anchor, corrected: continuing, checkTime: now, checkAnchor: anchor }
    const take = catalog[replay.id][replay.phase]
    const entry = prepare(take)
    function play() {
      if (playing !== action || !entry.buffer) return
      action.stop = start(entry.buffer, take, anchor, () => { action.stop = null })
    }
    if (entry.buffer) play()
    else entry.ready.then(play)
  }

  function fire({ weaponId: id, legacySkin, burst }) {
    if (legacySkin && (id === 'classic' || id === 'vandal')) return false
    const take = catalog[id]?.[burst ? 'burst' : 'fire']
    if (!take) return false
    const entry = prepare(take)
    if (entry.failed) return false
    const anchor = context.currentTime
    const ticket = generation
    function play() {
      if (generation !== ticket || !entry.buffer || context.currentTime - anchor > 0.06) return
      if (shots.size >= 8) {
        const first = shots.values().next().value
        first()
        shots.delete(first)
      }
      // A cold decode must retain the transient instead of seeking past it.
      const stop = start(entry.buffer, take, context.currentTime, done => shots.delete(done))
      if (stop) shots.add(stop)
    }
    if (entry.buffer) play()
    else entry.ready.then(play)
    return true
  }

  return { warm, has, sync, fire, stopAction, stopAll }
}
