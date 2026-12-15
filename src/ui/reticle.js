import { projectError, smooth } from '../gameplay/handling.js'

const lines = '<i></i><i></i><i></i><i></i>'
export const scopeMarkup = `<div id="scope" hidden aria-hidden="true">
  <div class="scope-lens">
    <b></b><i></i><span id="scopeZoom"></span>
  </div>
</div>`

// Independent outer sight frames, with one player-configurable optical centre.
// SVG coordinates are local to the frame, never the world / hit-test camera.
const frames = {
  stinger: 'M-10 -29 H-39 L-49 -17 V19 L-34 29 H-16 M-48 2 H-42',
  spectre: 'M-12 -32 H-30 Q-51 -24 -51 0 Q-51 24 -30 32 H-12 M-51 0 H-46',
  bulldog: 'M-9 -38 H-26 L-54 -23 V15 L-35 36 H-16 M-54 10 H-48',
  guardian: 'M-8 -39 H-24 L-51 -14 V14 L-24 39 H-8 M-51 0 H-41 M-15 35 V39',
  phantom: 'M-10 -37 H-28 Q-52 -28 -52 -9 V9 Q-52 28 -28 37 H-10 M-52 0 H-47',
  vandal: 'M-10 -37 H-30 L-52 -19 V19 L-30 37 H-10 M-52 0 H-47',
  grove: 'M-31 -38 C-51 -31 -55 -13 -54 2 Q-54 24 -33 36 M-39 -28 L-34 -37 M-47 19 L-32 36',
  ares: 'M-16 -33 H-42 L-54 -17 V16 L-42 33 H-16 M-54 0 H-46 M-35 29 V33',
  odin: 'M-14 -35 H-40 L-56 -15 V15 L-40 35 H-14 M-56 -6 H-50 M-56 6 H-50 M-30 30 V35',
}
function outerFrame(id) {
  if (id === 'warden') return `<div class="round-optic">
    <svg viewBox="-100 -100 200 200" fill="none" stroke="currentColor" stroke-width="0.65">
      <path d="M-96 0H-32 M32 0H96 M0 30V96 M-41 -2V2 M41 -2V2 M-56 -3V3 M56 -3V3 M-71 -2V2 M71 -2V2 M-5 44H5 M-3 57H3 M-5 70H5"/>
    </svg>
  </div>`
  const d = frames[id]
  if (!d) return ''
  return `<svg class="sight-frame" viewBox="-60 -45 120 90" fill="none" stroke="currentColor" stroke-width="1.55">
    <path d="${d}"/><path transform="scale(-1,1)" d="${d}"/>
  </svg>`
}
export const centreMarkup = `<div id="brackets" aria-hidden="true"></div>
  <div id="scatterRing" hidden aria-hidden="true"></div>
  <div id="crosshair" class="reticle">${lines}</div>
  <div id="adsCross" class="reticle" aria-hidden="true">${lines}</div>`

export function sightState(w, motion, error, camera, settings, height) {
  const sniper = w?.category === 'sniper'
  const ring = w?.pellets > 1 && !settings.scatterReticle
  const reveal = sniper ? motion.optical ?? motion.ads : motion.ads
  const opacity = w?.zoom > 1 ? smooth(Math.max(0, Math.min(1, (reveal - 0.56) / 0.39))) : 0
  const optical = w?.id === 'vandal' && motion.legacySkin ? 'grove' : w?.id
  const radians = error?.radius ?? 0
  // A vertical NDC unit covers half the viewport. Don't multiply angular
  // spread by a user's line-size setting, or include any camera kick twice.
  const angle = ring && (!settings.dynamic || !settings.error) ? w.spread * Math.PI / 180 : radians
  const pixels = (settings.dynamic || ring) && angle
    ? Math.round(projectError(camera, 0, angle).dy * height / 2) : 0
  return {
    ring,
    diameter: ring ? Math.max(10, 2 * pixels) : 0,
    bloom: settings.dynamic && !ring ? pixels / (settings.size / 100) : 0,
    primary: ring ? 0 : 1 - opacity,
    frame: sniper ? 0 : opacity,
    lens: sniper ? opacity : 0,
    ready: sniper && motion.optical >= 1 - 1e-8 && radians <= 1e-8,
    optical: !sniper && w?.zoom > 1 ? optical : '',
  }
}

export function createSights(settings) {
  const get = (id) => document.getElementById(id)
  const lens = get('scope'), scopeZoom = get('scopeZoom'), frame = get('brackets')
  const cross = get('crosshair'), ads = get('adsCross'), ring = get('scatterRing')
  let previous = {}
  return (w, motion, error, camera) => {
    const state = sightState(w, motion, error, camera, settings, innerHeight)
    if (state.optical !== previous.optical) {
      frame.innerHTML = outerFrame(state.optical)
      frame.dataset.optic = state.optical
    }
    if (state.primary !== previous.primary) cross.style.opacity = state.primary
    if (state.bloom !== previous.bloom) {
      cross.style.setProperty('--bloom', state.bloom + 'px')
      ads.style.setProperty('--bloom', state.bloom + 'px')
    }
    if (state.frame !== previous.frame) frame.style.opacity = ads.style.opacity = state.frame
    if (state.lens !== previous.lens) {
      lens.hidden = !state.lens
      lens.style.opacity = state.lens
    }
    if (state.lens) {
      if (lens.dataset.optic !== w.id) lens.dataset.optic = w.id
      lens.classList.toggle('unsteady', !state.ready)
      if (scopeZoom.textContent !== motion.zoom + '×') scopeZoom.textContent = motion.zoom + '×'
    }
    if (state.ring !== previous.ring) ring.hidden = !state.ring
    if (state.diameter !== previous.diameter) ring.style.width = state.diameter + 'px'
    previous = state
  }
}
