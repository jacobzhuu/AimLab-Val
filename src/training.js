import { advanceReaction, reactionGap } from './reaction.js'
export { lifetimes } from './reaction.js'

export const modes = [
  {
    id: 'century',
    title: '消灭 100 个',
    detail: '计时 · 100 靶',
    icon: 'aim',
    info: '随机单靶，完成 100 个计时。',
  },
  {
    id: 'fifty',
    title: '消灭 50 个',
    detail: '计时 · 50 靶',
    icon: 'aim',
    info: '随机单靶，完成 50 个计时。',
  },

  {
    id: 'free',
    title: '自由训练',
    detail: '固定靶 · 不限时',
    icon: 'target',
    info: '可选 1、5、10 个固定靶，可跳过矮墙。',
  },
  {
    id: 'move',
    title: '移动追踪',
    detail: '移动靶 · 不限时',
    icon: 'move',
    info: '可选 1、5、10 个移动靶，左右变向。',
  },
  {
    id: 'drill',
    title: '单靶追踪',
    detail: '移动靶 · 45 秒',
    icon: 'aim',
    info: '45 秒横移单靶，击破后换位。',
  },
  {
    id: 'time',
    title: '限时挑战',
    detail: '随机靶 · 60 秒',
    icon: 'timer',
    info: '60 秒内尽可能多地击破随机靶。',
  },
  {
    id: 'reflex',
    title: '反应测试',
    detail: '闪现靶 · 30 个',
    icon: 'bolt',
    info: '30 个靶依次出现，超时跳过。',
  },
]
export const defaults = {
  sensitivity: 0.4,
  rawMouse: 0,
  adsScale: 1,
  challenge: 'reflex',
  count: 5,
  strafe: 0,
  error: 1,
  width: 2,
  gap: 1,
  length: 3,
  dot: 0,
  dynamic: 0,
  graph: 0,
  wheelJump: 0,
  volume: 55,
  quality: 1,
  reticle: 0,
  size: 100,
  toggleADS: 0,
  left: 0,
  outline: 0,
  armor: 0,
  unlimited: true,
  level: 2,
}
// Only carry forward preferences supported by the current version.
export function restoreSettings(saved = {}) {
  const settings = { ...defaults }
  for (const key of Object.keys(defaults)) {
    if (Object.hasOwn(saved, key)) settings[key] = saved[key]
  }
  return settings
}

export const difficulty = ['简单', '普通', '困难']
export const capacity = 25,
  refill = 2.5
export const devices = [
  { id: 1, name: '盖亚的复仇', title: '主武器', capacity: 25, delay: 1 / 9.75, equip: 1, refill },
  {
    id: 2,
    name: '紫阙金琅',
    title: '副武器',
    capacity: 12,
    delay: 1 / 6.75,
    equip: 0.75,
    refill: 1.75,
  },
  { id: 3, name: '黑波之刃', title: '近战武器', capacity: 0, delay: 0.49, equip: 0.6, refill: 0 },
]
export function switchSlot(s, id) {
  if (!devices[id - 1] || id === s.slot) return false
  s.charges[s.slot - 1] = s.ammo
  s.reload = 0
  s.slot = id
  s.ammo = s.charges[id - 1]
  s.capacity = devices[id - 1].capacity
  s.cooldown = devices[id - 1].equip
  return true
}
export const practice = (mode) => mode === 'free' || mode === 'move'
export const goals = { century: 100, fifty: 50 }
export const limits = { time: 60, drill: 45 }
export const second = (s) => (limits[s.mode] ? Math.ceil(limits[s.mode] - s.elapsed) : Math.floor(s.elapsed))
export const lanes = [
  [-5.43, -3.54],
  [-2.46, -0.48],
  [-3.55, -4.41],
  [-1.54, 0.02],
  [1.14, -3.9],
  [1.32, 0.57],
  [2.11, -3.69],
  [3.41, -0.6],
  [6.35, -3.64],
  [-1.19, -3.15],
]
export const formatTime = (n) =>
  [Math.floor(n / 60), Math.floor(n % 60)].map((v) => String(v).padStart(2, '0')).join(':')
