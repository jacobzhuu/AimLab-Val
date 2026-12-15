import { DynamicDrawUsage, PlaneGeometry } from 'three'
import fields from '../assets/motion-flow/vectors.json' with { type: 'json' }

// A single exposure drives the material. Between capture timestamps, move
// each vertex along its measured track instead of blending two silhouettes.
// The grid is in *cropped* image coordinates, displacements in game pixels.
export function createFlowMesh() {
  const geometry = new PlaneGeometry(2, 2, fields.x, fields.y)
  const position = geometry.getAttribute('position').setUsage(DynamicDrawUsage)
  const rest = position.array.slice()
  const vectors = new Int8Array(position.count * 2)
  let active, previous, progress = 0
  const samples = []

  function update(clip, frameIndex, elapsedSeconds, rect) {
    if (active !== clip) {
      active = clip
      samples.length = 0
      // Duplicate exposures share one span, including the time originally
      // occupied by repeated frames in the recording.
      const track = fields.tracks[clip?.firstFrame]
      if (track) {
        samples.length = clip.times.length
        for (const sample of track) samples.fill(sample, sample[0], sample[1])
      }
    }
    const current = samples[frameIndex]
    if (!current || !Number.isFinite(elapsedSeconds) || elapsedSeconds <= clip.times[current[0]]) {
      if (progress) {
        position.array.set(rest)
        position.needsUpdate = true
      }
      previous = null
      progress = 0
      return
    }
    const [start, end, unit, bytes] = current
    const a = clip.times[start], b = clip.times[end]
    // On a late decode stop at the next exposure. Never extrapolate into
    // the next pose, even when the game clock has advanced several frames.
    const t = Math.max(0, Math.min(1, (elapsedSeconds - a) / (b - a)))
    if (previous === current && t === progress) return
    if (previous !== current) {
      const data = atob(bytes)
      for (let i = 0; i < vectors.length; i++) vectors[i] = data.charCodeAt(i)
      previous = current
    }
    progress = t
    const sx = 2 * t * unit / rect[2]
    const sy = -2 * t * unit / rect[3]
    const target = position.array
    for (let j = 0, k = 0; j < rest.length; j += 3, k += 2) {
      target[j] = rest[j] + vectors[k] * sx
      target[j + 1] = rest[j + 1] + vectors[k + 1] * sy
    }
    position.needsUpdate = true
  }

  return { geometry, update, dispose: () => geometry.dispose() }
}
