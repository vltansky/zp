import {randomUUID} from 'node:crypto'
import {mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'

const filename = /^(\d{4}-\d\d-\d\d)-([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\.md$/

function summary(text) {
  if (!text?.trim() || /[\r\n]/.test(text)) throw new Error('Expected one line of changelog text')
  return text.trim()
}

export function addChange(text, dir = 'changes') {
  const message = summary(text)
  // Date the change in game-local time even when agents run in different zones.
  const date = new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Kyiv'}).format(new Date())
  mkdirSync(dir, {recursive:true})
  const path = join(dir, date + '-' + randomUUID() + '.md')
  writeFileSync(path, '- ' + message + '\n', {flag:'wx'})
  return path
}

if (import.meta.main) console.log(addChange(process.argv.slice(2).join(' ')))

export function readChanges(dir = 'changes') {
  // UUID breaks same-day ties reproducibly across shallow checkouts and local builds.
  return readdirSync(dir).filter(name => !name.startsWith('.')).sort().reverse().map(name => {
    const match = filename.exec(name)
    if (!match || !Number.isFinite(Date.parse(match[1])) ||
        new Date(match[1]).toISOString().slice(0,10) !== match[1])
      throw new Error('Invalid changelog filename: ' + name)
    const line = readFileSync(join(dir,name),'utf8').trimEnd()
    if (!/^- \S[^\r\n]*$/.test(line)) throw new Error('Expected one Markdown bullet in ' + name)
    return {date:match[1], id:match[2], text:line.slice(2)}
  })
}

function render(entries) {
  const icon = 'data:image/svg+xml;base64,' + readFileSync(new URL('assets/zaporizhzhia-arms.svg', import.meta.url), 'base64')
  const dates = new Intl.DateTimeFormat('uk-UA', {dateStyle:'long',timeZone:'UTC'})
  const sections = Array.from(Map.groupBy(entries, item => item.date), ([date, items]) => {
    const bullets = items.map(({id,text}) => {
      const safe = text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
      return `<li id="${id}">${safe}</li>`
    })
    return `<section><h2><time datetime="${date}">${dates.format(new Date(date))}</time></h2><ul>${bullets.join('')}</ul></section>`
  })
  return `<!doctype html><html lang="uk"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Що нового · Запоріжжя</title><link rel="icon" type="image/svg+xml" href="${icon}">
<style>
body{margin:0 auto;padding:clamp(20px,6vw,72px) 24px;max-width:720px;background:#f6f4ec;color:#192f35;font:18px/1.5 system-ui;overflow-wrap:anywhere}
nav,section{border-bottom:1px solid #bdc9c5;padding-bottom:20px}
nav{display:flex;justify-content:space-between;font-size:16px}
a,h2,li::marker{color:#12655c}
h1{font: bold clamp(46px,8vw,78px)/1 Georgia;margin:0.8em 0}
h2{font-size:18px;margin:28px 0 12px}
ul{padding-left:22px}li{margin:12px 0;padding-left:6px}
</style><nav><a href="/zp/">← Запоріжжя</a><a href="/zp/changelog.json">JSON</a></nav>
<main><h1>Що нового</h1>${sections.join('')}</main></html>`
}

function assets() {
  const entries = readChanges()
  return new Map([['changelog.json', JSON.stringify(entries)], ['changelog/index.html', render(entries)]])
}

export const changelog = {
  name:'game-changelog',
  generateBundle() {
    for (const [fileName,source] of assets()) this.emitFile({type:'asset',fileName,source})
  },
  configureServer(server) {
    // Serve fresh fragments before Vite's SPA fallback routes these URLs to the game.
    server.middlewares.use((req,res,next) => {
      const path = req.url.split('?')[0]
      if (!/^\/zp\/changelog(?:\.json|\/?|\/index\.html)$/.test(path)) return next()
      const json = path.endsWith('.json')
      res.setHeader('Content-Type', (json ? 'application/json' : 'text/html') + '; charset=utf-8')
      res.end(assets().get(json ? 'changelog.json' : 'changelog/index.html'))
    })
  }
}
