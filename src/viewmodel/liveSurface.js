import * as T from 'three'
import poses from '../assets/held/poses.json' with { type: 'json' }
import { portrait } from './handheld.js'
import { applyEquip } from './equipMotion.js'

const W = 3024, H = 1701
const focal = H / (2 * Math.tan(Math.PI / 6))
const { clamp, smoothstep } = T.MathUtils

// Small wrist corrections in the existing rig's local units. These move the
// hands into the openings left by the masks, never the recorded silhouette.
// [support x, y, scale, lead x, y]
const contact = {
  classic: [5, 2, 1, -9, 2],
  shorty: [12, 3, 1.06, -17, -38],
  frenzy: [3, 8, 1.05, -8, 4],
  ghost: [4, 4, 1.05, -5, 6],
  sheriff: [5, -9, 1.02, -12, 2],
  stinger: [8, 4, 1.02],
  spectre: [12, -3, 1.03],
  bucky: [15, 0, 1.04],
  judge: [17, 2, 1.13],
  bulldog: [8, -8, 1],
  guardian: [14, -2, 1.04],
  phantom: [10, -8, 1.03],
  vandal: [12, -4, 1.04],
  marshal: [37, -4, 1.04, 14, -12],
  operator: [8, 1, 1.05],
  ares: [-3, -32, 1.17],
  odin: [-32, -82, 1.24],
}

function source(id) {
  const block = document.getElementById('held-' + id)
  if (block) return 'data:image/webp;base64,' + block.textContent
  return (import.meta.env.DEV ? '/src/assets/held/' : './assets/held/') + id + '.webp'
}

// Unproject the exact reference silhouette onto the hand rig. Vary inverse
// depth along the receding axis so the distant and near details have
// different parallax. Projecting the rest pose gives the original pixels.
export function bindSurface(id) {
  const { rect, flash, spark } = poses[id]
  const pose = portrait(id)
  const [x, y, width, height] = rect
  const compact = y + height < H
  const near = compact ? -pose.z - .07 : -pose.z
  const far = -pose.z + (compact ? .34 : .87)
  const origin = new T.Vector3(pose.x, pose.y, pose.z)
  const rotation = new T.Quaternion().setFromEuler(new T.Euler(pose.pitch, pose.yaw, pose.roll, 'YXZ'))
  const inverse = rotation.clone().invert()
  function bind(u, v) {
    const ratio = clamp(((u - flash[0]) * .86 + (v - flash[1]) * .31) / (compact ? 460 : 1010), 0, 1)
    const depth = 1 / ((1 - ratio) / far + ratio / near)
    const point = new T.Vector3((u - W / 2) / focal * depth, (H / 2 - v) / focal * depth, -depth)
    return point.sub(origin).applyQuaternion(inverse).multiplyScalar(1000)
  }
  const geometry = new T.PlaneGeometry(1, 1, 32, 20)
  const { position, uv } = geometry.attributes
  const pin = [], border = []
  for (let i = 0; i < position.count; i++) {
    const u = x + uv.getX(i) * width, v = y + (1 - uv.getY(i)) * height
    const local = bind(u, v)
    position.setXYZ(i, local.x, local.y, local.z)
    border.push((W - u) / focal, (H - v) / focal)
    pin.push(x + width === W ? smoothstep(u, W - 380, W) : 0,
      y + height === H ? smoothstep(v, H - 360, H) : 0)
  }
  geometry.setAttribute('pin', new T.Float32BufferAttribute(pin, 2))
  geometry.setAttribute('border', new T.Float32BufferAttribute(border, 2))
  return { geometry, origin, rotation, flash: bind(...flash), spark: spark && bind(...spark) }
}

// Keep the original grip through a switch for which the video has no take.
// Use only the existing rig's lift, with a limited turn: a front-facing
// capture contains no reverse side for a full wrist roll.
const lift = new T.Object3D()
const keyframe = new Float64Array(6)
function animate(group, motion, time, binding) {
  if (Number.isFinite(motion.equipAge)) {
    lift.position.set(0, 0, 0)
    lift.rotation.set(0, 0, 0)
    applyEquip(lift, motion, false, keyframe)
    group.position.addScaledVector(lift.position, .52)
    group.rotation.x += lift.rotation.x * .22
    group.rotation.y += lift.rotation.y * .19
    group.rotation.z += lift.rotation.z * .36
  }
  // The recorded material has no detail behind the camera. Limit extreme
  // close-ups on long recovery tracks, including the wrists, as one unit.
  const retreat = group.position.z - binding.origin.z
  if (retreat > .045) {
    const damp = .52 * smoothstep(retreat, .045, .16)
    group.position.lerp(binding.origin, damp)
    group.quaternion.slerp(binding.rotation, damp)
  }
  const breath = time * 2
  group.position.y += .0028 * Math.cos(breath)
  group.position.x += .0018 * Math.sin(breath * .5)
  group.rotation.z += .0036 * Math.sin(breath)
}

