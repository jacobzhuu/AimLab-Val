import * as T from 'three'

// The stage props share buffers with the two first-person devices. A fallen
// prop has its own transform, so there is no second animation or material load.
export function createMarker(scene, prop) {
  const ring = new T.RingGeometry(0.25, 0.27, 6)
  const source = [prop.group.getObjectByName('Garnet'), prop.group.getObjectByName('Solstice')]
  const drops = source.map((part, i) => {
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
    for (const child of part.children) item.add(child.clone())
    item.visible = true
    item.scale.setScalar(i ? 0.00087 : 0.00058)
    item.rotation.set(0, 1.21, Math.PI / 2, 'YXZ')
    const bounds = new T.Box3().setFromObject(item)
    const center = bounds.getCenter(new T.Vector3())
    item.position.set(-center.x, 0.035 - bounds.min.y, -center.z)
    group.add(signal, item)
    return { group, material, item, baseY: item.position.y, id: i + 1 }
  })
  return {
    put(slot, position, feet, yaw) {
      const drop = drops[slot - 1]
      if (!drop) return false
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
      if (drops[slot - 1]) drops[slot - 1].group.visible = false
    },
    update(time) {
      for (const { group, material, item, baseY } of drops) {
        if (!group.visible) continue
        material.opacity = 0.75 + 0.18 * Math.sin(time * 3)
        item.position.y = baseY + 0.009 * Math.sin(time * 3)
      }
    },
    reset() {
      for (const { group } of drops) group.visible = false
    },
  }
}
