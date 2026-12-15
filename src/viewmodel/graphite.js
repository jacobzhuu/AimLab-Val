import { Group, MathUtils, Quaternion, Vector3 } from 'three'
import { compactShell, compactLengths, compactDecks } from './compactShells.js'
import { longShell, movingTrim } from './longShells.js'
import { createIndividualMotion, drawToken } from './individualMotion.js'
import { portrait } from './handheld.js'
import { crest } from './crests.js'
import { graphiteFinish } from './graphiteFinish.js'

// The shapes are authored in the glove rig's local coordinates. The long
// silhouettes share the two hand contacts, not a globally scaled mesh.
// Entries are front edge, envelope width, jacket length, tail, tip,
// lower panel, motion weight. A short entry is a one-handed prop.
const shapes = {
  classic: [compactLengths.classic, 0.87],
  shorty: [compactLengths.shorty, 1.52],
  frenzy: [compactLengths.frenzy, 0.64],
  ghost: [compactLengths.ghost, 0.79],
  bandit: [compactLengths.bandit, 1.08],
  sheriff: [compactLengths.sheriff, 1.65],
  stinger: [665, 44, 562, 'fork', 'port', 'stick', 0.72],
  spectre: [811, 40, 537, 'rail', 'cowl', 'stick', 0.65],
  bucky: [1035, 45, 605, 'slope', 'parallel', 'sled', 1.79],
  judge: [886, 58, 699, 'block', 'vent', 'disc', 1.33],
  bulldog: [778, 48, 597, 'block', 'port', 'rear', 0.98],
  guardian: [1143, 39, 790, 'fork', 'port', 'flat', 1.28],
  phantom: [1058, 46, 704, 'block', 'cowl', 'arc', 0.81],
  vandal: [961, 46, 647, 'rail', 'vent', 'arc', 1],
  warden: [1082, 48, 716, 'slope', 'split', 'flat', 1.21],
  marshal: [1197, 38, 727, 'slope', 'port', 'sled', 1.41],
  outlaw: [1073, 50, 649, 'fork', 'split', 'sled', 1.55],
  operator: [1302, 54, 805, 'rail', 'vent', 'flat', 1.87],
  ares: [986, 60, 734, 'fork', 'vent', 'pack', 0.94],
  odin: [1108, 66, 842, 'block', 'parallel', 'case', 1.14],
}

// Keep the handling of a given model independent of its finish or import.
export function motionWeight(id) {
  return Object.hasOwn(shapes, id) ? shapes[id].at(-1) : 1
}

const coal = 0x191d24, dark = 0x252933, matte = 0x333b46
const slate = 0x454d5a, rim = 0x606c7b
const sides = [-1, 1]
const { smoothstep } = MathUtils

function powerCell(id, [, w, , , , kind], { box, disc, panel }) {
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
  if (kind === 'sled') {
    // Shallow flush underside on the three slim models. Keep the hand-off
    // origin wherever the palm animation expects it.
    panel(dark, 0, w * 1.55, [[-95, 22], [-83, 38], [86, 38], [98, 23],
      [53, -5], [-74, -5]], 3)
    for (const s of sides) {
      panel(matte, w * 0.8 * s, 3, [[-82, 17], [-55, 30], [74, 28], [46, 7], [-64, 3]], 1)
      box(coal, w * 0.85 * s, 15, -11, 3, 7, 85, 1)
    }
    return
  }
  if (kind === 'pack') {
    const outline = [[-94, 81], [73, 81], [73, -64], [49, -90], [-28, -90], [-94, -17]]
    panel(dark, 0, 119, outline, 6)
    for (const s of sides) {
      panel(matte, s * 64, 4, [[-87, 53], [62, 53], [62, -53], [41, -73], [-19, -73], [-87, -7]], 2)
      for (let i = 0; i < 4; i++) {
        box(coal, 68 * s, -2, -48 + i * 27, 5, 67, 13, 2, -0.44)
        box(slate, 71 * s, -4, -46 + i * 27, 2, 58, 3, 0, -0.44)
      }
    }
    return
  }
  const stick = kind === 'stick'
  const half = stick ? 28 : kind === 'rear' ? 49 : 54
  const height = stick ? 148 : kind === 'arc' ? 131 : kind === 'rear' ? 103 : 72
  // The side ribs follow the actual silhouette instead of running diagonally
  // across a single rectangular slab. A shallow bend and a deeper sweep
  // read differently during the broadside pause.
  const arc = kind === 'arc' ? (id === 'vandal' ? 72 : 32) : 0
  const skew = stick ? (id === 'spectre' ? 32 : 14) : kind === 'rear' ? -15 : 0
  const edgeAt = (t, offset) => [
    offset - arc * (0.12 * t + 0.88 * t * t) - skew * t,
    53 - t * (height + 53) + (offset / half) * (arc * 0.22) * t,
  ]
  const strip = (a, b, t0, t1) => {
    const points = []
    const n = arc ? 6 : 1
    for (let i = 0; i <= n; i++) points.push(edgeAt(t0 + (t1 - t0) * i / n, a))
    for (let i = n; i >= 0; i--) points.push(edgeAt(t0 + (t1 - t0) * i / n, b))
    return points
  }
  const width = w * 0.68
  panel(matte, 0, 2 * width, [[-half, 93], ...strip(-half, half, 0, 1), [half, 93]], 3.5)
  panel(coal, 0, width * 2.23, strip(-half-4, half+4, 0.92, 1.02), 2.7)
  for (const s of sides) {
    const channels = stick ? 2 : id === 'phantom' ? 4 : 3
    for (let i = 0; i < channels; i++) {
      const z = half * 1.58 * ((i+0.5) / channels - 0.5)
      panel(dark, s * (width+3.7), 2, strip(z-6, z+6, 0.13, 0.86), 1)
      panel(slate, s * (width+5), 1, strip(z+4, z+6, 0.18, 0.82))
    }
  }
}

