import * as T from 'three'
import { createFlowMesh } from './flow.js'
import { gloveGrade } from './gloveGrade.js'

const actionLead = { equip: 3, reload: 4 }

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

export function createFramePlayer(clips, decode = decodeFrame, { actionsOnly = false } = {}) {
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
    entry = { id, clip, phase, i, pending: true }
    pool.set(key, entry)
    entry.ready = decode(clip.frames[i], clip.rects?.[i]).then(image => {
      if (disposed || (actionsOnly && !active && i >= actionLead[phase])) {
        pool.delete(key)
        image.close?.()
      } else entry.image = image
    }, () => { entry.failed = true }).finally(() => { entry.pending = false })
    return entry
  }
  function prepare(id, stillOnly = false) {
    if (!clips[id]?.idle) return
    if (actionsOnly) {
      const ready = []
      for (const [phase, count] of Object.entries(actionLead)) {
        for (let i = 0; i < count; i++) ready.push(get(id, phase, i)?.ready)
      }
      return Promise.all(ready)
    }
    const still = get(id, 'idle', 0)
    if (stillOnly) return still?.ready
    for (let n = 0; n < 3; n++) get(id, 'equip', n)
    get(id, 'reload', 0)
    return still?.ready
  }
  function sample(state) {
    const { id, phase } = state
    if (disposed || !state.allowFrames || !clips[id]?.idle || (actionsOnly && phase === 'idle')) {
      if (actionsOnly && active) {
        for (const [key, item] of cache) {
          if (item.pending || item.i < actionLead[item.phase]) continue
          item.image?.close?.()
          cache.delete(key)
        }
      }
      cursor = -1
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
      if (!last && !actionsOnly) {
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
    } else if (!actionsOnly) {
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

function actionMaterial() {
  return new T.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { uFrame: { value: null }, uPixel: { value: new T.Vector2() } },
    vertexShader: `
      varying vec2 vFrame;
      void main() {
        vFrame = vec2(uv.x, 1.0 - uv.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    // Source bytes and the screen are both sRGB. Leave alpha and the
    // silhouette alone while restoring fine contrast in the upscaled MOV.
    fragmentShader: `
      uniform sampler2D uFrame;
      uniform vec2 uPixel;
      varying vec2 vFrame;
      ${gloveGrade}
      void main() {
        vec4 src = texture2D(uFrame, vFrame);
        if (src.a == 0.0) discard;
        vec2 dx = vec2(2.5 * uPixel.x, 0.0);
        vec2 dy = vec2(0.0, 2.5 * uPixel.y);
        vec4 soft = 0.25 * (texture2D(uFrame, vFrame + dx) + texture2D(uFrame, vFrame - dx)
                          + texture2D(uFrame, vFrame + dy) + texture2D(uFrame, vFrame - dy));
        float inside = smoothstep(0.94, 0.998, min(src.a, soft.a));
        float detail = dot(src.rgb - soft.rgb, vec3(0.2126, 0.7152, 0.0722));
        float gain = inside * (1.0 - smoothstep(0.05, 0.18, abs(detail)));
        vec3 color = gradeGloves(src.rgb, mix(src.rgb, soft.rgb, 0.65 * inside));
        gl_FragColor = vec4(clamp(color + gain * clamp(detail, -0.05, 0.05), 0.0, 1.0), src.a);
      }
    `,
  })
}

export function createRecordedLayer(clips, decode = decodeFrame, preloadRenderer) {
  if (!Object.keys(clips).length) return null
  const player = createFramePlayer(clips, decode, { actionsOnly: true })
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
  camera.position.z = 1
  let map
  const mesh = createFlowMesh()
  const quad = new T.Mesh(mesh.geometry, actionMaterial())
  const uniforms = quad.material.uniforms
  scene.add(quad)
  // Force the first pipeline and texture allocation behind the loading
  // screen. The regular first frame clears both buffers immediately after.
  if (preloadRenderer) {
    const pixel = new T.DataTexture(new Uint8Array(4), 1, 1)
    pixel.needsUpdate = true
    uniforms.uFrame.value = pixel
    quad.scale.set(.001, .001, 1)
    preloadRenderer.render(scene, camera)
    uniforms.uFrame.value = null
    pixel.dispose()
  }
  function draw(renderer, state) {
    const image = player.sample(state)
    if (!image) {
      map?.dispose()
      map = uniforms.uFrame.value = null
      return false
    }
    const { clip, i } = player.displayed
    if (map?.image !== image) {
      // WebGL2 texture storage is immutable. Consecutive tight crops
      // can have different dimensions, so retire the old storage first.
      map?.dispose()
      map = new T.Texture(image)
      map.flipY = false
      map.generateMipmaps = false
      map.minFilter = map.magFilter = T.LinearFilter
      map.needsUpdate = true
      uniforms.uFrame.value = map
      uniforms.uPixel.value.set(1 / image.width, 1 / image.height)
    }
    const rect = clip.rects?.[i] ?? [0, 0, clip.width, clip.height]
    if (!state.holdLast) {
      const elapsed = state.phase === 'idle' ? state.idleTime : state.progress * (clip.end - clip.start)
      mesh.update(clip, i, elapsed, rect)
    }
    const [x, y, w, h] = frameTransform(clip.width, clip.height, rect, state.aspect)
    quad.position.set(x, y, 0)
    quad.scale.set(w, h, 1)
    renderer.render(scene, camera)
    return true
  }
  function dispose() {
    player.dispose()
    map?.dispose()
    quad.material.dispose()
    mesh.dispose()
  }
  return { prepare: player.prepare, draw, dispose }
}
