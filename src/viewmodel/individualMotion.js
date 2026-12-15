import { MathUtils, Quaternion, Vector3 } from 'three'
import { byId } from '../gameplay/arsenal.js'
import { stowDuration } from './equipMotion.js'

const { smoothstep, lerp, clamp } = MathUtils
const bell = (t, a, b, c, d) => smoothstep(t, a, b) * (1 - smoothstep(t, c, d))

// Screen beats in the user's two complete reload takes, relative to the
// original cuts. Use one continuous pose, even at a repeated beat boundary.
const accents = {
  bucky: [.51, .97, 1.44, 1.91, 2.38],
  marshal: [.52, 1.04, 1.57, 2.12, 2.61],
}

export function individualSteps(id, duration) {
  const w = byId[id]
  if (!accents[id]) return 0
  return duration ? clamp(Math.round(duration * w.capacity / w.refill), 1, w.capacity) : w.capacity
}

export function individualBeatTime(id, index, count, recorded = false) {
  if (recorded) return accents[id][index]
  const w = byId[id]
  return (w.refill / w.capacity) * (index + (index === count - 1 ? .64 : .79))
}

// The free preview follows the uncut audio, including the final flourish.
// In training the existing counter owns the duration and the number of beats.
export function individualBeat(id, progress, duration, out) {
  const w = byId[id], recorded = duration > w.refill + .001
  const count = individualSteps(id, duration)
  const t = progress * (duration || w.refill)
  const length = recorded ? duration : duration || w.refill
  const end = recorded ? (id === 'bucky' ? 2.51 : 2.83) : length - .13
  const weight = bell(t, 0, recorded ? .28 : .15, end, length)
  let press = 0, token = 0, beat = 0
  for (let i = 0; i < count; i++) {
    const centre = individualBeatTime(id, i, count, recorded)
    const age = t - centre
    const speed = !recorded && i === count - 1 ? .78 : 1
    const p = bell(age / speed, -.249, -.036, .004, .183)
    const show = bell(age / speed, -.235, -.155, -.06, .012)
    if (p > press) { press = p; beat = i + 1 }
    token = Math.max(token, show)
  }
  out.press = press
  out.index = beat
  out.show = token
  out.weight = weight
  out.finish = recorded ? bell(t, end, length - .66, length - .45, length - .1) : 0
  return out
}

export function drawToken(id, { disc }) {
  const red = id === 'bucky', r = red ? 16 : 10
  disc(red ? 0xad3236 : 0xd18c35, 0, 0, 0, r, 71, 20)
  disc(0x754129, 0, 0, 28, r + .7, 5, 20)
  disc(0xe6aa59, 0, 0, 35, r + 1.1, 11, 20)
  disc(0x915128, 0, 0, 41, r + 1.6, 2, 20)
  disc(0xf5c971, 0, 0, 42, r * .69, 2, 16)
  disc(0x6c4a34, 0, 0, 43, r * .34, 2, 16)
}

