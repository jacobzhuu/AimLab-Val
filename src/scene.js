import { startView } from './arena/layout.js'
import { renderCatalog } from './ui/catalogArt.js'
import * as T from 'three'
import { createGust } from './viewmodel/gust.js'
import { hallYaw, hallX, hallZ } from './arena/walk.js'
import { verticalFov } from './gameplay/controller.js'
import { createArena } from './arena/arena.js'
import { disposeLocalModel } from './imports.js'
import { clips } from './assets/first-person/frames.js'
import { beginReplay, createPresentation } from './viewmodel/presentation.js'
import { createRecordedLayer } from './viewmodel/recordedFrames.js'
import { createLiveSurface } from './viewmodel/liveSurface.js'
import { createShotEffects } from './viewmodel/shotEffects.js'
import { createViewmodel } from './viewmodel/viewmodel.js'
import { hallDepth, isWindows } from './input/windows.js'

export function createScene(canvas, lowLatency = false) {
  const attributes = { antialias: true, alpha: false, powerPreference: 'high-performance' }
  // Three creates an alpha-enabled context internally. The Windows launcher
  // requests an opaque, low-latency drawing buffer for the solid background.
  // A null context lets Three retry with its usual options.
  const context = lowLatency
    ? canvas.getContext('webgl2', { ...attributes, desynchronized: true })
    : null
  const renderer = new T.WebGLRenderer({ canvas, context, ...attributes })
  const direct = context?.getContextAttributes()?.desynchronized
  renderer.autoClear = false
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  // The hall and sun are stationary. The field invalidates the atlas when
  // the targets move, spawn, disappear or change models.
  renderer.shadowMap.autoUpdate = false
  canvas.addEventListener('webglcontextrestored', () => {
    renderer.shadowMap.autoUpdate = false
    renderer.shadowMap.needsUpdate = true
  })
  const scene = new T.Scene()
  scene.background = new T.Color(0xb4ccf4)
  scene.fog = new T.FogExp2(0xb5c8e3, 0.003)
  // Keep more depth precision at the far end of the quay. First-person
  // geometry has its own independent near plane.
  const camera = new T.PerspectiveCamera(70, 1, 0.11, 410)
  camera.position.set(0, 1.66, startView.z)
  camera.rotation.order = 'YXZ'
  camera.rotation.x = startView.pitch
  const sun = new T.DirectionalLight(0xffebd0, 1.16)
  sun.position.set(-17, 39, 22)
  sun.target.position.set(0, 0, 11)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -29, right: 29, top: 30, bottom: -30, near: 1, far: 96 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.00016
  sun.shadow.normalBias = 0.023
  const fill = new T.HemisphereLight(0xeef3ff, 0xf2ddc6, 1.58)
  scene.add(fill, sun, sun.target)
  const hall = new T.Group()
  scene.add(hall)
  hall.rotation.y = hallYaw
  hall.position.set(hallX, 0, hallZ)
  const ambient = new T.PointLight(0xffe3be, 56, 24, 1.48)
  ambient.position.set(0, 4.6, -5.4)
  const cyan = new T.PointLight(0xc0f5ff, 2.7, 3, 1.7)
  cyan.position.set(0, 1.5, 9.23)
  hall.add(ambient, cyan)
  const manager = new T.LoadingManager()
  const artReady = new Promise((resolve) => {
    manager.onLoad = resolve
  })
  const arena = createArena(hall, manager)
  const quayView = new T.Frustum()
  const clip = new T.Matrix4()
  scene.onBeforeRender = (renderer, scene, camera) => {
    if (!hall.visible) return
    // Check the most rearward of the four view rays as well. A tilted
    // near plane alone can overlap the top of a roof behind the camera.
    const m = camera.matrixWorld.elements
    const p = camera.projectionMatrix.elements
    if (m[14] < arena.quayBounds.min.z && Math.abs(m[2] / p[0]) + Math.abs(m[6] / p[5]) <= m[10]) {
      arena.exterior.visible = false
      return
    }
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    quayView.setFromProjectionMatrix(clip)
    arena.exterior.visible = quayView.intersectsBox(arena.quayBounds)
  }
  const windows = isWindows()
  const depth = windows ? hallDepth(hall, arena.walls) : null
  if (depth) scene.add(depth)
  let customMap,
    customProp = {}
  function replace(role, model) {
    if (role === 'map') {
      if (customMap) disposeLocalModel(customMap)
      customMap = model
      camera.near = model ? 0.04 : 0.11
      camera.updateProjectionMatrix()
      hall.visible = !model
      if (depth) depth.visible = hall.visible
      if (model) scene.add(model)
      renderer.shadowMap.needsUpdate = true
      return
    }
    prop.setCustom(model, role)
    if (customProp[role]) disposeLocalModel(customProp[role])
    customProp[role] = model
  }
  function refresh(s, settings, phase) {
    if (hall.visible) arena.refresh(s, settings, phase)
  }
  const hands = new T.Scene()
  const gust = createGust(hands)
  const handsCamera = new T.PerspectiveCamera(60, 1, 0.005, 10)
  const key = new T.DirectionalLight(0xfff4de, 2.2)
  key.position.set(-3, 4, -1)
  const rim = new T.DirectionalLight(0xb1daff, 1.05)
  rim.position.set(2, 1, -3)
  const prop = createViewmodel()
  const handed = new T.Group()
  handed.add(prop.group)
  hands.add(handed, new T.HemisphereLight(0xeaf5ff, 0xd7ad98, 1.9), key, rim)
  let quality = 1,
    handFovScale = 1
  function resize(q = quality) {
    quality = q
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    const a = w / h
    camera.aspect = handsCamera.aspect = a
    handFovScale = Math.min(1.7, Math.max(1, 1.52 / a))
    handsCamera.fov = T.MathUtils.radToDeg(2 * Math.atan(Math.tan(Math.PI / 6) * handFovScale))
    handsCamera.updateProjectionMatrix()
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(
      Math.min([1, 1.5, 2][q], window.devicePixelRatio, Math.sqrt(([1.5, 3.1, 6][q] * 1e6) / (w * h))),
    )
    renderer.setSize(w, h, false)
    renderer.shadowMap.enabled = quality > 0
    renderer.shadowMap.needsUpdate = quality > 0
  }
  resize()
  window.addEventListener('resize', () => resize())
  function project(motion) {
    const fov = verticalFov(camera.aspect, motion.optical, motion.focus, motion.zoom) + 2.4 * (motion.wind || 0)
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
  }
  const present = createPresentation()
  const recorded = createRecordedLayer(clips, undefined, renderer)
  const live = createLiveSurface(prop)
  const effects = createShotEffects(renderer)
  let lastAction
  window.addEventListener('pagehide', (event) => {
    if (event.persisted) return
    recorded?.dispose()
    live.dispose()
    effects.dispose()
  })
  function isImported(id) {
    return (id === 'vandal' && customProp.prop) || (id === 'classic' && customProp.side)
  }
  function replay(motion, phase, time) {
    return beginReplay(motion, phase, time, isImported(motion.weaponId))
  }
  function prepare(item, legacySkin) {
    if (item.slot !== 1 && item.slot !== 2) return
    const ready = Promise.all([live.prepare(item.id), recorded?.prepare(item.id)])
    prop.prepare(item.slot, item.id, legacySkin)
    return ready
  }
  function render(dt, time, motion, fx) {
    const lowered = fx?.hands ?? 0
    const state = present(motion, time, lowered, isImported(motion.weaponId))
    gust.update(time, motion)
    // Render-only offsets must never feed back into collisions or aiming.
    const eye = camera.position.y
    const pitch = camera.rotation.x
    const roll = camera.rotation.z
    if (fx) {
      const { collapse, voided, settle, kick } = fx
      const sink = voided ? 3.8 : 1.41 - motion.crouch * 0.58
      camera.position.y += settle - sink * collapse - 0.12 * kick
      camera.rotation.x = T.MathUtils.lerp(pitch, voided ? -0.48 : 0.16, collapse) - 0.09 * kick
      camera.rotation.z += (voided ? 0.51 : -1.08) * collapse + settle + 0.027 * kick
    }
    // A solid scene background already clears both buffers in Three.js.
    if (!windows) renderer.clear()
    renderer.render(scene, camera)
    if (fx) {
      camera.position.y = eye
      camera.rotation.x = pitch
      camera.rotation.z = roll
      camera.updateMatrixWorld()
    }
    gust.blur(renderer, motion, quality)
    renderer.clearDepth()
    state.aspect = camera.aspect
    const action = recorded?.draw(renderer, state)
    const surface = !action && live.update(dt, time, motion, state, camera.aspect)
    if (action) lastAction = state.id
    else if (lastAction) {
      if (lastAction === state.id) recorded.prepare(state.id)
      lastAction = undefined
    }
    state.recorded = !!(action || surface)
    handed.visible = state.visible && !action
    const exiting = state.phase === 'unequip'
    if (!action) {
      handed.scale.x = motion.left ? -1 : 1
      if (!exiting && !surface) prop.update(dt, time, motion, handFovScale)
      const exit = exiting ? T.MathUtils.smoothstep(state.progress, 0, 1) : 0
      const drop = Math.max(exit, lowered)
      handed.position.y = -0.79 * drop
      handed.rotation.x = -0.41 * drop
    }
    if (!action || motion.glide || motion.tailwind || motion.liftTime >= 0 || motion.dashTime >= 0)
      renderer.render(hands, surface ? live.camera : handsCamera)
    // Native models already own their light pulse. The foreground recording
    // has separate effect anchors carried by the same rig as the hands.
    const active = handed.visible && !exiting && !lowered && motion.shotAge < .6
    let anchors
    if (active) {
      const offset = (1 - (motion.ads || 0)) * (motion.left ? -1 : 1) * .35 / camera.aspect
      anchors = surface ? live.anchors() : { flash: null, spark: [.5 + offset, .72] }
    }
    effects.draw(renderer, motion, time, camera.aspect, anchors, active)
    // Submit both passes together without waiting for the GPU to finish.
    if (direct) context.flush()
    return state
  }
  function preview(canvases) {
    return renderCatalog(canvases, customProp, renderModels)
  }
  // Imported models have no catalog sheet. Keep their menu image in sync
  // with the actual replacement, without rendering all three on each open.
  function renderModels(canvases, slots) {
    if (!canvases.length) return
    const showroom = new T.Scene()
    const eye = new T.OrthographicCamera(-2, 2, 0.7, -0.7, 0.1, 30)
    eye.position.set(0, 0, 8)
    showroom.add(key.clone(), rim.clone(), new T.HemisphereLight(0xeaf5ff, 0xd7ad98, 1.9))
    const w = 880,
      h = 308
    const rt = new T.WebGLRenderTarget(w, h, { samples: 0 })
    rt.texture.colorSpace = T.SRGBColorSpace
    const pixels = new Uint8Array(w * h * 4)
    const before = renderer.getRenderTarget()
    const prevColor = renderer.getClearColor(new T.Color()),
      alpha = renderer.getClearAlpha()
    renderer.setRenderTarget(rt)
    renderer.setClearColor(0x000000, 0)
    try {
      prop.gallery().forEach((source, i) => {
        if (!slots[i]) return
        const canvas = canvases[i]
        let asset = source.clone()
        if (i === 2 && asset.name === 'Tide') {
          // Arrange both halves as a set, independent of the current motion.
          const chain = asset.getObjectByName('pendant')
          if (chain) {
            chain.removeFromParent()
            chain.dispose()
          }
          const pair = new T.Group()
          const second = asset.clone()
          asset.quaternion.identity()
          asset.visible = true
          second.quaternion.setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI)
          second.visible = true
          asset.position.set(0, 60, 101)
          second.position.set(0, -60, -101)
          pair.add(asset, second)
          asset = pair
        }
        asset.visible = true
        asset.position.set(0, 0, 0)
        asset.rotation.set(0.09, i === 2 ? 1.4 : 1.33, i === 2 ? -0.11 : -0.04, 'ZXY')
        const box = new T.Box3().setFromObject(asset, true)
        const size = box.getSize(new T.Vector3())
        const scale = Math.min(3.74 / size.x, 1.29 / size.y)
        asset.scale.setScalar(scale)
        asset.position.copy(box.getCenter(new T.Vector3())).multiplyScalar(-scale)
        showroom.add(asset)
        renderer.clear()
        renderer.render(showroom, eye)
        renderer.readRenderTargetPixels(rt, 0, 0, w, h, pixels)
        canvas.width = w
        canvas.height = h
        const c = canvas.getContext('2d')
        const img = c.createImageData(w, h)
        for (let y = 0; y < h; y++)
          img.data.set(pixels.subarray(y * w * 4, (y + 1) * w * 4), (h - 1 - y) * w * 4)
        c.putImageData(img, 0, 0)
        showroom.remove(asset)
      })
    } finally {
      renderer.setRenderTarget(before)
      renderer.setClearColor(prevColor, alpha)
      rt.dispose()
    }
  }
  return {
    scene,
    artReady,
    camera,
    renderer,
    render,
    prepare,
    replay,
    project,
    prop,
    resize,
    replace,
    refresh,
    preview,
    worldMesh: hall,
  }
}
