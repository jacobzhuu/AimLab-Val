/** Hall-local metres. The desk faces +Z. Distances estimated from the capture
 * use the project's 1.66 m standing camera as the scale reference. */
export const startView = { z: 15.84, pitch: (6.402 * Math.PI) / 180 }
export const hall = { back: -10.65, west: -21, east: 21, rear: 13.66, pier: 10.13 }
export const score = { y: 6.06, z: -6.4, scale: 1.46 }
export const consoleFace = { x: 0, y: 0.474, z: 8.02, width: 2.19, height: 0.9, pitch: -0.218 }

// The lower flight goes towards -Z, then turns right on the square landing.
export const stairs = {
  left: 12.72,
  turn: 14.24,
  right: 16.17,
  front: -7.12,
  landing: -9.06,
  back: hall.back,
  rise: 2.36,
  height: 4.65,
  steps: 9,
}
export const loft = {
  face: 15.72,
  start: -7.38,
  end: 14.18,
  storeEnd: 7.82,
  windows: [-3.48, 3.67, 12.11],
  posts: [-7.31, -1.97, 4.15],
}
export const loading = { lip: -18.25, ramp: 7.45, top: 4.12, platform: 2.52, height: 1.21 }
export const yard = { mouth: 6.26, wall: 18.62, back: 42.6, half: 9.9, gate: 4.37, radius: 1.95, quay: 23.6 }
// The two jetties meet at a right angle. The rail runs east (+X).
export const dial = { x: 16.66, y: 1.71, z: 37.73, radius: 1.69 }
export const bench = [12.61, 36.82, 1.31, 3.89, 0.98]
export const selector = { x: 16.21, y: 1.54, z: 35.2, w: 0.98, h: 2.86 }
export const floaters = [
  // X, Y, Z, width, yaw (degrees)
  [3.24, 2.1, 43.4, 2.8, 171],
  [16.17, 3.59, 30.28, 0.735, -54],
  [14.9, 3.59, 43.64, 0.72, -122],
  // Outer pair, estimated outside the recording's central sightline.
  [-9.4, 4.55, 44.8, 1.12, 132],
  [22.8, 5.44, 21.65, 1.04, -39],
]
export const pierDecks = [
  // centre x/z, width and depth
  [4.37, 25.45, 3.92, 3.8],
  [3.9, 29.07, 3.63, 3.77],
  [4.05, 32.62, 3.65, 3.48],
  [10.73, 36.89, 11.67, 11.05],
  [2.82, 36.65, 4.61, 4.67],
  [-2.12, 36.87, 5.53, 2.78],
  [-4.96, 34.78, 2.32, 6.54],
  [-7.62, 32.75, 5.31, 2.72],
  [-9.11, 28.63, 2.48, 6.38],
  [-3.9, 27.54, 12.4, 2.17],
]
// x, z, width, height, optional second layer, optional base height.
export const crates = [
  [-15.45, -9.38, 1.9, 1.91],
  [-16.97, -9.62, 1.06, 1.04, 0.89],
  [-17.32, -4.98, 1.61, 1.56],
  [-19.64, -2.65, 2, 1.93, 0, loading.height],
  [-19.64, -4.85, 2, 1.93, 1.39, loading.height],
  [-19.48, -3.12, 0.92, 0.74, 0, loading.height + 1.93],
  [-18.02, 1.7, 0.8, 0.71],
  [-18.03, 0.14, 0.75, 0.68],
  [-18.05, -2.36, 0.99, 0.64],
  [-11.79, 11.95, 2.38, 2.25, 2.18],
  [-14.37, 11.98, 2.4, 2.25],
  [-13.05, 13.57, 2.38, 2.25, 1.77],
  [-16.4, 13.48, 1.54, 1.44],
  [8.25, 12.27, 1.61, 1.56],
  [10.65, 12.09, 2.46, 1.9],
  [17.62, -8.66, 1.97, 1.89, 0.82],
  [19.67, -8.84, 1.84, 1.61],
  [19.45, -6.92, 1.6, 1.42],
  [14.96, 33.31, 1.91, 1.81],
  [11.92, 41.03, 1.78, 1.64],
]
export const divider = {
  bend: 4.6,
  bendEnd: 7.74,
  bendDepth: 10.02,
  half: 12.56,
  near: 7.48,
  cap: 8.075,
  depth: 9.08,
  bags: 8.39,
}
