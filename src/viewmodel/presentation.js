import takes from '../assets/first-person/audio/takes.json' with { type: 'json' }
import { stowDuration } from './equipMotion.js'
import { skyHands } from './skyKit.js'
import { shotClip } from './shotMotion.js'

const clamp = (n) => Math.max(0, Math.min(1, n))

// The captured audio owns its own tail, never the visible pose. For example
// free practice can use the sound's duration, while a timed exercise can
// finish its animation early without holding the hands on a recorded frame.
export function beginReplay(m, phase, time, imported = false, catalog = takes) {
  const id = m.weaponId
  const custom = imported || (m.legacySkin && (id === 'classic' || id === 'vandal'))
  const clip = !custom && m.slot !== 3 && catalog[id]?.[phase]
  m.replay = clip ? {
    id, phase, start: time + (phase === 'equip' ? stowDuration : 0),
    duration: clip.end - clip.start,
  } : null
  return m.replay?.duration
}

// The same rig stays on screen for every gesture. A rapid second switch
// retargets the incoming pose, without swapping the outgoing model early.
export function createPresentation() {
  let previous
  return function project(m, time, lowered = 0) {
    const visible = lowered < 1 && !(m.sniper && (m.optical ?? m.ads) >= .74)
    const switching = Number.isFinite(m.equipAge) && !m.volleyCount && !m.castKind
    if (switching && m.equipAge < stowDuration && previous && !m.seekPose) {
      const exit = previous.phase === 'unequip' ? previous.progress : 0
      previous = {
        id: previous.id, phase: 'unequip', visible: previous.visible && visible,
        progress: Math.max(exit, clamp(m.equipAge / stowDuration)),
      }
      return previous
    }

    const id = m.slot === 3 ? undefined : m.weaponId
    let phase = 'other', progress = 0
    if (id && !m.castKind && !m.volleyCount && !skyHands(m)) {
      if (switching) {
        phase = 'equip'
        progress = clamp((m.equipAge - stowDuration) / Math.max(.001, (m.equipDuration || 1) - stowDuration))
      } else if (m.reload > 0) {
        phase = 'reload'
        progress = clamp(m.reload)
      } else if (m.inspect > 0) {
        phase = 'inspect'
        progress = clamp(m.inspect)
      } else if (m.ads || m.optical) {
        phase = 'ads'
        progress = clamp(m.ads || m.optical)
      } else {
        const clip = shotClip(m, m.slot)
        if (m.shotAge >= 0 && m.shotAge < clip?.duration) {
          phase = 'shot'
          progress = m.shotAge / clip.duration
        } else phase = 'idle'
      }
    }
    const sameIdle = phase === 'idle' && previous?.phase === phase && previous.id === id
    const idleStart = sameIdle ? previous.idleStart : time
    previous = { id, phase, progress, visible, idleStart, idleTime: Math.max(0, time - idleStart) }
    return previous
  }
}
