import { Group, MeshPhongMaterial, MathUtils, Quaternion, Vector3 } from 'three'
import { compactShell, compactLengths } from './compactShells.js'

// The shapes are authored in the glove rig's local coordinates. The long
// silhouettes share the two hand contacts, not a globally scaled mesh.
// Entries are front edge, envelope width, jacket length, crest, tail, tip,
// lower panel, motion weight. A short entry is a one-handed prop.
const shapes = {
  classic: [compactLengths.classic, 0.87],
  shorty: [compactLengths.shorty, 1.52],
  frenzy: [compactLengths.frenzy, 0.64],
  ghost: [compactLengths.ghost, 0.79],
  bandit: [compactLengths.bandit, 1.08],
  sheriff: [compactLengths.sheriff, 1.65],
  stinger: [665, 44, 562, 'fin', 'fork', 'port', 'stick', 0.72],
  spectre: [811, 40, 537, 'arch', 'rail', 'cowl', 'stick', 0.65],
  bucky: [1035, 45, 605, 'bead', 'slope', 'parallel', 'sled', 1.79],
  judge: [886, 58, 699, 'fin', 'block', 'vent', 'disc', 1.33],
  bulldog: [778, 48, 597, 'bridge', 'block', 'port', 'rear', 0.98],
  guardian: [1143, 39, 790, 'loop', 'fork', 'port', 'flat', 1.28],
  phantom: [1058, 46, 704, 'arch', 'block', 'cowl', 'arc', 0.81],
  vandal: [961, 46, 647, 'fin', 'rail', 'vent', 'arc', 1],
  warden: [1082, 48, 716, 'loop', 'slope', 'split', 'flat', 1.21],
  marshal: [1197, 38, 727, 'lens', 'slope', 'port', 'sled', 1.41],
  outlaw: [1073, 50, 649, 'lens', 'fork', 'split', 'rear', 1.55],
  operator: [1302, 54, 805, 'prism', 'rail', 'vent', 'flat', 1.87],
  ares: [986, 60, 734, 'bridge', 'fork', 'vent', 'disc', 0.94],
  odin: [1108, 66, 842, 'arch', 'block', 'parallel', 'case', 1.14],
}

// Keep the handling of a given model independent of its finish or import.
export function motionWeight(id) {
  return Object.hasOwn(shapes, id) ? shapes[id].at(-1) : 1
}

const coal = 0x191d24, dark = 0x252933, rubber = 0x12151c, matte = 0x333b46
const slate = 0x454d5a, rim = 0x606c7b, steel = 0x85909c, amber = 0xf2aa57
const sides = [-1, 1]
const { smoothstep } = MathUtils

