import * as T from 'three'
import { interpolate } from './curves.js'
import { cutSolsticePrism, polishSolsticePrism, setSolsticePrism } from './solsticePrism.js'

// The curves locate the hollow of the palm. During a handoff the wrist
// rotates around this point, keeping the ornament nested between the fingers.
const palm = new T.Vector3(79, 75, -81)
const redHome = [-62, -164, -152]
const blueHome = [-3, 60, -103]
const rest = {
  1: [-29, -72, -423, 0, 0, 0, 0],
  2: [-8, -129, 19, 0, 0, 0, 0],
}
const from = { 1: 0.4 / 2.5, 2: 0.61 / 1.75 }
const to = { 1: 1.44 / 2.5, 2: 1.01 / 1.75 }
const carry = {
  1: [
    [0, ...rest[1]],
    [0.069, -165, -162, -328, -11, 2, -14, 0.68],
    [0.121, -108, -195, -183, -4, 8, -6, 0.44],
    [from[1], ...redHome, 0, 0, 0, 0.04],
    [0.199, -97, -186, -135, 2, 4, -7, 0.02],
    [0.276, -291, -173, -44, 15, -5, -32, 0.06],
    [0.36, -559, -41, 33, 28, -8, -65, 0.08],
    [0.422, -488, -164, 76, 29, 17, -37, 0.12],
    [0.5, -186, -223, -62, 11, 13, -11, 0.06],
    [to[1], ...redHome, 0, 0, 0, 0.02],
    [0.609, -84, -184, -145, 4, 7, -3, 0.27],
    [0.665, -158, -102, -240, 0, 10, -14, 0.62],
    [0.718, -83, 28, -314, 2, 4, -21, 0.13],
    [0.784, -80, 17, -138, 6, 2, -19, 0.05],
    [0.83, -194, -79, -151, 7, 3, -15, 0.81],
    [0.889, -108, -172, -367, -9, 11, -16, 0.46],
    [0.938, -26, -67, -427, 1, 0, 2, 0],
    [1, ...rest[1]],
  ],
  2: [
    [0, ...rest[2]],
    [0.097, -144, -163, 37, -8, -3, -14, 0.74],
    [0.171, -347, -71, -45, -26, 12, -33, 0.81],
    [0.263, -229, 54, -60, -11, 17, -41, 0.55],
    [from[2], ...blueHome, 0, 0, -56, 0.08],
    [0.387, -20, 121, -57, 4, 6, -59, 0.02],
    [0.451, -32, 229, 88, 26, 12, -82, 0.03],
    [0.506, -13, 151, 26, 5, 4, -57, 0.05],
    [to[2], ...blueHome, 0, 0, -56, 0.02],
    [0.637, -20, 85, -141, 6, 3, -49, 0.54],
    [0.698, -112, -9, -170, 17, 16, -26, 0.68],
    [0.783, -238, -171, -129, -10, 9, -16, 0.73],
    [0.904, -56, -187, -8, -6, 3, -8, 0.46],
    [0.95, -6, -125, 17, 2, 0, 1, 0],
    [1, ...rest[2]],
  ],
}
const rad = Math.PI / 180

// Three offset rings give the garnet a raised crown and a bevel with
// separate normals. The setting stays dark when the catch adds a highlight.
function cutPetal(piece) {
  const rim = [
    [-2, 107],
    [24, 59],
    [48, 10],
    [39, -31],
    [0, -104],
    [-25, -59],
    [-47, -5],
    [-37, 44],
  ]
  const colors = [0x982039, 0xe34743, 0x9c1232, 0xfa5854, 0xdb2542, 0x990f32, 0x680f29, 0xbc203b]
  function facet(a, b, c, color, side) {
    const geo = new T.BufferGeometry()
    const coords = side > 0 ? [...a, ...b, ...c] : [...a, ...c, ...b]
    geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
    geo.computeVertexNormals()
    piece(geo, color)
  }
  for (const side of [-1, 1]) {
    const ring = (x, scale, yShift, zShift) =>
      rim.map(([z, y]) => [side * x, y * scale + yShift, z * scale + zShift])
    const edge = ring(12, 1, 4, 0),
      shoulder = ring(24, 0.86, 3, 0),
      crown = ring(31, 0.53, 10, -3)
    const heart = [side * 34, 19, 4]
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8
      facet(edge[i], edge[j], shoulder[j], i % 2 ? 0x740e29 : 0x42142c, side)
      facet(shoulder[j], shoulder[i], edge[i], i === 0 ? 0xffb282 : 0xb65047, side)
      facet(shoulder[i], shoulder[j], crown[j], colors[i], side)
      facet(crown[j], crown[i], shoulder[i], colors[(i + 3) % 8], side)
      facet(
        crown[i],
        crown[j],
        heart,
        [0xeb4342, 0xfb7156, 0xe62a38, 0xc11b33, 0x99112a, 0x961437, 0xe12336, 0xf83647][i],
        side,
      )
    }
  }
}

