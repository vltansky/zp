import {randomUUID} from 'node:crypto'
import {mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'

// The host answers a folder link with a redirect to its index.html. Show the
// short address with a closing slash: the service worker covers only /zp/.
// index.html and public/security/index.html carry the same line.
export const cleanAddress = String.raw`<script>if(/^http/.test(location.protocol)&&!/\/$/.test(location.pathname))history.replaceState(history.state,'',location.pathname.replace(/\/index\.html$/,'')+'/'+location.search+location.hash)</script>`

const filename = /^(\d{4}-\d\d-\d\d)-([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\.(md|jpg)$/

function summary(text) {
  if (!text?.trim() || /[\r\n]/.test(text)) throw new Error('Expected one line of changelog text')
  return text.trim()
}

// One picture per entry, for the changelog page and the Telegram post. Two shots
// become one: wide ones stacked, tall ones side by side, so a phone shows both large.
export async function makePhoto(files) {
  // CI runs the changelog checks before dependencies are installed.
  const {default:sharp} = await import('sharp')
  // A computed address keeps the check and the English dictionary out of the bundled Vite config.
  const {checkPhotoLanguage} = await import(new URL('./qa/photoLanguage.mjs',import.meta.url).href)
  await checkPhotoLanguage(files)
  const jpeg = image => image.flatten({background:'#fff'}).jpeg({quality:82,mozjpeg:true}).toBuffer()
  if (files.length === 1)
    return jpeg(sharp(files[0]).rotate().resize({width:1600,height:1600,fit:'inside',withoutEnlargement:true}))
  const first = await sharp(files[0]).rotate().toBuffer({resolveWithObject:true})
  const wide = first.info.width > first.info.height
  const width = wide ? 1280 : 800
  const height = Math.round(width * first.info.height / first.info.width)
  const gap = 8
  const shots = await Promise.all(files.map(async (file,i) => {
    const label = ['Було','Стало'][i]
    const tag = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="170" height="64"><rect width="170" height="64" fill="#192f35"/><text x="85" y="43" text-anchor="middle" font-family="DejaVu Sans,Arial,sans-serif" font-weight="bold" font-size="34" fill="#fff">${label}</text></svg>`)
    const input = await sharp(file).rotate().resize({width,height,fit:'cover'})
      .composite([{input:tag,left:0,top:0}]).png().toBuffer()
    return {input,left:wide ? 0 : i*(width+gap),top:wide ? i*(height+gap) : 0}
  }))
  return jpeg(sharp({create:{width:wide ? width : 2*width+gap,height:wide ? 2*height+gap : height,
    channels:3,background:'#fff'}}).composite(shots))
}

let city
export function changePoints({building=[],place=[],at=[]}) {
  if (!building.length && !place.length && !at.length) return []
  city ??= JSON.parse(readFileSync(new URL('./data/city.json',import.meta.url),'utf8'))
  const points = [
    ...building.map(id => {
      const ring = city.buildings.find(b => String(b.id) === id)?.p
      if (!ring) throw new Error('Unknown building: ' + id)
      return [0,1].map(axis => Math.round(ring.reduce((sum,p) => sum+p[axis],0)/ring.length*100)/100)
    }),
    ...place.map(id => {
      const spot = city.places.find(p => p.id === id)
      if (!spot) throw new Error('Unknown place: ' + id)
      return spot.p
    }),
    ...at.map(pair => pair.split(',').map(n => n.trim() ? Number(n) : NaN))
  ]
  const [l,t,r,b] = city.bounds
  for (const p of points) {
    if (p.length !== 2 || !(p[0]>=l && p[0]<=r && p[1]>=t && p[1]<=b))
      throw new Error('Expected city coordinates x,z: ' + p)
  }
  return [...new Map(points.map(p => [String(p),p])).values()]
}

export function addChange(text, dir = 'changes', photo, locations = {}) {
  const points = changePoints(locations)
  const message = summary(text)
  // Date the change in game-local time even when agents run in different zones.
  const date = new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Kyiv'}).format(new Date())
  mkdirSync(dir, {recursive:true})
  const path = join(dir, date + '-' + randomUUID() + '.md')
  writeFileSync(path, '- ' + message + '\n', {flag:'wx'})
  if (points.length) writeFileSync(path.replace(/md$/,'json'),JSON.stringify(points)+'\n',{flag:'wx'})
  if (photo) writeFileSync(path.replace(/md$/,'jpg'), photo, {flag:'wx'})
  else if (points.length) console.warn('This change has a place on the map but no picture. If it is visible in the game, delete ' + path +
    ' with its .json and run the command again with --before and --after.')
  return path
}

if (import.meta.main) {
  const {values:{photo,before,after,...locations},positionals} = parseArgs({allowPositionals:true,
    options:{building:{type:'string',multiple:true},place:{type:'string',multiple:true},at:{type:'string',multiple:true},photo:{type:'string'},before:{type:'string'},after:{type:'string'}}})
  if (!before !== !after || photo && before) throw new Error('Pass --before and --after together, or --photo alone')
  const files = photo ? [photo] : before ? [before,after] : []
  console.log(addChange(positionals.join(' '),'changes',files.length ? await makePhoto(files) : undefined,locations))
}

export function readChanges(dir = 'changes') {
  // UUID breaks same-day ties reproducibly across shallow checkouts and local builds.
  const names = readdirSync(dir).filter(name => !name.startsWith('.'))
  const photos = new Set(names.filter(name => name.endsWith('.jpg')))
  const locations = new Map()
  const json = name => JSON.parse(readFileSync(join(dir,name),'utf8'))
  for (const name of names.filter(name => name.endsWith('.json'))) {
    const rows = name==='locations.json' ? json(name) : {[name.slice(0,-5)]:json(name)}
    for (const [key,points] of Object.entries(rows)) {
      if (locations.has(key) || !Array.isArray(points) || !points.length ||
          points.some(p => !Array.isArray(p) || p.length!==2 || !p.every(Number.isFinite)))
        throw new Error('Invalid map locations: '+key)
      locations.set(key,points)
    }
  }
  const entries = names.filter(name => !photos.has(name) && !name.endsWith('.json')).sort().reverse().map(name => {
    const match = filename.exec(name)
    if (match?.[3] !== 'md' || !Number.isFinite(Date.parse(match[1])) ||
        new Date(match[1]).toISOString().slice(0,10) !== match[1])
      throw new Error('Invalid changelog filename: ' + name)
    const line = readFileSync(join(dir,name),'utf8').trimEnd()
    if (!/^- \S[^\r\n]*$/.test(line)) throw new Error('Expected one Markdown bullet in ' + name)
    const entry = {date:match[1], id:match[2], text:line.slice(2)}
    const key = name.slice(0,-3)
    if (locations.has(key)) {
      entry.points = locations.get(key)
      locations.delete(key)
    }
    if (photos.delete(name.replace(/md$/,'jpg'))) entry.photo = '/zp/changelog/' + entry.id + '.jpg'
    return entry
  })
  if (locations.size) throw new Error('Location without a changelog entry: '+[...locations.keys()][0])
  if (photos.size) throw new Error('Photo without a changelog entry: ' + [...photos].join(', '))
  return entries
}

const photoFile = ({date,id}, dir = 'changes') => readFileSync(join(dir, date + '-' + id + '.jpg'))

export function render(entries) {
  const icon = 'data:image/svg+xml;base64,' + readFileSync(new URL('assets/zaporizhzhia-arms.svg', import.meta.url), 'base64')
  const dates = new Intl.DateTimeFormat('uk-UA', {dateStyle:'long',timeZone:'UTC'})
  const sections = Array.from(Map.groupBy(entries, item => item.date), ([date, items]) => {
    const bullets = items.map(({id,text,photo}) => {
      const safe = text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
      const image = photo ? `<a href="${photo}"><img src="${photo}" alt="Було і стало" loading="lazy"></a>` : ''
      return `<li id="${id}">${safe}${image}</li>`
    })
    return `<section><h2><time datetime="${date}">${dates.format(new Date(date))}</time></h2><ul>${bullets.join('')}</ul></section>`
  })
  return `<!doctype html><html lang="uk"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${cleanAddress}<title>Що нового · Запоріжжя</title><link rel="icon" type="image/svg+xml" href="${icon}">
<style>
body{margin:0 auto;padding:clamp(20px,6vw,72px) 24px;max-width:720px;background:#f6f4ec;color:#192f35;font:18px/1.5 system-ui;overflow-wrap:anywhere}
nav,section{border-bottom:1px solid #bdc9c5;padding-bottom:20px}
nav{display:flex;justify-content:space-between;font-size:16px}
a,h2,li::marker{color:#12655c}
h1{font: bold clamp(46px,8vw,78px)/1 Georgia;margin:0.8em 0}
h2{font-size:18px;margin:28px 0 12px}
ul{padding-left:22px}li{margin:12px 0;padding-left:6px}
img{display:block;width:100%;height:auto;aspect-ratio:auto 8/9;margin:12px 0 24px;border-radius:8px}
</style><nav><a href="/zp/">← Запоріжжя</a><a href="/zp/changelog.json">JSON</a></nav>
<main><h1>Що нового</h1>${sections.join('')}</main></html>`
}

export function mapChanges(entries = readChanges()) {
  return entries.filter(entry => entry.points)
}

// Keep all entries from the latest two changelog dates (minimum 25 entries) so a live
// tab can diff same-day UUIDv4 additions without downloading the full archive.
export function recentChanges(entries = readChanges()) {
  const dates = new Set()
  const list = []
  for (const entry of entries) {
    if (dates.size >= 2 && !dates.has(entry.date) && list.length >= 25) break
    dates.add(entry.date)
    const item = {date: entry.date, id: entry.id, text: entry.text}
    if (entry.photo) item.photo = entry.photo
    if (entry.points) item.points = entry.points
    list.push(item)
  }
  return list
}

export function releaseChangeIds(entries = readChanges()) {
  return recentChanges(entries).map(entry => entry.id.slice(0, 8)).sort()
}

function assets() {
  const entries = readChanges()
  return new Map([['changelog/map.json',JSON.stringify(mapChanges(entries))],['changelog/recent.json',JSON.stringify(recentChanges(entries))],['changelog.json', JSON.stringify(entries)], ['changelog/index.html', render(entries)],
    ...entries.filter(entry => entry.photo).map(entry => ['changelog/' + entry.id + '.jpg', photoFile(entry)])])
}

export const changelog = {
  name:'game-changelog',
  config: () => ({define: {__ZP_RELEASE_CHANGES__: JSON.stringify(releaseChangeIds())}}),
  generateBundle() {
    for (const [fileName,source] of assets()) this.emitFile({type:'asset',fileName,source})
  },
  configureServer(server) {
    // Serve fresh fragments before Vite's SPA fallback routes these URLs to the game.
    server.middlewares.use((req,res,next) => {
      const path = req.url.split('?')[0]
      if (!/^\/zp\/changelog(?:\.json|\/?|\/index\.html|\/map\.json|\/recent\.json|\/[\w-]+\.jpg)$/.test(path)) return next()
      const name = /\.(?:json|jpg)$/.test(path) ? path.slice('/zp/'.length) : 'changelog/index.html'
      const entries = readChanges()
      const photo = entries.find(entry => entry.photo==='/zp/'+name)
      const body = name==='changelog/map.json' ? JSON.stringify(mapChanges(entries)) :
        name==='changelog/recent.json' ? JSON.stringify(recentChanges(entries)) :
        name==='changelog.json' ? JSON.stringify(entries) :
        name==='changelog/index.html' ? render(entries) : photo && photoFile(photo)
      if (!body) return next()
      res.setHeader('Content-Type', name.endsWith('.jpg') ? 'image/jpeg' :
        (name.endsWith('.json') ? 'application/json' : 'text/html') + '; charset=utf-8')
      res.end(body)
    })
  }
}
