import { byId } from './arsenal.js'
import { responses, sampleCurve, spreadProgress } from './recoil.js'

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
  const h = { velocity: 0, landing: 0, adsProgress: 0, crouchProgress: 0 }
  releaseKick(h)
  return h
}

export function releaseKick(h) {
  h.time = Infinity
  h.weaponId = ''
  h.stack = h.precisionStack = h.sequence = h.shotAds = 0
  h.turnFrom = h.turnAge = h.turnDuration = h.direction = 0
  h.hold = h.duration = h.heat = h.rise = h.side = h.impulse = h.decay = h.carryPitch = 0
  h.tap = 4
}

export function recovery(h) {
  if (h.time >= h.duration) return 0
  return 1 - smooth(clamp((h.time - h.hold) / (h.duration - h.hold), 0, 1))
}

// Tap efficiency affects accumulated inaccuracy independently of camera motion.
// The exact transfer function is not public. Preserve the end-of-recovery time.
function spreadRetention(h) {
  return recovery(h) ** (1 + (h.tap - 4) * 0.1)
}

export const movementThreshold = (weapon) => weapon?.deadzone ?? deadzone

function directionAt(h) {
  if (!h.turnDuration) return h.direction
  const phase = smooth(Math.min(1, (h.turnAge + h.time) / h.turnDuration))
  return h.turnFrom + (h.direction - h.turnFrom) * phase
}

function lateral(h, profile, scale, random, carry) {
  if (!profile.width) return 0
  if (!carry) {
    h.direction = random() < 0.5 ? -1 : 1
    h.turnAge = h.turnDuration = 0
  } else {
    const before = directionAt(h)
    h.turnAge += h.time
    // A switch is a chance per eligible shot. The switch clock controls
    // travel to the opposite side and never forces a periodic reversal.
    if (h.sequence > profile.protect && h.turnAge >= h.turnDuration && random() < profile.chance) {
      h.turnFrom = before
      h.direction *= -1
      h.turnAge = 0
      h.turnDuration = profile.turn
    }
  }
  const drift = smooth(clamp((h.stack - 2) / 5, 0, 1))
  return drift * profile.width * (0.88 + random() * 0.12) * scale
}

// Sample the old camera position just before a click, then start the next
// impulse there. The recovery clock, not the last rendered frame, drives it.
function sidearmPitch(h, profile, retention) {
  const index = (h.time / h.decay) * (profile.trace.length - 1)
  return h.impulse * sampleCurve(profile.trace, index) + h.carryPitch * retention
}

function outlawPitch(h, profile) {
  // The accuracy clock ends just before the final 30 Hz sample. Fit
  // only the last segment to that boundary to avoid a one-pixel step.
  const last = profile.lens.length - 2
  const i = h.time * 30 <= last ? h.time * 30 : last + (h.time - last / 30) / (h.duration - last / 30)
  const hip = sampleCurve(profile.hip, i)
  const lens = sampleCurve(profile.lens, i)
  return h.rise * (hip + (lens - hip) * h.shotAds) + h.carryPitch * Math.max(0, 1 - h.time / h.hold)
}

export function impulse(h, slot, ads, crouch, random = Math.random, weapon, grounded = true, grouped = false) {
  const w = weapon ?? (slot === 2 ? byId.classic : byId.vandal)
  const p = responses[w.id]
  if (!p) return
  const carry = h.weaponId === w.id ? recovery(h) : 0
  const burst = !!w.burst && (grouped || ads >= 1)
  const heavy = w.category === 'heavy'
  const ratio = h.velocity / (w.speed ?? byId.classic.speed)
  const running = ratio > 0.52
  const pitch = !grounded && w.id === 'spectre' ? 1.5 : running ? w.runPitch ?? 1 : 1
  const yaw = w.id === 'spectre' && (running || !grounded) ? 1.5 : 1
  const sight = w.category === 'sniper' ? 1 : 1 - 0.2 * ads
  const vertical = (heavy ? 1 : sight) * pitch * (1 - (heavy ? 0.4 : 0.12) * crouch)
  const crouchYaw = w.id === 'vandal' && ratio <= deadzone ? 0.15 : 0.12
  const horizontal = sight * yaw * (1 - (heavy ? 0.4 : crouchYaw) * crouch)
  // Physical timing and the discrete sequence number serve different roles.
  // In particular, partial recovery must not silently shorten the protected run.
  const remaining = carry ? spreadRetention(h) : 0
  if (p.trace && carry) h.carryPitch = Math.min(p.carry * vertical, sidearmPitch(h, p, carry))
  else if (w.id === 'outlaw' && carry) h.carryPitch = outlawPitch(h, p)
  else h.carryPitch = 0
  h.shotAds = ads
  h.sequence = carry ? h.sequence + 1 : 1
  h.stack = Math.min(p.rise.length - 1, h.stack * carry + 1)
  h.precisionStack = Math.min(14, h.precisionStack * remaining + 1)
  h.heat = spreadProgress(w, h.precisionStack, burst)
  const rise = sampleCurve(p.rise, h.stack)
  h.rise = (p.adsRise ? rise + ads * (sampleCurve(p.adsRise, h.stack) - rise) : rise) * vertical
  if (burst && w.id === 'stinger') h.rise *= h.sequence <= w.burst ? 0.68 : 1.08
  const damping = heavy && h.sequence > 8 ? 0.74 : 1
  h.side = lateral(h, p, horizontal * damping, random, carry)
  h.impulse = p.pulse * vertical
  h.decay = p.decay
  h.weaponId = w.id
  h.tap = w.tap ?? 4
  h.duration = p.returnTime ?? w.recovery
  if (p.chainTime) h.duration += (p.chainTime - h.duration) * Math.min(1, h.stack - 1)
  if (burst) h.duration = w.recovery
  const gap = burst ? 1 / w.burstRate : 1 / (w.rate + ((w.adsRate ?? w.rate) - w.rate) * ads)
  // Keep continuous fire on its sampled curve. The slow single-shot profiles
  // can recover fully between shots; burst intervals include the group gap.
  h.hold = gap >= h.duration ? 0.115 : Math.max(p.hold ?? 0.114, gap)
  if (burst && h.sequence % w.burst === 0) h.hold = w.burst / w.adsRate - (w.burst - 1) / w.burstRate
  if (p.scopedDecay) {
    h.hold = 0.016
    h.duration = gap
    h.decay = p.decay + (p.scopedDecay - p.decay) * ads
    h.side = p.yaw * horizontal
    h.direction = 1
  }
  if (heavy) {
    // A tap settles before the longer return of a sustained sequence.
    h.duration = p.decay + (p.settle - p.decay) * Math.min(1, (h.stack - 1) / 6)
  }
  if (w.id === 'outlaw') {
    // Fit the public 2.25° peak and the community's ~2.14° earliest
    // second shot with a 150 ms return segment.
    h.hold = 1 / w.rate - 0.02
    h.duration = h.hold + w.recovery
    h.side = p.yaw * horizontal
    h.direction = 1
  }
  h.time = 0
}

