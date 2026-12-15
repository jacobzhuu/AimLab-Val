import { armor } from './catalogData.js'

// Separate from the training session's target armour and score settings.
export const armorTypes = {
  light: { ...armor.light, capacity: 25, absorption: 0.66, reserve: 0 },
  regen: { ...armor.regen, capacity: 25, absorption: 1, reserve: 50 },
  heavy: { ...armor.heavy, capacity: 50, absorption: 0.66, reserve: 0 },
}
export const respawnDelay = 1.6
const regenDelay = 3
const regenRate = 10

export function vitals() {
  return { hp: 100, armor: '', shield: 0, pool: 0, cause: '', loss: 0, age: Infinity, spawnAge: Infinity }
}

export function buyArmor(player, id) {
  if (!player.hp || !Object.hasOwn(armorTypes, id)) return false
  const { capacity, reserve } = armorTypes[id]
  if (player.armor === id && player.shield === capacity && player.pool === reserve) return false
  player.armor = id
  player.shield = capacity
  player.pool = reserve
  return true
}

// The range uses a linear interpolation between the approximate thresholds.
export function fallDamage(height) {
  if (height < 8 - 1e-8) return 0
  if (height >= 17 - 1e-8) return 100
  return Math.min(99, Math.round(15 + (height - 8) * 85 / 9))
}

export function takeDamage(player, amount, cause = 'hit') {
  if (!player.hp || !(amount > 0)) return false
  // Environmental damage bypasses both kinds of armour and the regen pool.
  const absorbed = cause === 'hit' && player.shield
    ? Math.min(player.shield, Math.round(amount * armorTypes[player.armor].absorption))
    : 0
  player.shield -= absorbed
  player.loss = Math.min(player.hp, amount - absorbed)
  player.hp -= player.loss
  player.cause = cause
  player.age = 0
  return true
}

export function resolveFall(player, movement) {
  if (movement.voided) return takeDamage(player, player.hp, 'void')
  return movement.landed && takeDamage(player, fallDamage(movement.fallHeight), 'fall')
}

// Use simulation time so pausing freezes the death sequence and recovery.
// Return true once, on the frame where the caller must restore the spawn pose.
export function advanceVitals(player, dt) {
  player.age += dt
  player.spawnAge += dt
  if (!player.hp && player.age >= respawnDelay - 1e-9) {
    Object.assign(player, vitals(), { spawnAge: 0 })
    return true
  }
  if (player.hp && player.pool && player.shield < armorTypes.regen.capacity && player.age > regenDelay) {
    const ticks = (t) => Math.floor(Math.max(0, t - regenDelay) * regenRate + 1e-8)
    const points = Math.min(player.pool, armorTypes.regen.capacity - player.shield, ticks(player.age) - ticks(player.age - dt))
    player.shield += points
    player.pool -= points
  }
  return false
}
