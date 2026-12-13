// Shared by the game and the deterministic preview. The activation timer,
// guided projectile and first-person pose must all use the simulation clock.
import { castTimes, dashWindow, recover, trigger } from './controller.js'
import { advanceCasting, startCasting } from './actionTrack.js'

// A buffered dash remembers the actual input edge. Re-reading held keys
// at the end of the windup would turn a short strafe into a forward dash.
export function deferSkill(state, m, index, right, forward, yaw) {
  const dash = index === 2 && state.wind > 0
  if (index === 2 && !dash) return false // preparation is hands-free
  const primeWait = dash ? Math.max(0, state.wind - dashWindow) : 0
  if (primeWait > 0.105 + 1e-9) return false
  const lastThrow =
    m.volleyCount && !state.armed
      ? (1 - m.volleyProgress) * (m.volleyAll ? castTimes.burst : castTimes.single)
      : 0
  const delay = Math.max(primeWait, index === 0 ? 0 : m.cloudDelay, lastThrow)
  if (!(delay > 1e-9)) return false
  if (dash && state.wind <= delay) return true
  m.queuedSkill = { index, right, forward, yaw, delay, dash }
  return true
}

export function takeSkill(m, dt) {
  const request = m.queuedSkill
  if (!request) return
  request.delay -= dt
  if (request.delay > 1e-9) return
  m.queuedSkill = null
  return request
}

export function beginSkill(state, m, clouds, index, right, forward, yaw) {
  const resume = state.blades > 0
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw)
  const kind = trigger(state, index, right * cos - forward * sin, -forward * cos - right * sin, yaw)
  if (!kind) return false
  if (kind !== 'prime') {
    state.guiding = false
    clouds.release()
    m.volleyCount = 0
    m.volleyProgress = 1
    m.volley = 0
  }
  startCasting(m, kind, right, forward, resume)
  if (kind === 'cloud') m.cloudDelay = castTimes.cloudCommit
  if (kind === 'storm') {
    m.volleySide = state.blades % 2 ? -1 : 1
    m.returnPulse = 0
  }
  return kind
}

export function startVolley(state, m, all) {
  m.volleyProgress = 0
  m.volleyCount = state.blades
  m.volleySide = -m.volleySide
  m.volleyAll = all
  return all ? castTimes.burst : castTimes.single
}

// 'movePlayer' owns the displacement clock. Advance this after movement with
// the updated camera, splitting the frame at cloudDelay before launching.
export function advanceSkills(state, m, clouds, dt, held, auto, wasDashing, cue) {
  const priming = state.wind > dashWindow
  const steer = held && m.castKind === 'cloud'
  state.guiding = steer && clouds.steering()
  recover(state, dt, auto)
  advanceCasting(m, dt, state, dashWindow)
  if (priming && state.wind > 0 && state.wind <= dashWindow) cue('gustReady')
  if (wasDashing && !state.dash) cue('windStop', { pan: m.dashX * 0.4 })
  clouds.update(dt, steer)
  if (m.cloudDelay > 0) {
    m.cloudDelay -= dt
    if (m.cloudDelay <= 1e-9) {
      m.cloudDelay = 0
      clouds.launch(m.left)
      if (!steer) clouds.release()
      cue('cloudRelease', { pan: m.left ? 0.3 : -0.3 })
    }
  }
  m.cloudSteering = state.guiding = steer && clouds.steering()
}
