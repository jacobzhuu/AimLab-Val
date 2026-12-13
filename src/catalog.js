// Native rectangles on the supplied sheets. The two Gaia views are separate
// photographs; the oblique view must not squeeze into the side view's ratio.
export const sheets = {
  grove: [105, 258, 1625, 508],
  prism: [466, 200, 594, 403],
  tide: [108, 76, 565, 224],
  angle: [0, 0, 1024, 576],
}
export const profiles = ['grove', 'prism', 'tide']

export function drawSheet(target, image, key) {
  const [x, y, w, h] = sheets[key]
  if (image.naturalWidth < w + x || image.naturalHeight < h + y) throw new Error('预览尺寸不符')
  target.width = w
  target.height = h
  const ctx = target.getContext('2d')
  ctx.drawImage(image, x, y, w, h, 0, 0, w, h)
  // Extend the empty gutter under the left tip over the source color selector.
  if (key === 'tide') ctx.drawImage(image, x + 40, y + 193, 40, h - 193, 0, 193, 40, h - 193)
  target.dataset.sheet = key
}

// Keep direct selection by clicking a row. Hover, tab focus and the previous /
// next controls only change the enlarged view; they never modify the loadout.
export function showCatalog(panel, slot, canvases, angle) {
  const buttons = Array.from(panel.querySelectorAll('[data-slot]'))
  const stage = panel.querySelector('.art-stage')
  const heading = panel.querySelector('.art-name')
  const controls = panel.querySelector('[data-angle]')
  const counter = panel.querySelector('.art-count')
  const full = stage.querySelector('canvas')
  const items = Array.from(canvases)
  let current = slot - 1
  let oblique = false
  function display(index, alternate = false) {
    current = (index + items.length) % items.length
    oblique = current === 0 && alternate && !!angle
    const source = oblique ? angle : items[current]
    const key = source.dataset.sheet || 'external'
    const label = buttons[current].querySelector('strong').textContent
    heading.textContent = label
    counter.textContent = '0' + (current + 1) + ' / 03'
    stage.dataset.sheet = key
    controls.hidden = current !== 0 || !angle
    controls.textContent = oblique ? '查看侧面' : '查看斜面'
    full.width = source.width
    full.height = source.height
    full.getContext('2d').drawImage(source, 0, 0)
    full.setAttribute('aria-label', label + (oblique ? '斜面' : '全貌'))
    buttons.forEach((button, i) => button.classList.toggle('viewing', i === current))
  }
  buttons.forEach((button, i) => {
    button.addEventListener('pointerenter', () => display(i))
    button.addEventListener('focus', () => display(i))
  })
  for (const step of panel.querySelectorAll('[data-step]'))
    step.addEventListener('click', () => display(current + Number(step.dataset.step)))
  controls.addEventListener('click', () => display(current, !oblique))
  display(current)
}
