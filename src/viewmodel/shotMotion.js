import { MathUtils } from 'three'
import { interpolate } from './curves.js'
import { byId, weapons } from '../gameplay/arsenal.js'
import { motionWeight } from './graphite.js'

const { smoothstep, clamp } = MathUtils

// Local pose accents. Cadence comes from the game table. These timings and
// distances animate the hands alone, with no effect on the world camera.
const style = {
  rifle:   { pace: 1,    swing: 1,    thrust: 1 },
  smg:     { pace: 0.86, swing: 1.16, thrust: 0.83 },
  shotgun: { pace: 1.05, swing: 0.72, thrust: 1.15 },
}

// Local translations (metres) and rotations (radians) fitted to two screen
// landmarks. A longer return can continue past the initial camera impulse.
const tracks = {
  // Separate opening, sweep and settling beats, driven by shotAge for
  // direct playback as well as slow or paused inspection in the viewer.
  bucky: [
    [0,      .003,  .008,  .038,  .023,  .004, -.012],
    [.052,   .019,  .021,  .104,  .178,  .035, -.078],
    [.104,   .012,  .032,  .064,  .145,  .047, -.104],
    [.191,  -.018,  .017, -.007,  .058,  .023, -.077],
    [.321,  -.049,  .004,  .038, -.021, -.044,  .156],
    [.376,  -.052, -.002,  .049, -.037, -.061,  .185],
    [.457,  -.029,  .002,  .019, -.015, -.039,  .123],
    [.536,   .005,  .028, -.029,  .086,  .031, -.051],
    [.597,   .002,  .014, -.017,  .051,  .012, -.029],
    [.712,  -.006, -.002,  .002, -.008, -.004,  .017],
    [.872, 0, 0, 0, 0, 0, 0],
  ],
  marshal: [
    [0,      0.004,  0.001,  0.019, -0.018,  0.005, -0.01],
    [0.038,  0.025, -0.012,  0.174, -0.050,  0.045, -0.036],
    [0.078,  0.016, -0.009,  0.132, -0.015,  0.021, -0.051],
    [0.16,   0.003,  0.022,  0.070,  0.074, -0.007, -0.040],
    [0.27,  -0.027,  0.009,  0.027,  0.029, -0.020,  0.019],
    [0.385, -0.078, -0.023, -0.005,  0.043, -0.080,  0.091],
    [0.52,  -0.038,  0.002, -0.007, -0.010, -0.015, -0.028],
    [0.64, 0, 0, 0, 0, 0, 0],
  ],
  outlaw: [
    [0,     -0.003, -0.011,  0.085, -0.044,  0.014, -0.030],
    [0.039, -0.003, -0.008,  0.134, -0.055,  0.021, -0.038],
    [0.09,   0.005, -0.006,  0.109,  0.035,  0.055,  0.050],
    [0.176,  0.003,  0.007,  0.031,  0.043,  0.027,  0.022],
    [0.245, -0.016, -0.018, -0.020, -0.029, -0.033, -0.024],
    [0.358, 0, 0, 0, 0, 0, 0],
  ],
  operator: [
    [0,      0.002, -0.002,  0.028, -0.036,  0.007, -0.016],
    [0.071,  0.007, -0.008,  0.122, -0.091,  0.002, -0.056],
    [0.107,  0.008,  0.009,  0.138, -0.044, -0.049, -0.073],
    [0.183,  0.001,  0.112,  0.171,  0.213, -0.215, -0.129],
    [0.344, -0.006,  0.104,  0.161,  0.188, -0.195, -0.150],
    [0.507, -0.021,  0.076,  0.127,  0.133, -0.104, -0.138],
    [0.59,  -0.023,  0.047,  0.092,  0.094, -0.051, -0.115],
    [0.80,  -0.005, -0.015,  0.060, -0.074,  0.063, -0.155],
    [0.923, -0.009, -0.025,  0.064, -0.081,  0.052, -0.115],
    [1.16,   0.011,  0.024,  0.028,  0.019,  0.066, -0.065],
    [1.411, -0.012, -0.022, -0.002, -0.051, -0.006,  0.015],
    [1.596, 0, 0, 0, 0, 0, 0],
  ],
}
const pose = new Float64Array(6)
function longCycle({ position, rotation }, t, clip, ads, offAxis) {
  const [x, y, z, pitch, yaw, roll] = interpolate(clip.track, t, 6, pose)
  const snap = 1 - smoothstep(t, 0.006, clip.flash)
  position.x += x * offAxis
  position.y += y * offAxis
  position.z += z * offAxis + ads * clip.weight * 0.009 * snap
  rotation.x += pitch * offAxis + ads * clip.weight * 0.003 * snap
  rotation.y += yaw * offAxis
  rotation.z += roll * offAxis
}

