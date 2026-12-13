import * as T from 'three'
import { hallYaw, hallX, hallZ } from './walk.js'
import { createArena } from './arena.js'
import { disposeLocalModel } from './imports.js'
import { createViewmodel } from './viewmodel.js'

export function createScene(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.autoClear = false
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const scene = new T.Scene()
  scene.background = new T.Color(0xbed6e9)
  scene.fog = new T.FogExp2(0xe6b398, 0.0045)
  const camera = new T.PerspectiveCamera(70, 1, 0.04, 410)
  camera.position.set(0, 1.66, 12)
  camera.rotation.order = 'YXZ'
  const sun = new T.DirectionalLight(0xffebd0, 1.16)
  sun.position.set(-17, 39, 13)
  sun.target.position.set(0, 0, 2)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 22, bottom: -22, near: 1, far: 96 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.00016
  sun.shadow.normalBias = 0.023
  const fill = new T.HemisphereLight(0xefeaff, 0xe8c3a3, 1.29)
  scene.add(fill, sun, sun.target)
  const hall = new T.Group()
  scene.add(hall)
  // The supplied photo is taken slightly to the left of the centre of the lane.
  hall.rotation.y = hallYaw
  hall.position.set(hallX, 0, hallZ)
  const ambient = new T.PointLight(0xffdfb6, 64, 18, 1.48)
  ambient.position.set(-1.5, 4.8, -0.79)
  const cyan = new T.PointLight(0xc0f5ff, 2.7, 3, 1.7)
  cyan.position.set(0, 1.5, 9.23)
  hall.add(ambient, cyan)
  const arena = createArena(hall)
  let customMap,
    customProp,
    hover = ''
  function replace(role, model) {
    if (role === 'map') {
      if (customMap) disposeLocalModel(customMap)
      customMap = model
      hall.visible = !model
      if (model) scene.add(model)
      hover = ''
      return
    }
    prop.setCustom(model)
    if (customProp) disposeLocalModel(customProp)
    customProp = model
  }
  function target(point) {
    hover = customMap ? '' : arena.interact(camera, point)
    return hover
  }
  function refresh(s, settings, phase) {
    if (hall.visible) arena.refresh(s, settings, phase, hover)
  }
  const hands = new T.Scene()
  const handsCamera = new T.PerspectiveCamera(60, 1, 0.005, 10)
  const key = new T.DirectionalLight(0xfff4de, 2.2)
  key.position.set(-3, 4, -1)
  const rim = new T.DirectionalLight(0xb1daff, 1.05)
  rim.position.set(2, 1, -3)
  const prop = createViewmodel()
  const handed = new T.Group()
  handed.add(prop.group)
  hands.add(handed, new T.HemisphereLight(0xeaf5ff, 0xd7ad98, 1.9), key, rim)
  let quality = 1
  function resize(q = quality) {
    quality = q
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    const a = w / h
    camera.aspect = handsCamera.aspect = a
    handsCamera.fov = T.MathUtils.radToDeg(
      2 * Math.atan(Math.tan(Math.PI / 6) * Math.min(1.7, Math.max(1, 1.52 / a))),
    )
    handsCamera.updateProjectionMatrix()
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(
      Math.min([1, 1.5, 2][q], window.devicePixelRatio, Math.sqrt(([1.5, 3.1, 6][q] * 1e6) / (w * h))),
    )
    renderer.setSize(w, h, false)
    renderer.shadowMap.enabled = quality > 0
  }
  resize()
  window.addEventListener('resize', () => resize())
  function render(dt, time, motion) {
    const fov =
      77 + Math.min(12, Math.max(0, (1.56 - camera.aspect) * 32)) - motion.ads * 7 + motion.sprint * 3.5
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    handed.scale.x = motion.left ? -1 : 1
    prop.update(dt, time, motion)
    renderer.clear()
    renderer.render(scene, camera)
    renderer.clearDepth()
    renderer.render(hands, handsCamera)
  }
  return { scene, camera, renderer, render, prop, resize, replace, target, refresh, worldMesh: hall }
}
