// Drive the in-app updater on a running packaged Syzygy through CDP:
// Settings -> Check for updates -> disclosed Connect & check -> Download &
// install. The CDP session dies when the app relaunches itself; that is the
// success signal, verified afterwards by the installed exe's ProductVersion.
// The product performs the download, signature verification, install, and
// relaunch itself — no installer is touched by hand.
//
// Usage: node scripts/packaged-update-via-cdp.mjs <cdp-port> <expected-new-version>
import { Cdp, byText } from './packaged-ui-cdp.mjs'

const port = Number(process.argv[2])
const expected = process.argv[3]
if (!port || !expected) throw new Error('usage: node packaged-update-via-cdp.mjs <port> <version>')

const cdp = await Cdp.connect(port)
const log = (line) => process.stdout.write(`[updater] ${line}\n`)

// Open Settings (sidebar footer button).
await cdp.click(byText('button', 'Settings'))
await cdp.waitFor(`!!${byText('button', 'Check for updates')}`, 15_000, 'update section')
log('settings open')

await cdp.click(byText('button', 'Check for updates'))
await cdp.waitFor(`!!${byText('button', 'Connect & check')}`, 10_000, 'network disclosure')
await cdp.click(byText('button', 'Connect & check'))
log('disclosed check dispatched')

await cdp.waitFor(
  `document.body.innerText.includes('Update available') && document.body.innerText.includes(${JSON.stringify(expected)})`,
  60_000, `update offer for ${expected}`,
)
log(`offer for ${expected} visible`)

await cdp.click(byText('button', 'Download & install'))
log('install clicked; waiting for self-relaunch (CDP death)')

await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('app did not relaunch within 5 minutes')), 300_000)
  cdp.ws.once('close', () => { clearTimeout(timer); resolve() })
  const poll = setInterval(async () => {
    try {
      const txt = await cdp.eval('document.body.innerText.slice(0, 400)')
      if (/failed|error/i.test(txt) && !/Downloading/.test(txt)) {
        clearInterval(poll); clearTimeout(timer)
        reject(new Error(`updater surfaced an error: ${txt}`))
      }
    } catch { clearInterval(poll) }
  }, 3_000)
})
log('CDP session closed — app relaunched itself')
process.exit(0)
