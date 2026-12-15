import { stowDuration } from './equipMotion.js'
import { skyHands } from './skyKit.js'
import { shotClip } from './shotMotion.js'

const clamp = (n) => Math.max(0, Math.min(1, n))

// Use only simulation time. A pause, a shop click or a late image decode
// cannot advance or restart a transition on a separate wall clock.
export function createPresentation() {
  let previous
  return function project(m, time, lowered = 0) {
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
        allowFrames: visible && previous.allowFrames && previous.recorded && !m.left && !lowered,
      }
      return previous
    }

    const id = m.slot === 3 ? undefined : m.weaponId
    let phase = 'other', progress = 0
    const occupied = m.castKind || m.volleyCount || skyHands(m)
    if (id && !occupied) {
      if (switching) {
        phase = 'equip'
        progress = clamp((m.equipAge - stowDuration) / Math.max(0.001, (m.equipDuration || 1) - stowDuration))
      } else if (m.reload > 0) {
        phase = 'reload'
        progress = clamp(m.reload)
      } else if (!m.inspect && !m.ads && !m.optical && !(m.shotAge < shotClip(m, m.slot)?.duration)) {
        phase = 'idle'
      }
    }
    const idleStart = phase === 'idle' && previous?.phase === phase && previous.id === id
      ? previous.idleStart : time
    const legacy = m.legacySkin && (id === 'classic' || id === 'vandal')
    previous = {
      id, phase, progress, visible, recorded: false, idleStart,
      idleTime: Math.max(0, time - idleStart),
      allowFrames: visible && !lowered && phase !== 'other' && !m.left && !legacy &&
        !(phase === 'idle' && (m.moving || m.sprint || m.airborne || m.land)),
    }
    return previous
  }
}
