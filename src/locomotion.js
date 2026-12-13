import { castTimes, dashStep } from './controller.js'
import { floorStep, surfaceAt } from './walk.js'

// World units are metres and seconds. A substep covers at most 19 cm
// even at full dash speed. Never round a short input interval to a full tick.
const maxStep = 1 / 240
const minimumDashProgress = Math.cos((50 * Math.PI) / 180)
const liftSpan = castTimes.lift - castTimes.liftDelay
// Initial wrist sweep, then a short acceleration and an eased apex.
// Sample the cumulative height so a long frame can straddle either phase.
function liftHeight(left) {
  const u = Math.max(0, Math.min(1, 1 - left / liftSpan))
  return 5 * (1 - (1 - u) ** 3 * (1 + 3 * u))
}
const gravity = 20
const jumpSpeed = 6.8
const glideSpeed = 2.35

export function locomotion() {
  return { vx: 0, vz: 0, height: 0, floor: 0, dy: 0, grounded: true, jumpBuffer: 0, coyote: 0 }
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
  }
}

// Integrates only the player's position. The owner advances the other
// skill clocks via recover() after this call. dashStep owns the dash clock.
export function movePlayer(body, p, skill, input, dt) {
  const { right, forward, yaw, maxSpeed, ducking, glide, roam, obstacles, customMap } = input
  const scale = maxSpeed / Math.max(1, Math.hypot(right, forward))
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw)
  const wx = (right * cos - forward * sin) * scale
  const wz = -(forward * cos + right * sin) * scale
  const wish2 = wx * wx + wz * wz
  let jumped = false,
    landed = false,
    sinceLanding = 0,
    distance = 0,
    dashSpeed = 0,
    dashStopped = false,
    remaining = dt
  let lift = skill.lift
  while (remaining > 1e-12) {
    let h = Math.min(remaining, maxStep)
    const dash = skill.dash > 0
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
      const push = wish2 ? 0.36 - Math.hypot(body.vx, body.vz) / Math.sqrt(wish2) : 0
      if (push > 0) {
        body.vx += wx * push
        body.vz += wz * push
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
      if (skill.dash < 1e-12) skill.dash = 0
      x += skill.dx * d
      z += skill.dz * d
      body.vx = body.vz = 0
    } else {
      const dx = wx - body.vx,
        dz = wz - body.vz
      const diff = Math.hypot(dx, dz)
      const dot = body.vx * wx + body.vz * wz
      // Apply one acceleration budget to the whole vector. On reversal
      // end the hard braking phase exactly at zero opposing velocity.
      const reverse = dot < -1e-8
      const rate = body.grounded ? (!wish2 ? 54 : reverse ? 58 : 51) : wish2 ? 7 : 0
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
    let next = floorStep(x, z, p.x, p.z, body.height, roam, obstacles)
    // Approaching an edge too late in a jump must not pull the player
    // vertically onto the higher surface. Collide against its side instead.
    if (!body.grounded && body.dy <= 0 && next.floor > body.height + 0.08 && next.floor > body.floor)
      next = floorStep(x, z, p.x, p.z, body.floor, roam, obstacles)
    const travelled = Math.hypot(next.x - p.x, next.z - p.z)
    if (dash) {
      dashSpeed = travelled / h
      // Consume the remaining movement on a head-on hit. A shallow graze
      // can slide along a wall, but it cannot bank distance for later.
      if (travelled < minimumDashProgress * intended) {
        skill.dash = 0
        dashStopped = true
      }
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
      if (body.height > 6.4 && !customMap && !surfaceAt(p.x, p.z).outdoor) {
        body.height = 6.4
        lift = skill.lift = 0
      }
    } else {
      fall(body, glide, h)
      if (body.height <= next.floor + 1e-9 && body.dy <= 0) {
        // Briefly absorb landing momentum, with less drag on shallow steps.
        const retain = 1 - Math.min(0.22, Math.max(0, (-body.dy - 1) * 0.035))
        body.vx *= retain
        body.vz *= retain
        body.grounded = landed = true
        sinceLanding = Math.max(0, remaining - h)
        body.height = next.floor
        body.dy = 0
      }
    }
    body.jumpBuffer = Math.max(0, body.jumpBuffer - h)
    body.coyote = Math.max(0, body.coyote - h)
    remaining -= h
  }
  return {
    distance,
    speed: skill.dash ? dashSpeed : Math.hypot(body.vx, body.vz),
    jumped,
    landed,
    sinceLanding,
    dashStopped,
    drifting: !body.grounded && glide && body.dy < 0,
  }
}
