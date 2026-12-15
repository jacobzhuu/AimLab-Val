import { recordings, resolveFrames } from './catalog.js'

// A separate high-resolution archive can be kept outside the playback paths.
// Explicit inlining keeps the standalone file usable with file:// and no server.
const files = import.meta.glob('./*/{idle,equip,unequip,reload}/*.{png,webp}', {
  eager: true, query: '?inline', import: 'default',
})
export const clips = resolveFrames(recordings, files)