function chassis([length, w, front, crest, tail, tip, base], { panel, box, disc }) {
  const slender = base === 'stick'
  const smooth = tip === 'cowl' || tail === 'slope'
  const herringbone = tip === 'split'
  const tint = smooth ? 0x92d3d2 : herringbone ? 0xcbb58a : amber
  // Taper both ends of the spine so the layered side plates catch the
  // scene lights independently of the wider, darker continuous core.
  const tall = w >= 54
  const h = tall ? 57 : 46
  panel(dark, 0, w * 2 - 12, [
    [-front, 15], [-front + 32, 36], [-334, 36], [-297, h], [52, h],
    [124, h - 33], [114, -54], [68, -75], [-299, -75], [-345, -64], [-front, -54],
  ], 5)
  panel(coal, 0, 58, [[-54, -37], [46, -39], [91, -224], [66, -239], [-6, -229]], 6)
  box(rubber, 0, -229, 42, 80, 19, 98, 4, 0.08)
  box(matte, 0, -65, -430, 75, 42, 185, 10)
  box(coal, 0, 37, -414, 51, 8, 247, 2)
  const spacing = slender ? 38 : smooth ? 71 : tall ? 26 : 35
  const loops = Math.floor((front - 355) / spacing)
  if (smooth) {
    box(matte, 0, 36, -front / 2 - 156, w + 20, 20, front - 336, 9)
    box(dark, 0, 46, -front / 2 - 156, w - 15, 6, front - 361, 3)
  } else {
    for (let i = 0; i < loops; i++)
      box(slate, 0, 39, -339 - i * spacing, w + 6, tall ? 17 : 9, spacing * 0.66, 2)
  }
  for (const s of sides) {
    const side = (color, offset, coords) => panel(color, s * (w + offset), 3, coords, 1)
    side(smooth ? matte : slate, 0, [
      [-front + 14, 12], [-front + 44, 31], [-333, 31], [-300, 17],
      [-334, -21], [-front + 49, -21], [-front + 14, -9],
    ])
    side(coal, 0, [[-front + 40, -30], [-310, -30], [-338, -61], [-front + 22, -49]])
    for (let i = 0; i < loops; i++) {
      const z = -363 - i * spacing
      if (smooth) {
        box(rubber, s * (w + 3), 8, z, 4, 11, 53, 2)
        box(rim, s * (w + 4), 2, z, 4, 2, 47)
      } else if (slender || herringbone) {
        const angle = herringbone && i % 2 ? 0.52 : -0.52
        box(coal, s * (w + 3), 4, z, 9, 39, 19, 2, angle)
        box(rim, s * (w + 8), 4, z, 3, 31, 4, 1, angle)
      } else {
        box(rubber, s * (w + 2), 7, z, 5, 22, 12, 2, -0.31)
        box(rim, s * (w + 3), -6, z + 3, 5, 2, 11)
      }
    }
    side(matte, 0, [
      [-302, -7], [-273, h - 8], [46, h - 8], [101, 5], [88, -42],
      [55, -57], [-222, -57], [-241, -36], [-303, -36],
    ])
    if (base === 'case' || base === 'disc') {
      side(dark, 5, [[-277, 22], [-247, 44], [41, 44], [87, -3], [55, -38], [-243, -38]])
      for (let i = 0; i < 7; i++) {
        const z = -228 + i * 28
        box(slate, s * (w + 10), 8, z, 11, 65, 18, 3, -0.14)
        box(coal, s * (w + 16), 7, z, 4, 39, 8, 2, -0.14)
      }
      disc(rubber, s * (w + 10), 5, 6, 33, 7, 12, true)
      disc(rim, s * (w + 15), 5, 6, 21, 5, 10, true)
      disc(dark, s * (w + 20), 5, 6, 14, 6, 14, true)
      box(tint, s * (w + 24), 6, 6, 3, 19, 5, 1, -0.6)
    } else if (slender || base === 'rear') {
      side(dark, 4, [[-274, 17], [-265, 33], [-108, 33], [-37, -43], [-209, -43]])
      side(slate, 8, [[-249, 19], [-123, 19], [-80, -25], [-203, -25]])
      side(coal, 11, [[-203, 10], [-129, 10], [-104, -15], [-178, -15]])
      box(tint, s * (w + 15), -2, -155, 4, 4, 57)
      for (let i = 0; i < 5; i++) box(dark, s * (w + 5), 0, -47 + i * 22, 6, 52, 11, 1, -0.57)
    } else if (crest === 'lens' || crest === 'prism' || crest === 'loop') {
      disc(coal, s * (w + 3), -4, -152, 22, 263, 16)
      disc(rim, s * (w + 4), -4, -93, 23, 104, 14)
      disc(dark, s * (w + 6), -4, -46, 22, 27, 16)
      disc(coal, s * (w + 17), -4, -48, 13, 40, 14, true)
      disc(slate, s * (w + 33), -4, -48, 17, 17, 14, true)
      disc(dark, s * (w + 44), -4, -48, 10, 6, 12, true)
      box(tint, s * (w + 48), -4, -48, 2, 11, 3, 0, 0.81)
      box(coal, s * (w + 3), -8, 38, 7, 37, 46, 3, 0.26)
    } else {
      side(dark, 4, [[-270, 9], [-246, 28], [-34, 28], [3, -3], [-19, -20], [-228, -20]])
      side(rubber, 7, [[-246, 6], [-231, 17], [-81, 17], [-61, 4], [-68, -6], [-224, -6]])
      box(slate, s * (w + 10), 5, -170, 3, 14, 102, 1)
      box(steel, s * (w + 12), 9, -169, 2, 2, 69)
      for (let i = 0; i < 3; i++) box(tint, s * (w + 5), 10, 22 + i * 15, 3, 16, 6, 0, 0.48)
    }
    for (const z of [-276, -179, -63, 64]) {
      const y = z === -276 ? -20 : -38
      disc(rubber, s * (w + 3), y, z, 7, 5, 12, true)
      disc(rim, s * (w + 6), y, z, 4, 2, 6, true)
    }
    box(rim, s * (w - 8), h - 1, -115, 8, 6, 298, 2)
    // Keep the camera-facing bevel and its inset visible in first person.
    const angle = Math.atan2(33, 72)
    box(coal, s * (w - 13), h - 11, 84, 10, 7, 59, 1, angle)
    box(slate, s * (w - 13), h - 9, 79, 5, 9, 29, 2, angle)
    box(tint, s * (w - 13), h - 16, 94, 5, 9, 8, 1, angle)
  }
  if (tail === 'rail' || tail === 'fork') {
    const paired = tail === 'fork'
    for (const y of paired ? [0, -60] : [-15]) {
      disc(matte, 0, y, 208, paired ? 17 : 34, 244, 14)
      disc(coal, 0, y, 141, paired ? 22 : 35, 24, 14)
      disc(rim, 0, y, 159, paired ? 20 : 36, 6, 14)
      for (let k = 0; k < 4; k++) disc(dark, 0, y, 182 + k * 16, paired ? 18 : 35, 8, 14)
    }
    panel(dark, 0, 70, [[218, 6], [344, 14], [433, -18], [446, -156], [401, -149], [330, -63], [282, -61]], 5)
    box(coal, 0, -76, 446, 82, 169, 25, 6, -0.09)
  } else {
    const dip = tail === 'slope'
    panel(coal, 0, 76, [
      [64, 21], [160, 24], [236, dip ? -16 : 27], [361, dip ? -52 : 12],
      [452, -50], [468, -191], [399, -187], [265, -81], [94, -71],
    ], 6)
    for (const s of sides) {
      panel(matte, 44 * s, 4, [[102, -10], [219, -32], [395, -83], [422, -136], [288, -81], [200, -57], [116, -54]], 2)
      for (let i = 0; i < 4; i++) box(rubber, 48 * s, -35 - i * 2, 141 + i * 13, 4, 18, 5, 0, 0.47)
    }
    const tilt = dip ? 0.4 : 0.03
    const pad = dip ? -6 : 22
    box(slate, 0, pad, 205, 96, 34, 188, 12, tilt)
    box(matte, 0, pad + 15, 205, 61, 12, 166, 5, tilt)
    for (let i = 0; i < 6; i++) {
      const z = 26 * i - 65
      box(coal, 0, pad + 21 - z * Math.tan(tilt), 205 + z, 52, 3, 11, 1, tilt)
    }
    box(rubber, 0, -122, 465, 96, 176, 29, 7, -0.13)
  }
  const split = tip === 'split'
  const radius = tip === 'cowl' ? 30 : tip === 'vent' ? 27 : split ? 21 : 19
  const span = length - front
  for (const s of split ? sides : [0]) {
    const x = 24 * s
    disc(coal, x, 0, -front, radius + 4, 47, 16)
    disc(matte, x, 0, -front - span / 2, split ? 18 : 17, span, 18)
    const cap = span * (tip === 'cowl' ? 0.9 : split ? 0.61 : 0.37)
    disc(dark, x, 0, -length + cap / 2, radius, cap, 24)
    disc(slate, x, 0, -length + cap - 8, radius + 1, 12, 20)
    disc(slate, x, 0, -length + 4, radius + 1.5, 8, 20)
    disc(rubber, x, 0, -length, radius * 0.78, 2, 20)
    if (tip === 'vent') {
      for (let i = 0; i < 3; i++)
        disc(coal, x, 0, -length + (0.19 + 0.21 * i) * cap, radius + 4, 12, 16)
    }
  }
  if (tip === 'parallel') {
    disc(matte, 0, -44, 16 - length + span / 2, 19, span - 10, 16)
    box(coal, 0, -22, -length + 56, 50, 103, 30, 9)
  }
  if (tip !== 'cowl' && !split) {
    box(coal, 0, 18, -front - 11, 33, 67, 38, 6)
    box(rim, 0, 53, -front - 11, 10, 12, 18, 2)
  }
}

