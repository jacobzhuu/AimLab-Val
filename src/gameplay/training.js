import { skins } from './catalogData.js'
import { byId } from './arsenal.js'
import { hitDamage, isMelee } from './damage.js'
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
  scopeScale: 1,
  adsReticle: 0,
  scatterReticle: 0,
  scopeDot: 1,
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
  legacySkin: false,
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
  // Previously one preference controlled both. Keep the saved zoom feel.
  if (!Object.hasOwn(saved, 'scopeScale')) settings.scopeScale = settings.adsScale
  return settings
}

export const difficulty = ['简单', '普通', '困难']
export const { capacity, refill } = byId.vandal
// These are the three original cosmetic slots. Session equipment is independent.
export const devices = [
  { ...byId.vandal, id: 1, name: skins.vandal.replace(' ' + byId.vandal.name, ''), title: '主武器', delay: 1 / byId.vandal.rate },
  { ...byId.classic, id: 2, name: skins.classic.replace(' ' + byId.classic.name, ''), title: '副武器', delay: 1 / byId.classic.rate },
  { id: 3, name: skins.knife, title: '近战武器', capacity: 0, reserve: 0, delay: 0.49, equip: 0.6, refill: 0 },
]

export const equipped = (s) => s.loadout[s.slot - 1]

export function initialLoadout(ids) {
  const primary = byId[ids?.[0]]
  const sidearm = byId[ids?.[1]]
  return [primary?.slot === 1 ? primary : byId.vandal, sidearm?.slot === 2 ? sidearm : byId.classic, devices[2]]
}

export function refillAll(s) {
  s.stowed = {}
  s.charges = s.loadout.map((item) => item.capacity)
  s.reserve = s.loadout.map((item) => item.reserve)
  s.ammo = s.capacity
  s.reload = 0
  s.resupplying = false
}

