import * as THREE from 'three'
import { stepLength } from '../gameplay/controller.js'
import { skyHands, castDrop } from './skyKit.js'
import { frameInspection } from './inspectFraming.js'
import { createGrove } from './grove.js'
import { applyEquip, applyDisplay } from './equipMotion.js'
import { lensHeight } from './crests.js'
import { createGraphite } from './graphite.js'
import { shotClip, applyShot } from './shotMotion.js'
import { createFieldKit } from './fieldKit.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Local millimetres, facing -Z.
const light = 0xffdf88
const { PI, sin, cos } = Math
const { clamp, smoothstep } = THREE.MathUtils

// Join the static panels and fittings in each animated assembly into one draw.
export function buildPart(parent, material, build) {
  const parts = []
  function piece(geo, color, x = 0, y = 0, z = 0, ax = 0, ay = 0, az = 0) {
    if (geo.index) geo = geo.toNonIndexed()
    geo.deleteAttribute('uv')
    geo.rotateX(ax).rotateY(ay).rotateZ(az).translate(x, y, z)
    const tint = new THREE.Color(color),
      colors = [],
      uv = []
    const pos = geo.attributes.position,
      norm = geo.attributes.normal
    const dye = (material.userData.handScale || material.userData.graphite) && geo.attributes.color
    const accent = material.userData.graphite && tint.r > 1.8 * tint.g
    const neutral = accent || tint.g > 1.8 * tint.r ? 0 : 0.84
    const level = tint.g * 0.75 + tint.r * 0.25
    for (let i = 0; i < pos.count; i++) {
      // A soft occlusion gradient under the side panels and inside the grip.
      const ao = material.userData.handScale
        ? 0.93 + 0.09 * norm.getY(i) + 0.045 * norm.getX(i)
        : material.isMeshPhongMaterial
          ? clamp(0.84 + pos.getY(i) * 0.0027 + Math.abs(pos.getX(i)) * 0.0007, 0.53, 1.09)
          : 1
      const rim =
        material.userData.hard && norm.getY(i) > 0.21 && norm.getY(i) < 0.93
          ? (0.02 + (0.5 + 0.5 * sin(pos.getZ(i) * 0.07)) * 0.064) * Math.abs(norm.getX(i))
          : 0
      if (dye) colors.push(dye.getX(i) * ao, dye.getY(i) * ao, dye.getZ(i) * ao)
      else if (material.userData.graphite) {
        // A slightly warm neutral coat on the broad faces. Break the edge
        // highlight at intervals to avoid drawing continuous white outlines.
        const nx = Math.abs(norm.getX(i)), ny = norm.getY(i), z = pos.getZ(i)
        const glint = ny > 0.14 && ny < 0.97 ? nx * (0.026 + 0.015 * sin(0.064 * z)) : 0
        const shade = accent ? 1.98 : ao * (1.30 + 0.16 * sin(0.013 * z + pos.getY(i) * 0.021))
        colors.push(
          (tint.r * (1 - neutral) + level * neutral) * shade * 1.12 + glint,
          tint.g * shade + glint,
          (tint.b * (1 - neutral) + level * neutral) * shade + glint,
        )
      } else colors.push(tint.r * ao + rim, tint.g * ao + rim * 1.1, tint.b * ao + rim * 1.45)
      if (material.map) {
        const u = pos.getZ(i) + pos.getX(i) * 0.28
        const v = pos.getY(i) + pos.getX(i) * 0.72
        const scale = material.userData.handScale
        if (scale)
          uv.push(
            (pos.getZ(i) + pos.getX(i) * 0.65 + pos.getY(i) * 0.31) / scale,
            (pos.getY(i) - pos.getX(i) * 0.8 + pos.getZ(i) * 0.27) / scale,
          )
        else uv.push(u / 296, v / 296)
      }
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    if (uv.length) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    parts.push(geo)
  }
  const box = (c, x, y, z, w, h, d, r = 0, ...rot) =>
    piece(r ? new RoundedBoxGeometry(w, h, d, 1, r) : new THREE.BoxGeometry(w, h, d), c, x, y, z, ...rot)
  const disc = (c, x, y, z, r, len, sides = 12, lateral = false) =>
    piece(
      new THREE.CylinderGeometry(r, r, len, sides),
      c,
      x,
      y,
      z,
      lateral ? 0 : PI / 2,
      0,
      lateral ? PI / 2 : 0,
    )
  // A chamfered panel, described by its side silhouette as [z, y] pairs.
  function panel(c, x, thickness, points, bevel = 0) {
    const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)))
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: bevel > 0,
      bevelSegments: 1,
      bevelSize: bevel,
      bevelThickness: bevel,
    })
    piece(geo.translate(0, 0, -thickness / 2), c, x, 0, 0, 0, -PI / 2)
  }
  build({ piece, box, disc, panel })
  const mesh = new THREE.Mesh(mergeGeometries(parts), material)
  parent.add(mesh)
  return mesh
}

