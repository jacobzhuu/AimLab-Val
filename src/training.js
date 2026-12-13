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
    info: '10 个固定靶，可跳过矮墙。',
  },
  {
    id: 'move',
    title: '移动追踪',
    detail: '移动靶 · 不限时',
    icon: 'move',
    info: '10 个移动靶，左右变向。',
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
  sensitivity: 1,
  volume: 55,
  quality: 1,
  reticle: 0,
  size: 80,
  toggleADS: 0,
  left: 0,
  ivory: 1,
  outline: 0,
  armor: 0,
  unlimited: true,
  level: 1,
}
export const lifetimes = [2.5, 1.55, 0.95]
export const difficulty = ['简单', '普通', '困难']
export const capacity = 25,
  refill = 1.35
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
  if (s.finished || s.reload || s.ammo === capacity || unlimited) return false
  s.reload = refill
  return true
}
export function advance(s, seconds) {
  if (s.finished) return
  if (s.kills >= goals[s.mode]) {
    s.finished = true
    return 'end'
  }
  s.elapsed += seconds
  s.cooldown = Math.max(s.cooldown - seconds, 0)
  if (limits[s.mode] && s.elapsed >= limits[s.mode]) {
    s.elapsed = limits[s.mode]
    s.finished = true
    return 'end'
  }
  if (s.reload) {
    s.reload = Math.max(0, s.reload - seconds)
    if (s.reload === 0) s.ammo = capacity
  }
  if (s.delay > 0) {
    s.delay = Math.max(0, s.delay - seconds)
    if (!s.delay) {
      if (s.mode === 'reflex' && s.round >= 30) {
        s.finished = true
        return 'end'
      }
      s.round++
      s.age = 0
      return 'spawn'
    }
  } else if (s.mode === 'reflex') {
    s.age += seconds
    if (s.age >= lifetimes[s.level]) {
      s.delay = 0.28
      s.combo = 0
      return 'expired'
    }
  }
}
export function shoot(s, target, zone, unlimited = false) {
  if (s.finished || s.kills >= goals[s.mode] || s.cooldown > 0 || s.reload > 0 || (!s.ammo && !unlimited))
    return null
  s.cooldown = 0.112
  if (!unlimited) s.ammo--
  s.shots++
  if (!target) {
    s.combo = 0
    return { hit: false }
  }
  const head = zone === 'head'
  s.hits++
  target.hp -= head ? 100 : zone === 'leg' ? (s.armor ? 26 : 35) : s.armor ? 39 : 55
  const down = target.hp <= 0
  if (down) {
    s.kills++
    if (head) s.heads++
    s.combo++
    s.bestCombo = Math.max(s.bestCombo, s.combo)
    if (goals[s.mode] || limits[s.mode] || s.mode === 'reflex') s.delay = 0.25
  }
  return { hit: true, down, head }
}
