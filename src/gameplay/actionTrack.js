import { castTimes, dashDuration } from './controller.js'
import { devices } from './training.js'

// The clock advances with gameplay. Recovery can be interrupted after
// 'ready', even if the hand is still looping back to catch the handle.
export const tideTimings = {
  draw: {
    duration: 0.755,
    ready: devices[2].equip,
    cues: [
      [0.15, 'tideReel', 1],
      [0.405, 'tideCatch', -1],
      [0.478, 'tideCatch', 1],
    ],
  },
  light: {
    duration: 1.48,
    ready: 0.49,
    contact: 0.18,
    cues: [
      [0.078, 'tideLight'],
      [0.18, 'contact'],
      [0.8, 'tideReel'],
      [1.337, 'tideCatch'],
    ],
  },
  heavy: {
    duration: 1.89,
    ready: 1,
    contact: 0.3,
    cues: [
      [0.126, 'tideThrow'],
      [0.202, 'tideHeavy'],
      [0.3, 'contact'],
      [1.027, 'tideReel'],
      [1.714, 'tideCatch'],
    ],
  },
  // Duration refers to the wrist settling into place. Spin is unbounded.
  inspect: { duration: 0.46, ready: 0, cues: [[0.115, 'tideSpin', 1]] },
}
export const orbitRates = [0, 3, 4, 4.8]
export const createTrack = () => ({
  clip: '',
  time: 0,
  side: 1,
  serial: 0,
  index: 0,
  chain: 0,
  queue: '',
  stroke: 0,
  tier: 0,
  turns: 0,
  rate: 0,
})
export function cancelTrack(track) {
  track.clip = track.queue = ''
  track.index = track.time = track.chain = track.stroke = 0
  track.tier = track.turns = track.rate = 0
}
export function startTrack(track, clip, cue) {
  const timing = tideTimings[clip]
  if (!timing) throw new Error('Unknown animation ' + clip)
  track.queue = ''
  if (clip === 'inspect' && track.clip === clip) {
    if (track.tier < orbitRates.length - 1) {
      track.tier++
      cue?.('tideBoost', 1, clip)
    }
    return 0
  }
  track.index = track.time = track.turns = track.rate = 0
  track.tier = clip === 'inspect' ? 1 : 0
  track.stroke = clip === 'light' && track.chain > 0 ? (track.stroke + 1) % 3 : 0
  track.side = track.stroke === 1 ? -1 : 1
  track.clip = clip
  track.chain = clip === 'light' ? timing.ready + 0.34 : 0
  track.serial++
  return timing.ready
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
  if (track.clip === 'inspect') {
    // Integral of exponential approach. A boost changes speed continuously
    // without restarting the motion, even during the initial pickup.
    const span = Math.max(0, Math.min(dt, track.time - 0.225))
    const goal = orbitRates[track.tier],
      delta = track.rate - goal
    const decay = Math.exp(-span * 14)
    const previous = track.turns
    track.turns += goal * span + (delta * (1 - decay)) / 14
    track.rate = goal + delta * decay
    for (let pass = Math.floor(previous + 0.5) + 1; pass <= track.turns + 0.5; pass++)
      cue('tideOrbit', 1, 'inspect')
  } else if (track.time + 1e-9 >= duration) track.clip = ''
}
export function projectTrack(track, m) {
  m.tideId = track.serial
  m.tideClip = track.clip
  m.tidePhase = track.clip ? Math.min(1, track.time / tideTimings[track.clip].duration) : 0
  m.tideTime = track.time
  m.tideSide = track.side
  m.tideStroke = track.stroke
  m.tideTurns = track.turns
  m.tideRate = track.rate
  m.heavy = track.clip === 'heavy'
  m.cut = m.heavy || track.clip === 'light' ? m.tidePhase : 0
  m.swing = track.side * Math.sin(Math.PI * m.cut)
  m.inspect = track.clip === 'inspect' ? m.tidePhase : 0
}