// Keep the delayed hand movement from the opening event alive under the
// following pulses. A short release eases out of the held pose, including
// when the input stops before the hand has reached its furthest point.
function sustainedPose({ position, rotation }, motion, clip, ads, offAxis) {
  const { shotAge: t, shotGap: gap, shotCount, shotLean = 0 } = motion
  const ares = clip.id === 'ares'
  const repeats = Math.max(0, (shotCount ?? (gap < 0.12 ? 2 : 1)) - 1)
  const elapsed = repeats && gap < 0.12 ? t + repeats * gap : t
  const build = smoothstep(elapsed, ares ? 0.03 : 0.005, 0.1)
  const hold = smoothstep(elapsed, 0.11, ares ? 0.42 : 0.38)
  const release = 1 - smoothstep(t, 0.105, clip.duration)
  const pulse = 1 - smoothstep(t, 0.003, ares ? 0.055 : 0.048)
  const shake = Math.sin(Math.PI * Math.min(1, t / 0.071))
  const drift = clamp(shotLean, -1, 1) * hold
  const travel = offAxis * release
  const early = 1 - build
  const near = early * (0.015 + 0.007 * pulse) + build * (ares ? 0.098 - 0.016 * hold : 0.066)
  position.z += travel * (near + build * (0.013 * pulse - 0.006 * shake))
  position.x += travel * ((ares ? 0.004 + 0.009 * hold : -0.0045 * build) + 0.009 * drift)
  position.y += travel * ((ares ? -0.007 + 0.014 * hold : -0.005 - 0.007 * build + 0.023 * hold) - 0.003 * shake)
  rotation.x += travel * ((ares ? 0.008 + 0.011 * hold : 0.018 + 0.002 * hold) * build - 0.005 * shake)
  rotation.y += travel * ((ares ? 0.013 + 0.018 * build - 0.004 * hold : -0.022 * hold) - 0.042 * drift)
  rotation.z += travel * (-0.04 * build + 0.017 * hold - 0.045 * drift + 0.009 * shake)
  // The centered view has its own short push without displacing the reticle.
  position.z += ads * clip.weight * (0.019 * pulse + 0.009 * build * release)
  rotation.x += ads * clip.weight * (0.003 * pulse + 0.002 * shake)
}

function makeClip(w, alternate = false) {
  const weight = motionWeight(w.id)
  if (w.slot === 2) {
    const rate = alternate ? w.alternate.rate : w.rate
    const duration = w.id === 'sheriff' ? 0.37 : w.id === 'bandit' ? 0.2 : 0.115 + 0.49 / rate + 0.035 * weight
    return {
      compact: true,
      id: w.id,
      duration,
      weight: weight * (alternate ? 1.65 : 1),
      flash: w.id === 'bandit' ? 0.072 : Math.min(0.066, duration * 0.21),
      twist: w.auto ? 1.4 : w.pellets > 1 ? 0.5 : 1,
    }
  }
  const track = tracks[w.id]
  if (track) return {
    compact: false, weight, track, duration: track.at(-1)[0],
    flash: w.id === 'marshal' ? 0.088 : w.id === 'operator' ? 0.095 : 0.102,
  }
  if (w.category === 'heavy') return {
    compact: false, id: w.id, weight, duration: w.id === 'ares' ? 0.26 : 0.29,
    flash: w.id === 'ares' ? 0.046 : 0.039,
  }
  const { pace, swing, thrust } = style[w.category]
  const tempo = pace * clamp((byId.vandal.rate / w.rate) ** 0.24, 0.88, 1.65)
  return {
    compact: false,
    duration: 0.315 * tempo,
    weight,
    swing,
    thrust,
    flash: 0.083 * Math.min(1.18, tempo),
    depth: Math.min(1.65, weight * thrust),
    pitch: Math.min(1.14, weight * swing),
  }
}