export function horizontalKick(h) {
  return h.side ? directionAt(h) * h.side : 0
}

export function offsets(h, ads, enabled) {
  if (!enabled || h.time >= h.duration) return { pitch: 0, yaw: 0, dx: 0, dy: 0 }
  const recover = recovery(h)
  const up = h.rise * recover * rad
  const side = horizontalKick(h) * recover * rad
  const cameraShare = 0.46 + 0.54 * ads
  const profile = responses[h.weaponId]
  if (profile.scopedDecay) {
    const back = Math.max(0, 1 - h.time / h.decay) * rad
    return { pitch: h.rise * back, yaw: -h.side * back, dx: 0, dy: 0 }
  }
  if (h.weaponId === 'outlaw') {
    const yaw = -h.side * Math.max(0, 1 - h.time / h.hold) * rad
    return { pitch: outlawPitch(h, profile) * rad, yaw, dx: 0, dy: 0 }
  }
  if (profile.pulseShape) {
    const tail = Math.min(1, (h.duration - h.time) / (h.duration - 0.055))
    const pulse = h.impulse * sampleCurve(profile.pulseShape, h.time * 60)
    const yaw = horizontalKick(h) * tail * rad
    return {
      pitch: (pulse + h.rise * tail) * rad,
      yaw: -yaw * (0.46 + 0.04 * ads),
      dx: yaw * 0.54 * (1 - ads),
      dy: up * 0.38 * (1 - ads),
    }
  }
  // A measured trace already includes the camera's share of the lift.
  // Only the remaining, off-centre component belongs in the projected ray.
  const pitch = profile.trace
    ? sidearmPitch(h, profile, recover) * rad
    : up * cameraShare + h.impulse * (1 - smooth(clamp(h.time / h.decay, 0, 1))) * rad
  return {
    pitch,
    yaw: -side * cameraShare,
    dx: side * (1 - cameraShare),
    dy: up * (1 - cameraShare),
  }
}

function movementPenalty(ratio, [low, walk, run], threshold) {
  if (ratio <= threshold) return 0
  if (ratio <= 0.34) return (low * (ratio - threshold)) / (0.34 - threshold)
  if (ratio <= 0.52) return low + ((walk - low) * (ratio - 0.34)) / 0.18
  return walk + ((run - walk) * (ratio - 0.52)) / 0.48
}

export function dispersion(h, motion, grounded, runningSpeed, enabled, weapon) {
  if (!enabled) return { movement: 0, repeat: 0, radius: 0 }
  const ratio = Math.min(1, h.velocity / runningSpeed)
  const { ads, crouch } = motion
  if (!weapon) weapon = byId[motion.weaponId] ?? (motion.slot === 2 ? byId.classic : byId.vandal)
  if (!weapon.moveSpread) return { movement: 0, repeat: 0, radius: 0 }
  const mix = (hip, scoped) => hip + (scoped - hip) * ads
  const stance = 1 - crouch * (1 - mix(weapon.crouchScale, weapon.adsCrouchScale))
  const first = mix(weapon.spread, weapon.adsSpread)
  const sustained = mix(weapon.maxSpread, weapon.adsMaxSpread)
  let deviation = (sustained - first) * h.heat * spreadRetention(h)
  // The Classic right-click nominal peak is 6°. The fastest legal third
  // volley samples about 5.78° after the curve begins returning at 0.1 s.
  if (weapon.peakSpread && h.weaponId === weapon.id && h.heat >= 1 && h.time < h.hold) {
    const t = clamp((h.time - 0.1) / (h.hold - 0.1), 0, 1)
    deviation += (weapon.peakSpread - sustained) * (1 - smooth(t))
  }
  const movement = grounded
    ? (h.landing > 1e-9 ? 7 : 0) + movementPenalty(ratio, weapon.moveSpread, movementThreshold(weapon))
    : weapon.moveSpread[3]
  return {
    movement: movement * rad,
    repeat: Math.max(0, deviation) * stance * rad,
    radius: (movement + (first + deviation) * stance) * rad,
  }
}

// Uniform area when moving. A stationary sample is weighted toward the centre.
export function sampleRadius(value, movement) {
  return movement > 0 ? Math.sqrt(value) : value ** 0.76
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
