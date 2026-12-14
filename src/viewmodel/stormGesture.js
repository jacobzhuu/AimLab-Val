import { interpolate } from './curves.js'
import { castTimes } from '../gameplay/controller.js'
import { MathUtils } from 'three'

// Wrist positions in the view rig, followed by pitch, inward turn,
// pronation, finger curl, splay, flick, light intensity and elbow height.
// Positions except Y and Z are mirrored in the glove's local frame.
// The waiting palm reaches farther while the leading hand stays close.
const near = [363, -248, -572, 0.32, 0.81, -0.49, 0.023, 0.25, 0.07, 0.52, -442]
const far = [299, -252, -737, 0.20, 0.69, -0.44, 0.028, 0.34, 0.09, 0.54, -365]
const duration = castTimes.single
const rest = 0.38

// A single gesture sweeps across the body, then hangs for a moment.
// Its return is independent of the time at which the next input is accepted.
// prettier-ignore
const sweep = [
  [0, ...near],
  [.022, 417,-111,-756, .21, .49, .42, .28, .8, .54, .8,-393],
  [.046, 203,-61,-852,.11, .98,.08,.035,.9,.22,1,-409],
  [.073, -56,-110,-832,.06,1.31,-.48,.01,.78,.09,1,-379],
  [.102,-207,-149,-760,.016,1.44,-.59,.04,.45,.07,.94,-317],
  [.141,-243,-183,-715,-.09,1.57,-.53,.13,.21,.07,.77,-259],
  [duration,-227,-193,-702,-.08,1.61,-.49,.18,.14,.13,.69,-247],
  [duration+.088,-186,-203,-697,-.08,1.58,-.46,.3,.09,.4,.58,-235],
  [duration+.168,-86,-217,-655,-.09,1.42,-.63,.29,.29,.29,.42,-266],
  [duration+.286,277,-281,-602,.23,.94,-.63,.14,.41,.21,.33,-417],
  [duration+.348,379,-257,-566,.34,.76,-.45,.04,.26,.08,.32,-471],
  [duration+rest, ...near],
]
// Pull the opposite hand below the passing wrist. Delaying this return
// keeps the sleeves clear of one another even on alternating releases.
// prettier-ignore
const offHand = [
  [0, ...far],
  [.032, 395,-396,-580,.21,.45,-.46,.4,.2,.14,.44,-448],
  [.065, 464,-557,-503,-.08,.44,-.31,.58,.11,.04,.53,-483],
  [duration+.159,438,-508,-536,-.05,.39,-.29,.61,.12,.06,.33,-505],
  [duration+.272,366,-375,-612,.15,.51,-.4,.31,.3,.12,.39,-472],
  [duration+.335,312,-258,-720,.32,.66,-.55,.08,.43,.08,.36,-412],
  [duration+rest, ...far],
]

// Fast two-palm sweep. The leading forearm is nearer the camera while
// the other passes above it. Both wrists stay crossed until the handoff.
// prettier-ignore
const crossing = [
  [0, ...near],
  [.046, 553,-128,-662,.17,-.10,1.46,.11,.86,.07,1,-360],
  [.095, 342,-153,-755,.21,.98,2.33,.12,.99,.09,1,-346],
  [.16, -20,-177,-717,.22,1.35,2.61,.01,.86,.12,.97,-308],
  [.247,-264,-182,-635,.15,1.5,1.25,.04,.99,.16,.88,-276],
  [.36,-298,-213,-604,.006,1.57,.53,.05,.86,.23,.75,-302],
  [.51,-236,-265,-569,-.12,1.61,.07,.17,.47,.39,.57,-355],
  [.703,-178,-227,-603,.015,1.65,.36,.55,.39,.68,.43,-361],
  [.837,-158,-215,-624,.05,1.67,.47,.65,.33,.63,.4,-350],
  [1,-115,-576,-510,-.12,1.57,.3,.55,.32,.48,.12,-558],
]
const { lerp, smoothstep } = MathUtils
const channels = near.length

function sample(out, time, active, side) {
  const home = side > 0 ? near : far
  interpolate(active ? sweep : offHand, time, channels, out)
  // The left and right palms have different depth at rest, but either
  // hand must be able to lead the same motion without a pose jump.
  if (active !== side > 0) {
    const gain = 1 - smoothstep(time, 0, 0.042) + smoothstep(time, duration + 0.256, duration + rest)
    const base = active ? near : far
    for (let j = 0; j < channels; j++) out[j] += (home[j] - base[j]) * gain
  }
}