// Fine grain and sparse brush strokes are baked once and shared by the casing.
function brushedFinish() {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 512
  const ctx = tile.getContext('2d')
  let seed = 724
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  ctx.fillStyle = '#a8a8a8'
  ctx.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 3000; i++) {
    const x = random() * 512,
      y = random() * 512
    const length = random() ** 4 * 81 + 2
    const pale = random() < 0.49
    ctx.fillStyle = pale ? 'rgba(255,255,255,.15)' : 'rgba(40,40,40,.11)'
    ctx.fillRect(x, y, length, 0.55 + random() * 1.7)
  }
  const map = new THREE.CanvasTexture(tile)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 4
  return map
}

// Sweep oval sections along the forearm and digits. Each row specifies the
// section centre, a radius, and optionally a second radius for a flatter pad.
function sweep(rows, sides = 12) {
  const path = rows.map((v) => new THREE.Vector3(...v))
  const axis = new THREE.Vector3().subVectors(path.at(-1), path[0]).normalize()
  const up = Math.abs(axis.y) > 0.86 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0)
  const across = new THREE.Vector3().crossVectors(up, axis).normalize()
  const outward = new THREE.Vector3().crossVectors(axis, across)
  const points = [],
    indices = []
  for (let j = 0; j < rows.length; j++) {
    const w = rows[j][3],
      h = rows[j][4] ?? w
    for (let i = 0; i < sides; i++) {
      const a = (i * 2 * PI) / sides
      points.push(
        path[j]
          .clone()
          .addScaledVector(across, w * cos(a))
          .addScaledVector(outward, h * sin(a)),
      )
      if (j) {
        const l = j * sides + i,
          r = j * sides + ((i + 1) % sides)
        indices.push(l - sides, r - sides, r, l - sides, r, l)
      }
    }
  }
  const k = points.length - sides
  for (let i = 1; i < sides - 1; i++) indices.push(0, i + 1, i, k, k + i, k + i + 1)
  const mesh = new THREE.BufferGeometry().setFromPoints(points)
  mesh.setIndex(indices)
  mesh.computeVertexNormals()
  return mesh
}

