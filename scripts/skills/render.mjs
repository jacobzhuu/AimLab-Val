// Optional local render harness. Separate fresh directory per run. A
// mismatched tab or an accidental refresh cannot replace an earlier frame.
import { total } from './plan.js'
import { createServer } from 'vite'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'
const output = await mkdtemp(join(tmpdir(), 'range-preview-'))
const endpoint = '/render-' + randomUUID() + '/'
let origin
const server = await createServer({
  server: { host: '127.0.0.1', hmr: false, watch: null },
  plugins: [
    {
      name: 'export-range-frames',
      configureServer(dev) {
        dev.middlewares.use(async (req, res, next) => {
          if (!req.url.startsWith(endpoint)) return next()
          const match = /^(demo-frame|still)\/(\d{1,4})$/.exec(req.url.slice(endpoint.length))
          const limit = Number(req.headers['content-length'])
          if (
            !origin ||
            !match ||
            +match[2] >= total ||
            req.method !== 'POST' ||
            req.headers.origin !== origin ||
            req.headers['content-type'] !== 'image/jpeg' ||
            !(limit > 0 && limit < 1200000)
          ) {
            res.writeHead(400).end()
            return
          }
          try {
            const parts = []
            for await (const chunk of req) parts.push(chunk)
            const bytes = Buffer.concat(parts)
            if (bytes.length !== limit || bytes.readUInt16BE(0) !== 0xffd8) {
              res.writeHead(400).end()
              return
            }
            const name = (match[1] === 'still' ? 'still-' : '') + match[2].padStart(4, '0') + '.jpg'
            await writeFile(join(output, name), bytes, { flag: 'wx' })
            res.writeHead(204).end()
          } catch (error) {
            res.writeHead(error.code === 'EEXIST' ? 409 : 500).end()
          }
        })
      },
    },
  ],
})
await server.listen()
origin = new URL(server.resolvedUrls.local[0]).origin
console.log('Open once in a desktop browser', origin + '/scripts/skills/render.html#' + endpoint)
console.log('Frames', output)
