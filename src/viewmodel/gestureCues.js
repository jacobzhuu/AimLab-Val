// Cue crossings run on the simulation clock, so a paused page never has
// detached timers. A long browser stall should not replay a whole sequence.
const reloadBeats = {
  1: [0.4, 0.9, 1.44, 1.96],
  2: [0.3, 0.61, 1.01, 1.37],
}
const inspectBeats = { 1: [0.5, 0.91], 2: [0.43, 0.9] }
const reloadNames = ['reloadLift', 'reloadTurn', 'reloadSnap', 'reloadReturn']
const inspectNames = ['inspectTurn', 'inspectReturn']
function emit(beats, names, from, to, cue, scale = 1) {
  if (!beats || !(to > from)) return
  for (let i = 0; i < beats.length; i++) {
    const t = beats[i] * scale
    if (from + 1e-9 < t && to + 1e-9 >= t && to - t < 0.12) cue(names[i], i % 2 ? 0.19 : 0.07)
  }
}
export function reloadCues(slot, prev, now, cue, duration) {
  const scale = duration ? duration / (slot === 1 ? 2.5 : 1.75) : 1
  emit(reloadBeats[slot], reloadNames, prev, now, cue, scale)
}
export function inspectCues(slot, prev, now, cue) {
  emit(inspectBeats[slot], inspectNames, prev, now, cue)
}