function crest([, w, , kind], { box, disc, panel }) {
  const floor = w >= 54 ? 57 : 46
  const optical = kind === 'lens' || kind === 'prism' || kind === 'loop'
  box(coal, 0, floor, -114, 63, 19, 314, 5)
  if (optical) {
    const large = kind === 'prism', small = kind === 'loop'
    const r = large ? 57 : small ? 34 : 45
    const len = large ? 408 : small ? 181 : 319
    const y = floor + 9 + r
    for (const z of [-190, -82]) {
      box(matte, 0, floor + 15, z, 66, 25, 51, 5)
      disc(slate, 0, y, z, r - 3, 28, 20)
      disc(rim, 0, y, z + 13, r - 5, 3, 20)
    }
    disc(matte, 0, y, -130, r * 0.78, len, 24)
    const back = -130 + len / 2
    for (const s of sides) {
      const z = -130 + s * (len / 2 - 16)
      disc(coal, 0, y, z, r, 55, 32)
      disc(slate, 0, y, z + 17, r + 2, 9, 32)
      disc(rim, 0, y, z + 11, r, 2, 32)
    }
    disc(rubber, 0, y, back + 12, r * 0.93, 4, 32)
    disc(0x253446, 0, y, back + 15, r * 0.78, 3, 32)
    disc(0x112233, 0, y + 3, back + 17, r * 0.71, 2, 32)
    disc(0x4e8c9d, -r * 0.35, y + r * 0.39, back + 19, r * 0.16, 1, 12)
    if (!small) {
      disc(coal, 0, y, -136, 21, 2 * r + 16, 18, true)
      box(matte, 0, y + r, -136, 51, 26, 51, 8)
      box(steel, 0, y + r + 2, -109, 3, 17, 3)
    }
    return
  }
  if (kind === 'bridge') {
    for (const s of sides)
      panel(matte, s * 24, 9, [
        [-289, floor], [-248, floor + 52], [1, floor + 52], [36, floor],
        [6, floor], [-16, floor + 33], [-218, floor + 33], [-253, floor],
      ], 3)
    box(dark, 0, floor + 47, -122, 54, 20, 242, 3)
  }
  const z = kind === 'arch' ? -104 : kind === 'bridge' ? -24 : 2
  const y = floor + (kind === 'bridge' ? 55 : 13)
  const height = kind === 'bead' ? 12 : kind === 'arch' ? 55 : 29
  box(slate, 0, y, z, 71, 17, 74, 5)
  for (const s of sides) {
    box(dark, s * 24, y + height / 2, z, 14, height + 6, 40, 3, 0, 0, -s * 0.08)
    box(amber, s * 25, y + height - 4, z + 21, 6, 5, 3)
  }
  if (kind === 'arch') box(coal, 0, y + height, z, 69, 12, 40, 5)
  if (kind === 'bead') box(amber, 0, y + 10, z, 7, 8, 60, 2)
}

