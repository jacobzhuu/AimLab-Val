import approved from './takes.json' with { type: 'json' }

// Presentation order is independent of the saved inventory indices.
export const presentationIds = Object.freeze([
  'classic', 'shorty', 'frenzy', 'ghost', 'bandit', 'sheriff',
  'stinger', 'spectre', 'bucky', 'judge',
  'bulldog', 'guardian', 'warden', 'phantom', 'vandal',
  'marshal', 'outlaw', 'operator', 'ares', 'odin',
])
export const phases = Object.freeze(['idle', 'equip', 'unequip', 'reload'])

// Only reviewed, right-handed default appearances belong here. A missing
// entry stays null even when a project model or a shop thumbnail exists.
export function missingReason(id, phase) {
  if (approved[id]?.[phase]) return ''
  if (!approved[id]) return '原片未出现该款式'
  if (phase === 'unequip') return '原片直接剪切，没有独立收起动作'
  if (phase === 'equip') return '仅见换弹合集，无独立切入动作'
  return '无可用片段'
}

export const recordings = Object.freeze(Object.fromEntries(presentationIds.map((id) => [
  id, Object.freeze(Object.fromEntries(phases.map((phase) => [phase, approved[id]?.[phase] ?? null]))),
])))

// Static PNGs keep their full canvas. A WebP frame only stores the
// non-empty rectangle. The rectangle uses the same game-pixel coordinates.
export function resolveFrames(catalog, files) {
  const clips = {}
  for (const [id, entries] of Object.entries(catalog)) {
    for (const phase of phases) {
      const clip = entries[phase]
      if (!clip) continue
      const { source, start, end, width, height, fps, ext, times, rects } = clip
      const count = times?.length ?? Math.round((end - start) * fps)
      if (!presentationIds.includes(id) || !source?.trim() || !Number.isFinite(start) || start < 0 ||
          !Number.isFinite(end) || end <= start || !(fps > 0 && fps <= 240) ||
          !Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0 ||
          !['png', 'webp'].includes(ext) || count < (phase === 'idle' ? 1 : 2) || count > 3600 ||
          (times && (!Array.isArray(times) || times[0] !== 0 || times.some((t, i) =>
            !Number.isFinite(t) || t >= end - start || (i && t <= times[i - 1])))) ||
          (rects && (rects.length !== count || rects.some(r => !Array.isArray(r) || r.length !== 4 ||
            !r.every(Number.isInteger) || r[0] < 0 || r[1] < 0 || r[2] <= 0 || r[3] <= 0 ||
            r[0] + r[2] > width || r[1] + r[3] > height))))
        throw Error('Invalid recording metadata: ' + id + '/' + phase)
      const frames = []
      for (let i = 0; i < count; i++) {
        const num = String(i).padStart(4, '0')
        const path = './' + id + '/' + phase + '/' + num + '.' + ext
        if (typeof files === 'function') {
          // Resolve the compressed bytes on a cache miss only.
          Object.defineProperty(frames, i, { enumerable: true, get: () =>
            files(path, 'frame-' + id + '-' + phase + '-' + num, ext) })
        } else {
          const url = files[path]
          if (!url?.startsWith('data:image/' + ext + ';base64,')) throw Error('Missing local frame: ' + path)
          frames.push(url)
        }
      }
      clips[id] ??= {}
      clips[id][phase] = { ...clip, frames }
    }
  }
  return clips
}
