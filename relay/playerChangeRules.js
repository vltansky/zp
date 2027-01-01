// What a player's ChatGPT may send. The sender, the Worker and the job that opens pull requests all ask here,
// so the last one to touch the repository repeats the check.
export const limits={files:20,text:200000,photo:600000,total:2000000,title:100,about:4000}

// Places, their words, notes and the changelog. Nothing here runs in CI or changes how the game is built.
const text=[/^src\/places\/(?:[\w-]+\/){0,2}[\w-]+\.ts$/,/^src\/en\/[\w-]+\.ts$/,/^docs\/places\/[\w-]+\.md$/,/^qa\/gapDecisions\/[\w-]+\.json$/,
  /^changes\/\d{4}-\d\d-\d\d-[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}\.(?:md|json)$/]
const photo=/^changes\/\d{4}-\d\d-\d\d-[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}\.jpg$/
const allowed=path=>typeof path==='string'&&(photo.test(path)||text.some(rule=>rule.test(path)))
export const isPhoto=path=>photo.test(path)

// Direction and invisible marks can make code read differently from what it does.
const hidden=/[\0-\x08\x0b\x0c\x0e-\x1f\x7f\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]|[\u{e0000}-\u{e007f}]/u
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
    if(!allowed(path))return fail(`This file cannot be changed this way: ${plainLine(String(path),150)}. Only places (src/places), translations (src/en), notes (docs/places, qa/gapDecisions) and new files from "pnpm change" are accepted.`)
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
