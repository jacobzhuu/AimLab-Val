import { byId } from './arsenal.js'

// Legacy calls from the original practice modes use pulse, side and burst.
export function profileFor(type) {
  if (type === 'pulse') return byId.vandal
  if (type === 'side' || type === 'burst') return byId.classic
  if (type === 'buckyAir' || type === 'buckyPod') return byId.bucky
  return byId[type]
}

export const splitDistance = 7.5
const storm = [0, 100, 50, 42]
const pod = [0, 40, 20, 15]

export function hitDamage(type, zone, { distance = 0, damageScale = 1, back = false } = {}) {
  if (isMelee(type)) return (type === 'slash' ? 50 : 75) * (back ? 2 : 1)
  let row = type === 'storm' ? storm : type === 'buckyPod' ? pod : null
  if (!row) {
    const bands = (profileFor(type) || byId.vandal).damage
    row = bands[0]
    for (let i = 1; i < bands.length && distance >= bands[i][0]; i++) row = bands[i]
  }
  const index = zone === 'head' ? 1 : zone === 'leg' ? 3 : 2
  return Math.round(row[index] * damageScale)
}

export const meleeReach = 2.2

export function isMelee(type) {
  return type === 'slash' || type === 'heavy'
}

// Compare the horizontal approach with the target's local +Z, including
// parent transforms on the dock carriage. The rear sector is 120 degrees.
export function rearHit(origin, target) {
  const m = target.matrixWorld.elements
  const x = origin.x - m[12]
  const z = origin.z - m[14]
  return x * m[8] + z * m[10] < -0.5 * Math.hypot(x, z) * Math.hypot(m[8], m[10])
}
