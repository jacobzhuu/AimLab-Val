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
const approved = {}

export const recordings = Object.freeze(Object.fromEntries(presentationIds.map((id) => [
  id, Object.freeze(Object.fromEntries(phases.map((phase) => [phase, approved[id]?.[phase] ?? null]))),
])))

// All timing and resolution fields refer to the original recording. Frame
// files keep the full 16:9 canvas, including transparent regions.
export function resolveFrames(catalog, files) {
  const clips = {}
  for (const [id, entries] of Object.entries(catalog)) {
    for (const phase of phases) {
      const clip = entries[phase]
      if (!clip) continue
      const { source, start, end, width, height, fps, ext } = clip
      const count = Math.round((end - start) * fps)
      if (!presentationIds.includes(id) || !source?.trim() || !Number.isFinite(start) || start < 0 ||
          !Number.isFinite(end) || !(fps > 0 && fps <= 240) || !(width > 0 && height > 0) ||
          !['png', 'webp'].includes(ext) || count < (phase === 'idle' ? 1 : 2) || count > 3600)
        throw Error('Invalid recording metadata: ' + id + '/' + phase)
      const frames = []
      for (let i = 0; i < count; i++) {
        const path = './' + id + '/' + phase + '/' + String(i).padStart(4, '0') + '.' + ext
        const url = files[path]
        if (!url?.startsWith('data:image/' + ext + ';base64,')) throw Error('Missing local frame: ' + path)
        frames.push(url)
      }
      clips[id] ??= {}
      clips[id][phase] = { frames, fps }
    }
  }
  return clips
}
