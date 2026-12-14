import { BufferGeometry, Float32BufferAttribute, FrontSide, Mesh, MeshBasicMaterial, Vector3 } from 'three'

export function isWindows(platform = globalThis.navigator) {
  const os = platform?.userAgentData?.platform || platform?.platform || ''
  return /^(Windows|Win32|Win64)$/i.test(os)
}

// Locked mouse motion also generates pointermove. The latter is needed only
// for touch/pen drags, and must never be added to the mouse delta a second time.
export function setDragListener(canvas, handler, mode) {
  if (mode === 'raw' || mode === 'standard') canvas.removeEventListener('pointermove', handler)
  else canvas.addEventListener('pointermove', handler)
}

// Write depth once for large occluders before running the textured, shadowed
// materials. The full colour pass keeps its original order and depth test.
export function hallDepth(hall, walls) {
  const positions = []
  const a = new Vector3()
  const b = new Vector3()
  const c = new Vector3()
  hall.updateWorldMatrix(true, true)
  for (const root of walls) {
    root.traverseVisible((mesh) => {
      // Only the built-in batches baked directly into hall coordinates.
      if (!mesh.isMesh || mesh.isInstancedMesh || !mesh.matrixWorld.equals(hall.matrixWorld)) return
      const material = mesh.material
      if (material.side !== FrontSide || material.transparent || !material.depthWrite) return
      const { index, attributes } = mesh.geometry
      const pos = attributes.position
      if (!index) return
      for (let i = 0; i < index.count; i += 3) {
        a.fromBufferAttribute(pos, index.getX(i))
        b.fromBufferAttribute(pos, index.getX(i + 1))
        c.fromBufferAttribute(pos, index.getX(i + 2))
        // The cross product has length 2 * area. Skip faces below 0.5 m².
        if (b.sub(a).cross(c.sub(a)).lengthSq() < 1) continue
        for (let j = i; j < i + 3; j++) {
          const id = index.getX(j)
          positions.push(pos.getX(id), pos.getY(id), pos.getZ(id))
        }
      }
    })
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  const depth = new Mesh(geometry, new MeshBasicMaterial({ colorWrite: false, fog: false }))
  // A sibling keeps this render-only mesh out of the hall's collision tree.
  depth.matrixAutoUpdate = false
  depth.matrix.copy(hall.matrix)
  depth.renderOrder = -1
  return depth
}