function powerCell([, w, , , , , kind], { box, disc, panel }) {
  if (kind === 'disc') {
    for (const [r, d, color] of [[95, 122, matte], [85, 132, coal], [74, 141, slate], [62, 146, dark], [34, 154, coal], [22, 157, rim]])
      disc(color, 0, -4, 0, r, d, 28, true)
    for (const s of sides) for (let i = 0; i < 9; i++) {
      const a = i * Math.PI * 2 / 9
      box(matte, s * 74, -4 + 48 * Math.cos(a), 48 * Math.sin(a), 4, 21, 7, 0, a)
    }
    return
  }
  if (kind === 'case') {
    box(dark, 0, -9, 0, 165, 188, 153, 12)
    box(slate, 0, 60, 0, 173, 28, 164, 6)
    for (const s of sides) {
      box(coal, s * 84, -15, 0, 6, 107, 123, 2)
      for (let j = -1; j <= 1; j++) box(matte, s * 88, -21, 38 * j, 8, 95, 14, 3)
    }
    return
  }
  const stick = kind === 'stick'
  const half = stick ? 28 : kind === 'sled' ? 77 : 54
  const height = stick ? 148 : kind === 'arc' ? 127 : kind === 'sled' ? 18 : 72
  const tilt = stick ? -19 : kind === 'arc' ? -67 : 0
  panel(matte, 0, w * 1.36, [
    [-half, 101], [half, 101], [half, 19], [half + tilt, -height + 13],
    [half + tilt - 5, -height], [-half + tilt, -height + 14], [-half, 8],
  ], 4)
  box(coal, 0, -height + 5, tilt, w * 1.66, 18, 2 * half + 8, 4, 0.072)
  for (const s of sides) for (let i = -1; i <= 1; i++) {
    box(dark, s * (w * 0.68 + 4), 4 - height / 2, tilt / 2 + i * half * 0.47,
      5, Math.hypot(height, tilt) * 0.78, half / 4, 2, -Math.atan2(tilt, height))
  }
}