// Created once per model. All channels (hands, trim and the coloured token)
// share this sample; no per-frame allocation, independent timers or clones.
export function createIndividualMotion(id, trim, cell) {
  const bucky = id === 'bucky'
  const reload = {}
  const goal = new Vector3(), offset = new Vector3(), orientation = new Quaternion()
  const wristOffset = bucky ? new Vector3(64, 138, -35) : new Vector3(-80, 147, -58)
  let stroke = 0, lift = 0
  function sample(m) {
    const t = m.shotAge ?? Infinity
    if (m.reload) individualBeat(id, m.reload, m.reloadDuration, reload)
    else reload.weight = reload.press = reload.show = reload.finish = reload.index = 0
    const equip = Number.isFinite(m.equipAge)
    const free = !(m.castKind || m.volleyCount || equip) && t >= 0 && t < .9
    const amount = free ? (1 - smoothstep(Math.max(m.inspect || 0, m.reload || 0, m.swap || 0), 0, .075)) *
      (1 - smoothstep(m.ads || 0, .05, .9)) : 0
    stroke = amount * (bucky ? bell(t, .155, .325, .371, .543) : bell(t, .138, .323, .358, .512))
    lift = amount * (bucky ? bell(t, .103, .234, .495, .733) : bell(t, .096, .248, .467, .629))
    let motion = stroke
    if (equip) {
      const u = (m.equipAge - stowDuration) / ((m.equipDuration || byId[id].equip) - stowDuration)
      motion = bell(u, bucky ? .36 : .38, .515, .525, bucky ? .64 : .655)
      if (!bucky) stroke = motion * .62
    }
    if (bucky) trim.position.z = 118 * motion
    else trim.rotation.x = -.82 * motion
    cell.position.set(0, -16, -30)
    cell.scale.setScalar(.001)
    cell.quaternion.identity()
  }
  function display(group) {
    const { weight: w, press, finish } = reload
    if (!w) return
    const { position: p, rotation: r } = group
    // Opposite diagonals keep the active glove on the open side of the frame.
    const punch = press * press
    p.x = lerp(p.x, (bucky ? .31 : .365) - .01 * punch, w)
    p.y = lerp(p.y, (bucky ? -.259 : -.284) + .011 * punch, w)
    p.z = lerp(p.z, (bucky ? -.644 : -.712) + .016 * press, w)
    r.x = lerp(r.x, (bucky ? .532 : .193) + .022 * punch, w)
    r.y = lerp(r.y, (bucky ? .153 : .128) - .014 * press, w)
    r.z = lerp(r.z, (bucky ? -1.585 : 1.363) + .035 * press, w) + (bucky ? 1.11 : -.45) * finish
    if (finish) {
      p.x -= (bucky ? .072 : .032) * finish
      p.y += (bucky ? .009 : .062) * finish
      r.x -= (bucky ? .27 : .012) * finish
    }
  }
  function carry(wrist) {
    const { weight: w, press: p, show } = reload
    if (!w) return 0
    if (bucky) {
      goal.set(-22 + (1-p) * 126, -85 - (1-p) * 283, -185 + (1-p) * 156)
      orientation.setFromAxisAngle(zAxis, .87 - p * .28)
    } else {
      goal.set(80 + (1-p) * 44, -55 - (1-p) * 218, -127 + (1-p) * 93)
      orientation.setFromAxisAngle(zAxis, -.97 + p * .23)
    }
    offset.copy(wristOffset).applyQuaternion(orientation)
    wrist.position.lerp(goal.sub(offset), w)
    wrist.quaternion.slerp(orientation, w)
    cell.position.copy(wristOffset).applyQuaternion(wrist.quaternion).add(wrist.position)
    cell.quaternion.setFromAxisAngle(xAxis, (bucky ? -.87 : 1.08) * (1-p) + (bucky ? -.36 : .42))
    cell.scale.setScalar(.001 + .999 * show * w)
    return w * (.26 + .22 * (1-p))
  }
  function lead(wrist) {
    if (bucky) return
    // Rotate about the contact point instead of the origin of the glove.
    wrist.position.y += 177 * lift - 24 * stroke
    wrist.position.z += 85 * stroke - 142 * lift
    wrist.position.x += 64 * lift + 16 * stroke
    wrist.rotation.x -= .58 * stroke
    wrist.rotation.z -= .44 * lift - .19 * stroke
    carry(wrist)
  }
  function support(wrist) {
    if (!bucky) {
      wrist.position.z -= 25 * reload.weight
      wrist.rotation.z += .17 * reload.weight - .036 * reload.press
      return 0
    }
    wrist.position.z += 118 * stroke
    wrist.position.y -= 9 * lift
    wrist.rotation.x -= .066 * lift
    wrist.rotation.z += .058 * stroke
    return carry(wrist)
  }
  const xAxis = new Vector3(1, 0, 0), zAxis = new Vector3(0, 0, 1)
  sample({})
  return { sample, display, support, lead, trim, reload }
}