const durations = {
  cloud: castTimes.cloudCommit + castTimes.cloudReturn,
  lift: castTimes.lift,
  dash: castTimes.dash,
  storm: castTimes.storm,
}
export function resetCasting(m) {
  Object.assign(m, {
    castKind: '',
    castTime: 0,
    castProgress: 0,
    castDuration: 0,
    summon: 0,
    liftTime: -1,
    dashTime: -1,
    tailwind: 0,
    cloudSteering: false,
    cloudDelay: 0,
    queuedSkill: null,
    summonDuration: 0,
    dashStopped: false,
    dashX: 0,
    dashZ: 1,
    glide: 0,
    surge: 0,
    stormRecover: 0.38,
    stormCarry: 0.38,
    stormChain: false,
    volley: 0,
    volleyProgress: 1,
    volleyCount: 0,
    volleyAll: false,
    volleySide: 1,
    fanSign: 1,
    returnPulse: 0,
    ability: 0,
  })
}
export function startCasting(m, kind, right, forward, resume) {
  m.stormRecover = m.stormCarry = 0.38
  m.stormChain = false
  if (kind === 'lift') {
    m.liftTime = 0
    // Preserve the directional hand sweep when the two keys arrive in
    // reverse order. The second gesture has its own wind timeline.
    if (m.castKind === 'dash' && m.dashTime >= 0 && !m.dashStopped) return
  }
  if (kind === 'dash') m.dashTime = 0
  m.cloudSteering = false
  m.castKind = kind
  m.castTime = m.castProgress = 0
  m.castDuration = kind === 'storm' && resume ? castTimes.resume : durations[kind]
  if (kind === 'storm') {
    m.summon = 0
    m.fanSign = 1
    m.summonDuration = m.castDuration
  }
  if (kind === 'dash') {
    m.dashStopped = false
    const n = Math.hypot(right, forward)
    m.dashX = n > 0.01 ? right / n : 0
    m.dashZ = n > 0.01 ? forward / n : 1
  }
}
export function advanceCasting(m, dt, skill) {
  if (m.liftTime >= 0) m.liftTime = skill.lift ? castTimes.lift - skill.lift : -1
  if (m.dashTime >= 0) m.dashTime = skill.dash ? dashDuration - skill.dash : -1
  m.cloudSteering = !!skill.guiding && m.castKind === 'cloud'
  if (m.castKind) {
    if (m.cloudSteering) m.castTime = castTimes.cloudCommit
    else m.castTime += dt
    m.castProgress = Math.min(1, m.castTime / m.castDuration)
    if (m.castProgress >= 1 - 1e-9) {
      m.castProgress = 1
      m.castKind = ''
    }
  }
  // Updraft or a dash can take over the wrists during a summon. Keep
  // the fan on its own clock instead of instantly finishing the call.
  if (!skill.armed) m.summon = 0
  else if (!m.summonDuration) m.summon = 1
  else {
    m.summon = Math.min(1, m.summon + dt / m.summonDuration)
    if (m.summon >= 1 - 1e-9) m.summon = 1
  }
  m.returnPulse = Math.max(0, m.returnPulse - dt / 0.27)
  const duration = m.volleyAll ? castTimes.burst : castTimes.single
  // Only the fraction after release advances recovery, including on a
  // low-rate frame that crosses both animation segments.
  const remaining = (1 - m.volleyProgress) * duration
  const recovery = m.volleyCount ? Math.max(0, dt - remaining) : (m.stormRecover ?? 0.38) + dt
  m.stormRecover = recovery < 1e-9 ? 0 : Math.min(0.38, recovery)
  m.volleyProgress = Math.min(1, m.volleyProgress + dt / duration)
  if (m.volleyProgress >= 1 - 1e-9) m.volleyProgress = 1
  m.volley = Math.sin(m.volleyProgress * Math.PI)
  if (m.volleyProgress === 1) {
    // A full fan is symmetric. After a refill, consume the opposite
    // side first so the hand, departing mesh and flash remain aligned.
    if (m.volleyCount && skill.blades === 5 && !m.volleyAll) m.fanSign = -m.volleySide
    m.volleyCount = m.volley = 0
  }
  const approach = (a, b, rate) => {
    const diff = (a - b) * Math.exp(-rate * dt)
    return Math.abs(diff) < 0.001 ? b : b + diff
  }
  m.glide = approach(m.glide, skill.drift ? 1 : 0, 14)
  m.surge = approach(m.surge, skill.dash ? 1 : 0, skill.dash ? 38 : 19)
}
