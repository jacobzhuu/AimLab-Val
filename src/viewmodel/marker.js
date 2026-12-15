import * as T from 'three'
import { cloneLocalModel, disposeLocalModel } from '../imports.js'

// The stage props share buffers with the two first-person devices. A fallen
// prop has its own transform, so there is no second animation or material load.
export function createMarker(scene, prop) {
  const ring = new T.RingGeometry(0.25, 0.27, 6)
  const drops = [1, 2].map((id, i) => {
    const group = new T.Group()
    group.visible = false
    scene.add(group)
    const material = new T.MeshBasicMaterial({
      color: 0x71eaff,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
      side: T.DoubleSide,
    })
    const signal = new T.Mesh(ring, material)
    signal.rotation.x = -Math.PI / 2
    signal.position.y = 0.024
    signal.scale.setScalar(i ? 0.94 : 1.2)
    const item = new T.Group()
    item.scale.setScalar(i ? 0.00087 : 0.00058)
    item.rotation.set(0, 1.21, Math.PI / 2, 'YXZ')
    group.add(signal, item)
    return { group, material, item, baseY: 0, id }
  })
  function clear(drop) {
    drop.group.visible = false
    const model = drop.item.children[0]
    if (model) disposeLocalModel(model)
    drop.item.clear()
  }
  return {
    put(slot, position, feet, yaw, weaponId, legacySkin) {
      const drop = drops[slot - 1]
      if (!drop) return false
      const { item } = drop
      const source = prop.dropped(slot, weaponId, legacySkin)
      clear(drop)
      // The imported original can be replaced while its copy lies on
      // the ground. Keep its shared textures alive until pickup.
      const model = prop.isImported(source) ? cloneLocalModel(source) : source.clone()
      model.visible = true
      item.add(model)
      // Centre in drop-local space. A reused marker may still have the
      // previous drop's yaw and translation in its matrixWorld.
      drop.group.position.set(0, 0, 0)
      drop.group.rotation.y = 0
      drop.group.updateMatrixWorld(true)
      item.position.set(0, 0, 0)
      const bounds = new T.Box3().setFromObject(item)
      const center = bounds.getCenter(new T.Vector3())
      drop.baseY = 0.035 - bounds.min.y
      item.position.set(-center.x, drop.baseY, -center.z)
      drop.group.visible = true
      drop.group.position.set(position.x - 0.31 * Math.sin(yaw), feet, position.z - 0.31 * Math.cos(yaw))
      drop.group.rotation.y = yaw
      return true
    },
    missing(slot) {
      return !!drops[slot - 1]?.group.visible
    },
    near(p) {
      let closest = 1.45,
        id = 0
      for (const { group, id: slot } of drops) {
        if (!group.visible || Math.abs(p.y - 1.66 - group.position.y) > 1.1) continue
        const d = Math.hypot(p.x - group.position.x, p.z - group.position.z)
        if (d < closest) {
          id = slot
          closest = d
        }
      }
      return id
    },
    collect(slot) {
      const drop = drops[slot - 1]
      if (drop) clear(drop)
    },
    update(time) {
      for (const { group, material, item, baseY } of drops) {
        if (!group.visible) continue
        material.opacity = 0.75 + 0.18 * Math.sin(time * 3)
        item.position.y = baseY + 0.009 * Math.sin(time * 3)
      }
    },
    reset() {
      for (const drop of drops) clear(drop)
    },
  }
}
