import { Box3, Group, LoadingManager, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js'

const embedded = /^data:(image\/(png|jpeg|webp)|application\/(octet-stream|gltf-buffer));base64,/i
const externalError = '请将贴图和几何数据嵌入 GLB 文件，不支持外部链接。'
const compressed = /^(?:KHR_draco_mesh_compression|(?:KHR|EXT)_meshopt_compression|KHR_texture_basisu)$/

// Inspect the JSON before GLTFLoader can start resolving any dependencies.
function checkContainer(bytes) {
  const view = new DataView(bytes)
  const uint = (offset) => view.getUint32(offset, true)
  if (
    bytes.byteLength < 20 ||
    uint(0) !== 0x46546c67 ||
    uint(4) !== 2 ||
    uint(8) !== bytes.byteLength ||
    uint(16) !== 0x4e4f534a ||
    uint(12) % 4 ||
    uint(12) > bytes.byteLength - 20
  )
    throw new Error('请选择完整的 GLB 2.0 二进制模型。')
  const end = 20 + uint(12)
  if (
    end !== bytes.byteLength &&
    (end + 8 > bytes.byteLength || uint(end + 4) !== 0x004e4942 || uint(end) !== bytes.byteLength - end - 8)
  )
    throw new Error('GLB 数据块不完整，请重新导出。')
  let doc
  try {
    doc = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, uint(12))))
  } catch {
    throw new Error('无法读取 GLB 模型信息。')
  }
  if (doc?.asset?.version !== '2.0' || !doc.meshes?.length || !doc.scenes?.length)
    throw new Error('模型中没有可显示的 GLB 2.0 场景。')
  for (const key of ['extensionsUsed', 'extensionsRequired', 'images', 'buffers']) {
    if (doc[key] !== undefined && !Array.isArray(doc[key])) throw new Error('GLB 资源列表格式错误。')
  }
  if ([...(doc.extensionsUsed || []), ...(doc.extensionsRequired || [])].some((k) => compressed.test(k)))
    throw new Error('请关闭 Draco、Meshopt 或 KTX2 压缩后重新导出。')
  for (const asset of [...(doc.buffers || []), ...(doc.images || [])]) {
    if (!asset || typeof asset !== 'object') throw new Error('GLB 资源信息不完整。')
    if (asset.uri !== undefined && (typeof asset.uri !== 'string' || !embedded.test(asset.uri)))
      throw new Error(externalError)
  }
  if (
    doc.images?.some(
      (image) => image.bufferView !== undefined && !/^image\/(png|jpeg|webp)$/i.test(image.mimeType),
    )
  )
    throw new Error('内嵌贴图请使用 PNG、JPEG 或 WebP。')
}

const owners = new WeakMap()

export async function loadLocalModel(file, role) {
  if (!['map', 'prop', 'side', 'melee', 'bot'].includes(role)) throw new Error('请选择地图、手持模型或靶机。')
  if (!file || !/\.glb$/i.test(file.name)) throw new Error('请选择 .glb 文件。')
  const bytes = await file.arrayBuffer().catch(() => {
    throw new Error('无法读取所选文件。')
  })
  checkContainer(bytes)
  const manager = new LoadingManager()
  // Embedded image buffer views become temporary object URLs in Three.js.
  manager.setURLModifier((url) => {
    if (url.startsWith('blob:') || embedded.test(url)) return url
    throw new Error(externalError)
  })
  let badTexture = false
  manager.onError = () => {
    badTexture = true
  }
  const model = new Group()
  owners.set(model, { count: 1 })
  try {
    const { scene } = await new GLTFLoader(manager).parseAsync(bytes, '')
    model.add(scene)
    if (badTexture) throw new Error()
    let geometry = false
    scene.traverse((node) => {
      if (node.isLight) node.visible = false
      if (!node.isMesh) return
      geometry = true
      node.castShadow = node.receiveShadow = role === 'map' || role === 'bot'
    })
    if (!geometry) throw new Error()
    if (role !== 'map') {
      const bounds = new Box3().setFromObject(scene, true)
      const size = bounds.getSize(new Vector3())
      const center = bounds.getCenter(new Vector3())
      if (bounds.isEmpty() || !Number.isFinite(size.length())) throw new Error()
      // Leave the outer group at identity so game movement never resets the fit.
      const bot = role === 'bot'
      if ((bot ? size.y : size.z) <= 0) throw new Error()
      const length = { prop: 1420, side: 530, melee: 660 }[role]
      const scale = bot ? 2.35 / size.y : Math.min(length / size.z, 310 / size.y, 300 / size.x)
      scene.scale.setScalar(scale)
      if (bot) center.y = bounds.min.y
      scene.position.copy(center).multiplyScalar(-scale)
      if (!bot) scene.position.z -= { prop: 250, side: 124, melee: 195 }[role]
    }
    model.updateMatrixWorld(true)
    return model
  } catch {
    disposeLocalModel(model)
    throw new Error('模型或贴图解析失败，请检查默认场景、尺寸和内嵌资源。')
  }
}

// Skeletons have independent poses; geometry, materials and bitmaps are shared.
export function cloneLocalModel(model) {
  const owner = owners.get(model)
  if (!owner) throw new Error('请重新载入模型。')
  const copy = cloneRig(model)
  owner.count++
  owners.set(copy, owner)
  return copy
}

export function disposeLocalModel(model) {
  const owner = owners.get(model)
  if (!owner) return
  owners.delete(model)
  model.removeFromParent()
  const last = --owner.count === 0
  const shared = new Set()
  const images = new Set()
  model.traverse((child) => {
    child.skeleton?.dispose()
    if (child.isInstancedMesh) child.dispose()
    if (!last || !child.geometry) return
    shared.add(child.geometry)
    for (const material of [child.material].flat()) {
      shared.add(material)
      for (const texture of Object.values(material)) {
        if (!texture?.isTexture) continue
        shared.add(texture)
        if (texture.image?.close) images.add(texture.image)
      }
    }
  })
  for (const resource of shared) resource.dispose()
  for (const image of images) image.close()
}