export function createStormGesture() {
  const pose = new Float64Array(channels)
  const previous = new Float64Array(channels)
  return function stormGesture(m, side, sending) {
    const amount = sending ? m.volleyProgress : 1
    const home = side > 0 ? near : far
    const recovery = m.stormRecover ?? rest
    const active = side === m.volleySide
    const time = sending ? amount * (m.volleyAll ? castTimes.burst : duration) : duration + recovery
    if (sending && m.volleyAll) {
      interpolate(crossing, amount, channels, pose)
      if (side < 0) {
        const start = 1 - smoothstep(amount, 0, 0.06)
        for (let j = 0; j < channels; j++) pose[j] += (far[j] - near[j]) * start
        const depth = smoothstep(amount, 0.03, 0.124)
        pose[0] += 30 * depth
        pose[1] -= (56 + 16 * Math.sin(amount * 10)) * depth
        pose[2] -= 260 * depth
        pose[5] += 0.32 * depth
        pose[10] -= 146 * depth
      }
    } else if (!sending && (recovery >= rest || m.volleyAll || !m.volleySide)) pose.set(home)
    else sample(pose, time, active, side)
    if (sending && (m.stormChain || m.stormCarry < rest) && time < 0.08) {
      sample(previous, duration + (m.stormCarry ?? 0), !active, side)
      const mix = smoothstep(time, 0, m.volleyAll ? 0.038 : active ? 0.039 : 0.071)
      for (let j = 0; j < channels; j++) pose[j] = lerp(previous[j], pose[j], mix)
    }
    return pose
  }
}

// First draw. The right palm turns up under one spinning vane. The left
// passes in front to guide the fan out, followed by a deeper right sweep.
// The final crossing reverses the depth order before the palms settle.
// prettier-ignore
const drawRight = [
  [0,    107,-633,-619, .22, .43, .53,.54,.06,.08,  0,-592],
  [.098, 109,-487,-609, .24, .44,1.43,.38,.39,.11,.24,-503],
  [.16,  137,-294,-624, .31, .41,2.19,.27,.61,.19,.49,-449],
  [.237, 224,-204,-642, .35, .39,2.49,.25,.84,.13,.69,-371],
  [.317, 302,-204,-664, .32, .38,2.74,.18,.79,.16,.83,-338],
  [.407, 353,-218,-649, .29, .42,2.71,.19,.68,.25,.91,-339],
  [.46,  337,-253,-635, .22, .51,2.56,.18,.55,.16,.88,-358],
  [.541, 273,-401,-644, .28, .57,1.44,.32,.31,.11,.57,-472],
  [.603, 422,-312,-612, .32, .89, .35,.22,.46,.08,.45,-432],
  [.692, 157,-193,-728, .19,1.08,-.15,.13,.49,.13,.61,-349],
  [.765, -64,-186,-798, .05,1.22,-.41,.14,.53,.21,.79,-319],
  [.825,-168,-182,-786, .03,1.45,-.61,.32,.56,.15,.91,-298],
  [.887,-116,-201,-731, .02,1.55,-.42,.42,.29,.11,.88,-321],
  [.953, 178,-244,-620, .18,1.18,-.52,.16,.28,.18,.79,-424],
  [1, ...near],
]
// prettier-ignore
const drawLeft = [
  [0,    355,-683,-516,-.08, .47,-.61,.29,.22,.13,  0,-559],
  [.343, 227,-618,-508, .09, .94,-.35,.31,.29,.17,  0,-593],
  [.423, -33,-461,-493, .17,1.21,-.63,.28,.39,.11,.48,-462],
  [.468,-165,-289,-476, .27,1.37,-.76,.19,.33,.18,.82,-318],
  [.521, -79,-135,-626, .09,1.11,-.48,.09,.28,.26,  1,-256],
  [.58,  237,-103,-783, .13, .72,-.29,.06,.26,.16,  1,-279],
  [.642, 495,-173,-668, .21, .34,-.44,.17,.56,.13,.78,-334],
  [.693, 591,-254,-621, .27, .51,-.25,.24,.62,.14,.53,-351],
  [.749, 427,-253,-522, .21,1.02, .04,.27,.65,.16,.58,-335],
  [.81,  179,-216,-489, .13,1.19, .17,.43,.73,.15,.68,-309],
  [.875,-123,-176,-517, .06,1.26,-.07,.49,.68,.16,.73,-276],
  [.908, -95,-191,-552, .02,1.27,-.18,.42,.52,.12,.71,-281],
  [.969, 215,-272,-672, .15, .96,-.32,.15,.42,.11,.63,-391],
  [1, ...far],
]
// Recalling a stowed, partly spent fan is a shorter reach. The first
// draw's long spinning flourish is omitted, not accelerated.
// prettier-ignore
const recall = [
  [0,   299,-646,-585,.24,.74,-.48,.51,.17,.03,  0,-545],
  [.13, 277,-465,-586,.19,.77,-.43,.44,.28,.06,.15,-451],
  [.31, 137,-238,-612,.21,.89,-.24,.32,.29,.14,.76,-362],
  [.49, 175,-176,-702,.26,.62,-.11,.08,.51,.19,  1,-321],
  [.72, 401,-206,-653,.31,.46,-.42,.06,.54,.13,.83,-383],
  [1, ...near],
]

export function createSummonGesture() {
  const pose = new Float64Array(channels)
  return (p, side, resume) => {
    if (!resume) return interpolate(side === 1 ? drawRight : drawLeft, p, channels, pose)
    interpolate(recall, p, channels, pose)
    if (side < 0) {
      const settle = smoothstep(p, 0.68, 1)
      for (let i = 0; i < channels; i++) pose[i] += (far[i] - near[i]) * settle
      pose[1] -= 63 * (1 - settle)
      pose[2] -= 136 * (1 - settle)
    }
    return pose
  }
}