export function createLiveSurface(prop) {
  const items = new Map()
  const support = prop.group.getObjectByName('support wrist')
  const lead = prop.group.getObjectByName('lead wrist')
  const camera = new T.PerspectiveCamera(60, 1, .005, 10)
  const glint = { value: new T.Vector4() }
  const material = new T.MeshBasicMaterial({
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
  })
  // A cropped edge must not float into the picture on the return stroke.
  // Only vertices near an actual bottom/right cut may extend to the screen.
  material.onBeforeCompile = (shader) => {
    // The original metal supplies the reflectance. A local light response
    // follows its existing highlights as the wrist tilts, with a short
    // warm spill around the projected light, in linear colour space.
    shader.uniforms.glint = glint
    shader.fragmentShader = 'uniform vec4 glint;\n' + shader.fragmentShader.replace(
      '#include <map_fragment>', `#include <map_fragment>
      float slope = vMapUv.x + .24 * vMapUv.y;
      float light = 1.0 - smoothstep(.0, .29, abs(slope - .54 - glint.z));
      float reflectance = smoothstep(.04, .35, diffuseColor.g);
      diffuseColor.rgb *= 1. + reflectance * glint.z * (light - .35);
      vec2 fromFlash = (vMapUv - glint.xy);
      float spill = glint.w * max(0., 1. - 3. * length(fromFlash));
      diffuseColor.rgb += vec3(.30,.105,.025) * spill * (.22 + reflectance);`)
    shader.vertexShader = 'attribute vec2 pin, border;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', `#include <project_vertex>
      vec2 edge = vec2(1.0) - vec2(projectionMatrix[0][0], projectionMatrix[1][1]) * border;
      gl_Position.x = mix(gl_Position.x, max(gl_Position.x, edge.x * gl_Position.w), pin.x);
      gl_Position.y = mix(gl_Position.y, min(gl_Position.y, -edge.y * gl_Position.w), pin.y);`)
  }
  let disposed = false, mesh, current
  const flashUV = [0, 0], sparkUV = [0, 0]
  const visible = {}
  const projected = new T.Vector3()
  const stable = {}
  function prepare(id) {
    if (disposed || !poses[id]) return
    if (items.has(id)) return items.get(id).ready
    const image = new Image()
    image.decoding = 'async'
    image.src = source(id)
    const entry = {}
    items.set(id, entry)
    entry.ready = image.decode().then(() => {
      if (disposed) return
      const [, , w, h] = poses[id].rect
      if (image.width !== w || image.height !== h) throw Error('Wrong size: ' + id)
      const texture = new T.Texture(image)
      texture.colorSpace = T.SRGBColorSpace
      texture.anisotropy = 2
      texture.needsUpdate = true
      entry.texture = texture
      entry.binding = bindSurface(id)
    }).catch(error => console.warn('手持素材未加载', id, error))
    return entry.ready
  }

  function update(dt, time, motion, state, aspect) {
    if (mesh) mesh.visible = false
    if (state.holdLast) glint.value.w = 0
    if (!state.allowFrames || !poses[state.id] || disposed) return false
    const { id, holdLast } = state
    prepare(id)
    const entry = items.get(id)
    if (!entry.binding || (holdLast && current !== id)) return false
    if (camera.aspect !== aspect) {
      camera.aspect = aspect
      camera.updateProjectionMatrix()
      // Same right-edge alignment as frameTransform for wide windows.
      camera.projectionMatrix.elements[8] = -Math.max(0, 1 - W / (H * aspect))
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    }
    if (!holdLast) {
      // Do not replay generic equip/reload poses beneath a captured action,
      // including while the first image is still being decoded.
      Object.assign(stable, motion, { equipAge: Infinity, swap: 0, reload: 0, inspect: 0, ads: 0 })
      prop.update(dt, time, stable)
      prop.handsOnly()
      animate(prop.group, motion, time, entry.binding)
      const { rect, flash } = poses[id]
      const turn = prop.group.quaternion.angleTo(entry.binding.rotation)
      const spill = motion.shotCount && id !== 'ghost' ? 1 - smoothstep(motion.shotAge, .015, .066) : 0
      glint.value.set((flash[0] - rect[0]) / rect[2], 1 - (flash[1] - rect[1]) / rect[3],
        Math.min(.33, turn * 2.8), spill)
      const [x, y, scale, dx = 0, dy = 0] = contact[id]
      support.position.x += x
      support.position.y += y
      support.scale.setScalar(scale)
      lead.position.x += dx
      lead.position.y += dy
    }
    current = id
    if (!mesh) {
      mesh = new T.Mesh(entry.binding.geometry, material)
      mesh.frustumCulled = false
      mesh.name = 'Recorded surface'
      mesh.renderOrder = 1
      prop.group.add(mesh)
    }
    mesh.visible = true
    mesh.geometry = entry.binding.geometry
    material.map = entry.texture
    return true
  }
  function project(point, target) {
    if (!point) return null
    projected.copy(point).applyMatrix4(mesh.matrixWorld).project(camera)
    target[0] = (projected.x + 1) * .5
    target[1] = (1 - projected.y) * .5
    return target
  }
  function anchors() {
    const { flash, spark } = items.get(current).binding
    visible.flash = project(flash, flashUV)
    visible.spark = project(spark, sparkUV)
    return visible
  }
  function dispose() {
    disposed = true
    mesh?.removeFromParent()
    material.dispose()
    for (const entry of items.values()) {
      entry.texture?.dispose()
      entry.binding?.geometry.dispose()
    }
    items.clear()
  }
  return { prepare, update, camera, anchors, dispose }
}
