import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { drawSheet, profiles, showCatalog } from '../src/ui/catalog.js'
import { devices } from '../src/gameplay/training.js'

// Derive the decoded size from the supplied WebP's extended canvas header.
// This also checks that the assets still fit the original sheet rectangles.
function dimensions(file) {
  const bytes = readFileSync(new URL('../src/art/' + file + '.webp', import.meta.url))
  assert.equal(bytes.toString('ascii', 8, 16), 'WEBPVP8X')
  return { naturalWidth: bytes.readUIntLE(24, 3) + 1, naturalHeight: bytes.readUIntLE(27, 3) + 1 }
}

function canvas() {
  return {
    dataset: {},
    getContext(type) {
      assert.equal(type, '2d')
      return {
        drawImage: (...args) => {
          this.draw = args
          if (args.length === 9 && args[5] === 0 && args[6] === 0) this.sheet = args
        },
      }
    },
    setAttribute(name, value) {
      this[name] = value
    },
  }
}

test('each catalog sheet uses the supplied native rectangle without stretching or clipping', () => {
  assert.deepEqual(profiles, ['grove', 'prism', 'tide'])
  for (const [key, file, x, y, w, h] of [
    ['grove', 'grove-profile', 105, 258, 1625, 508],
    ['prism', 'prism-profile', 466, 200, 594, 403],
    ['tide', 'tide-profile', 108, 76, 565, 224],
    ['angle', 'grove-angle', 0, 0, 1024, 576],
  ]) {
    const target = canvas()
    const image = dimensions(file)
    drawSheet(target, image, key)
    assert.deepEqual([target.width, target.height, target.dataset.sheet], [w, h, key])
    if (key === 'tide') assert.deepEqual(target.draw, [image, 148, 269, 40, 31, 0, 193, 40, 31])
    assert.deepEqual(target.sheet, [image, x, y, w, h, 0, 0, w, h], key)
    for (const short of [{ naturalWidth: x + w - 1 }, { naturalHeight: y + h - 1 }]) {
      const empty = canvas()
      assert.throws(() => drawSheet(empty, { ...image, ...short }, key), /尺寸/)
      assert.equal(empty.draw, undefined)
    }
  }
})

function button(data = {}) {
  return Object.assign(new EventTarget(), {
    dataset: data,
    click() {
      this.dispatchEvent(new Event('click'))
    },
  })
}

function catalog(slot, custom = false) {
  const full = canvas()
  const stage = { dataset: {}, querySelector: (selector) => selector === 'canvas' && full }
  const angle = button()
  const previous = button({ step: '-1' })
  const next = button({ step: '1' })
  const heading = {},
    count = {}
  const controls = { '.art-stage': stage, '.art-name': heading, '.art-count': count, '[data-angle]': angle }
  const activated = []
  const rows = devices.map(({ id, name }) => {
    const row = button({ slot: String(id) })
    row.setAttribute = (key, value) => {
      row[key] = String(value)
    }
    row.setAttribute('aria-pressed', id === slot)
    row.querySelector = (selector) =>
      selector === 'strong' && { textContent: custom && id === 1 ? '自定义' : name }
    row.classList = {
      toggle: (key, value) => {
        row[key] = value
      },
    }
    row.addEventListener('click', () => activated.push(id))
    return row
  })
  const panel = {
    querySelector: (selector) => controls[selector],
    querySelectorAll: (selector) => ({ '[data-slot]': rows, '[data-step]': [previous, next] })[selector],
  }
  const images = [...profiles, 'angle'].map((key) => {
    const source = canvas()
    drawSheet(source, dimensions(key === 'angle' ? 'grove-angle' : key + '-profile'), key)
    return source
  })
  if (custom) images[0] = Object.assign(canvas(), { width: 440, height: 154 })
  showCatalog(panel, slot, images.slice(0, 3), custom ? null : images[3])

  function check(id, alternate = false) {
    const source = images[alternate ? 3 : id - 1]
    assert.equal(full.draw[0], source)
    assert.deepEqual(full.draw.slice(1), [0, 0])
    assert.deepEqual([full.width, full.height], [source.width, source.height])
    assert.equal(stage.dataset.sheet, source.dataset.sheet || 'external')
    assert.equal(count.textContent, '0' + id + ' / 03')
    assert.equal(heading.textContent, custom && id === 1 ? '自定义' : devices[id - 1].name)
    assert.equal(full['aria-label'], heading.textContent + (alternate ? '斜面' : '全貌'))
    assert.equal(angle.hidden, custom || id !== 1)
    assert.deepEqual(
      rows.map((r) => r.viewing),
      devices.map((d) => d.id === id),
    )
    assert.deepEqual(
      rows.map((r) => r['aria-pressed']),
      devices.map((d) => String(d.id === slot)),
    )
    assert.deepEqual(activated, [])
  }
  return { check, rows, previous, next, angle, activated }
}

test('focus, hover and wrapped paging only change the preview, while a row click selects once', () => {
  const { check, rows, previous, next, activated } = catalog(2)
  check(2)
  rows[0].dispatchEvent(new Event('focus'))
  check(1)
  previous.click()
  check(3)
  next.click()
  check(1)
  rows[2].dispatchEvent(new Event('pointerenter'))
  check(3)
  rows[2].click()
  assert.deepEqual(activated, [3])
})

test('the oblique view uses its own aspect ratio and returning to Gaia restores the side view', () => {
  const { check, angle, previous, next } = catalog(1)
  check(1)
  angle.click()
  check(1, true)
  assert.equal(angle.textContent, '查看侧面')
  angle.click()
  check(1)
  assert.equal(angle.textContent, '查看斜面')
  angle.click()
  next.click()
  check(2)
  previous.click()
  check(1)
})

test('a local model has no alternate image and remains visible after paging', () => {
  const { check, next, previous } = catalog(1, true)
  check(1)
  next.click()
  check(2)
  previous.click()
  check(1)
})
