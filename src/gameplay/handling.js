import { byId } from './arsenal.js'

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
    hold: 0,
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
  h.hold = h.duration = h.heat = h.rise = h.side = h.impulse = 0
}

// Keep the immediate camera jolt separate from the slower bias carried
// into later samples. Nothing writes back to the user's pitch or yaw.
export function recovery(h) {
  if (h.time >= h.duration) return 0
  const hold = h.hold || (h.primary ? 0.114 : 0.095)
  return 1 - smooth(clamp((h.time - hold) / (h.duration - hold), 0, 1))
}

// An original, bounded angular response. The first few shots are almost
// vertical. A sustained burst follows a direction instead of redrawing a
// random horizontal offset on every frame.
const lift = [0, 0.105, 0.44, 1.03, 1.82, 2.75, 3.53, 4.04, 4.34, 4.45]
function primaryImpulse(h, ads, crouch, random, response) {
  const carried = h.primary ? recovery(h) : 0
  const scale = (1 - 0.2 * ads) * (1 - 0.12 * crouch) * response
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
// Animation and recoil envelopes are fitted locally. Accuracy endpoints,
// movement penalties and clock rates come from the same rows as the shop.
const response = {
  shorty: 2.4, frenzy: 1.55, ghost: 0.87, bandit: 1.48, sheriff: 2.5,
  stinger: 1.12, spectre: 0.8, bucky: 2.2, judge: 1.45, bulldog: 0.94,
  guardian: 1.42, phantom: 0.88, warden: 1.32, marshal: 1.7, operator: 2.6,
  ares: 0.96, odin: 1.08,
}

export function impulse(h, slot, ads, crouch, random = Math.random, weapon) {
  const strength = response[weapon?.id] ?? 1
  if (slot === 1) {
    primaryImpulse(h, ads, crouch, random, strength)
    h.duration = weapon?.recovery ?? (weapon?.category === 'sniper' ? 0.55 : 0.375)
    if (weapon?.id === 'outlaw') {
      h.rise = 4
      h.heat = 1
      h.hold = weapon.recovery
      h.duration = h.hold + 0.35
    }
    return
  }
  if (h.primary) releaseKick(h)
  const amount = recovery(h)
  const prev = h.heat * amount
  const scale = strength * 0.6 * (1 - 0.23 * ads) * (1 - 0.15 * crouch)
  h.heat = Math.min(1, prev + 0.21)
  h.duration = weapon?.recovery ?? (0.28 + 0.12 * h.heat)
  if (weapon?.id === 'classicBurst') {
    h.heat = Math.min(1, 0.275 + prev * 3)
    h.duration = 0.92
  }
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

function movementPenalty(ratio, [low, walk, run]) {
  if (ratio <= deadzone) return 0
  if (ratio <= 0.34) return (low * (ratio - deadzone)) / (0.34 - deadzone)
  if (ratio <= 0.52) return low + ((walk - low) * (ratio - 0.34)) / 0.18
  return walk + ((run - walk) * (ratio - 0.52)) / 0.48
}
export function dispersion(h, motion, grounded, runningSpeed, enabled, weapon) {
  if (!enabled) return { movement: 0, repeat: 0, radius: 0 }
  const ratio = Math.min(1, h.velocity / runningSpeed)
  const heat = h.heat * recovery(h)
  const { ads, crouch } = motion
  if (!weapon) weapon = byId[motion.weaponId] ?? (motion.slot === 2 ? byId.classic : byId.vandal)
  if (!weapon.moveSpread) return { movement: 0, repeat: 0, radius: 0 }
  const mix = (hip, scoped) => hip + (scoped - hip) * ads
  const stance = 1 - crouch * (1 - mix(weapon.crouchScale, weapon.adsCrouchScale))
  const first = mix(weapon.spread, weapon.adsSpread)
  const sustained = mix(weapon.maxSpread, weapon.adsMaxSpread)
  let deviation = (sustained - first) * heat ** (weapon.slot === 2 ? 1.45 : 1.65)
  if (weapon.id === 'warden' && h.stack > 0) {
    const follow = h.stack <= 1 ? 0.2 : h.stack <= 2 ? 0.5
      : 0.5 + (weapon.maxSpread - 0.5) * Math.min(1, (h.stack - 2) / 5)
    deviation = (follow - weapon.spread) * recovery(h)
  }
  const movement = grounded
    ? Math.max(h.landing > 0 ? 2.5 : 0, movementPenalty(ratio, weapon.moveSpread))
    : weapon.moveSpread[3]
  return {
    movement: movement * rad,
    repeat: Math.max(0, deviation) * stance * rad,
    radius: (movement + (first + deviation) * stance) * rad,
  }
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