function makePulse(parent) {
  const flash = new THREE.Group()
  flash.position.z = -970
  parent.add(flash)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  const ramp = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  ramp.addColorStop(0, '#fff')
  ramp.addColorStop(0.11, '#fff6de')
  ramp.addColorStop(0.26, '#ffb962b8')
  ramp.addColorStop(0.46, '#ff712850')
  ramp.addColorStop(1, '#ff840000')
  ctx.fillStyle = ramp
  ctx.fillRect(0, 0, 128, 128)
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(canvas),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  flash.add(sprite)
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const burst = buildPart(flash, mat, ({ piece }) => {
    piece(new THREE.OctahedronGeometry(1).scale(45, 42, 262), light, 0, 0, -185)
    for (let i = 0; i < 9; i++) {
      const a = (i * PI * 2) / 9
      piece(
        new THREE.OctahedronGeometry(1).scale(6, 7, 102 + 45 * cos(i * 23)),
        light,
        74 * sin(a),
        -74 * cos(a),
        -83,
        0.68,
        0,
        a,
      )
    }
  })
  let life = 0
  flash.visible = false
  return {
    hide() { flash.visible = false },
    setOrigin(z) {
      flash.position.z = z
    },
    trigger() {
      life = 1
      burst.rotation.z = Math.random() * PI
    },
    update(dt, ads, compact, visible, shotAge, crimson, clip) {
      if (!visible) life = 0
      if (life && clip) {
        // Keep the white accent short. Only the soft fringe lasts beyond it.
        life = 1 - smoothstep(shotAge / clip.flash, 0.16, 1)
      }
      flash.visible = life > 0
      if (life <= 0) return
      // A brief accent on the first displayed frame, clear of the center dot.
      const size = compact ? 0.69 : 0.32 + 0.68 * (1 - ads) ** 2
      // Restrict the rose-colored fringe to the red crystal finish.
      sprite.material.color.setHex(crimson ? 0xff456d : 0xffffff)
      mat.color.setHex(crimson ? 0xff95be : 0xffffff)
      sprite.scale.setScalar((crimson ? 427 : 325) * life * size)
      sprite.material.opacity = life * (1 - 0.24 * ads)
      burst.scale.set(size, size, size * (0.7 + 0.3 * life))
      mat.opacity = compact ? sprite.material.opacity : sprite.material.opacity * life
      if (!clip) life = Math.max(0, life - dt / 0.042)
    },
  }
}

