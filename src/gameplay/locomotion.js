import { castTimes, dashDuration, dashStep } from './controller.js'
import { smooth, transition } from './handling.js'
import { startView, yard } from '../arena/layout.js'
import { floorStep, standingHeight } from '../arena/walk.js'

// World units are metres and seconds. A substep covers at most 21 cm
// even at full dash speed. Never round a short input interval to a full tick.
const maxStep = 1 / 240
const minimumDashProgress = Math.SQRT1_2
const liftDistance = 5
const liftSpan = castTimes.lift - castTimes.liftDelay
// Initial wrist sweep, then a short acceleration and an eased apex.
// Sample the cumulative height so a long frame can straddle either phase.
function liftHeight(left) {
  const u = Math.max(0, Math.min(1, 1 - left / liftSpan))
  return liftDistance * (1 - (1 - u) ** 3 * (1 + 3 * u))
}
const gravity = 20
const jumpSpeed = 6.8
const glideSpeed = 1.65
const standingEye = 1.66
const legTravel = 0.58
const liftGrace = 0.1

export function locomotion() {
  return {
    vx: 0,
    vz: 0,
    height: 0,
    floor: 0,
    dy: 0,
    grounded: true,
    jumpBuffer: 0,
    coyote: 0,
    crouchProgress: 0,
    tuck: 0,
    carry: 0,
    blockedDash: null,
  }
}

// On the ground the feet anchor the pose. In flight move the sole plane
// instead, so changing stance cannot add any height to the eye trajectory.
function changeStance(body, ducking, dt) {
  const prev = body.crouchProgress
  const duration = body.grounded ? (ducking ? 0.16 : 0.19) : ducking ? 0.085 : 0.11
  const progress = transition(prev, ducking, dt, duration)
  if (!body.grounded) {
    // Only extend by the amount tucked in flight. Finishing a ground
    // stand-up during takeoff must not shorten an otherwise full jump.
    const tuck = Math.max(0, body.tuck + (smooth(progress) - smooth(prev)) * legTravel)
    const feet = body.height + (tuck - body.tuck)
    // Delay extension if the legs would intersect a ledge during ascent.
    // On descent contact is resolved by the normal landing step below.
    if (feet < body.floor && feet < body.height && body.dy >= 0) return
    body.tuck = tuck
    body.height = feet
  }
  body.crouchProgress = progress
}

// Called on a press only. Holding jump in the air controls descent, never a second jump.
export function requestJump(body) {
  body.jumpBuffer = 0.07
}

// Split at touchdown so the fraction after landing uses ground braking,
// including when the frame ends almost exactly at floor height.
function untilLanding(body, glide) {
  const gap = body.height - body.floor
  if (body.grounded || body.dy >= 0 || gap <= 1e-9) return Infinity
  const impact = Math.sqrt(body.dy ** 2 + 2 * gravity * gap)
  if (glide && impact > glideSpeed) {
    const ramp = Math.max(0, glideSpeed + body.dy)
    return (gap + (ramp * ramp) / (2 * gravity)) / glideSpeed
  }
  return (2 * gap) / (impact - body.dy)
}

function fall(body, glide, dt) {
  // Integrate to the instant the glide cap is reached, including when the
  // player engages glide partway through a faster fall.
  const t = glide ? Math.max(0, Math.min(dt, (body.dy + glideSpeed) / gravity)) : dt
  body.height += (body.dy - 0.5 * gravity * t) * t - glideSpeed * (dt - t)
  body.dy = t < dt ? -glideSpeed : body.dy - gravity * t
}

function clipVelocity(body, x, z) {
  // Remove the component pushing into a wall while preserving tangential
  // motion. Otherwise holding a key at a wall stores false momentum.
  const dot = body.vx * x + body.vz * z
  const d2 = x * x + z * z
  if (dot > 0 && d2 > 1e-20) {
    body.vx -= x * (dot / d2)
    body.vz -= z * (dot / d2)
    body.carry = Math.hypot(body.vx, body.vz)
  }
}

// Probe above a blocked step to distinguish a low ledge from a solid wall.
// Stop at first contact along the original heading. Allowing the free axis
// to slide while waiting for lift would bend a diagonal dash.
function liftContact(body, p, skill, input, { lift, next, x, z, travelled }) {
  const lostX = x - next.x,
    lostZ = z - next.z
  const normal = (lostX * skill.dx + lostZ * skill.dz) / Math.hypot(lostX, lostZ)
  if (!lift && normal < minimumDashProgress - 1e-9) return null
  const peak = body.height + liftDistance - (lift ? liftHeight(lift) : 0)
  const { customMap, obstacles } = input
  const high = floorStep(x, z, p.x, p.z, peak, !customMap, obstacles)
  if (
    high.floor <= body.height ||
    high.floor > peak ||
    Math.hypot(high.x - p.x, high.z - p.z) <= travelled + 1e-9
  )
    return null
  const tx = Math.abs(lostX) > 1e-9 && x !== p.x ? (next.x - p.x) / (x - p.x) : 1
  const tz = Math.abs(lostZ) > 1e-9 && z !== p.z ? (next.z - p.z) / (z - p.z) : 1
  const t = Math.max(0, Math.min(1, tx, tz))
  return floorStep(p.x + (x - p.x) * t, p.z + (z - p.z) * t, p.x, p.z, body.floor, !customMap, obstacles)
}