function ornament(parent, buildPart, red) {
  const group = new T.Group()
  group.name = red ? 'Garnet petal' : 'Solstice prism'
  parent.add(group)
  const metal = new T.MeshPhongMaterial({ vertexColors: true, shininess: 55, specular: 0xffcc98 })
  const light = red
    ? new T.MeshPhongMaterial({ vertexColors: true, shininess: 68, specular: 0xa55049, emissive: 0x32040a })
    : new T.MeshPhongMaterial({
        vertexColors: true,
        shininess: 76,
        specular: 0xb7cdff,
        emissive: 0x270d61,
      })
  const dark = 0x3f122a
  const outline = 0xf1ab79
  buildPart(group, metal, ({ piece, box }) => {
    if (red) {
      piece(new T.OctahedronGeometry(1).scale(22, 114, 58), dark)
      for (const side of [-1, 1]) {
        for (const k of [-1, 1]) box(outline, side * 10, k * 53, 21, 10, 124, 8, 3, -k * 0.39)
        piece(new T.OctahedronGeometry(1).scale(8, 84, 29), 0xae153e, side * 19, 6, 0)
      }
    } else {
      setSolsticePrism(piece, box)
    }
  })
  const stone = buildPart(group, light, ({ piece }) => {
    if (red) {
      cutPetal(piece)
    } else {
      cutSolsticePrism(piece)
    }
  })
  if (!red) polishSolsticePrism(stone)
  const home = new T.Vector3(...(red ? redHome : blueHome))
  const neutral = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), red ? 0 : 56 * rad)
  return { group, home, neutral, light }
}

export function createJewelPose(grove, compact, buildPart) {
  const red = ornament(grove, buildPart, true)
  red.group.visible = false
  const blue = ornament(compact, buildPart, false)
  const pose = new Float64Array(7)
  const offset = new T.Vector3()
  const pair = [red, blue]
  function reset() {
    red.group.visible = false
    for (const jewel of pair) {
      jewel.group.position.copy(jewel.home)
      jewel.group.quaternion.identity()
      jewel.light.color.setScalar(1)
    }
  }
  function poseJewel(hand, m) {
    reset()
    const { slot = 1, reload = 0, inspect = 0 } = m
    if (slot !== 1 && slot !== 2) return 0
    const jewel = slot === 1 ? red : blue
    const { group, neutral, light } = jewel
    light.color.setScalar(1 + 0.46 * Math.sin(inspect * Math.PI) ** 2)
    if (!reload) {
      // The facets flex slightly at the glove catch and settle before idle.
      if (Number.isFinite(m.equipAge)) {
        const dt = m.equipAge - (slot === 1 ? 0.536 : 0.305)
        const flash = Math.exp(-((dt / 0.052) ** 2))
        group.rotation.x = (slot === 1 ? 0.16 : -0.18) * flash
        group.position.x -= (slot === 1 ? 11 : 4) * flash
        light.color.setRGB(1 + flash, 1 + 3 * flash, 1 + 2 * flash)
      }
      return 0
    }
    if (slot === 1) {
      // At rest the continuous red plume is part of the sculpture. Reveal
      // the loose petal only as it separates, then blend it back on contact.
      const amount =
        T.MathUtils.smoothstep(reload, from[1], 0.204) * (1 - T.MathUtils.smoothstep(reload, 0.536, to[1]))
      group.visible = amount > 0
      group.scale.setScalar(amount)
    }
    interpolate(carry[slot], reload, 7, pose)
    hand.rotation.set(pose[3] * rad, pose[4] * rad, pose[5] * rad)
    offset.copy(palm).applyQuaternion(hand.quaternion)
    hand.position.set(pose[0], pose[1], pose[2]).sub(offset)
    if (reload >= from[slot] && reload <= to[slot]) {
      group.position.copy(hand.position).add(offset)
      group.quaternion.copy(hand.quaternion).multiply(neutral)
    }
    light.color.setScalar(1 + 0.9 * Math.exp(-(((reload - to[slot]) / 0.045) ** 2)))
    return pose[6]
  }
  poseJewel.reset = reset
  return poseJewel
}
