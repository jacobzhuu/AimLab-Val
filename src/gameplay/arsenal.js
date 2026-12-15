import { arsenal } from './catalogData.js'

// Practice menu data, PC 13.11. Sources and precedence in docs/arsenal-sources.md.
// Time in seconds, rate in rounds per second, spread in degrees. Each damage row
// starts at an inclusive scene distance and lists head, body and leg scores.
const pistolMovement = [0.5, 1.1, 2.3, 7]
const scatterMovement = [0.5, 1, 2, 4]
const smgMovement = [0.15, 1, 2.5, 10]
const rifleMovement = [0.8, 3, 6, 10]
const sniperMovement = [7.5, 10, 15, 20]
const heavyMovement = [0.4, 3, 6.5, 10]

// moveSpread lists extra error for crouch-walking, walking, running and jumping.
// maxSpread is the sustained-fire endpoint (smaller than the first for Ares).
function entry(data) {
  const offer = arsenal[data.id]
  const crouchScale = data.crouchScale ?? 0.85
  return Object.freeze({
    ...offer,
    slot: offer.category === 'sidearm' ? 2 : 1,
    zoom: 1,
    pellets: 1,
    adsRate: data.rate,
    adsSpeedScale: data.zoom ? 0.76 : 1,
    adsSpread: data.spread,
    adsMaxSpread: data.maxSpread,
    crouchScale,
    adsCrouchScale: crouchScale,
    ...data,
    moveSpread: Object.freeze(data.moveSpread),
    damage: Object.freeze(data.damage.map((band) => Object.freeze(band))),
  })
}

