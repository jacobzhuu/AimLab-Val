import * as T from 'three'
import { phases } from '../assets/first-person/catalog.js'

async function decodeFrame(src) {
  const image = new Image()
  image.src = src
  await image.decode()
  if (image.naturalWidth !== 1920 || image.naturalHeight !== 1080)
    throw Error('Expected a full 1920 × 1080 frame')
  return image
}

// Limit decoded RGBA frames, including pending requests. The decoder only
// populates its own entry. It has no access to the current draw target.
export function createFramePlayer(clips, decode = decodeFrame) {
  const cache = new Map()
  const limit = 12
  let active, last, disabled
  const sets = Object.fromEntries(Object.entries(clips).filter(([, set]) => phases.every(key => set[key])))
  function get(src) {
    let item = cache.get(src)
    if (item) {
      cache.delete(src)
      cache.set(src, item)
      return item.image
    }
    if (cache.size >= limit) {
      let oldest
      for (const [url, entry] of cache) {
        if (entry.pending) continue
        oldest = url
        break
      }
      if (!oldest) return
      cache.delete(oldest)
    }
    item = { pending: true }
    cache.set(src, item)
    decode(src).then((image) => { item.image = image }, () => { item.failed = true })
      .finally(() => { item.pending = false })
  }
  function prepare(id) {
    const set = sets[id]
    if (!set) return
    for (const key of phases) get(set[key].frames[0])
    for (const src of set.equip.frames.slice(1, 3)) get(src)
  }
  function sample(state) {
    const set = sets[state.id]
    const clip = state.allowFrames && set?.[state.phase]
    const idle = state.phase === 'idle'
    if (active !== clip) {
      active = clip
      last = null
      disabled = false
    }
    if (!clip || disabled) return null
    const { frames, fps } = clip
    const count = frames.length
    const i = idle ? Math.floor(state.idleTime * fps) % count : Math.min(count - 1, Math.floor(state.progress * count))
    const current = get(frames[i])
    // A low-rate frame can cross the start of an action. A cached earlier
    // sample from this same clip is safe to hold until the requested decode.
    if (!idle && !current && !last) {
      for (let j = i - 1; j >= 0 && i - j <= 4 && !last; j--) last = cache.get(frames[j])?.image
    }
    // Missing an action's entry frame keeps the existing 3D track for that
    // whole action. A delayed decode must never take it over mid-gesture.
    if ((!current && !last && !idle) || cache.get(frames[i])?.failed) {
      disabled = true
      return null
    }
    if (current) last = current
    const ahead = idle ? 2 : 4
    for (let j = 1; j <= ahead && j < count && (idle || i + j < count); j++) get(frames[(i + j) % count])
    if (idle) {
      get(set.unequip.frames[0])
      get(set.unequip.frames[1])
      get(set.reload.frames[0])
      get(set.reload.frames[1])
    } else get(set.idle.frames[0])
    return last
  }
  return { prepare, sample }
}

// Full-canvas, unlit overlay, drawn in place of the hand pass. Preserve
// the capture framing and let the game HUD remain above the WebGL canvas.
export function createRecordedLayer(clips) {
  if (!Object.keys(clips).length) return null
  const player = createFramePlayer(clips)
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
  camera.position.z = 1
  const map = new T.Texture()
  map.colorSpace = T.SRGBColorSpace
  map.generateMipmaps = false
  map.minFilter = map.magFilter = T.LinearFilter
  scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({
    map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
  })))
  function draw(renderer, state) {
    const image = player.sample(state)
    if (!image) return false
    if (map.image !== image) {
      map.image = image
      map.needsUpdate = true
    }
    renderer.render(scene, camera)
    return true
  }
  return { prepare: player.prepare, draw }
}
