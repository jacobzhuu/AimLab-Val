import manifest from './audio/takes.json' with { type: 'json' }

// Vite emits ordinary URLs for the server build. The portable page keeps
// the same PCM takes as inert data blocks, outside its JavaScript bundle.
const files = import.meta.glob('./audio/*/*.wav', { eager: true, query: '?url&no-inline', import: 'default' })
export const audioTakes = {}
for (const [id, entries] of Object.entries(manifest)) {
  for (const [phase, take] of Object.entries(entries)) {
    if (!take) continue
    const path = './audio/' + id + '/' + phase + '.wav'
    if (!files[path]) throw Error('Missing local audio: ' + path)
    audioTakes[id] ??= {}
    audioTakes[id][phase] = {
      ...take,
      get url() {
        const block = document.getElementById('audio-' + id + '-' + phase)
        return block ? 'data:audio/wav;base64,' + block.textContent : files[path]
      },
    }
  }
}
