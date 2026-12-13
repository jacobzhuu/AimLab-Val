// Architecture and movement share hall-local metres. The front row and
// terminal remain anchored when the training hall is rotated in the world.
export const stairs = {
  landing: 10.22,
  start: 11.88,
  end: 14.96,
  wall: 17.94,
  back: -5.98,
  split: -4.14,
  front: -2.3,
  balcony: 5.1,
  height: 4.4,
  steps: 12,
}

export const yard = { mouth: 3.16, wall: 18, half: 10.5, back: 32.5 }

// Outdoor stepping route, from the doorway to the viewing plinth.
// Centre X/Z, footprint and finished surface height.
export const platforms = [
  [-4.2, 20.7, 2.6, 2.2, 0.52],
  [-5.3, 23.7, 2, 2.15, 1.06],
  [-4.35, 26.75, 2.1, 2.1, 1.61],
  [-1.38, 28.4, 2.25, 2.1, 2.18],
  [1.68, 28.4, 2.1, 2.1, 2.75],
  [4.74, 27.55, 2.2, 2.25, 3.32],
  [6.35, 24.34, 3.1, 2.75, 3.88],
]

// All ground-level stacks, including boxes against the rear loading doors.
// Last two fields are the optional upper crate height and grain colour.
export const crates = [
  [-16.31, -5.6, 2.19, 1.81, 0, 0x847066],
  [-13.93, -5.6, 2.19, 1.81, 0, 0x847066],
  [-16.54, -0.97, 1.87, 1.56, 1.25],
  [-16.49, 1.22, 2.04, 1.25],
  [-16.47, 11.9, 1.78, 1.59],
  [-14.54, 11.85, 1.4, 1.13],
  [-9.85, 16.81, 1.45, 1.44, 1.11],
  [-8.22, 16.71, 1.63, 1.52],
  [8.25, 16.91, 1.61, 1.56],
  [14.66, 16.38, 2.2, 1.64, 1.4],
  [16.65, 10.81, 1.8, 1.73],
  [16.53, 12.62, 1.51, 1.28, 1.14],
  [16.47, -5.04, 1.63, 1.31, 0.98],
]