function badge({ box }) {
  box(coal, 0, 0, 0, 33, 3, 59, 1)
  box(matte, 0, 1.6, 0, 27, 2, 50, 0.7)
  for (const s of sides) box(dark, s * 11, 2.5, 0, 2, 1, 31)
}

const palmCentre = [79, 75, -81]
const badgeAngle = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 56 * Math.PI / 180)

export function createGraphite(buildPart, manager) {
  const cache = new Map()
  const alloy = graphiteFinish(manager)
  function make(id, shape) {
    const model = new Group()
    model.name = 'Graphite / ' + id
    const compact = shape.length === 2
    // On the two individual tracks the crest is static. Bake it into the
    // body to leave one independently moving layer at the same draw cost.
    const individual = id === 'marshal' || id === 'bucky'
    const shell = buildPart(model, alloy, (tools) => {
      if (compact) return compactShell(id, tools)
      longShell(id, shape, tools)
      if (individual) crest(id, shape, tools)
    })
    const top = !compact && buildPart(model, alloy, (tools) =>
      individual ? movingTrim(id, tools) : crest(id, shape, tools))
    const cell = buildPart(model, alloy, (tools) => {
      if (compact) badge(tools)
      else if (individual) drawToken(id, tools)
      else powerCell(id, shape, tools)
    })
    const sequence = individual ? createIndividualMotion(id, top, cell) : null
    if (individual) top.name = 'Gesture trim'
    const rear = shape[5] === 'rear'
    const flush = shape[5] === 'sled'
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
      if (sequence) return
      const t = m.reload || 0
      cell.quaternion.identity()
      if (compact) {
        shell.position.z = recoil * shape[1] * 14
        cell.position.set(0, compactDecks[id], -103 + shell.position.z)
        // The compact hand track has a counter-rotated contact frame.
        const travel = smoothstep(t, .29, .35) * (1 - smoothstep(t, .57, .64))
        if (travel) {
          transport.set(...palmCentre).applyQuaternion(wrist.quaternion).add(wrist.position)
          cell.position.lerp(transport, travel)
          cell.quaternion.slerp(contact.copy(wrist.quaternion).multiply(badgeAngle), travel)
        }
        return
      }
      const travel = smoothstep(t, 0.11, 0.205) * (1 - smoothstep(t, 0.53, 0.63))
      cell.position.set(0, flush ? -85 : -149, rear ? 210 : -194)
      if (travel) {
        // Reach further toward the player for the rear insert,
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
      // Keep the complete optical assembly on its seat during the hand-off.
      top.position.z = 2 * recoil * shape[6]
    }
    const transport = new Vector3(), contact = new Quaternion()
    animate({}, null)
    // A floor copy shares all buffers, but should never inherit the
    // moving pieces of a handoff interrupted by a drop.
    const rest = model.clone()
    return { model, cell, sequence, rest, height, animate, idle: portrait(id), length: shape[0], weight: motionWeight(id) }
  }
  return function get(id, slot) {
    if (!Object.hasOwn(shapes, id)) return null
    const shape = shapes[id]
    if (slot !== (shape.length === 2 ? 2 : 1)) return null
    if (!cache.has(id)) cache.set(id, make(id, shape))
    return cache.get(id)
  }
}
