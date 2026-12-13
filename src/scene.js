import * as T from 'three'
import { createArena } from './arena.js'
import { createSkyline } from './skyline.js'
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
  scene.background = new T.Color(0xace2fe)
  scene.fog = new T.FogExp2(0xbcd9ee, 0.005)
  const camera = new T.PerspectiveCamera(66, 1, 0.04, 410)
  camera.position.set(0, 1.8, 12)
  camera.rotation.order = 'YXZ'
  const sun = new T.DirectionalLight(0xffefd9, 2.42)
  sun.position.set(-25, 38, 7)
  sun.target.position.set(0, 0, -5)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -33, right: 33, top: 31, bottom: -31, near: 1, far: 96 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.00016
  sun.shadow.normalBias = 0.023
  const fill = new T.HemisphereLight(0xd9eaff, 0xf2dfd1, 1.92)
  scene.add(fill, sun, sun.target)
  const sky = createSkyline(scene)
  const arena = createArena(scene)
  const hands = new T.Scene()
  const handsCamera = new T.PerspectiveCamera(60, 1, 0.005, 10)
  const key = new T.DirectionalLight(0xfff4de, 2.2)
  key.position.set(-3, 4, -1)
  const rim = new T.DirectionalLight(0xb1daff, 1.05)
  rim.position.set(2, 1, -3)
  const prop = createViewmodel()
  hands.add(prop.group, new T.HemisphereLight(0xeaf5ff, 0xd7ad98, 1.9), key, rim)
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
      66 + Math.min(10, Math.max(0, (1.56 - camera.aspect) * 32)) - motion.ads * 22 + motion.sprint * 3.5
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    sky(dt, time)
    arena.update(time)
    prop.update(dt, time, motion)
    renderer.clear()
    renderer.render(scene, camera)
    renderer.clearDepth()
    renderer.render(hands, handsCamera)
  }
  return { scene, camera, renderer, render, prop, resize, worldMesh: arena.worldMesh }
}
