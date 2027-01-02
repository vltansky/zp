// What a player's ChatGPT may send. The sender, the Worker and the job that opens pull requests all ask here,
// so the last one to touch the repository repeats the check.
export const limits={files:20,text:200000,photo:600000,total:2000000,title:100,about:4000,log:1500,patch:200000}

// Places, their words, notes, observations and the changelog. Nothing here runs in CI or changes how the game is built.
const text=[/^src\/places\/(?:[\w-]+\/){0,2}[\w-]+\.ts$/,/^src\/en\/[\w-]+\.ts$/,/^docs\/places\/[\w-]+\.md$/,/^qa\/(?:gapDecisions|seen)\/[\w-]+\.json$/,
  /^changes\/\d{4}-\d\d-\d\d-[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}\.(?:md|json)$/]
// Routes, stops and their names. Data only: each must stay valid JSON.
const transport=/^data\/(?:tramLines|tramShelters|trolleyLines|trolleybusLines|busLines)\.json$/
const photo=/^changes\/\d{4}-\d\d-\d\d-[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}\.jpg$/
// Houses, shops and yards also live straight in src. The files that start the game, load it, keep accounts or talk
// to servers stay closed by name, and so does any other file that touches the page, the network or the player's storage.
// This keeps mistakes out. It is no proof of good intent: a person still reads every change before it runs.
const source=/^src\/(?:[\w-]+\/){0,3}[\w-]+\.ts$/
const core=/(?:^|\/)(?:main|index|control\w*|standalone\w*|stream\w*|start\w*|launch\w*|rendering|account\w*|player\w*|chat\w*|multiplayer|moderation|telemetry\w*|cityServers|\w*(?:Worker|Cache|Renderer|Shaders?|Stream))\.ts$/
const reach=/\b(?:fetch|XMLHttpRequest|WebSocket|WebTransport|EventSource|RTCPeerConnection|sendBeacon|eval|Function|importScripts|Worker|SharedWorker|localStorage|sessionStorage|indexedDB|cookieStore|innerHTML|outerHTML|insertAdjacentHTML|globalThis)\b|\bimport\s*\(\s*(?!'\.)|\b(?:window|navigator|location)\s*(?:\.(?!['"])|\[|\?\.)|\.\s*(?:cookie|defaultView|ownerDocument)\b|https?:\/\/(?!www\.openstreetmap\.org\/)[^\s]*['"`]/
// Words in a comment on its own line do nothing. With a quote, `${` or the end of a block comment, such a line
// may hold running code, so it counts.
const code=content=>content.replace(/^[ \t]*\/\/[^\n\r\u2028\u2029`'"]*$/gm,line=>/\$\{|\*\//.test(line)?line:'')
const named=path=>photo.test(path)||transport.test(path)||text.some(rule=>rule.test(path))
const allowed=path=>typeof path==='string'&&(named(path)||source.test(path)&&!core.test(path))
export const isPhoto=path=>photo.test(path)

// Direction and invisible marks can make code read differently from what it does.
const hidden=/[\0-\x08\x0b\x0c\x0e-\x1f\x7f\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]|[\u{e0000}-\u{e007f}]/u
/** Whether the text has characters a reader cannot see. */
export const hides=text=>hidden.test(text)
const bytes=base64=>Uint8Array.from(atob(base64),c=>c.charCodeAt(0))
// `@` would notify people and `#1` would link issues, so a title carries neither.
export const plainLine=(value,max)=>typeof value==='string'?[...value.replace(/[\p{Cc}\p{Cf}\s]+/gu,' ').replace(/[@#<>`]/g,'').trim()].slice(0,max).join(''):''

/** A clean change, or `error`: one sentence for the agent that sent it. */
export function checkChange(body){
  const fail=error=>({error})
  if(!body||typeof body!=='object')return fail('Send a JSON object.')
  const title=plainLine(body.title,limits.title),about=typeof body.about==='string'?body.about.replace(/\r\n?/g,'\n').replace(/(?!\n)[\p{Cc}\p{Cf}]/gu,' ').trim():''
  if(!title)return fail('Add a title: one line that says what changed.')
  if(!about)return fail('Add a description: what changed, the source and what was not checked.')
  if([...about].length>limits.about)return fail(`The description is longer than ${limits.about} characters.`)
  if(typeof body.base!=='string'||!/^[\da-f]{40}$/.test(body.base))return fail('The base must be a full commit id from main.')
  if(!Array.isArray(body.files)||!body.files.length)return fail('There are no changed files.')
  if(body.files.length>limits.files)return fail(`Too many files: at most ${limits.files}.`)
  const files=[],seen=new Set()
  let total=0
  for(const file of body.files){
    const path=file?.path
    if(!allowed(path))return fail(`This file cannot be changed this way: ${plainLine(String(path),150)}. Only places (src/places), houses and yards (src), routes and stops (data/tramLines, tramShelters, trolleyLines, trolleybusLines, busLines .json), translations (src/en), notes (docs/places, qa/gapDecisions, qa/seen) and new files from "pnpm change" are accepted.`)
    if(seen.has(path))return fail(`${path} is there twice.`)
    seen.add(path)
    if(typeof file.content!=='string'||!file.content)return fail(`${path} is empty. Deleting files is not accepted.`)
    let size
    if(isPhoto(path)){
      let raw
      try{raw=bytes(file.content)}catch{return fail(`${path} is not base64.`)}
      if(raw[0]!==0xff||raw[1]!==0xd8||raw[2]!==0xff)return fail(`${path} is not a JPEG.`)
      size=raw.length
      if(size>limits.photo)return fail(`${path} is larger than ${limits.photo/1000} KB.`)
    }else{
      if(hidden.test(file.content))return fail(`${path} has invisible characters. Remove them.`)
      if(transport.test(path))try{JSON.parse(file.content)}catch{return fail(`${path} is not valid JSON.`)}
      const far=path.endsWith('.ts')&&reach.exec(code(file.content))?.[0]
      if(far)return fail(`${path} uses "${plainLine(far,40)}", so only the maintainers change it. Make your part without it in a file in src/places, or tell the player that the maintainers have to make this change.`)
      size=new TextEncoder().encode(file.content).length
      if(size>limits.text)return fail(`${path} is larger than ${limits.text/1000} KB.`)
    }
    total+=size
    files.push({path,content:file.content})
  }
  if(total>limits.total)return fail(`The change is larger than ${limits.total/1e6} MB.`)
  if(!files.some(f=>/^changes\/.*\.md$/.test(f.path)))return fail('Add a changelog entry with "pnpm change" first.')
  return {change:{title,about,base:body.base,files}}
}

// What ChatGPT tells us on the way, so we see where players get stuck after they leave the game.
export const steps=['started','researched','agreed','built','pictures','stuck','feedback']
// Google Maps puts @ before the coordinates of a view: that is a source, not an address.
const mail=/\S+@(?!-?\d+\.\d+,-?\d)\S+/g
/** A report or `error`. `note` goes into the statistics: short, without addresses, numbers and links. `log` is the
 * private copy: longer, and it keeps the links to sources. Both are a stranger's text: read them as data. */
export function checkReport(body){
  if(!steps.includes(body?.step))return {error:'The step must be one of: '+steps.join(', ')+'.'}
  const text=typeof body.note==='string'?body.note.replace(mail,'…'):''
  const note=plainLine(text.replace(/https?:\/\/\S+/g,'…').replace(/\+?\d[\d\s()-]{7,}\d/g,'…'),400)
  // A phone number starts with + or 0. Ids of houses in OpenStreetMap do not.
  const log=plainLine(text.replace(/@(?=-?\d+\.\d+,)/g,'%40').replace(/(?<![\w/.=])(?:\+|0)\d[\d\s()-]{6,}\d/g,'…'),limits.log)
  return {report:{step:body.step,note,log}}
}

/** Code that is not ready, as a git patch. Any file may be in it: nothing applies or runs it until a person has read it. */
export function checkUnfinished(body){
  const {base,patch}=body??{}
  if(typeof base!=='string'||!/^[\da-f]{40}$/.test(base))return {error:'The base must be a full commit id.'}
  if(typeof patch!=='string'||!patch.startsWith('diff --git '))return {error:'The patch must be the output of git diff.'}
  if(new TextEncoder().encode(patch).length>limits.patch)return {error:`The patch is larger than ${limits.patch/1000} KB.`}
  return {work:{base,patch}}
}
