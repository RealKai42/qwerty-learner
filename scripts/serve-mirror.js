// Serves build-mirror like GitHub Pages serves the mirror: below /qwerty-learner, with gallery.html for /gallery, and with 404.html
// for every address without a file.
const http = require('http')
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..', 'build-mirror')
const BASE = '/qwerty-learner'
const TYPES = {
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
}

http
  .createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost')
    const name = decodeURIComponent(pathname)
    const base = path.join(root, name.slice(BASE.length))
    const isFile = (file) => file.startsWith(root) && fs.existsSync(file) && fs.statSync(file).isFile()
    const file = (name.endsWith('/') ? [path.join(base, 'index.html')] : [base, `${base}.html`]).find(isFile)
    const isFound = name.startsWith(`${BASE}/`) && file !== undefined
    const shown = isFound ? file : path.join(root, '404.html')
    response.writeHead(isFound ? 200 : 404, { 'Content-Type': TYPES[path.extname(shown)] ?? 'application/octet-stream' })
    fs.createReadStream(shown).pipe(response)
  })
  .listen(4174, '127.0.0.1')
