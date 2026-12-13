// All aim error is in angular units. Projection into the current camera is
// the last step, so neither pixel density nor a resize can alter the result.
const rad = Math.PI / 180
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
export const deadzone = 0.275
export const settleAfterLanding = 0.225

export const smooth = (t) => t * t * (3 - 2 * t)
export function transition(t, target, dt, duration) {
  const change = dt / duration
  return target ? Math.min(1, t + change) : Math.max(0, t - change)
}

export function handling() {
  return {
    time: Infinity,
    duration: 0,
    heat: 0,
    primary: false,
    stack: 0,
    sinceTurn: 0,
    direction: 0,
    rise: 0,
    side: 0,
    impulse: 0,
    velocity: 0,
    landing: 0,
    adsProgress: 0,
    crouchProgress: 0,
  }
}
export function releaseKick(h) {
  h.time = Infinity
  h.primary = false
  h.stack = h.sinceTurn = h.direction = 0
  h.duration = h.heat = h.rise = h.side = h.impulse = 0
}

// Keep the immediate camera jolt separate from the slower bias carried
// into later samples. Nothing writes back to the user's pitch or yaw.
export function recovery(h) {
  if (h.time >= h.duration) return 0
  const hold = h.primary ? 0.114 : 0.095
  return 1 - smooth(clamp((h.time - hold) / (h.duration - hold), 0, 1))
}

// An original, bounded angular response. The first few shots are almost
// vertical. A sustained burst follows a direction instead of redrawing a
// random horizontal offset on every frame.
const lift = [0, 0.105, 0.44, 1.03, 1.82, 2.75, 3.53, 4.04, 4.34, 4.45]
function primaryImpulse(h, ads, crouch, random) {
  const carried = h.primary ? recovery(h) : 0
  const scale = (1 - 0.2 * ads) * (1 - 0.12 * crouch)
  const previous = h.stack * carried
  h.stack = Math.min(lift.length - 1, previous + 1)
  const i = Math.min(lift.length - 2, Math.floor(h.stack))
  h.rise = (lift[i] + (lift[i + 1] - lift[i]) * (h.stack - i)) * scale
  if (!carried) {
    h.direction = random() < 0.5 ? -1 : 1
    h.sinceTurn = 0
  } else {
    h.sinceTurn += h.time
  }
  if (h.stack > 6 && (h.sinceTurn >= 0.6 || random() < 0.1)) {
    h.direction *= -1
    h.sinceTurn = 0
  }
  const drift = smooth(clamp((h.stack - 2) / 5, 0, 1))
  const target = h.direction * drift * (1.36 + random() * 0.18) * scale
  h.side = h.side * carried * 0.52 + target * 0.48
  h.impulse = (0.62 + 0.08 * drift) * scale
  h.heat = Math.min(1, h.stack / 7)
  h.duration = 0.375
  h.primary = true
  h.time = 0
}
export function impulse(h, slot, ads, crouch, random = Math.random) {
  if (slot === 1) return primaryImpulse(h, ads, crouch, random)
  if (h.primary) releaseKick(h)
  const amount = recovery(h)
  const prev = h.heat * amount
  const scale = 0.6 * (1 - 0.23 * ads) * (1 - 0.15 * crouch)
  h.heat = Math.min(1, prev + 0.21)
  h.duration = 0.28 + 0.12 * h.heat
  h.rise = Math.min(4.4 * scale, h.rise * amount + (0.31 + 0.65 * prev) * scale)
  h.side = clamp(h.side * amount * 0.86 + (random() * 2 - 1) * prev ** 2 * scale * 1.1, -1.55, 1.55)
  h.impulse = (0.27 + prev * 0.14) * scale
  h.time = 0
}
export function offsets(h, ads, enabled) {
  if (!enabled || h.time >= h.duration) return { pitch: 0, yaw: 0, dx: 0, dy: 0 }
  const recover = recovery(h)
  const up = h.rise * recover * rad
  const side = h.side * recover * rad
  const cameraShare = 0.46 + 0.54 * ads
  const falloff = h.primary ? 1 - smooth(clamp(h.time / 0.093, 0, 1)) : Math.exp(-24 * h.time)
  const pulse = h.impulse * falloff * rad
  return {
    pitch: up * cameraShare + pulse,
    yaw: -side * cameraShare,
    dx: side * (1 - cameraShare),
    dy: up * (1 - cameraShare),
  }
}

function movementPenalty(ratio) {
  if (ratio <= deadzone) return 0
  if (ratio <= 0.34) return (0.8 * (ratio - deadzone)) / (0.34 - deadzone)
  if (ratio <= 0.52) return 0.8 + (2.2 * (ratio - 0.34)) / 0.18
  return 3 + (3 * (ratio - 0.52)) / 0.48
}
export function dispersion(h, motion, grounded, runningSpeed, enabled) {
  if (!enabled) return { movement: 0, repeat: 0, radius: 0 }
  const ratio = Math.min(1, h.velocity / runningSpeed)
  const heat = h.heat * recovery(h)
  const { ads, crouch } = motion
  if (motion.slot === 1) {
    const first = (0.25 - 0.04 * crouch) * (1 - ads) + (0.157 - 0.027 * crouch) * ads
    const maximum = 1 + 0.02 * ads - 0.15 * crouch
    const movement = grounded ? Math.max(h.landing > 0 ? 2.5 : 0, movementPenalty(ratio)) : 10
    const repeat = (maximum - first) * heat ** 1.65
    // The chart shows extra error only. First-shot spread still affects
    // the projected reticle and the actual sample.
    return { movement: movement * rad, repeat: repeat * rad, radius: (first + repeat + movement) * rad }
  }
  const movement = !grounded
    ? 7.5
    : h.landing > 0
      ? 2.5
      : ratio <= deadzone
        ? 0
        : 0.64 + (4.36 * (ratio - deadzone)) / (1 - deadzone)
  const repeat = heat ** 1.45 * 1.35
  const scale = rad * (1 - 0.15 * crouch) * (1 - 0.23 * ads)
  return { movement: movement * scale, repeat: repeat * scale, radius: (movement + repeat) * scale }
}

export function projectError(camera, angleX, angleY) {
  const yScale = 1 / Math.tan((camera.fov * rad) / 2)
  return { dx: (Math.tan(angleX) * yScale) / camera.aspect, dy: Math.tan(angleY) * yScale }
}

// Advance through a held input at its actual deadlines. Discarding the
// remainder even once per shot would change cadence with display refresh.
export function playInterval(delta, step, untilReady, repeat) {
  let left = delta
  while (left > 1e-9) {
    const wait = untilReady()
    const part = Math.min(left, 0.05, wait > 0 ? wait : Infinity)
    step(part)
    left -= part
    if (untilReady() <= 1e-9) repeat()
  }
}

// Distance calibration corrects only constant gain. It cannot remove
// OS acceleration, and never changes the preference without Apply.
export function calibratedSensitivity(current, measured, target) {
  if (
    ![current, measured, target].every(Number.isFinite) ||
    Math.abs(measured) < 1 ||
    target <= 0 ||
    target > 720
  )
    return null
  const value = Math.round(((current * target) / Math.abs(measured)) * 1000) / 1000
  return value >= 0.01 && value <= 3 ? value : null
}