export const percent = (n, total) => (total ? Math.round((n / total) * 100) : 0)
export function session(mode, level = 1) {
  return {
    mode,
    level,
    kills: 0,
    hits: 0,
    shots: 0,
    heads: 0,
    elapsed: 0,
    ammo: capacity,
    capacity,
    slot: 1,
    charges: devices.map((d) => d.capacity),
    reserve: devices.map((d) => d.capacity * 2),
    reload: 0,
    cooldown: 0,
    round: 1,
    age: 0,
    delay: 0,
    finished: false,
    combo: 0,
    bestCombo: 0,
  }
}

export function beginReload(s, unlimited) {
  if (s.finished || s.reload || s.ammo === s.capacity || unlimited) return false
  s.resupplying = s.reserve[s.slot - 1] < s.capacity - s.ammo
  s.reload = devices[s.slot - 1].refill
  return true
}
export function advance(s, seconds) {
  if (s.finished) return
  if (s.kills >= goals[s.mode]) {
    s.finished = true
    return 'end'
  }
  s.elapsed += seconds
  s.cooldown = s.cooldown <= seconds + 1e-9 ? 0 : s.cooldown - seconds
  if (limits[s.mode] && s.elapsed >= limits[s.mode]) {
    s.elapsed = limits[s.mode]
    s.finished = true
    return 'end'
  }
  if (s.reload) {
    s.reload = s.reload <= seconds + 1e-9 ? 0 : s.reload - seconds
    if (s.reload === 0) {
      const slot = s.slot - 1
      if (s.reserve[slot] < s.capacity - s.ammo) s.reserve[slot] = s.capacity * 2
      else s.reserve[slot] -= s.capacity - s.ammo
      s.ammo = s.capacity
      s.resupplying = false
    }
  }
  if (s.mode === 'reflex') return advanceReaction(s, seconds)
  if (s.delay > 0) {
    s.delay = Math.max(0, s.delay - seconds)
    if (!s.delay) {
      s.round++
      s.age = 0
      return 'spawn'
    }
  }
}
// Panel hits spend ammunition and obey the normal delay, but are not
// attempts at a target. Spend the shot independently of scoring it.
export function spendRound(s, unlimited = false, ads = 0) {
  if (
    s.slot === 3 ||
    s.finished ||
    s.kills >= goals[s.mode] ||
    s.cooldown > 0 ||
    s.reload > 0 ||
    (!s.ammo && !unlimited)
  )
    return null
  s.cooldown = devices[s.slot - 1].delay / (s.slot === 1 ? 1 - 0.1 * ads : 1)
  if (!unlimited) s.ammo--
  return true
}
export function shoot(s, target, zone, unlimited = false, ads = 0) {
  if (!spendRound(s, unlimited, ads)) return null
  return registerHit(s, target, zone, s.slot === 2 ? 'side' : 'pulse')
}

// Special actions bypass the inventory and have their own animation times.
// Resolve individual contacts so a volley cannot hit a removed target twice.
export function registerHit(s, target, zone, type = 'pulse') {
  if (s.finished || s.kills >= goals[s.mode]) return null
  s.shots++
  if (!target) {
    s.combo = 0
    return { hit: false }
  }
  const head = zone === 'head'
  s.hits++
  const value =
    type === 'heavy'
      ? 100
      : type === 'slash'
        ? 55
        : type === 'storm'
          ? (head ? 100 : zone === 'leg' ? 42 : 50) * (s.armor && !head ? 2 / 3 : 1)
          : type === 'burst' || type === 'side'
            ? (head ? 78 : zone === 'leg' ? 22 : 26) * (s.armor ? 2 / 3 : 1)
            : (head ? 160 : zone === 'leg' ? 34 : 40) * (s.armor ? 2 / 3 : 1)
  target.hp -= value
  const down = target.hp < 0.00001
  if (down) {
    s.kills++
    if (head) s.heads++
    s.combo++
    s.bestCombo = Math.max(s.bestCombo, s.combo)
    if (s.mode === 'reflex') s.delay = reactionGap
    else if (goals[s.mode] || limits[s.mode]) s.delay = 0.25
  }
  return { hit: true, down, head }
}
