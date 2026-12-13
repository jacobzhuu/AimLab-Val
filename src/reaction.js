// The recording shows 16–17 frames at 30 Hz from a break to the next
// appearance. All 30 targets were hit, so the timeouts are tuning choices.
export const lifetimes = [2.5, 1.55, 0.55]
export const reactionGap = 0.54
const warmup = 1.5

// Round zero is the lead-in. The same board formula used between targets
// then shows 30 remaining and no timeouts until the first target resolves.
export function primeReaction(s) {
  s.round = 0
  s.age = 0
  s.delay = warmup
}

// advance() has already charged this interval to the session clock. Keep
// fractional frame time at every transition. After a stall, only the final
// visibility event matters, but every missed target still counts.
export function advanceReaction(s, seconds) {
  let event
  while (seconds > 0 && !s.finished) {
    const hidden = s.delay > 0
    const until = hidden ? s.delay : lifetimes[s.level] - s.age
    if (seconds + 1e-9 < until) {
      if (hidden) s.delay -= seconds
      else s.age += seconds
      break
    }
    seconds = Math.max(0, seconds - until)
    if (!hidden) {
      s.age = lifetimes[s.level]
      s.delay = reactionGap
      s.combo = 0
      event = 'expired'
    } else if (s.round === 30) {
      s.delay = 0
      s.elapsed -= seconds
      s.finished = true
      return 'end'
    } else {
      s.round++
      s.age = s.delay = 0
      event = 'spawn'
    }
  }
  return event
}