// Changing a model in the active slot must also cancel its previous action.
// Selecting the same item twice must never skip the cooldown or refill it.
export function switchSlot(s, id, weaponId) {
  const next = weaponId === undefined ? s.loadout[id - 1] : byId[weaponId]
  if (!Number.isInteger(id) || !next || (weaponId !== undefined && next.slot !== id)) return false
  const replace = next !== s.loadout[id - 1]
  if (!replace && id === s.slot) return false
  s.charges[s.slot - 1] = s.ammo
  if (replace) {
    // A timed trial is paused in the menu. Re-selecting a previous
    // model in that trial should not bypass the reload clock.
    if (!practice(s.mode)) {
      const previous = s.loadout[id - 1]
      s.stowed[previous.id] = { ammo: s.charges[id - 1], reserve: s.reserve[id - 1] }
    }
    const saved = s.stowed[next.id]
    s.loadout[id - 1] = next
    s.charges[id - 1] = saved?.ammo ?? next.capacity
    s.reserve[id - 1] = saved?.reserve ?? next.reserve
  }
  s.burstLeft = s.reload = s.spin = 0
  s.resupplying = false
  s.slot = id
  s.ammo = s.charges[id - 1]
  s.capacity = next.capacity
  s.cooldown = next.equip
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
export function session(mode, level = 1, ids) {
  const loadout = initialLoadout(ids)
  return {
    mode,
    level,
    kills: 0,
    hits: 0,
    shots: 0,
    heads: 0,
    elapsed: 0,
    loadout,
    stowed: {},
    ammo: loadout[0].capacity,
    capacity: loadout[0].capacity,
    slot: 1,
    charges: loadout.map((d) => d.capacity),
    reserve: loadout.map((d) => d.reserve),
    burstLeft: 0,
    spin: 0,
    reloadDuration: 0,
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

export const feedsIndividually = (w) => w.id === 'marshal' || w.id === 'bucky'

export function beginReload(s, unlimited) {
  if (s.finished || s.reload || s.burstLeft || s.ammo === s.capacity || unlimited) return false
  const w = equipped(s)
  const missing = s.capacity - s.ammo
  s.resupplying = s.reserve[s.slot - 1] < missing
  s.reload = s.reloadDuration = feedsIndividually(w)
    ? missing * (w.refill / w.capacity)
    : missing === 1 && w.partialRefill ? w.partialRefill : w.refill
  s.spin = 0
  return true
}

function advanceReload(s, seconds) {
  const slot = s.slot - 1
  const w = equipped(s)
  const before = s.reload
  s.reload = before <= seconds + 1e-9 ? 0 : before - seconds
  if (feedsIndividually(w)) {
    // Count crossed boundaries even if a stalled frame spans multiple inserts.
    const remaining = (t) => Math.ceil((t - 1e-9) * w.capacity / w.refill)
    const inserted = remaining(before) - remaining(s.reload)
    if (inserted > s.reserve[slot]) s.reserve[slot] += w.reserve
    s.reserve[slot] -= inserted
    s.ammo += inserted
  } else if (!s.reload) {
    if (s.reserve[slot] < s.capacity - s.ammo) s.reserve[slot] = w.reserve
    else s.reserve[slot] -= s.capacity - s.ammo
    s.ammo = s.capacity
  }
  if (!s.reload) s.resupplying = false
}

export function advance(s, seconds) {
  if (s.finished) return
  if (s.kills >= goals[s.mode]) {
    s.finished = true
    return 'end'
  }
  s.elapsed += seconds
  // Spin down only during idle time. Charging the whole final substep
  // would change the cadence when the display refresh rate changes.
  if (s.spin && seconds > s.cooldown) s.spin = Math.max(0, s.spin - 3 * (seconds - s.cooldown))
  s.cooldown = s.cooldown <= seconds + 1e-9 ? 0 : s.cooldown - seconds
  if (limits[s.mode] && s.elapsed >= limits[s.mode]) {
    s.elapsed = limits[s.mode]
    s.finished = true
    return 'end'
  }
  if (s.reload) advanceReload(s, seconds)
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
export function spendRound(s, unlimited = false, ads = 0, alternate = false) {
  const w = equipped(s)
  if (
    s.slot === 3 ||
    s.finished ||
    s.kills >= goals[s.mode] ||
    s.cooldown > 0 ||
    (s.reload > 0 && !feedsIndividually(w)) ||
    (!s.ammo && !unlimited) ||
    (alternate && w.id !== 'classic' && w.id !== 'bucky')
  )
    return null
  s.reload = 0
  s.resupplying = false
  const cost = alternate && w.alternate ? Math.min(w.alternate.pellets, unlimited ? Infinity : s.ammo) : 1
  if (!unlimited) s.ammo -= cost
  if (w.burst && (ads >= 1 || s.burstLeft)) {
    // The public ADS rate averages a full group, including the inter-group gap.
    s.burstLeft = (s.burstLeft || w.burst) - 1
    s.cooldown = s.burstLeft ? 1 / w.burstRate : w.burst / w.adsRate - (w.burst - 1) / w.burstRate
    if (!s.ammo && !unlimited) cancelBurst(s)
  } else if (alternate && w.alternate) {
    s.cooldown = 1 / w.alternate.rate
  } else {
    const factor = w.id === 'odin' ? Math.max(s.spin, ads) : w.burst ? 0 : ads
    s.cooldown = 1 / (w.rate + (w.adsRate - w.rate) * factor)
    if (w.id === 'odin') s.spin = Math.min(1, factor + s.cooldown / 0.6)
  }
  return true
}
// Interrupting a group cancels all remaining samples without shortening
// the time owed for the group. A menu must not create a faster fire mode.
export function cancelBurst(s) {
  if (!s.burstLeft) return
  const w = equipped(s)
  const elapsed = (w.burst - s.burstLeft) / w.burstRate - s.cooldown
  s.cooldown = Math.max(0, w.burst / w.adsRate - elapsed)
  s.burstLeft = 0
}

export function shoot(s, target, zone, unlimited = false, ads = 0) {
  if (!spendRound(s, unlimited, ads)) return null
  return registerHit(s, target, zone, equipped(s).id)
}

// Special actions bypass the inventory and have their own animation times.
// Resolve individual contacts so a volley cannot hit a removed target twice.
export function registerHit(s, target, zone, type = 'pulse', hit = {}, grouped = false) {
  if (s.finished || s.kills >= goals[s.mode]) return null
  if (!grouped) s.shots++
  if (!target) {
    if (!grouped) s.combo = 0
    return { hit: false }
  }
  const melee = isMelee(type)
  const head = !melee && zone === 'head'
  if (!grouped) s.hits++
  const damage = hitDamage(type, zone, hit)
  // A bot's 100 internal hp represent 150 effective points with armor.
  const armored = s.armor && !(type === 'storm' && head)
  target.hp -= damage * (armored ? 2 / 3 : 1)
  const down = target.hp < 0.00001
  if (down) {
    s.kills++
    if (head) s.heads++
    s.combo++
    s.bestCombo = Math.max(s.bestCombo, s.combo)
    if (s.mode === 'reflex') s.delay = reactionGap
    else if (goals[s.mode] || limits[s.mode]) s.delay = 0.25
  }
  return { hit: true, down, head, damage, back: melee && !!hit.back, penetrated: hit.damageScale < 1 }
}