function badge({ box, panel }) {
  box(coal, 0, 0, 0, 54, 15, 77, 4)
  box(slate, 0, 8, 0, 47, 8, 63, 3)
  box(dark, 0, 12, 0, 33, 3, 51, 1)
  for (const s of sides) {
    panel(matte, s * 24, 5, [[-35, 8], [-19, 15], [31, 11], [25, 0], [-30, 0]], 1)
    box(rim, s * 12, 14, -1, 3, 2, 24, 1)
  }
}

const palmCentre = [79, 75, -81]
const badgeAngle = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 56 * Math.PI / 180)

export function createGraphite(buildPart, paint) {
  const cache = new Map()
  const alloy = new MeshPhongMaterial({
    vertexColors: true, map: paint.map, specular: 0x404857, shininess: 35,
  })
  alloy.color.setScalar(1.32)
  function make(id, shape) {
    const model = new Group()
    model.name = 'Graphite / ' + id
    const compact = shape.length === 2
    const shell = buildPart(model, alloy, (tools) => compact ? compactShell(id, tools) : chassis(shape, tools))
    const top = !compact && buildPart(model, alloy, (tools) => crest(shape, tools))
    const cell = buildPart(model, alloy, (tools) => compact ? badge(tools) : powerCell(shape, tools))
    const rear = shape[6] === 'rear'
    cell.name = compact ? 'Badge' : 'Power cell'
    // At full zoom align the highest projected point with the lower HUD
    // bracket. Cache the support function for the current hand camera.
    let lastSlope, lastHeight
    function height(slope) {
      if (slope === lastSlope) return lastHeight
      lastSlope = slope
      let max = -Infinity
      // The open 2x sight replaces its physical crest in the zoomed pose.
      for (const mesh of id === 'warden' ? [shell] : [shell, top]) {
        if (!mesh) continue
        const p = mesh.geometry.attributes.position
        for (let i = 0; i < p.count; i++) max = Math.max(max, p.getY(i) - p.getZ(i) * slope)
      }
      lastHeight = max / 1000
      return lastHeight
    }
    function animate(m, wrist, recoil = m.recoil ?? 0) {
      const t = m.reload || 0
      cell.quaternion.identity()
      if (compact) {
        shell.position.z = recoil * shape[1] * 14
        cell.position.set(0, 57, -103 + shell.position.z)
        // The compact hand track has a counter-rotated contact frame.
        if (t >= 0.61 / 1.75 && t <= 1.01 / 1.75) {
          cell.position.set(...palmCentre).applyQuaternion(wrist.quaternion).add(wrist.position)
          cell.quaternion.copy(wrist.quaternion).multiply(badgeAngle)
        }
        return
      }
      const travel = smoothstep(t, 0.11, 0.205) * (1 - smoothstep(t, 0.53, 0.63))
      cell.position.set(0, -149, rear ? 198 : -194)
      if (travel) {
        // Reach further toward the player for the two rear cell designs,
        // then return to the shared path as the palm clears the body.
        if (rear) {
          const lift = smoothstep(t, 0.11, 0.16) * (1 - smoothstep(t, 0.18, 0.29))
          const seat = smoothstep(t, 0.47, 0.575) * (1 - smoothstep(t, 0.58, 0.63))
          wrist.position.z += 361 * (lift + seat)
        }
        transport.set(...palmCentre).applyQuaternion(wrist.quaternion).add(wrist.position)
        cell.position.lerp(transport, travel)
        cell.quaternion.slerp(wrist.quaternion, travel)
      }
      if (id === 'warden') top.visible = !(m.ads >= 0.7)
      top.position.z = 13 * recoil * shape[7] +
        48 * smoothstep(t, 0.703, 0.78) * (1 - smoothstep(t, 0.78, 0.825))
    }
    const transport = new Vector3()
    animate({}, null)
    // A floor copy shares all buffers, but should never inherit the
    // moving pieces of a handoff interrupted by a drop.
    const rest = model.clone()
    return { model, rest, height, animate, length: shape[0], weight: motionWeight(id) }
  }
  return function get(id, slot) {
    if (!Object.hasOwn(shapes, id)) return null
    const shape = shapes[id]
    if (slot !== (shape.length === 2 ? 2 : 1)) return null
    if (!cache.has(id)) cache.set(id, make(id, shape))
    return cache.get(id)
  }
}
