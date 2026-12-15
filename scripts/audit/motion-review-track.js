// Keep each source PTS. A short hold separates actions in the review only.
// Replaying the real idle after each action exposes the seam at frame precision.
export function reviewTrack(entries) {
  const frames = []
  const starts = {}
  let duration = 0
  function append(phase) {
    const clip = entries[phase]
    if (!clip) return
    starts[phase] ??= frames.length
    clip.times.forEach((time, index) => frames.push({ phase, index, time: duration + time }))
    duration += Math.max(phase === 'idle' ? 0.65 : 0, clip.end - clip.start)
  }
  append('idle')
  for (const phase of ['equip', 'reload']) {
    if (!entries[phase]) continue
    append(phase)
    append('idle')
  }
  append('unequip')
  return { frames, starts, duration }
}

export function indexAt(frames, seconds) {
  let low = 0, high = frames.length
  while (low < high) {
    const mid = (low + high) >>> 1
    if (frames[mid].time <= seconds) low = mid + 1
    else high = mid
  }
  return Math.max(0, low - 1)
}
