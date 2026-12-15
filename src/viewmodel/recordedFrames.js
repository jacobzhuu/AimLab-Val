import * as T from 'three'

async function decodeFrame(src, rect) {
  let image
  if (typeof createImageBitmap === 'function') {
    const comma = src.indexOf(',')
    let blob
    if (src.startsWith('data:') && Uint8Array.fromBase64) {
      blob = new Blob([Uint8Array.fromBase64(src.slice(comma + 1))], { type: src.slice(5, src.indexOf(';')) })
    } else {
      blob = await (await fetch(src)).blob()
    }
    // Preserve the native scan lines. The quad handles bitmap UV orientation
    // without making the decoder flip a multi-megapixel image for each frame.
    image = await createImageBitmap(blob, { premultiplyAlpha: 'none' })
  } else {
    image = new Image()
    image.src = src
    await image.decode()
  }
  if (rect && (image.width !== rect[2] || image.height !== rect[3])) {
    image.close?.()
    throw Error('Frame does not match the recorded rectangle')
  }
  return image
}

export function frameIndex(clip, state) {
  const { frames, times, fps } = clip
  const idle = state.phase === 'idle'
  const duration = times ? clip.end - clip.start : frames.length / fps
  // A short hold at a hard edit is not a seamless breathing loop.
  const time = idle ? (times ? state.idleTime : state.idleTime % duration) : state.progress * duration
  if (!times) return Math.min(frames.length - 1, Math.floor(time * fps))
  let lo = 0, hi = times.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (times[mid] <= time + 1e-9) lo = mid + 1
    else hi = mid
  }
  return Math.max(0, lo - 1)
}

export function createFramePlayer(clips, decode = decodeFrame) {
  const cache = new Map()
  const stills = new Map()
  let last, active, cursor = -1, disposed = false
  // First poses are shared across actions. A separate, bounded cache holds
  // short lookahead windows. Never evict a pending or on-screen bitmap.
  function get(id, phase, i) {
    const clip = clips[id]?.[phase]
    if (!clip || i >= clip.frames.length || disposed) return
    const key = id + '/' + phase + '/' + i
    const pool = phase === 'idle' && i === 0 ? stills : cache
    let entry = pool.get(key)
    if (entry) {
      pool.delete(key)
      pool.set(key, entry)
      return entry
    }
    if (pool === cache && cache.size >= 12) {
      for (const [oldKey, item] of cache) {
        if (item.pending || item === last) continue
        item.image?.close?.()
        cache.delete(oldKey)
        break
      }
      if (cache.size >= 12) return
    }
    entry = { id, clip, i, pending: true }
    pool.set(key, entry)
    entry.ready = decode(clip.frames[i], clip.rects?.[i]).then(image => {
      if (disposed) image.close?.()
      else entry.image = image
    }, () => { entry.failed = true }).finally(() => { entry.pending = false })
    return entry
  }
  function prepare(id, stillOnly = false) {
    if (!clips[id]?.idle) return
    const still = get(id, 'idle', 0)
    if (stillOnly) return still?.ready
    for (let n = 0; n < 3; n++) get(id, 'equip', n)
    get(id, 'reload', 0)
    return still?.ready
  }
  function sample(state) {
    const { id, phase } = state
    if (disposed || !state.allowFrames || !clips[id]?.idle) {
      active = last = null
      return null
    }
    if (state.holdLast && last?.id === id) return last.image
    const clip = clips[id][phase]
    if (!clip) return null
    const i = frameIndex(clip, state)
    const idle = phase === 'idle'
    if (active !== clip || (last?.clip === clip && last.i > i)) {
      active = clip
      last = null
    }
    const current = get(id, phase, i)
    if (current?.image) last = current
    else {
      // A decoder can lag behind two or more exposures. Advance to the
      // newest available exposure, without ever moving backwards.
      const after = last?.clip === clip ? last.i : -1
      for (let j = i-1; j > after && i-j <= 12; j--) {
        const prior = cache.get(id + '/' + phase + '/' + j)
        if (prior?.image) { last = prior; break }
      }
      if (!last) {
        const still = get(id, 'idle', 0)
        if (still?.image) last = still
      }
    }
    if (cursor !== i) {
      cursor = i
      // Retire past exposures before scheduling more large bitmaps. Keep
      // the displayed frame until its successor is actually ready.
      for (const [key, item] of cache) {
        if (item === last || item.pending || item.clip !== clip || item.i >= i) continue
        item.image?.close?.()
        cache.delete(key)
      }
    }
    for (let j = 1; j <= (idle ? 3 : 6) && i+j < clip.frames.length; j++) get(id, phase, i+j)
    if (idle) {
      for (let j = 0; j < 4; j++) get(id, 'reload', j)
    } else {
      get(id, 'idle', 0)
      if (clip.frames.length - i <= 6) {
        for (let j = 1; j <= 4; j++) get(id, 'idle', j)
      }
    }
    return last?.image ?? null
  }
  function dispose() {
    disposed = true
    for (const pool of [cache, stills]) {
      for (const entry of pool.values()) entry.image?.close?.()
      pool.clear()
    }
    active = last = null
  }
  return { prepare, sample, dispose, get displayed() { return last } }
}

// One screen-aligned, unlit quad at the source rectangle. A wider viewport
// adds space on the left. Narrow screens preserve scale and crop horizontally.
export function frameTransform(width, height, [x, y, w, h], aspect = width / height) {
  const view = height * aspect
  const extra = view - width
  const left = extra > 0 ? extra : extra / 2
  return [(2 * (x + left) + w) / view - 1, 1 - (2 * y + h) / height, w / view, h / height]
}

export function createRecordedLayer(clips) {
  if (!Object.keys(clips).length) return null
  const player = createFramePlayer(clips)
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
  camera.position.z = 1
  let map
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
  }))
  scene.add(quad)
  // Low priority warmup keeps all first poses available for rapid buys.
  let timer
  const ids = Object.keys(clips)
  async function warm() {
    if (!ids.length) return
    await player.prepare(ids.shift(), true)
    timer = setTimeout(warm, 70)
  }
  timer = setTimeout(warm, 150)
  function draw(renderer, state) {
    const image = player.sample(state)
    if (!image) return false
    const { clip, i } = player.displayed
    if (map?.image !== image) {
      // WebGL2 texture storage is immutable. Consecutive tight crops
      // can have different dimensions, so retire the old storage first.
      map?.dispose()
      map = new T.Texture(image)
      if (typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap) {
        map.repeat.y = -1
        map.offset.y = 1
      }
      map.colorSpace = T.SRGBColorSpace
      map.generateMipmaps = false
      map.minFilter = map.magFilter = T.LinearFilter
      map.needsUpdate = true
      quad.material.map = map
    }
    const rect = clip.rects?.[i] ?? [0, 0, clip.width, clip.height]
    const [x, y, w, h] = frameTransform(clip.width, clip.height, rect, state.aspect)
    quad.position.set(x, y, 0)
    quad.scale.set(w, h, 1)
    renderer.render(scene, camera)
    return true
  }
  function dispose() {
    ids.length = 0
    clearTimeout(timer)
    player.dispose()
    map?.dispose()
    quad.material.dispose()
    quad.geometry.dispose()
  }
  return { prepare: player.prepare, draw, dispose }
}
