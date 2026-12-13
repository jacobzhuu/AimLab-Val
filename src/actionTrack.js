// The clip clock is part of simulation time. Contacts and sounds remain
// aligned in slow frames and freeze together in menus.
export const tideTimings = {
  draw: {
    duration: 0.5,
    cues: [
      [0.29, 'tideCatch', -1],
      [0.37, 'tideCatch', 1],
    ],
  },
  light: {
    duration: 0.46,
    contact: 0.15,
    cues: [
      [0.08, 'tideLight'],
      [0.15, 'contact'],
    ],
  },
  heavy: {
    duration: 0.86,
    contact: 0.342,
    cues: [
      [0.09, 'tideSpin', -1],
      [0.272, 'tideHeavy'],
      [0.342, 'contact'],
      [0.59, 'tideCatch', 1],
    ],
  },
  inspect: {
    duration: 3.2,
    cues: [
      [0.53, 'tideSpin', -1],
      [1.04, 'tideCatch', -1],
      [1.46, 'tideSpin', 1],
      [1.97, 'tideCatch', 1],
      [2.5, 'tideSpin', -1],
      [2.76, 'tideCatch', 1],
    ],
  },
}
export const createTrack = () => ({ clip: '', time: 0, side: 1, serial: 0, index: 0, chain: 0, queue: '' })
export function cancelTrack(track) {
  track.clip = track.queue = ''
  track.index = track.time = track.chain = 0
}
export function startTrack(track, clip) {
  const timing = tideTimings[clip]
  if (!timing) throw new Error('Unknown animation ' + clip)
  track.index = track.time = 0
  track.queue = ''
  track.clip = clip
  track.side = clip === 'light' && track.chain > 0 ? -track.side : 1
  track.chain = clip === 'light' ? timing.duration + 0.39 : 0
  track.serial++
  return timing.duration
}
export function advanceTrack(track, dt, cue) {
  track.chain = Math.max(0, track.chain - dt)
  if (!track.clip) return
  const { duration, cues } = tideTimings[track.clip]
  track.time += dt
  while (track.index < cues.length && track.time + 1e-9 >= cues[track.index][0]) {
    const [, name, side = track.side] = cues[track.index++]
    cue(name, side, track.clip)
    if (!track.clip) return
  }
  if (track.time + 1e-9 >= duration) track.clip = ''
}
export function projectTrack(track, m) {
  m.tideId = track.serial
  m.tideClip = track.clip
  m.tidePhase = track.clip ? Math.min(1, track.time / tideTimings[track.clip].duration) : 0
  m.tideSide = track.side
  m.heavy = track.clip === 'heavy'
  m.cut = m.heavy || track.clip === 'light' ? m.tidePhase : 0
  m.swing = track.side * Math.sin(Math.PI * m.cut)
  m.inspect = track.clip === 'inspect' ? m.tidePhase : 0
}

const durations = { cloud: 0.3, lift: 0.6, dash: 0.59, prime: 0.24, storm: 1.02 }
export function resetCasting(m) {
  Object.assign(m, {
    castKind: '',
    castTime: 0,
    castProgress: 0,
    castDuration: 0,
    summon: 0,
    dashX: 0,
    dashZ: 1,
    glide: 0,
    surge: 0,
    primed: 0,
    volley: 0,
    volleyProgress: 1,
    volleyCount: 0,
    volleyAll: false,
    volleySide: 1,
    returnPulse: 0,
    ability: 0,
  })
}
export function startCasting(m, kind, right, forward, resume) {
  if (kind === 'prime' && m.castKind) return
  m.castKind = kind
  m.castTime = m.castProgress = 0
  m.castDuration = kind === 'storm' && resume ? 0.5 : durations[kind]
  if (kind === 'storm') m.summon = 0
  if (kind === 'dash') {
    const n = Math.hypot(right, forward)
    m.dashX = n > 0.01 ? right / n : 0
    m.dashZ = n > 0.01 ? forward / n : 1
  }
}
export function advanceCasting(m, dt, skill, readyWindow) {
  if (m.castKind) {
    m.castTime += dt
    m.castProgress = Math.min(1, m.castTime / m.castDuration)
    if (m.castProgress >= 1) m.castKind = ''
  }
  m.summon = skill.armed ? (m.castKind === 'storm' ? m.castProgress : 1) : 0
  m.returnPulse = Math.max(0, m.returnPulse - dt / 0.27)
  m.volleyProgress = Math.min(1, m.volleyProgress + dt / 0.22)
  m.volley = Math.sin(m.volleyProgress * Math.PI)
  if (m.volleyProgress === 1) m.volleyCount = m.volley = 0
  const approach = (a, b, rate) => {
    const diff = (a - b) * Math.exp(-rate * dt)
    return Math.abs(diff) < 0.001 ? b : b + diff
  }
  m.glide = approach(m.glide, skill.drift ? 1 : 0, 14)
  m.surge = approach(m.surge, skill.dash ? 1 : 0, skill.dash ? 38 : 19)
  m.primed = approach(m.primed, skill.wind > 0 && skill.wind <= readyWindow ? 1 : 0, 18)
}
