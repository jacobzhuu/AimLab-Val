const radians = Math.PI / 180
const halfAngle = (Math.tan(51.5 * radians) * 9) / 16
export function verticalFov(aspect, ads = 0, focus = 0) {
  const zoom = (1 + ads * 0.25) * (1 + 0.09 * focus)
  return (2 * Math.atan((halfAngle * Math.max(1, Math.min(1.63, 16 / 9 / aspect))) / zoom)) / radians
}
export const turnScale = (settings, ads, touch) =>
  (touch ? 0.0105 : 0.07 * radians) *
  settings.sensitivity *
  ((1 + (settings.adsScale - 1) * ads) / (1 + 0.25 * ads))

export function speed(slot, walk, crouch, ads, boost) {
  const run = [0, 5.4, 5.73, 6.75][slot]
  return (crouch ? run * 0.34 : walk ? run * 0.52 : ads ? run * 0.76 : run) * (boost ? 1.23 : 1)
}

// Skill charges are independent of the three equipment slots. The range starts full.
export const skills = [
  {
    key: 'C',
    name: '瞬云',
    icon: 'cloud',
    detail: '轻按抛出，按住随准星转向。松开后下落，烟幕持续 2.5 秒。',
    sound: 'cloud',
  },
  {
    key: 'Q',
    name: '凌空',
    icon: 'lift',
    detail: '快速升空。下落时按住空格滑翔，松开恢复下落。',
    sound: 'lift',
  },
  {
    key: 'E',
    name: '逐风',
    icon: 'gust',
    detail: '准备 1 秒。7.5 秒内再按 E，沿移动方向冲刺。击破两靶刷新。',
    sound: 'gust',
  },
  {
    key: 'X',
    name: '飓刃',
    icon: 'storm',
    detail: '装备五枚飞刃。左键单发，击破补满。右键齐发，击破不补。',
    sound: 'storm',
  },
]
// Durations are in seconds. Displacement ends before the hands recover.
export const castTimes = Object.freeze({
  cloudCommit: 0.15,
  cloudReturn: 0.25,
  liftDelay: 0.1,
  lift: 0.6,
  prime: 1,
  dash: 0.6,
  storm: 1.02,
  resume: 0.5,
  single: 0.167,
  burst: 0.45,
})
export const dashDuration = 0.25
export const dashDistance = 11
export const dashWindow = 7.5
export const skillState = () => ({
  charges: [2, 1, 1, 8],
  timers: [0, 0, 0, 0],
  wind: 0,
  dash: 0,
  dx: 0,
  dz: 0,
  kills: 0,
  blades: 0,
  armed: false,
  lock: 0,
  lift: 0,
  drift: false,
  guiding: false,
})
export const active = (state, i) =>
  [state.guiding || state.timers[0] > 3.6, state.lift > 0, state.wind > 0 || state.dash > 0, state.armed][i]
export function trigger(s, i, x = 0, z = 0, yaw = 0) {
  if (i === 2 && s.wind > 0) {
    if (s.wind > dashWindow) return false
    const d = Math.hypot(x, z)
    s.dx = d > 0.01 ? x / d : -Math.sin(yaw)
    s.dz = d > 0.01 ? z / d : -Math.cos(yaw)
    s.dash = dashDuration
    s.wind = 0
    s.timers[2] = s.charges[2] ? 0 : 4
    s.lock = Math.max(s.lock, castTimes.dash)
    return 'dash'
  }
  if (!skills[i] || s.dash > 0 || (s.armed && i === 3)) return false
  if (i === 3) {
    if (!s.blades && s.charges[3] < 8) return false
    s.lock = Math.max(s.lock, s.blades ? castTimes.resume : castTimes.storm)
    s.armed = true
    if (!s.blades) {
      s.charges[3] = 0
      s.timers[3] = 0
      s.blades = 5
    }
    return 'storm'
  }
  if (!s.charges[i] || (i === 0 && (s.guiding || s.timers[0] > 3.6 + 1e-9)) || (i === 1 && s.lift > 0))
    return false
  s.charges[i]--
  if (i === 2) {
    s.wind = dashWindow + castTimes.prime
    s.kills = 0
    return 'prime'
  }
  s.timers[i] = 4
  if (i === 1) s.lift = castTimes.lift
  s.lock = Math.max(s.lock, i === 1 ? castTimes.lift : castTimes.cloudCommit + castTimes.cloudReturn)
  return i === 1 ? 'lift' : 'cloud'
}
export function onBreak(s) {
  if (!s.charges[2] && ++s.kills >= 2) {
    s.charges[2] = 1
    s.kills = 0
    s.timers[2] = 0
  }
  if (!s.blades && s.charges[3] < 8) {
    s.charges[3]++
    if (s.charges[3] === 8) s.timers[3] = 0
  }
}
export function expend(s, burst, down) {
  if (!s.armed || !s.blades) return
  s.blades = burst ? 0 : down ? 5 : s.blades - 1
  if (!s.blades) {
    s.armed = false
    s.timers[3] = 4
  }
}
export function recover(s, dt, auto = false) {
  const charging = s.wind > 0
  for (const k of ['wind', 'lock', 'lift']) s[k] = Math.max(0, s[k] - dt)
  if (s.guiding) s.lock = Math.max(s.lock, castTimes.cloudReturn)
  if (Math.abs(s.wind - dashWindow) < 1e-9) s.wind = dashWindow
  if (s.wind < 1e-9) s.wind = 0
  if (s.lock < 1e-9) s.lock = 0
  if (s.lift < 1e-9) s.lift = 0
  if (charging && !s.wind && !s.charges[2]) s.timers[2] = 4
  for (let i = 0; i < 4; i++) {
    if (!s.timers[i]) continue
    // A frozen timer also records a spent charge for enabling automatic refill later.
    s.timers[i] = Math.max(auto ? 0 : 0.001, s.timers[i] - dt)
    if (!s.timers[i]) {
      s.charges[i] = [2, 1, 1, 8][i]
      if (i === 2) s.kills = 0
    }
  }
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
