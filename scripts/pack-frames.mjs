import { appendFileSync, readFileSync, mkdirSync, copyFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { recordings, resolveFrames } from '../src/assets/first-person/catalog.js'

export function appendFrames(target, copyToDist = false) {
  // Do not feed a quarter gigabyte of base64 through the JS minifier or
  // concatenate it as a single UTF-16 string. Keep the standalone portable.
  const clips = resolveFrames(recordings, (path, key) => ({ path, key }))
  for (const set of Object.values(clips)) {
    for (const clip of Object.values(set)) {
      for (const { path, key } of clip.frames) {
        const source = join('src/assets/first-person', path)
        if (copyToDist) {
          const asset = join('dist/assets/first-person', path)
          mkdirSync(dirname(asset), { recursive: true })
          copyFileSync(source, asset)
        }
        appendFileSync(target, '<script type="application/octet-stream" id="' + key + '">' +
          readFileSync(source, 'base64') + '</script>\n')
      }
    }
  }
}

export function appendAudio(target) {
  const root = 'src/assets/first-person/audio/'
  const audio = JSON.parse(readFileSync(root + 'takes.json', 'utf8'))
  for (const [id, phases] of Object.entries(audio)) {
    for (const phase of Object.keys(phases)) {
      const src = root + id + '/' + phase + '.wav'
      appendFileSync(target, '<script type="application/octet-stream" id="audio-' + id + '-' + phase +
        '">' + readFileSync(src, 'base64') + '</script>\n')
    }
  }
}

export function appendSurfaces(target) {
  const root = 'src/assets/held/'
  const poses = JSON.parse(readFileSync(root + 'poses.json', 'utf8'))
  mkdirSync('dist/assets/held', { recursive: true })
  for (const id of Object.keys(poses)) {
    const file = id + '.webp'
    copyFileSync(root + file, 'dist/assets/held/' + file)
    appendFileSync(target, '<script type="application/octet-stream" id="held-' + id + '">' +
      readFileSync(root + file, 'base64') + '</script>\n')
  }
}