export function createViewmodel(manager) {
  const group = new THREE.Group()
  const carrier = new THREE.Group()
  group.scale.setScalar(0.001)
  group.add(carrier)
  const paint = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x44516a, shininess: 44 })
  paint.userData.hard = true
  paint.map = brushedFinish()
  paint.color.setScalar(1.51)
  const grove = new THREE.Group()
  grove.name = 'Garnet'
  carrier.add(grove)
  const animateGrove = createGrove(grove, buildPart, paint)
  const poseKit = createFieldKit(group, buildPart, sweep, paint, grove)
  const graphite = createGraphite(buildPart, manager)
  let custom = null
  const selected = [null, null]
  let current = null
  function finish(slot, id, legacySkin) {
    if (slot === 1 && id === 'vandal' && (legacySkin || custom)) return null
    if (slot === 2 && id === 'classic' && (legacySkin || poseKit.hasSide())) return null
    return graphite(id, slot)
  }
  function selectShell(slot, id, legacySkin) {
    if (slot > 2) return null
    const shell = finish(slot, id, legacySkin)
    if (selected[slot - 1] !== shell) {
      const previous = selected[slot - 1]
      if (previous) group.remove(previous.model)
      selected[slot - 1] = shell
      if (shell) group.add(shell.model)
    }
    return shell
  }
  const equipPose = new Float64Array(6)
  const pulse = makePulse(group)
  let phase = 0

  function setCustom(model, role = 'prop') {
    if (role !== 'prop') return poseKit.setCustom(role, model)
    if (custom) carrier.remove(custom)
    custom = model
    grove.visible = !custom
    if (model) carrier.add(model)
  }

  // Align the visible crest with the lower edge of the HUD brackets.
  const scopeDepth = 0.547
  function scopedDrop(handFovScale, id) {
    const edge = id === 'warden' ? 0.207 : 0.074
    const slope = edge * 2 * Math.tan(PI / 6) * handFovScale
    if (current) return current.height(slope) + scopeDepth * slope
    if (custom) return 0.155 + slope * (scopeDepth + 0.96)
    return 0.1042 + slope * (scopeDepth + 0.622)
  }

  function update(dt, elapsed, motion = {}, handFovScale = 1, aspect = 16 / 9) {
    const {
      moving = 0,
      sprint = 0,
      recoil = 0,
      reload = 0,
      airborne = 0,
      charge = 1,
      inspect = 0,
      left = false,
      slot = 1,
      swap = 0,
      ability = 0,
      swayX = 0,
      swayY = 0,
      strafe = 0,
      land = 0,
      crouch = 0,
      stride = dt * moving * 5.4,
    } = motion
    const compact = slot === 2,
      relay = slot === 3,
      blades = skyHands(motion)
    const drop = castDrop(motion)
    const next = selectShell(slot, motion.weaponId, motion.legacySkin)
    if (current && current !== next) current.model.visible = false
    current = next
    if (current) current.model.visible = !blades
    const primary = slot === 1 && !blades
    carrier.visible = primary && !current
    const ads = primary ? (motion.ads ?? 0) : 0
    const weight = current?.weight ?? 1
    pulse.setOrigin(current ? -current.length : compact ? -364 : -970)
    // Close lateral travel before the zoom finishes. The pose follows the
    // camera directly; there is no second smoothing pass on look input.
    const idle = 1 - ads
    const offAxis = idle * idle * (1 + 0.8 * ads)
    const bob = moving * offAxis * (1 - airborne) * (1 - 0.45 * crouch)
    if (dt > 0) phase = (phase + (stride * PI) / stepLength) % (2 * PI)
    const sequence = current?.sequence
    sequence?.sample(motion)
    const reach = sequence ? 0 : smoothstep(reload, 0, 0.37) * (1 - smoothstep(reload, 0.58, 0.91))
    const seat = sequence ? 0 : sin(smoothstep(reload, 0.76, 0.94) * PI)
    const display = smoothstep(inspect, 0, 0.28) * (1 - smoothstep(inspect, 0.74, 1))
    const examine = relay ? display : 0
    const roll = examine * sin(inspect * PI * 2.3 - 0.5)
    const sway = offAxis * (1 - display) * (1 - swap)
    const side = (left ? -1 : 1) * sway
    const clip = !blades && shotClip(motion, slot)
    const kick = clip ? 0 : recoil * weight * (1 - 0.58 * ads)
    const dip = land * (0.2 + 1.16 * sin(2 * PI * (1 - land))) * sway
    // Preserve the original centered view while giving each tool a distinct
    // idle balance. A swap travels below the frame before changing silhouette.
    const isGrove = carrier.visible && grove.visible
    // Interpolate the rest pose only. Leave the handoff, broadside and
    // centred zoom in their shared coordinate system, including during swap.
    const pose = current?.idle
    const rest = pose ? (1 - display) * (1 - reach) * (1 - swap) : 0
    const { lerp } = THREE.MathUtils
    const x = relay ? 0.323 : compact ? 0.343 : isGrove ? 0.369 : 0.374
    const y = relay ? -0.158 : compact ? -0.19 : isGrove ? -0.222 : -0.236
    const z = relay ? -0.802 : compact ? -0.841 : isGrove ? -0.764 : -0.68
    const pitch = relay ? -0.3 : compact ? 0.019 : 0.094
    const yaw = compact ? -0.048 : isGrove ? 0.023 : 0.038
    const cant = relay ? 0.34 : compact ? 0.017 : -0.042
    group.position.set(
      lerp(x, pose?.x ?? x, rest) * offAxis +
        bob * sin(phase) * 0.006 -
        0.032 * sprint -
        0.29 * examine -
        (0.004 * swayX + 0.007 * strafe) * side +
        0.065 * ability +
        0.067 * swap,
      lerp(y, pose?.y ?? y, rest) * idle -
        (ads ? scopedDrop(handFovScale, motion.weaponId) * ads : 0) +
        idle * (cos(elapsed * 2) * 0.0013 - 0.012 * airborne) -
        bob * cos(2 * phase) * 0.004 -
        0.019 * dip +
        0.004 * kick -
        0.032 * sprint +
        0.054 * examine +
        0.013 * seat -
        0.56 * swap -
        0.108 * ability +
        swayY * sway * 0.0045,
      lerp(z, pose?.z ?? z, rest) * idle -
        scopeDepth * ads +
        0.031 * kick -
        0.105 * examine +
        0.018 * roll -
        0.05 * swap,
    )
    group.rotation.set(
      lerp(pitch, pose?.pitch ?? pitch, rest) * idle +
        (compact ? 0.049 : 0.029) * kick -
        0.012 * dip -
        0.09 * sprint +
        0.106 * examine +
        0.034 * roll +
        0.044 * seat -
        0.19 * swap -
        0.08 * ability +
        0.009 * swayY * sway,
      lerp(yaw, pose?.yaw ?? yaw, rest) * offAxis +
        0.125 * sprint +
        0.22 * examine +
        0.06 * roll +
        0.19 * swap +
        (0.011 * swayX - 0.004 * strafe) * side,
      lerp(cant, pose?.roll ?? cant, rest) * offAxis +
        0.009 * kick -
        0.165 * sprint +
        bob * 0.009 * cos(phase) -
        0.41 * roll -
        0.23 * examine -
        0.43 * swap -
        0.23 * ability +
        (0.014 * swayX + 0.018 * strafe) * side,
      'YXZ',
    )
    if (!blades && !relay) {
      applyEquip(group, motion, false, equipPose)
      if (sequence && reload) sequence.display(group)
      else applyDisplay(group, motion, equipPose)
      if (current && inspect > 0 && !reload) {
        // Leave room for the longer silhouettes on the broadside pass.
        const sweep = smoothstep(inspect, 0.06, 0.18) * (1 - smoothstep(inspect, 0.41, 0.54))
        group.position.x += (compact ? -0.139 : 0.117) * sweep
        group.position.y += (compact ? 0.048 : 0.125) * sweep
        group.position.z -= (compact ? 0.02 : 0.2 + 0.0007 * Math.max(0, current.length - 983)) * sweep
        frameInspection(group, motion, current, aspect, handFovScale)
      }
    }
    if (current && !blades && !relay) {
      const balance = offAxis * (1 - display) * (1 - reach) * (1 - swap)
      group.position.y += balance * .0028 * cos(elapsed * 2)
      group.position.x += balance * .0018 * sin(elapsed)
      group.rotation.z += balance * .0036 * sin(elapsed * 2)
    }
    if (motion.sniper && current && ads > 0 && motion.optical < 1) {
      // Bring the dark glass to centre just before the lens replaces it.
      const lift = smoothstep(ads, 0.16, 0.94)
      const height = lensHeight(motion.weaponId) ?? 0.136
      group.position.y += (scopedDrop(handFovScale, motion.weaponId) - height) * lift
      group.position.z += 0.218 * lift
    }
    const flex = clip ? applyShot(group, motion, clip, ads, offAxis) : recoil
    group.position.y -= 0.56 * drop
    group.rotation.x -= 0.16 * drop
    // The two free hands are animated in camera space, outside the carrier.
    const kitMotion =
      relay && !blades
        ? {
            ...motion,
            moving: bob,
            swap: Math.max(swap, drop),
            swayX: -(0.7 * swayX + 0.38 * strafe) * side,
            swayY: 0.65 * swayY * sway - 1.25 * dip,
          }
        : motion
    poseKit(elapsed, kitMotion, display, roll, reach, seat, phase, current, flex)
    if (isGrove) animateGrove(elapsed, flex, display, charge)
    pulse.update(dt, ads, compact, !relay && !blades && swap < 0.58, motion.shotAge, isGrove, clip)
  }
  update(0, 0)
  const gallery = () => [custom || grove, ...poseKit.getKit()]
  function equipped() {
    const [compact, blades] = poseKit.getKit()
    return [selected[0]?.model || custom || grove, selected[1]?.model || compact, blades]
  }
  // A drop can occur during the short stow interval, before the new pose
  // is visible. Resolve that id independently of the last rendered frame.
  function dropped(slot, id, legacySkin = false) {
    const shell = id ? finish(slot, id, legacySkin) : selected[slot - 1]
    return shell?.rest || gallery()[slot - 1]
  }
  const isImported = (source) => source === custom || (poseKit.hasSide() && source === poseKit.getKit()[0])
  return {
    group, update, activeShell: () => current, hidePulse: pulse.hide, fire: pulse.trigger,
    prepare: finish, setCustom, equipped, dropped, gallery, isImported,
  }
}
