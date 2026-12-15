import { recordings } from '../assets/first-person/catalog.js'
import { stowDuration } from './equipMotion.js'
import { skyHands } from './skyKit.js'
import { shotClip } from './shotMotion.js'

const clamp = (n) => Math.max(0, Math.min(1, n))
function capture(m, imported, catalog) {
  const id = m.weaponId
  if (m.slot === 3 || m.left || imported || (m.legacySkin && (id === 'classic' || id === 'vandal'))) return
  if (catalog[id]?.idle) return catalog[id]
}

// The final settling frames can outlast the inventory timer. An input
// that takes the hands away cancels this track without extending that timer.
export function beginReplay(m, phase, time, imported = false, catalog = recordings) {
  const clip = capture(m, imported, catalog)?.[phase]
  m.replay = clip ? {
    id: m.weaponId, phase, start: time + (phase === 'equip' ? stowDuration : 0),
    duration: clip.end - clip.start,
  } : null
  return m.replay?.duration
}

// Use only simulation time. A pause, a shop click or a late image decode
// cannot advance or restart a transition on a separate wall clock.
export function createPresentation(catalog = recordings) {
  let previous
  return function project(m, time, lowered = 0, imported = false) {
    const visible = lowered < 1 && !(m.sniper && (m.optical ?? m.ads) >= 0.74)
    const switching = Number.isFinite(m.equipAge) && !m.volleyCount && !m.castKind
    if (switching && m.equipAge < stowDuration && previous) {
      // A second switch during the exit retargets the next draw. Keep the
      // last *presented* item and its visibility, even across same-slot buys.
      const exiting = previous.phase === 'unequip'
      const progress = Math.max(exiting ? previous.progress : 0, clamp(m.equipAge / stowDuration))
      previous = {
        id: previous.id, phase: 'unequip', progress,
        visible: previous.visible && visible, recorded: false,
        holdLast: !catalog[previous.id]?.unequip,
        allowFrames: visible && previous.allowFrames && previous.recorded && !m.left && !lowered,
      }
      return previous
    }

    const id = m.slot === 3 ? undefined : m.weaponId
    const set = capture(m, imported, catalog)
    let phase = 'other', progress = 0
    const occupied = m.castKind || m.volleyCount || skyHands(m)
    if (id && !occupied) {
      if (set && (switching || m.reload || (!m.inspect && !m.ads && !m.optical))) {
        // Never expose the alternate rig for a single shot, a footstep or
        // a gap in the capture. Keep the same right-hand image throughout.
        const replay = m.replay
        if (replay?.id === id && time + 1e-9 < replay.start + replay.duration) {
          phase = replay.phase
          progress = clamp((time - replay.start) / replay.duration)
        } else phase = 'idle'
      } else if (switching) {
        phase = 'equip'
        progress = clamp((m.equipAge - stowDuration) / Math.max(0.001, (m.equipDuration || 1) - stowDuration))
      } else if (m.reload > 0) {
        phase = 'reload'
        progress = clamp(m.reload)
      } else if (!m.inspect && !m.ads && !m.optical && !(m.shotAge < shotClip(m, m.slot)?.duration)) {
        phase = 'idle'
      }
    }
    const allowFrames = !!set && visible && !lowered && phase !== 'other'
    const sameIdle = phase === 'idle' && previous?.phase === phase && previous.id === id &&
      previous.allowFrames === allowFrames
    const idleStart = sameIdle ? previous.idleStart : time
    previous = {
      id, phase, progress, visible, recorded: false, idleStart, allowFrames,
      idleTime: Math.max(0, time - idleStart),
    }
    return previous
  }
}
