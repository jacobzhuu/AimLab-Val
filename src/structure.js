// Metres in the same coordinates as layout.js. Rendering and collision must
// agree on which strips of the roof are missing, including at the broken rim.
export const roof = { bottom: 11.745, top: 11.935, step: 0.535 }
export const roofRows = Array.from({ length: 48 }, (_, i) => {
  const z = -10.75 + i * roof.step
  const split = z > -1.36 && z < 12.9
  return {
    z,
    torn: split && i % 8 === 2,
    left: split ? 0.16 + 0.53 * Math.sin(i * 4.17) : 21.25,
    right: split ? 10.3 + 0.88 * Math.cos(i * 2.37) : null,
  }
})

export const remnants = [
  [5.72, -0.55, 3.46, -0.081],
  [8.64, -0.35, 2.42, -0.147],
  [10.52, -0.6, 4.37, -0.048],
  [11.85, -0.1, 6.2, 0.054],
]

export const trusses = [-10.05, -1.64, 5.72, 13.07]
export const girders = [-20.53, -10.13, 0, 10.13, 20.53].flatMap((x) => {
  const end = x === 0 ? 4.11 : x === 10.13 ? 1.45 : 13.6
  return [[x, -10.63, end], ...(end < 13.6 ? [[x, 7.55, 13.51]] : [])]
})

// Tile ridges run down towards the quay, and down both sides of the boat shed.
export const warehouse = { x: 13.02, z: 18.93, width: 12.26, length: 3.76, pitch: 0.16 }
export const shed = { x: -10.56, z: 29.32, ridge: 6.04, half: 7.43, drop: 1.38 }
