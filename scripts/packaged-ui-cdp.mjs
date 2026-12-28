// CDP client for driving a packaged Syzygy WebView2 with REAL input events
// (Input.dispatchMouseEvent / Input.dispatchKeyEvent), matching the evidence
// bar of the packaged-UI waves: decisive product actions are real pointer and
// keyboard events, never synthesized DOM events.
//
// Launch the installed app with the debugger first (loopback only):
//   $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--remote-debugging-port=9333'
//   Start-Process "$env:LOCALAPPDATA\Syzygy\Syzygy.exe"
// A second machine is reached by launching the same way there (scheduled
// task, since SSH reaps direct children) and tunnelling the port:
//   ssh -N -L 9334:127.0.0.1:9333 <host>
import http from 'node:http'
import { createRequire } from 'node:module'

// ws comes from the frontend workspace; scripts/ has no node_modules of its own.
const WebSocket = createRequire(new URL('../frontend/package.json', import.meta.url))('ws')

function getJson(port, path) {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: '127.0.0.1', port, path, timeout: 5_000 }, (res) => {
      let body = ''
      res.on('data', (chunk) => { body += chunk })
      res.on('end', () => {
        try { resolve(JSON.parse(body)) } catch (error) { reject(error) }
      })
    })
    req.on('error', reject)
    req.on('timeout', () => { req.destroy(new Error('CDP /json timeout')) })
  })
}

export class Cdp {
  constructor(ws) {
    this.ws = ws
    this.nextId = 1
    this.pending = new Map()
    ws.on('message', (data) => {
      let message
      try { message = JSON.parse(data.toString()) } catch { return }
      const waiter = this.pending.get(message.id)
      if (!waiter) return
      this.pending.delete(message.id)
      message.error ? waiter.reject(new Error(message.error.message)) : waiter.resolve(message.result)
    })
  }

  static async connect(port, pick = () => true, timeoutMs = 30_000) {
    const deadline = Date.now() + timeoutMs
    for (;;) {
      try {
        const targets = await getJson(port, '/json/list')
        const page = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl && pick(t))
        if (page) {
          const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 64 * 1024 * 1024 })
          await new Promise((resolve, reject) => {
            ws.once('open', resolve)
            ws.once('error', reject)
          })
          const session = new Cdp(ws)
          await session.send('Runtime.enable')
          return session
        }
      } catch {}
      if (Date.now() > deadline) throw new Error(`No CDP page target on port ${port}`)
      await new Promise((resolve) => setTimeout(resolve, 1_000))
    }
  }

  send(method, params = {}, timeoutMs = 20_000) {
    const id = this.nextId++
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new Error(`CDP ${method} timed out`))
      }, timeoutMs)
      this.pending.set(id, {
        resolve: (value) => { clearTimeout(timer); resolve(value) },
        reject: (error) => { clearTimeout(timer); reject(error) },
      })
      this.ws.send(JSON.stringify({ id, method, params }))
    })
  }

  async eval(expression) {
    const result = await this.send('Runtime.evaluate', {
      expression, returnByValue: true, awaitPromise: true,
    })
    if (result.exceptionDetails) {
      throw new Error(`page eval failed: ${result.exceptionDetails.exception?.description ?? result.exceptionDetails.text}`)
    }
    return result.result.value
  }

  // Center of the first element matching a find expression; scrolls it into
  // view and verifies the point is not occluded by a floating overlay (for
  // example the editor's sticky formatting toolbar), trying several scroll
  // positions before failing closed.
  async centerOf(findExpr) {
    const rect = await this.eval(`(() => {
      const el = ${findExpr};
      if (!el) return null;
      const contained = (x, y) => {
        const hit = document.elementFromPoint(x, y);
        return !!hit && (hit === el || el.contains(hit) || hit.contains(el));
      };
      for (const block of ['center', 'end', 'start', 'nearest']) {
        el.scrollIntoView({ block, inline: 'nearest' });
        const r = el.getBoundingClientRect();
        // Center first, then unoccluded fallback points inside the element
        // (a sticky overlay can cover part of a control a person would
        // simply click beside).
        for (const [fx, fy] of [[0.5, 0.5], [0.15, 0.5], [0.85, 0.5], [0.5, 0.2], [0.5, 0.8], [0.15, 0.2], [0.85, 0.8]]) {
          const x = r.x + r.width * fx;
          const y = r.y + r.height * fy;
          if (contained(x, y)) return { x, y, w: r.width, h: r.height };
        }
      }
      const r = el.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, occluded: true };
    })()`)
    if (!rect || rect.w === 0) throw new Error(`element not found or zero-size: ${findExpr}`)
    if (rect.occluded) throw new Error(`element occluded at every scroll position: ${findExpr}`)
    return rect
  }

  async click(findExpr) {
    const { x, y } = await this.centerOf(findExpr)
    await new Promise((resolve) => setTimeout(resolve, 120))
    for (const type of ['mousePressed', 'mouseReleased']) {
      await this.send('Input.dispatchMouseEvent', {
        type, x, y, button: 'left', clickCount: 1, buttons: type === 'mousePressed' ? 1 : 0,
      })
    }
  }

  async type(text) {
    for (const ch of text) {
      await this.send('Input.dispatchKeyEvent', { type: 'keyDown', text: ch, key: ch })
      await this.send('Input.dispatchKeyEvent', { type: 'keyUp', key: ch })
    }
  }

  // Replace a focused field's content through the real input pipeline:
  // click to focus, select-all with a real Ctrl+A key event, then
  // Input.insertText (the IME-level trusted input path, used for long
  // values such as invitation and enrollment blobs where per-character
  // typing is impractical).
  async fill(findExpr, text) {
    await this.click(findExpr)
    // The editing command must be named explicitly: a bare Ctrl+A key event
    // does not reach Chromium's editing pipeline through CDP.
    await this.send('Input.dispatchKeyEvent', {
      type: 'keyDown', key: 'a', code: 'KeyA', modifiers: 2, windowsVirtualKeyCode: 65,
      commands: ['selectAll'],
    })
    await this.send('Input.dispatchKeyEvent', {
      type: 'keyUp', key: 'a', code: 'KeyA', modifiers: 2, windowsVirtualKeyCode: 65,
    })
    await this.send('Input.insertText', { text })
  }

  // Native <select> typeahead: focus with a real click, then a real
  // printable key event selects the first option starting with that
  // character without opening the OS popup.
  async selectByKey(findExpr, char) {
    await this.click(findExpr)
    await this.send('Input.dispatchKeyEvent', {
      type: 'keyDown', key: char, text: char, windowsVirtualKeyCode: char.toUpperCase().charCodeAt(0),
    })
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', key: char })
  }

  async waitFor(expression, timeoutMs, label) {
    const deadline = Date.now() + timeoutMs
    let last
    for (;;) {
      last = await this.eval(expression)
      if (last) return last
      if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}`)
      await new Promise((resolve) => setTimeout(resolve, 1_000))
    }
  }

  close() { try { this.ws.close() } catch {} }
}

// Find-expression helpers (evaluated in the page).
export const byText = (selector, text) =>
  `[...document.querySelectorAll(${JSON.stringify(selector)})].find((el) => el.textContent.trim().includes(${JSON.stringify(text)}))`
export const bySelector = (selector) => `document.querySelector(${JSON.stringify(selector)})`
