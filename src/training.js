export const modes = [
  {
    id: 'free',
    title: '自由训练',
    detail: '固定靶 · 不限时',
    icon: 'target',
    info: '8 个固定靶，击破后原地刷新。',
  },
  {
    id: 'move',
    title: '移动追踪',
    detail: '移动靶 · 不限时',
    icon: 'move',
    info: '8 个靶机左右变向，练习持续跟踪。',
  },
  {
    id: 'time',
    title: '限时挑战',
    detail: '随机靶 · 60 秒',
    icon: 'timer',
    info: '在 60 秒内尽可能多地击破随机出现的靶机。',
  },
  {
    id: 'reflex',
    title: '反应测试',
    detail: '闪现靶 · 30 个',
    icon: 'bolt',
    info: '30 个靶机依次出现，超时未击破将跳过。',
  },
]
export const defaults = {
  sensitivity: 1,
  volume: 55,
  quality: 1,
  reticle: 0,
  size: 100,
  unlimited: false,
  level: 1,
}
export const lifetimes = [2.5, 1.55, 0.95]
export const difficulty = ['简单', '普通', '困难']
export const capacity = 25,
  refill = 1.35
export const lanes = [
  [-7.9, 2],
  [-7.55, -2.5],
  [-7.0, -9.6],
  [-2.05, 2.15],
  [0, -5.3],
  [4.42, -8.7],
  [5.23, -1.1],
  [8.18, 1.94],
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
  s.elapsed += seconds
  s.cooldown = Math.max(s.cooldown - seconds, 0)
  if (s.mode === 'time' && s.elapsed >= 60) {
    s.elapsed = 60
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
  if (s.finished || s.cooldown > 0 || s.reload > 0 || (!s.ammo && !unlimited)) return null
  s.cooldown = 0.112
  if (!unlimited) s.ammo--
  s.shots++
  if (!target) {
    s.combo = 0
    return { hit: false }
  }
  const head = zone === 'head'
  s.hits++
  target.hp -= head ? 100 : zone === 'leg' ? 35 : 55
  const down = target.hp <= 0
  if (down) {
    s.kills++
    if (head) s.heads++
    s.combo++
    s.bestCombo = Math.max(s.bestCombo, s.combo)
    if (s.mode === 'time' || s.mode === 'reflex') s.delay = 0.25
  }
  return { hit: true, down, head }
}
