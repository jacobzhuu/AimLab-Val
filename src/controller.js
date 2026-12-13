const radians = Math.PI / 180
const halfAngle = (Math.tan(51.5 * radians) * 9) / 16
export function verticalFov(aspect, ads = 0, focus = 0) {
  const zoom = (1 + ads * 0.23) * (1 + 0.09 * focus)
  return (2 * Math.atan((halfAngle * Math.max(1, Math.min(1.63, 1.35 / aspect))) / zoom)) / radians
}
export const turnScale = (settings, ads, touch) =>
  (touch ? 0.0105 : 0.07 * radians) * settings.sensitivity * (1 + (settings.adsScale / 1.23 - 1) * ads)

export function velocity(v, desired, grounded, dt) {
  const change = (!grounded ? 10 : desired === 0 ? 46 : Math.sign(desired) !== Math.sign(v) ? 54 : 38) * dt
  return v + Math.max(-change, Math.min(change, desired - v))
}

export function speed(slot, walk, crouch, ads, boost) {
  const run = [0, 5.4, 5.85, 6.5][slot]
  return (crouch ? 2.04 : walk ? 2.85 : ads ? 3.7 : run) * (boost ? 1.23 : 1)
}

export function errorRadius(m, enabled) {
  if (!enabled) return 0
  return (
    (m.airborne * 0.083 + Math.max(0, m.moving - 0.25) * 0.037 + m.burst * 0.018) *
    (1 - 0.32 * m.ads) *
    (1 - 0.23 * m.crouch)
  )
}

// Skill charges are independent of the three equipment slots. The range starts full.
export const skills = [
  {
    key: 'C',
    name: '瞬云',
    icon: 'cloud',
    detail: '两次机会。按住 C 引导轨迹，碰到场景后形成短暂烟幕。',
    sound: 'cloud',
  },
  { key: 'Q', name: '凌空', icon: 'lift', detail: '向上跃起。空中按住空格可以缓降。', sound: 'lift' },
  {
    key: 'E',
    name: '逐风',
    icon: 'gust',
    detail: '按一次准备，1 秒后再按冲刺。窗口 7.5 秒，击破两靶刷新。',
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
export const dashDuration = 0.45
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
})
export const active = (state, i) =>
  [state.timers[0] > 3.5, state.lift > 0, state.wind > 0 || state.dash > 0, state.armed][i]
export function trigger(s, i, x = 0, z = 0, yaw = 0) {
  if (i === 2 && s.wind > 0) {
    if (s.wind > dashWindow) return false
    const d = Math.hypot(x, z)
    s.dx = d > 0.01 ? x / d : -Math.sin(yaw)
    s.dz = d > 0.01 ? z / d : -Math.cos(yaw)
    s.dash = dashDuration
    s.wind = 0
    s.timers[2] = s.charges[2] ? 0 : 4
    s.lock = Math.max(s.lock, dashDuration + 0.2)
    return 'dash'
  }
  if (!skills[i] || s.dash > 0 || (s.armed && i === 3)) return false
  if (i === 3) {
    if (!s.blades && s.charges[3] < 8) return false
    s.lock = Math.max(s.lock, s.blades ? 0.5 : 1.02)
    s.armed = true
    if (!s.blades) {
      s.charges[3] = 0
      s.timers[3] = 0
      s.blades = 5
    }
    return 'storm'
  }
  if (!s.charges[i] || (i === 0 && s.timers[0] > 3.6) || (i === 1 && s.lift > 0)) return false
  s.charges[i]--
  if (i === 2) {
    s.wind = dashWindow + 1
    s.kills = 0
    return 'prime'
  }
  s.timers[i] = 4
  if (i === 1) s.lift = 0.6
  s.lock = Math.max(s.lock, i === 1 ? 0.6 : 0.25)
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
// Integrate the entire dash even on the last fractional frame. Each collision
// substep is shorter than the narrowest obstacle.
export function dashStep(s, dt) {
  const t = Math.min(dt, s.dash)
  s.dash -= t
  return (t * dashDistance) / dashDuration
}