const clips = Object.fromEntries(weapons.map((w) => [w.id, makeClip(w)]))
const alternate = makeClip(byId.classic, true)

export function shotClip(motion, slot) {
  if (slot === 3 || motion.shotAge === undefined) return
  // Older previews carry a timer for the original primary only.
  if (!motion.weaponId) return slot === 1 ? clips.vandal : undefined
  const clip = motion.weaponId === 'classic' && motion.shotAlternate ? alternate : clips[motion.weaponId]
  if (clip?.compact === (slot === 2)) return clip
}

// The Sheriff moves towards the eye under the flash, then rotates up at
// 65–100 ms. Its hand has already returned while the scene is still moving.
function sheriffPose({ position, rotation }, t, drift) {
  const pull = 1 - smoothstep(t, 0.032, 0.07)
  const flip = smoothstep(t, 0.041, 0.069) * (1 - smoothstep(t, 0.093, 0.277))
  const settle = smoothstep(t, 0.225, 0.296) * (1 - smoothstep(t, 0.296, 0.37))
  const depth = 1 - smoothstep(t, 0.103, 0.28)
  position.x += -0.026 * depth - 0.009 * flip + 0.009 * drift * depth
  position.y += 0.042 * pull + 0.065 * flip - 0.004 * settle
  position.z += 0.152 * depth - 0.051 * pull - 0.008 * settle
  rotation.x += -0.108 * pull + 0.587 * flip - 0.019 * settle
  rotation.y += 0.023 * pull + 0.008 * flip - 0.014 * drift * depth
  rotation.z += -0.042 * pull + 0.056 * flip - 0.014 * settle + 0.033 * drift * depth
}

// A short rearward snap with a much smaller tip excursion. These contacts
// are independent of the world-camera trace and mirrored by the hand rig.
function banditPose({ position, rotation }, t, drift) {
  const snap = 1 - smoothstep(t, 0.026, 0.083)
  const lift = smoothstep(t, 0, 0.04) * (1 - smoothstep(t, 0.04, 0.087))
  const returnStroke = smoothstep(t, 0.06, 0.103) * (1 - smoothstep(t, 0.103, 0.2))
  position.x += (0.008 + 0.006 * drift) * snap - 0.005 * returnStroke
  position.y -= 0.017 * snap - 0.005 * returnStroke
  position.z += 0.159 * snap - 0.022 * returnStroke
  rotation.x += 0.19 * snap + 0.047 * lift + 0.01 * returnStroke
  rotation.y += 0.036 * snap - 0.018 * drift * lift
  rotation.z += (0.044 + 0.023 * drift) * snap - 0.016 * returnStroke
}

function compactPose(group, t, phase, gap, lean, clip) {
  const carry = 1 - smoothstep(gap, 0.36, 1)
  if (clip.id === 'sheriff') return sheriffPose(group, t, lean * carry)
  if (clip.id === 'bandit') return banditPose(group, t, lean * carry)
  const push = 1 - smoothstep(phase, 0.085, 0.44)
  const lift = smoothstep(phase, 0, 0.15) * (1 - smoothstep(phase, 0.15, 0.49))
  const settle = smoothstep(phase, 0.31, 0.58) * (1 - smoothstep(phase, 0.58, 1))
  const bend = clip.weight * (0.44 * push + 0.69 * lift - 0.13 * settle)
  const depth = clip.id === 'frenzy' ? 0.041 : clip.id === 'shorty' ? 0.114 : 0.102
  const twist = bend * clip.twist + lean * carry * lift
  group.position.z += clip.weight * (depth * push - 0.01 * settle + 0.006 * carry * push)
  group.position.y -= clip.weight * (0.016 * push - 0.009 * lift)
  group.position.x += 0.008 * twist
  group.rotation.x += (clip.id === 'shorty' ? 0.043 : 0.114) * bend
  group.rotation.y += 0.014 * twist
  group.rotation.z += 0.026 * twist
}

