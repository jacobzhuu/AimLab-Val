import { recordings, resolveFrames } from './catalog.js'

// A standalone page keeps each compressed frame in an inert data block.
// The dev server and the multi-file distribution load only requested URLs.
const root = import.meta.env.DEV ? '/src/assets/first-person/' : './assets/first-person/'
export const clips = resolveFrames(recordings, (path, key, ext) => {
  const block = document.getElementById(key)
  return block ? 'data:image/' + ext + ';base64,' + block.textContent : root + path.slice(2)
})
