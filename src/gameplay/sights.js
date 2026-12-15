import { smooth, transition } from './handling.js'

// Pose times are local fits. World magnification comes in late in the draw.
// In the supplied Vandal recording the zoom ramp spans four 60 Hz intervals.
export function aimTime(weapon) {
  switch (weapon.id) {
    case 'operator': return 0.25
    case 'outlaw': return 0.23
    case 'marshal': return 0.2
    case 'ares': return 0.267
    case 'odin': return 0.265
    case 'warden': return 0.19
    default: return weapon.category === 'smg' ? 0.14 : 0.16
  }
}

export function zoomProgress(progress, weapon) {
  // The long lens appears only once the raised model reaches the centre.
  // Holding the full magnification through the entire lift exaggerates the
  // remaining return, especially on an automatic re-entry.
  if (weapon.category === 'sniper') {
    const duration = weapon.id === 'operator' ? 0.067 : 0.05
    return smooth(Math.max(0, 1 - (1 - progress) * aimTime(weapon) / duration))
  }
  if (weapon.category === 'heavy') {
    // Same final magnification, different delay between raising the model
    // and the first change in the background scale.
    const opticalTime = weapon.id === 'ares' ? 0.11 : 0.23
    return smooth(Math.max(0, 1 - (1 - progress) * aimTime(weapon) / opticalTime))
  }
  const t = Math.max(0, 1 - (1 - progress) * aimTime(weapon) * 15)
  // The measured visual scale progresses almost linearly in the last 67 ms.
  return t
}

// Sample the hit and cooldown at the original zoom, then present the flash
// in the new view. Do not reset the held input, the chosen zoom or the kick.
export function afterShotSight(control, motion, weapon, state) {
  if (weapon.category !== 'sniper') return
  if (weapon.id === 'outlaw' && state.ammo > 0) return
  control.adsProgress = motion.ads = motion.optical = 0
}

// Return how much of the current step is still blocked before raising a sight.
// These clocks are sampled BEFORE advancing inventory and skill timers.
export function sightDelay(weapon, state, motion, draw, lock) {
  let cycle = 0
  if (weapon.category === 'sniper' && state.ammo === 0) {
    // No early return before auto-reload. The scoped Marshal cooldown
    // outlasts its unscoped interval, so use the actual remaining clock.
    cycle = state.cooldown
  } else if (motion.shotAge < 1 / weapon.rate && (weapon.id === 'operator' || weapon.id === 'marshal')) {
    cycle = state.cooldown - aimTime(weapon)
  }
  return Math.max(0, draw, lock, state.reload, cycle)
}

export function advanceSight(control, motion, weapon, aim, delay, dt) {
  const open = aim && weapon.zoom > 1
  const blocked = open ? Math.min(dt, delay) : dt
  const duration = aimTime(weapon)
  const closing = weapon.category === 'sniper' || weapon.category === 'heavy' ? 0.115 : duration
  const start = transition(control.adsProgress, false, blocked, closing)
  control.adsProgress = transition(start, true, dt - blocked, duration)
  motion.ads = smooth(control.adsProgress)
  motion.optical = zoomProgress(control.adsProgress, weapon)
  return open && delay <= dt
}
