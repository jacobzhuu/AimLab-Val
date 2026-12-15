import { individualBeatTime, individualSteps } from './individualMotion.js'

// Simulation ages, in seconds. The caller mirrors the stereo position just
// like the other hand gestures. Never enqueue a future sound on a timer.
const beats = {
  bucky: [[0.32, 'buckySweep', 0.04], [0.53, 'buckySettle', 0.15]],
  marshal: [[0.32, 'marshalSweep', 0.24], [0.51, 'marshalSettle', 0.11]],
}

function crossed(from, to, at) {
  return from + 1e-9 < at && to + 1e-9 >= at && to - at < 0.12
}

export function cycleCues(motion, from, to, cue) {
  const id = motion.weaponId
  if (!Object.hasOwn(beats, id) || !(to > from) || !(from >= 0) || motion.seekPose ||
      motion.slot !== 1 || !motion.shotCount || motion.swap || Number.isFinite(motion.equipAge) ||
      motion.inspect || motion.reload || motion.castKind || motion.volleyCount ||
      (motion.blades > 0 && motion.storm > 0.02)) return
  for (const [at, name, pan] of beats[id]) {
    if (crossed(from, to, at)) cue(name, pan)
  }
}

// Return true when the individual gesture owns the interval, even between
// beats. The free preview has a full recording and never layers these cues.
export function individualReloadCues(motion, from, to, cue) {
  const { weaponId: id, reloadDuration: duration } = motion
  if (motion.slot !== 1 || !Object.hasOwn(beats, id)) return false
  if (motion.replay?.phase === 'reload' || motion.seekPose || !(duration > 0) || !(to > from)) return true
  const count = individualSteps(id, duration)
  for (let i = 0; i < count; i++) {
    if (crossed(from, to, individualBeatTime(id, i, count))) {
      if (id === 'bucky') cue('reloadBucky', 0.04)
      else cue('reloadMarshal', 0.21)
    }
  }
  return true
}