export const weapons = Object.freeze([
  {
    id: 'classic', penetration: 'low',
    capacity: 12, reserve: 36, refill: 1.75, equip: 0.75, rate: 6.75, auto: false, speed: 5.73,
    spread: 0.4, maxSpread: 1.8, crouchScale: 0.75, moveSpread: pistolMovement,
    alternate: Object.freeze({
      id: 'classicBurst', slot: 2, rate: 2.22, pellets: 3, spread: 1.9, maxSpread: 5.78, peakSpread: 6, queue: 0.225,
      adsSpread: 1.9, adsMaxSpread: 5.78, moveSpread: Object.freeze([0, 0.6, 1.5, 2.25]),
      crouchScale: 0.9, adsCrouchScale: 0.9,
    }),
    damage: [[0, 78, 26, 22], [30, 66, 22, 18]],
  },
  {
    id: 'shorty', penetration: 'low',
    capacity: 2, reserve: 6, refill: 1.75, equip: 0.75, rate: 3, auto: false, speed: 5.4, pellets: 15,
    spread: 4, maxSpread: 4, moveSpread: scatterMovement,
    damage: [[0, 22, 11, 9], [7, 12, 6, 5], [15, 6, 3, 2]],
  },
  {
    id: 'frenzy', penetration: 'low',
    capacity: 15, reserve: 45, refill: 1.5, equip: 1, rate: 10, auto: true, speed: 5.73,
    spread: 0.65, maxSpread: 1.7, runPitch: 1.5, moveSpread: [0.5, 0.8, 2, 7],
    damage: [[0, 78, 26, 22], [20, 63, 21, 17]],
  },
  {
    id: 'ghost', penetration: 'medium',
    capacity: 13, reserve: 39, refill: 1.5, equip: 0.75, rate: 6.75, auto: false, speed: 5.73,
    spread: 0.3, maxSpread: 1.65, crouchScale: 0.75, moveSpread: pistolMovement,
    damage: [[0, 105, 30, 25], [30, 87, 25, 21]],
  },
  {
    id: 'bandit', penetration: 'medium',
    capacity: 8, reserve: 24, refill: 1.5, equip: 0.75, rate: 5.1, auto: false, speed: 5.4,
    spread: 0.275, maxSpread: 1.97, crouchScale: 0.75, tap: 4, moveSpread: [0.5, 1.2, 2.7, 7], recovery: 0.4,
    damage: [[0, 152, 39, 33], [10, 128, 39, 33], [30, 112, 34, 28]],
  },
  {
    id: 'sheriff', penetration: 'high',
    capacity: 6, reserve: 24, refill: 2.25, equip: 1, rate: 4, auto: false, speed: 5.4,
    spread: 0.25, maxSpread: 2.75, crouchScale: 0.75, moveSpread: [0.5, 1.2, 3, 7],
    damage: [[0, 159, 55, 46], [30, 145, 50, 42]],
  },
  {
    id: 'stinger', penetration: 'low',
    capacity: 20, reserve: 60, refill: 2.25, equip: 0.75, rate: 16, auto: true, speed: 5.73,
    spread: 0.65, maxSpread: 1.5, moveSpread: smgMovement,
    zoom: 1.15, adsRate: 8.471, adsSpread: 0.35, adsMaxSpread: 2.74, adsCrouchScale: 0.75,
    burst: 4, burstRate: 18, recovery: 0.4,
    damage: [[0, 67, 27, 22], [15, 57, 23, 19]],
  },
  {
    id: 'spectre', penetration: 'low',
    capacity: 30, reserve: 90, refill: 2.25, equip: 0.75, rate: 13.33, auto: true, speed: 5.73,
    spread: 0.4, maxSpread: 1.3, runPitch: 1.8, tap: 3, moveSpread: smgMovement,
    zoom: 1.15, adsRate: 12, adsSpread: 0.25, adsMaxSpread: 1.25,
    damage: [[0, 78, 26, 22], [15, 66, 22, 18], [30, 60, 20, 17]],
  },
  {
    id: 'bucky', penetration: 'low',
    capacity: 5, reserve: 10, refill: 2.5, equip: 1, rate: 1.1, auto: false, speed: 5.06, pellets: 15,
    spread: 3, maxSpread: 3, splitSpread: 2, moveSpread: scatterMovement,
    damage: [[0, 34, 17, 14], [8, 26, 13, 11], [12, 18, 9, 7]],
  },
  {
    id: 'judge', penetration: 'low',
    capacity: 5, reserve: 15, refill: 2.2, equip: 1, rate: 3.5, auto: true, speed: 5.06, pellets: 12,
    spread: 2.5, maxSpread: 4, moveSpread: scatterMovement,
    damage: [[0, 34, 17, 14], [10, 20, 10, 8], [15, 14, 7, 5]],
  },
  {
    id: 'bulldog', penetration: 'medium',
    capacity: 24, reserve: 72, refill: 2.5, equip: 1, rate: 10, auto: true, speed: 5.4,
    spread: 0.3, maxSpread: 1.25, moveSpread: rifleMovement,
    zoom: 1.25, adsRate: 6.316, adsSpread: 0.1, adsMaxSpread: 1.5, adsCrouchScale: 0.75,
    burst: 3, burstRate: 13.333, recovery: 0.35,
    damage: [[0, 115, 35, 29]],
  },
  {
    id: 'guardian', penetration: 'high',
    capacity: 12, reserve: 36, refill: 2.5, equip: 1, rate: 5.25, auto: false, speed: 5.4,
    spread: 0.1, maxSpread: 1.58, moveSpread: rifleMovement, recovery: 0.2925,
    zoom: 1.5, adsSpread: 0, adsMaxSpread: 1.48,
    damage: [[0, 195, 65, 49]],
  },
  {
    id: 'phantom', penetration: 'medium',
    capacity: 30, reserve: 60, refill: 2.5, equip: 1, rate: 11, auto: true, speed: 5.4,
    spread: 0.2, maxSpread: 0.9, runPitch: 1.8, tap: 4, moveSpread: rifleMovement, recovery: 0.35,
    zoom: 1.25, adsRate: 9.9, adsSpread: 0.11, adsMaxSpread: 0.91,
    damage: [[0, 156, 39, 33], [20, 140, 35, 29]],
  },
  {
    id: 'vandal', penetration: 'medium',
    capacity: 25, reserve: 50, refill: 2.5, equip: 1, rate: 9.75, auto: true, speed: 5.4,
    spread: 0.25, maxSpread: 1, runPitch: 1.8, tap: 6, moveSpread: rifleMovement, recovery: 0.375,
    zoom: 1.25, adsRate: 8.775, adsSpread: 0.157, adsMaxSpread: 1.02,
    damage: [[0, 160, 40, 34]],
  },
  {
    id: 'warden', penetration: 'high',
    capacity: 18, reserve: 36, refill: 2.5, equip: 1, rate: 7, auto: true, speed: 5.4,
    spread: 0.15, maxSpread: 1, moveSpread: rifleMovement,
    zoom: 2, adsSpread: 0.04, adsMaxSpread: 1.02,
    damage: [[0, 200, 50, 42]],
  },
  {
    id: 'marshal', penetration: 'medium',
    capacity: 5, reserve: 15, refill: 2.5, equip: 1.25, rate: 1.5, auto: false, speed: 5.4,
    spread: 1, maxSpread: 1, crouchScale: 0.9, moveSpread: sniperMovement,
    zoom: 3.5, adsRate: 1.2, adsSpeedScale: 0.9, adsSpread: 0, adsMaxSpread: 0,
    damage: [[0, 202, 101, 85]],
  },
  {
    id: 'outlaw', penetration: 'high',
    capacity: 2, reserve: 10, refill: 3.8, partialRefill: 2.3, equip: 1.25, rate: 2.75, auto: false, speed: 5.4,
    spread: 3.5, maxSpread: 3.5, crouchScale: 0.9, moveSpread: sniperMovement, recovery: 0.15,
    zoom: 3.5, adsSpeedScale: 0.8, adsSpread: 0, adsMaxSpread: 2.25,
    damage: [[0, 238, 140, 119]],
  },
  {
    id: 'operator', penetration: 'high',
    capacity: 5, reserve: 10, refill: 3.7, equip: 1.5, rate: 0.6, auto: false, speed: 5.13,
    spread: 5, maxSpread: 5, deadzone: 0.15, crouchScale: 0.9, moveSpread: [7.5, 10, 15, 15],
    zoom: 2.5, adsSpeedScale: 0.72, adsSpread: 0, adsMaxSpread: 0,
    damage: [[0, 255, 150, 120]],
  },
  {
    id: 'ares', penetration: 'high',
    capacity: 50, reserve: 100, refill: 3.25, equip: 1.25, rate: 13, auto: true, speed: 5.13,
    spread: 1, maxSpread: 0.7, crouchScale: 0.6, moveSpread: heavyMovement,
    zoom: 1.15, adsSpread: 0.9, adsMaxSpread: 0.55,
    damage: [[0, 75, 30, 25], [30, 70, 28, 23]],
  },
  {
    id: 'odin', penetration: 'high',
    capacity: 100, reserve: 200, refill: 5, equip: 1.25, rate: 12, auto: true, speed: 5.13,
    spread: 0.8, maxSpread: 1.3, crouchScale: 0.6, moveSpread: heavyMovement,
    zoom: 1.15, adsRate: 15.6, adsSpread: 0.79, adsMaxSpread: 1.36,
    damage: [[0, 95, 38, 32], [30, 77, 31, 26]],
  },
].map(entry))

export const byId = Object.freeze(Object.fromEntries(weapons.map((item) => [item.id, item])))
