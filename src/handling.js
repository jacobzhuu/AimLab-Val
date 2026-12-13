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
  h.duration = h.heat = h.rise = h.side = h.impulse = 0
}

// A tap produces a short visible impulse. The remaining bias and widening
// cone only affect subsequent samples. All offsets are relative to input,
// never accumulated into the user's pitch/yaw.
export function recovery(h) {
  if (h.time >= h.duration) return 0
  return 1 - smooth(clamp((h.time - 0.095) / (h.duration - 0.095), 0, 1))
}
export function impulse(h, slot, ads, crouch, random = Math.random) {
  const amount = recovery(h)
  const prev = h.heat * amount
  const sidearm = slot === 2
  const scale = (sidearm ? 0.6 : 1) * (1 - 0.23 * ads) * (1 - 0.15 * crouch)
  h.heat = Math.min(1, prev + (sidearm ? 0.21 : 0.166))
  h.duration = (sidearm ? 0.28 : 0.32) + 0.12 * h.heat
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
  const pulse = h.impulse * Math.exp(-24 * h.time) * rad
  return {
    pitch: up * cameraShare + pulse,
    yaw: -side * cameraShare,
    dx: side * (1 - cameraShare),
    dy: up * (1 - cameraShare),
  }
}

export function dispersion(h, motion, grounded, runningSpeed, enabled) {
  if (!enabled) return { movement: 0, repeat: 0, radius: 0 }
  const ratio = Math.min(1, h.velocity / runningSpeed)
  const movement = !grounded
    ? 7.5
    : h.landing > 0
      ? 2.5
      : ratio <= deadzone
        ? 0
        : 0.64 + (4.36 * (ratio - deadzone)) / (1 - deadzone)
  const repeat = (h.heat * recovery(h)) ** 1.45 * 1.35
  const scale = rad * (1 - 0.15 * motion.crouch) * (1 - 0.23 * motion.ads)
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