// Integrates only the player's position. The owner advances the other
// skill clocks via recover() after this call. dashStep owns the dash clock.
export function movePlayer(body, p, skill, input, dt) {
  const {
    right,
    forward,
    yaw,
    maxSpeed,
    airSpeed = maxSpeed,
    walk,
    ducking,
    glide,
    obstacles = [],
    customMap,
  } = input
  const scale = 1 / Math.max(1, Math.hypot(right, forward))
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw)
  const headingX = (right * cos - forward * sin) * scale
  const headingZ = -(forward * cos + right * sin) * scale
  const analog = Math.hypot(headingX, headingZ)
  const takeoffSpeed = analog * maxSpeed
  let jumped = false,
    landed = false,
    landingSpeed = 0,
    sinceLanding = 0,
    distance = 0,
    dashSpeed = 0,
    dashStopped = false,
    dashResumed = false,
    remaining = dt
  let lift = skill.lift
  // A dash can reach the front desk within a single frame. If lift was
  // pressed just after that contact, spend only the distance left at impact.
  if (body.blockedDash && (lift > 0 || skill.dash > 0)) {
    if (!skill.dash) {
      skill.dash = body.blockedDash.left
      dashResumed = true
    }
    body.blockedDash = null
  }
  while (remaining > 1e-12) {
    let h = Math.min(remaining, maxStep)
    const dashBefore = skill.dash
    const dash = dashBefore > 0
    if (lift > 0) {
      h = Math.min(h, lift)
      body.grounded = false
      body.dy = 0
      body.coyote = body.jumpBuffer = 0
    } else if (body.jumpBuffer > 1e-12 && (body.grounded || body.coyote > 1e-12) && !ducking && !dash) {
      body.grounded = false
      body.coyote = body.jumpBuffer = 0
      body.dy = jumpSpeed
      jumped = true
      // A simultaneous direction + jump press can push off from rest.
      // Never stack a jump impulse on top of running speed.
      const push = takeoffSpeed ? 0.36 - Math.hypot(body.vx, body.vz) / takeoffSpeed : 0
      if (push > 0) {
        body.vx += headingX * maxSpeed * push
        body.vz += headingZ * maxSpeed * push
      }
    }
    h = Math.min(h, untilLanding(body, glide))
    let x = p.x,
      z = p.z
    let intended = 0
    if (dash) {
      h = Math.min(h, skill.dash)
      const d = dashStep(skill, h)
      intended = d
      x += skill.dx * d
      z += skill.dz * d
      body.vx = body.vz = body.carry = 0
    } else {
      // Redirect existing momentum faster than building new speed. Once
      // the new heading is reached, use the normal air acceleration again.
      let target = body.grounded ? maxSpeed : airSpeed
      let steering = false
      if (!body.grounded && analog) {
        body.carry = Math.max(body.carry, Math.hypot(body.vx, body.vz))
        const turn = Math.min(target, body.carry / analog)
        if (Math.hypot(headingX * turn - body.vx, headingZ * turn - body.vz) > 1e-7) {
          steering = true
          target = turn
        }
      }
      const wx = headingX * target,
        wz = headingZ * target
      const wish2 = wx * wx + wz * wz
      const dx = wx - body.vx,
        dz = wz - body.vz
      const diff = Math.hypot(dx, dz)
      const dot = body.vx * wx + body.vz * wz
      // Apply one acceleration budget to the whole vector. On reversal
      // end the hard braking phase exactly at zero opposing velocity.
      const reverse = dot < -1e-8
      // Use the current camera-relative heading on every input update.
      // A full midair reversal takes about 0.30 s. Releasing all directions
      // preserves inertia, and tucking does not engage ground crouch drag.
      const rate = body.grounded
        ? (!wish2 ? 54 : reverse ? 58 : 51) * (walk && !ducking ? 0.74 : 1)
        : !wish2
          ? 0
          : steering
            ? 6.75 * airSpeed
            : 7
      if (steering && rate) h = Math.min(h, diff / rate)
      if (body.grounded && reverse) h = Math.min(h, (-dot * diff) / ((wish2 - dot) * rate))
      const t = rate ? Math.min(h, diff / rate) : 0
      const weight = diff ? Math.min(1, (rate * t) / diff) : 0
      const dvx = dx * weight,
        dvz = dz * weight
      // Linear ramp until the desired velocity, then coast for the rest of h.
      body.vx += dvx
      body.vz += dvz
      x += body.vx * h - dvx * t * 0.5
      z += body.vz * h - dvz * t * 0.5
    }
    // All challenges use the hall's physical geometry. Only an imported
    // scene without authored collision geometry needs the fallback bounds.
    const headroom = standingHeight - smooth(body.crouchProgress) * legTravel
    let next = floorStep(x, z, p.x, p.z, body.height, !customMap, obstacles, headroom)
    // Approaching an edge too late in a jump must not pull the player
    // vertically onto the higher surface. Collide against its side instead.
    if (
      !body.grounded &&
      body.dy <= 0 &&
      next.floor > body.height + (dash ? 0 : 0.08) &&
      next.floor > body.floor
    )
      next = floorStep(x, z, p.x, p.z, body.floor, !customMap, obstacles, headroom)
    let travelled = Math.hypot(next.x - p.x, next.z - p.z)
    if (dash) {
      // Only a low, traversable obstacle can delay horizontal travel while
      // rising. A wall clips the dash at once, even when lift is active.
      if (travelled < intended - 1e-9) {
        const grace = liftGrace - (dashDuration - dashBefore)
        const contact =
          lift || grace > 0 ? liftContact(body, p, skill, input, { lift, next, x, z, travelled }) : null
        if (contact) {
          next = contact
          travelled = Math.hypot(next.x - p.x, next.z - p.z)
          const left = dashBefore - h * (travelled / intended)
          if (lift > 0) skill.dash = left
          else {
            body.blockedDash = { left, grace }
            skill.dash = 0
            dashStopped = true
          }
        } else if (travelled < minimumDashProgress * intended) {
          skill.dash = 0
          dashStopped = true
        }
      }
      dashSpeed = travelled / h
      if (skill.dash < 1e-9) skill.dash = 0
    } else clipVelocity(body, x - next.x, z - next.z)
    distance += travelled
    p.x = next.x
    p.z = next.z
    body.floor = next.floor

    if (body.grounded && body.height - next.floor > 0.28) {
      body.grounded = false
      body.coyote = 0.045
    }
    if (body.grounded) body.height = next.floor
    else if (lift > 0) {
      body.height += liftHeight(lift - h) - liftHeight(lift)
      lift -= h
      body.dy = 0
    } else fall(body, glide, h)
    const previousStance = body.crouchProgress
    changeStance(body, ducking, h)
    const limit = next.ceiling - standingHeight + smooth(body.crouchProgress) * legTravel
    if (body.height > limit) {
      if (body.grounded) body.crouchProgress = previousStance
      else {
        body.height = Math.max(body.floor, limit)
        body.dy = Math.min(0, body.dy)
        lift = skill.lift = 0
      }
    }
    // Flying past the last visible support should not leave an invisible
    // floor over open sky or strand the player below the map.
    if (!customMap && body.height < -4) {
      const dock = p.z > yard.wall
      p.x = dock ? yard.gate : 0
      p.z = dock ? 25.2 : startView.z
      Object.assign(body, locomotion())
      skill.dash = skill.lift = lift = 0
      landed = true
      break
    }
    if (!body.grounded && !lift && body.height <= next.floor + 1e-9 && body.dy <= 0) {
      // Briefly absorb landing momentum, with less drag on shallow steps.
      const retain = 1 - Math.min(0.22, Math.max(0, (-body.dy - 1) * 0.035))
      body.vx *= retain
      body.vz *= retain
      landingSpeed = -body.dy
      body.grounded = landed = true
      sinceLanding = Math.max(0, remaining - h)
      body.height = next.floor
      body.dy = 0
    }
    if (body.grounded) body.tuck = body.carry = 0
    if (body.blockedDash) {
      body.blockedDash.grace -= h
      if (body.blockedDash.grace < -1e-9) body.blockedDash = null
    }
    body.jumpBuffer = Math.max(0, body.jumpBuffer - h)
    body.coyote = Math.max(0, body.coyote - h)
    remaining -= h
  }
  const crouch = smooth(body.crouchProgress)
  return {
    crouch,
    eyeHeight: standingEye + body.height - crouch * legTravel,
    distance,
    speed: skill.dash ? dashSpeed : Math.hypot(body.vx, body.vz),
    jumped,
    landed,
    landingSpeed,
    sinceLanding,
    dashStopped,
    dashResumed,
    drifting: !body.grounded && glide && body.dy < 0,
  }
}
