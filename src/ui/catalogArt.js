import grove from '../art/grove-profile.webp?inline'
import angle from '../art/grove-angle.webp?inline'
import prism from '../art/prism-profile.webp?inline'
import tide from '../art/tide-profile.webp?inline'
import { profiles, drawSheet } from './catalog.js'

const sources = { grove, prism, tide, angle }
const cache = new Map()
function photo(key) {
  if (!cache.has(key)) {
    const image = new Image()
    image.src = sources[key]
    cache.set(
      key,
      image.decode().then(() => image),
    )
  }
  return cache.get(key)
}

// Use the same local sheets in the buy menu and the full gallery. An old
// decode can only paint the original canvas, even if the menu has reopened.
export function previewFinishes(catalog) {
  for (const canvas of catalog.querySelectorAll('canvas[data-finish]')) {
    const key = canvas.dataset.finish
    photo(key)
      .then((image) => {
        if (canvas.isConnected) drawSheet(canvas, image, key)
      })
      .catch(() => { canvas.hidden = true })
  }
}

// Each invocation owns its canvases. Opening another dialog while a WebP
// decodes cannot overwrite the next session or replace a newly imported model.
export async function renderCatalog(canvases, imported, renderModels) {
  const slots = ['prop', 'side', 'melee'].map((role) => !!imported[role])
  await Promise.all(
    profiles.map(async (key, i) => {
      if (slots[i]) return
      try {
        drawSheet(canvases[i], await photo(key), key)
      } catch {
        slots[i] = true
      }
    }),
  )
  if (slots.some(Boolean)) renderModels(canvases, slots)
  if (!slots[0]) {
    const secondary = document.createElement('canvas')
    try {
      drawSheet(secondary, await photo('angle'), 'angle')
      return secondary
    } catch {
      return null
    }
  }
  return null
}
