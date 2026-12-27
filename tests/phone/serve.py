"""Serves the build to the simulator, and passes on what the test asks the page: python3 serve.py <build> [port]"""
import http.server, json, mimetypes, pathlib, queue, sys
ROOT = pathlib.Path(sys.argv[1]).resolve()
port = int(sys.argv[2]) if len(sys.argv) > 2 else 4390
asked, answered = queue.Queue(), queue.Queue()
# Before the page itself: notes what it asks of the phone, and answers the test.
HEAD = b"""<script>
(() => {
  window.notes = []
  const note = (...parts) => notes.push([Math.round(performance.now()), ...parts])
  addEventListener('touchstart', (e) => { window.lastTouch = [e.changedTouches[0].clientX, e.changedTouches[0].clientY] }, true)
  addEventListener('click', (e) => note('click', (e.target.closest('button,a') || e.target).textContent.slice(0, 20)), true)
  document.addEventListener('visibilitychange', () => note('visible', document.visibilityState))
  addEventListener('unhandledrejection', (e) => note('rejection', String(e.reason)))
  const { share } = navigator
  if (share) navigator.share = function (data) {
    note('share', data.files && data.files[0].name, data.files && data.files[0].size, navigator.userActivation && navigator.userActivation.isActive)
    const answer = share.call(navigator, data)
    answer.then(() => note('shared'), (error) => note('not shared', error.name, error.message))
    return answer
  }
  const Context = window.AudioContext || window.webkitAudioContext
  window.contexts = []
  window.AudioContext = window.webkitAudioContext = class extends Context {
    constructor(...args) { super(...args); contexts.push(this); note('context', this.state); this.addEventListener('statechange', () => note('state', contexts.indexOf(this), this.state)) }
  }
  const { start } = AudioBufferSourceNode.prototype
  AudioBufferSourceNode.prototype.start = function (...args) { note('start', contexts.indexOf(this.context), this.context.state, this.context.currentTime, this.buffer && this.buffer.length); return start.apply(this, args) }
  ;(async () => { for (;;) { try {
    const code = await (await fetch('/next')).text()
    if (!code) continue
    let answer
    try { answer = { value: await (0, eval)('(' + code + ')') } } catch (error) { answer = { error: String(error) } }
    await fetch('/answer', { method: 'POST', body: JSON.stringify(answer) })
  } catch { await new Promise((done) => setTimeout(done, 300)) } } })()
})()</script>"""
words = {'names': ['go']}

def take(line, seconds):
    try: return line.get(timeout=seconds)
    except queue.Empty: return b''

class Handler(http.server.BaseHTTPRequestHandler):
    def reply(self, status, body=b'', kind='text/plain'):
        self.send_response(status)
        self.send_header('Content-Type', kind)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        try: self.wfile.write(body)
        except OSError: pass

    def do_GET(self):
        path = self.path.split('?')[0]
        if path == '/next': return self.reply(200, take(asked, 1))
        if path == '/dicts/CET6_T.json':
            return self.reply(200, json.dumps([dict(name=n, trans=['n. 测试'], usphone='', ukphone='') for n in words['names']]).encode(), 'application/json')
        file = (ROOT / path.lstrip('/')).resolve()
        if path != '/' and file.is_file() and ROOT in file.parents:
            return self.reply(200, file.read_bytes(), mimetypes.guess_type(file.name)[0] or 'application/octet-stream')
        self.reply(200, (ROOT / 'index.html').read_bytes().replace(b'<head>', b'<head>' + HEAD, 1), 'text/html; charset=utf-8')

    def do_POST(self):
        body = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        if self.path == '/ask':
            while not answered.empty(): answered.get()
            asked.put(body)
            answer = take(answered, 12)
            while not asked.empty(): asked.get()
            return self.reply(200, answer)
        if self.path == '/answer': answered.put(body)
        if self.path == '/words': words['names'] = json.loads(body)
        self.reply(200)

    def log_message(self, *args): pass

http.server.ThreadingHTTPServer(('', port), Handler).serve_forever()
