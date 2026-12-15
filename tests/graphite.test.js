import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Group, PerspectiveCamera, Scene, Vector3 } from 'three'
import { weapons } from '../src/gameplay/arsenal.js'
import { createViewmodel } from '../src/viewmodel/viewmodel.js'
import { createMarker } from '../src/viewmodel/marker.js'
import { poseAge, projectEquip, stowDuration } from '../src/viewmodel/equipMotion.js'
import { reloadCues } from '../src/viewmodel/gestureCues.js'

function rig() {
  const previous = globalThis.document
  const ctx = { fillRect() {}, clearRect() {}, fillText() {}, createRadialGradient: () => ({ addColorStop() {} }) }
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  try {
    return createViewmodel()
  } finally {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  }
}

const prop = rig()
function pose(w, motion = {}, scale = 1) {
  prop.update(1 / 60, 0, { slot: w.slot, weaponId: w.id, equipDuration: w.equip, ...motion }, scale)
  prop.group.updateMatrixWorld(true)
  return prop.equipped()[w.slot - 1]
}

test('every store entry has its own cached shell, with only the selected model visible', () => {
  const signatures = new Set()
  const models = new Map()
  for (const w of weapons) {
    const model = pose(w)
    const shown = new Set()
    prop.group.traverseVisible((o) => shown.add(o))
    assert.deepEqual(prop.equipped().filter((item) => shown.has(item)), [model])
    assert.equal(model.name, 'Graphite / ' + w.id)
    let vertices = 0
    model.traverseVisible(({ geometry }) => {
      if (!geometry) return
      vertices += geometry.attributes.position.count
      for (const attr of Object.values(geometry.attributes)) assert.ok(attr.array.every(Number.isFinite))
    })
    const extent = model.children[0].geometry
    extent.computeBoundingBox()
    signatures.add([vertices, extent.boundingBox.min.z, extent.boundingBox.max.x].join('/'))
    assert.ok(vertices > 5000 && vertices < 60000, w.id + ' ' + vertices)
    models.set(w.id, model)
    for (const motion of [{ equipAge: 0.3 }, { inspect: 0.3 }, { reload: 0.4 }, { shotAge: 0.04, recoil: 0.8 }]) {
      assert.equal(pose(w, motion), model)
      model.traverse((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
    }
    pose(w, { storm: 1, blades: 5 })
    assert.equal(model.visible, false)
  }
  assert.equal(signatures.size, weapons.length)
  for (const w of weapons) assert.equal(pose(w), models.get(w.id))
})

test('centred zoom keeps all projected vertices below the reticle across hand camera aspect ratios', () => {
  const point = new Vector3()
  for (const aspect of [16 / 9, 4 / 3, 9 / 16]) {
    const scale = Math.min(1.7, Math.max(1, 1.52 / aspect))
    const fov = 360 / Math.PI * Math.atan(Math.tan(Math.PI / 6) * scale)
    const camera = new PerspectiveCamera(fov, aspect, 0.005, 10)
    for (const w of weapons.filter((entry) => entry.zoom > 1)) {
      for (const shotAge of [0.01, Infinity]) {
        pose(w, { ads: 1, shotAge, recoil: shotAge < 1 ? 0.93 : 0 }, scale)
        let clearance = Infinity
        prop.group.traverseVisible((mesh) => {
          if (!mesh.isMesh) return
          const p = mesh.geometry.attributes.position
          for (let i = 0; i < p.count; i++) {
            point.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld).project(camera)
            if (Math.abs(point.z) <= 1 && Math.abs(point.x) <= 1)
              clearance = Math.min(clearance, -point.y / 2)
          }
        })
        const lowerEdge = w.id === 'warden' ? 0.207 : 0.074
        assert.ok(clearance > lowerEdge - 0.011 && clearance < lowerEdge + 0.006, w.id + ' ' + clearance)
      }
    }
  }
})

test('drawing and reload beats follow the actual duration up to input readiness', () => {
  for (const w of weapons) {
    const m = { slot: w.slot, equipAge: 0, equipDuration: w.equip }
    const cues = []
    const cue = (name) => cues.push(name)
    for (let t = 0; t < w.equip + 1 / 30; t += 1 / 30) projectEquip(m, Math.max(0, w.equip - t), cue)
    assert.equal(m.equipAge, Infinity)
    m.equipAge = stowDuration
    assert.equal(poseAge(m), stowDuration)
    m.equipAge = w.equip
    assert.ok(Math.abs(poseAge(m) - (w.slot === 1 ? 1 : 0.75)) < 1e-9)
    for (let t = 0; t < w.refill; t += 1 / 30) reloadCues(w.slot, t, t + 1 / 30, cue, w.refill)
    assert.deepEqual(cues, [
      'equipLift', 'equipSnap', 'equipSettle', 'reloadLift', 'reloadTurn', 'reloadSnap', 'reloadReturn',
    ], w.id)
  }
})

test('imports and legacy finishes stay with the original pair, even when a drop precedes a draw', () => {
  const scene = new Scene()
  const marker = createMarker(scene, prop)
  const alias = { vandal: 'Garnet', classic: 'Solstice' }
  for (const [id, name] of Object.entries(alias)) {
    const w = weapons.find((entry) => entry.id === id)
    const role = w.slot === 1 ? 'prop' : 'side'
    assert.equal(pose(w, { legacySkin: true }).name, name)
    const imported = new Group()
    prop.setCustom(imported, role)
    assert.equal(pose(w), imported)
    const alt = weapons.find((entry) => entry.id !== id && entry.slot === w.slot)
    assert.ok(marker.put(w.slot, new Vector3(), 0, 0, alt.id))
    const held = pose(alt, { legacySkin: true })
    assert.equal(prop.gallery()[w.slot - 1], imported)
    const dropped = scene.getObjectByName(held.name)
    assert.equal(dropped.children[0].geometry, held.children[0].geometry)
    assert.notEqual(held, dropped)
    assert.notEqual(held, imported)
    prop.setCustom(null, role)
    assert.equal(pose(w).name, 'Graphite / ' + id)
    marker.collect(w.slot)
  }
})

test('dropping mid-handoff keeps the moving insert attached to the floor copy', () => {
  const scene = new Scene()
  const marker = createMarker(scene, prop)
  for (const w of weapons) {
    const model = pose(w)
    const name = w.slot === 1 ? 'Power cell' : 'Badge'
    const insert = model.getObjectByName(name)
    const rest = insert.position.clone()
    pose(w, { reload: w.slot === 1 ? 0.36 : 0.45 })
    const carrying = insert.position.clone()
    assert.ok(carrying.distanceTo(rest) > 100, w.id)
    marker.put(w.slot, new Vector3(), 0, 0, w.id)
    assert.deepEqual(scene.getObjectByName(name).position, rest)
    assert.deepEqual(insert.position, carrying)
    marker.reset()
    assert.equal(scene.getObjectByName(name), undefined)
  }
})

test('reusing a drop at a new position does not displace the floor model', () => {
  const scene = new Scene()
  const marker = createMarker(scene, prop)
  for (const w of weapons) {
    pose(w)
    marker.put(w.slot, new Vector3(12, 3, -47), 1.34, 1.7, w.id)
    scene.updateMatrixWorld(true)
    marker.collect(w.slot)
    marker.put(w.slot, new Vector3(1, 1.66, 3), 0, 0, w.id)
    scene.updateMatrixWorld(true)
    const model = scene.getObjectByName('Graphite / ' + w.id)
    const bounds = new Box3().setFromObject(model)
    const center = bounds.getCenter(new Vector3())
    assert.ok(Math.abs(center.x - 1) < 1e-6 && Math.abs(center.z - 2.69) < 1e-6, w.id)
    assert.ok(Math.abs(bounds.min.y - 0.035) < 1e-6, w.id)
    marker.reset()
  }
})
