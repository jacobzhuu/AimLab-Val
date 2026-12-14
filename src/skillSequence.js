// Shared by the game and the deterministic preview. The activation timer,
// guided projectile and first-person pose must all use the simulation clock.
import { castTimes, dashReady, recover, releaseDash, trigger } from './controller.js'
import { advanceCasting, startCasting } from './actionTrack.js'

// A gesture already committed to releasing an object must complete first.
// Keep both halves of a Q/E chord, including the direction at the E edge.
export function deferSkill(state, m, index, right, forward, yaw) {
  // Priming needs no free hand. In particular, do not queue an early
  // second tap that could turn into a dash at the end of the wind-up.
  const prior = m.queuedSkill?.inputs
  if (index === 2) {
    if (prior?.some((entry) => entry.release)) return true
    if (!dashReady(state)) return false
  }
  const lastThrow =
    m.volleyCount && !state.armed
      ? (1 - m.volleyProgress) * (m.volleyAll ? castTimes.burst : castTimes.single)
      : 0
  const delay = Math.max(index === 0 ? 0 : m.cloudDelay, lastThrow)
  if (!(delay > 1e-9)) return false
  const input = { index, right, forward, yaw }
  if (index === 2) {
    // Consume the window at the key edge, including its final milliseconds.
    // Only the displacement and pose are delayed by the previous release.
    input.release = true
    state.tailwind = m.tailwind = 0
  }
  const other = (index === 1 || index === 2) && prior?.find((entry) => entry.index === 3 - index)
  m.queuedSkill = { delay, inputs: other ? [other, input] : [input] }
  return true
}

export function takeSkills(m, dt) {
  const request = m.queuedSkill
  if (!request) return
  request.delay -= dt
  if (request.delay > 1e-9) return
  m.queuedSkill = null
  return request.inputs
}

export function beginSkill(state, m, clouds, index, right, forward, yaw, release = false) {
  const resume = state.blades > 0
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw)
  const x = right * cos - forward * sin
  const z = -forward * cos - right * sin
  const kind = release && index === 2 ? releaseDash(state, x, z, yaw) : trigger(state, index, x, z, yaw)
  m.tailwind = state.tailwind
  if (kind === 'prime') return kind
  if (!kind) return false
  state.guiding = false
  clouds.release()
  m.volleyCount = 0
  m.volleyProgress = 1
  m.volley = 0
  startCasting(m, kind, right, forward, resume)
  if (kind === 'cloud') m.cloudDelay = castTimes.cloudCommit
  if (kind === 'storm') {
    m.volleySide = state.blades % 2 ? -1 : 1
    m.returnPulse = 0
  }
  return kind
}

export function startVolley(state, m, all) {
  m.stormCarry = m.stormRecover ?? 0.38
  m.stormChain = m.volleyCount > 0 || m.stormCarry < 0.23
  m.stormRecover = 0
  m.volleyProgress = 0
  m.volleyCount = state.blades
  m.volleySide = -m.volleySide
  m.volleyAll = all
  return all ? castTimes.burst : castTimes.single
}

// 'movePlayer' owns the displacement clock. Advance this after movement with
// the updated camera, splitting the frame at cloudDelay before launching.
export function advanceSkills(state, m, clouds, dt, held, wasDashing, cue) {
  const steer = held && m.castKind === 'cloud'
  state.guiding = steer && clouds.steering()
  recover(state, dt)
  m.tailwind = state.tailwind
  advanceCasting(m, dt, state)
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
