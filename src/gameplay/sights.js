import { smooth, transition } from './handling.js'

// Pose times are local fits. World magnification comes in late in the draw.
// In the supplied Vandal recording the zoom ramp spans four 60 Hz intervals.
export function aimTime(weapon) {
  switch (weapon.id) {
    case 'operator': return 0.25
    case 'outlaw': return 0.23
    case 'marshal': return 0.2
    case 'warden': return 0.19
    default: return weapon.category === 'smg' ? 0.14 : 0.16
  }
}

export function zoomProgress(progress, weapon) {
  if (weapon.category === 'sniper') return smooth(progress)
  const t = Math.max(0, 1 - (1 - progress) * aimTime(weapon) * 15)
  // The measured visual scale progresses almost linearly in the last 67 ms.
  return t
}

// Return how much of the current step is still blocked before raising a sight.
// These clocks are sampled BEFORE advancing inventory and skill timers.
export function sightDelay(weapon, state, motion, draw, lock) {
  let cycle = 0
  if (motion.shotAge < 1 / weapon.rate) {
    if (weapon.id === 'operator' || weapon.id === 'marshal') cycle = state.cooldown - aimTime(weapon)
    if (weapon.id === 'outlaw' && !state.ammo) cycle = state.cooldown
  }
  return Math.max(0, draw, lock, state.reload, cycle)
}

export function advanceSight(control, motion, weapon, aim, delay, dt) {
  const open = aim && weapon.zoom > 1
  const blocked = open ? Math.min(dt, delay) : dt
  const duration = aimTime(weapon)
  const closing = weapon.category === 'sniper' ? 0.115 : duration
  const start = transition(control.adsProgress, false, blocked, closing)
  control.adsProgress = transition(start, true, dt - blocked, duration)
  motion.ads = smooth(control.adsProgress)
  motion.optical = zoomProgress(control.adsProgress, weapon)
  return open && delay <= dt
}
