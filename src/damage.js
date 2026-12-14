// Game values in head / body / leg order. Both Classic modes share the
// same distance bands. Each pellet is scored independently.
const vandal = [160, 40, 34]
const classic = [78, 26, 22]
const classicFar = [66, 22, 18]
const storm = [100, 50, 42]

export function hitDamage(type, zone, { distance = 0, damageScale = 1, back = false } = {}) {
  if (isMelee(type)) return (type === 'slash' ? 50 : 75) * (back ? 2 : 1)
  let values = vandal
  if (type === 'side' || type === 'burst') values = distance >= 30 ? classicFar : classic
  if (type === 'storm') values = storm
  const index = zone === 'head' ? 0 : zone === 'leg' ? 2 : 1
  return Math.round(values[index] * damageScale)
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
