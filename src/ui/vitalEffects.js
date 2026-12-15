import { respawnDelay } from '../gameplay/vitals.js'

function ease(time, start, end) {
  const u = Math.min(1, Math.max(0, (time - start) / (end - start)))
  return u * u * (3 - 2 * u)
}

// Both the camera and the overlay sample the same clock. Pausing, even
// halfway through a fall, doesn't let a separate CSS animation race ahead.
export function vitalEffects({ hp, loss, age, spawnAge, cause }) {
  const dead = hp === 0
  if (!dead && age >= 0.72 && spawnAge >= 0.36) return null
  const voided = cause === 'void'
  const intensity = dead ? 1 : Math.min(1, 0.45 + loss / 100)
  const flash = intensity * (1 - ease(age, 0.035, 0.56)) ** 2
  const kick = age < 0.4 ? Math.sin(age * 22) * Math.exp(-age * 10) * intensity : 0
  const collapse = dead ? ease(age, 0.04, 0.64) : 0
  const settle = dead && !voided ? 0.045 * Math.sin(Math.PI * ease(age, 0.64, 0.87)) : 0
  // Lose sight of the terrain sooner when falling beneath the island.
  const fade = dead
    ? Math.max(voided ? 0.66 * ease(age, 0, 0.63) : 0, ease(age, 0.93, respawnDelay - 0.08))
    : 1 - ease(spawnAge, 0, 0.36)
  return {
    flash,
    kick,
    collapse,
    settle,
    fade,
    voided,
    dead,
    progress: dead ? Math.min(1, age / respawnDelay) : 0,
    hands: dead ? ease(age, 0, 0.27) : 0,
    hud: dead ? 1 - ease(age, 0.06, 0.34) : 1 - fade,
    message: dead ? ease(age, 0.22, 0.45) * (1 - ease(age, 1.28, 1.55)) : 0,
    loss: loss * (1 - ease(age, 0.16, 0.72)),
  }
}
