import { abilities } from './catalogData.js'

const radians = Math.PI / 180
// Magnification divides the horizontal angle, not tan(angle / 2).
// At 1.25x the 103° reference becomes 82.4° (1.436x screen scale).
export function horizontalFov(ads, magnification) {
  return 103 / (1 + ads * (magnification - 1))
}
export function verticalFov(aspect, ads = 0, focus = 0, magnification = 1.25) {
  const halfAngle = Math.tan(horizontalFov(ads, magnification) * radians / 2) * 9 / 16
  const correction = Math.max(1, Math.min(1.63, 16 / 9 / aspect))
  return 2 * Math.atan(halfAngle * correction / (1 + 0.09 * focus)) / radians
}
export function turnScale(settings, ads, touch, magnification = 1.25, sniper = false) {
  const coefficient = sniper ? settings.scopeScale ?? settings.adsScale : settings.adsScale
  return (touch ? 0.0105 : 0.07 * radians) * settings.sensitivity *
    (1 + (coefficient - 1) * ads) / (1 + (magnification - 1) * ads)
}

// One contact every ~0.33 s at the normal 5.4 m/s pace.
export const stepLength = 1.8

export function speed(slot, walk, crouch, ads, boost, weapon) {
  const run = slot === 3 ? 6.75 : weapon?.speed ?? (slot === 1 ? 5.4 : 5.73)
  return (crouch ? run * 0.34 : walk ? run * 0.52 : ads ? run * (weapon?.adsSpeedScale ?? 0.76) : run) * (boost ? 1.23 : 1)
}

// Range abilities share no resource pool. Only the current action takes time.
export const skills = [
  {
    key: 'C',
    name: abilities.cloud,
    icon: 'cloud',
    detail: '轻按抛出，按住随准星转向。松开后下落，烟幕持续 2.5 秒。',
    sound: 'cloud',
  },
  {
    key: 'Q',
    name: abilities.lift,
    icon: 'lift',
    detail: `快速升空。下落时按住空格${abilities.drift}，保持到着地可免除坠落伤害。`,
    sound: 'lift',
  },
  {
    key: 'E',
    name: abilities.gust,
    icon: 'gust',
    detail: '按 E 准备 1 秒，随后 7.5 秒内再按 E，沿当前移动方向冲刺。静止时向前。',
    sound: 'wind',
  },
  {
    key: 'X',
    name: abilities.storm,
    icon: 'storm',
    detail: '装备五枚飞刃。左键单发，击破补满。右键齐发，击破不补。',
    sound: 'storm',
  },
]
// Durations are in seconds. Displacement ends before the hands recover.
export const castTimes = Object.freeze({
  cloudCommit: 0.15,
  cloudReturn: 0.25,
  liftDelay: 0.045,
  lift: 0.54,
  prime: 1,
  dash: 0.43,
  storm: 1.02,
  resume: 0.5,
  single: 0.167,
  burst: 0.43,
})
export const dashDuration = 0.23
export const dashDistance = 11
// A single clock covers the wind-up and the full recast window. It never
// drives movement, camera FOV or the action lock.
export const dashWindow = 7.5
export const tailwindDuration = castTimes.prime + dashWindow
export const dashReady = (s) => s.tailwind > 0 && s.tailwind <= dashWindow
export function advanceTailwind(s, dt) {
  if (!s.tailwind || !(dt > 0)) return
  const next = s.tailwind - dt
  s.tailwind = next <= 1e-9 ? 0 : Math.abs(next - dashWindow) < 1e-9 ? dashWindow : next
}
export const skillState = () => ({
  tailwind: 0,
  dash: 0,
  dx: 0,
  dz: 0,
  blades: 0,
  armed: false,
  lock: 0,
  lift: 0,
  cloud: 0,
  drift: false,
  guiding: false,
})

export const active = (state, i) =>
  [state.guiding || state.cloud > 0, state.lift > 0, state.tailwind > 0 || state.dash > 0, state.armed][i]

// Horizontal and vertical movement are independent. The equipment lock is
// the longest unfinished gesture, not an extra delay between skill presses.
export function trigger(s, i, x = 0, z = 0, yaw = 0) {
  if (i === 2 && dashReady(s)) return releaseDash(s, x, z, yaw)
  if (!skills[i] || active(s, i)) return false
  if (i === 2) {
    s.tailwind = tailwindDuration
    return 'prime'
  }
  if (i === 1) {
    s.lift = castTimes.lift
    s.lock = Math.max(s.lock, castTimes.lift)
    return 'lift'
  }
  if (i === 3) {
    s.lock = Math.max(s.lock, s.blades ? castTimes.resume : castTimes.storm)
    s.armed = true
    if (!s.blades) s.blades = 5
    return 'storm'
  }
  s.cloud = castTimes.cloudCommit
  s.lock = Math.max(s.lock, castTimes.cloudCommit + castTimes.cloudReturn)
  return 'cloud'
}
// Used immediately on a valid second press, or after a committed throw
// finishes if the second press was already accepted inside the window.
export function releaseDash(s, x, z, yaw) {
  const d = Math.hypot(x, z)
  s.dx = d > 0.01 ? x / d : -Math.sin(yaw)
  s.dz = d > 0.01 ? z / d : -Math.cos(yaw)
  s.tailwind = 0
  s.dash = dashDuration
  s.lock = Math.max(s.lock, castTimes.dash)
  return 'dash'
}
export function expend(s, burst, down) {
  if (!s.armed || !s.blades) return
  s.blades = burst ? 0 : down ? 5 : s.blades - 1
  if (!s.blades) s.armed = false
}
export function recover(s, dt) {
  advanceTailwind(s, dt)
  for (const k of ['lock', 'lift', 'cloud']) {
    s[k] = s[k] - dt > 1e-9 ? s[k] - dt : 0
  }
  if (s.guiding) s.lock = Math.max(s.lock, castTimes.cloudReturn)
}
// Cruise until the last 15%, then brake. Integrating the velocity curve
// analytically keeps both the onset and the endpoint independent of FPS.
const brakeAt = 0.85
function dashTravel(p) {
  const tail = Math.max(0, (p - brakeAt) / (1 - brakeAt))
  return (dashDistance * (p - ((1 - brakeAt) * tail ** 5) / 5)) / (1 - (1 - brakeAt) / 5)
}
export function dashStep(s, dt) {
  if (dt <= 0 || s.dash <= 0) return 0
  const start = 1 - s.dash / dashDuration
  s.dash = Math.max(0, s.dash - dt)
  return dashTravel(1 - s.dash / dashDuration) - dashTravel(start)
}