// The project recording shows two distinct timescales: a sharp dip under
// the flash, then a diagonal sweep strongest on the camera-side ornament.
// Evaluate from simulation age, so a long frame cannot weaken a new pulse.
const sweepAt = (t) => smoothstep(t, 0.003, 0.095) * (1 - smoothstep(t, 0.104, 0.202))
function longPose(group, t, shotGap, shotLean, clip, ads, offAxis) {
  const swing = offAxis * clip.swing
  const thrust = offAxis * clip.thrust
  const snap = 1 - smoothstep(t, 0.005, 0.062)
  // Carry only the live part of the preceding sweep. The extra movement
  // on close repeats is bounded even over a long uninterrupted sequence.
  const sweep = sweepAt(t) + sweepAt(t + shotGap)
  const chain = 1 - smoothstep(shotGap, 0.102, 0.253)
  const follow = chain * smoothstep(t, 0.012, 0.064) * (1 - smoothstep(t, 0.068, 0.124))
  const pressure = smoothstep(t, 0.002, 0.057) * (1 - smoothstep(t, 0.202, 0.315))
  const settle = smoothstep(t, 0.077, 0.18) * (1 - smoothstep(t, 0.205, 0.311))
  const drift = clamp(shotLean, -1, 1) * chain * (1 - smoothstep(t, 0.098, 0.255))
  const { position, rotation } = group
  position.x += swing * (-0.0015 * snap + 0.01 * sweep + 0.017 * follow + 0.006 * drift)
  position.y -= offAxis * (0.008 * snap + 0.006 * pressure + 0.008 * settle + 0.002 * follow)
  position.z += thrust * (0.012 * snap + 0.013 * sweep + 0.026 * follow)
  rotation.x -= offAxis * (0.006 * snap + 0.001 * sweep + 0.004 * settle + 0.005 * follow)
  rotation.y += swing * (0.002 * snap - 0.002 * sweep - 0.005 * follow - 0.017 * drift)
  rotation.z += swing * (-0.008 * snap - 0.007 * sweep + 0.017 * follow - 0.033 * drift)
  // When centered, use depth and a slight pitch only. Moving the camera
  // and the sight laterally here would double the apparent aim response.
  position.z += ads * clip.depth * (0.011 * snap + 0.005 * sweep + 0.002 * pressure)
  rotation.x += ads * clip.pitch * (0.007 * snap + 0.002 * sweep)
}

// Use time since the actual event, including for the small moving pieces
// and finger flex. Each pose is evaluated from rest, never from a prior frame.
export function applyShot(group, motion, clip, ads, offAxis) {
  const { shotAge, shotGap = Infinity, shotLean = 0 } = motion
  if (!(shotAge >= 0 && shotAge < clip.duration)) return 0
  const phase = shotAge / clip.duration
  if (clip.compact) compactPose(group, shotAge, phase, shotGap / clip.duration, clamp(shotLean, -1, 1), clip)
  else if (clip.track) {
    const free = 1 - smoothstep(Math.max(motion.inspect ?? 0, motion.reload ?? 0, motion.swap ?? 0), 0, 0.09)
    longCycle(group, shotAge, clip, ads * free, offAxis * free)
    return 1 - smoothstep(shotAge, 0.012, 0.154)
  } else if (clip.id) {
    sustainedPose(group, motion, clip, ads, offAxis)
    return 1 - smoothstep(shotAge, 0, 0.062)
  } else {
    const scale = 0.315 / clip.duration
    longPose(group, shotAge * scale, shotGap * scale, shotLean, clip, ads, offAxis * clip.weight)
  }
  return 1 - smoothstep(phase, 0, clip.compact ? 0.43 : 0.38)
}
