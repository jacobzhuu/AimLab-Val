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
export const skills = [
  { key: 'C', name: '回声扫描', icon: 'scan', cost: 20, cooldown: 7, duration: 3.5, sound: 'pulseScan' },
  { key: 'Q', name: '专注视野', icon: 'focus', cost: 25, cooldown: 9, duration: 5, sound: 'focus' },
  { key: 'E', name: '返回控制台', icon: 'return', cost: 0, cooldown: 1, duration: 0.35, sound: 'return' },
  { key: 'X', name: '加速移动', icon: 'speed', cost: 40, cooldown: 12, duration: 6, sound: 'boost' },
]
export const skillState = () => ({ energy: 100, timers: [0, 0, 0, 0] })
export const active = (state, i) => state.timers[i] > skills[i].cooldown - skills[i].duration
export function trigger(state, i) {
  const skill = skills[i]
  if (!skill || state.timers[i] > 0 || state.energy < skill.cost) return false
  state.energy -= skill.cost
  state.timers[i] = skill.cooldown
  return true
}
export function recover(state, dt) {
  state.energy = Math.min(100, state.energy + dt * 6)
  for (let i = 0; i < skills.length; i++) state.timers[i] = Math.max(0, state.timers[i] - dt)
}
