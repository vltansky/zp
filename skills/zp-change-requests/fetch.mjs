#!/usr/bin/env node
// Lists player change requests from the zp-player-notes Worker (relay/notes.js), saves their voice notes
// and screenshots to local files, claims them for one agent and updates their status. Node built-ins only. Needs ZP_NOTES_TOKEN in the environment.
//
//   node skills/zp-change-requests/fetch.mjs                  new requests, audio and screenshots to /tmp/zp-change-requests
//   node skills/zp-change-requests/fetch.mjs --all --limit 20 every status
//   node skills/zp-change-requests/fetch.mjs --status reviewed --json
//   node skills/zp-change-requests/fetch.mjs --claim <id> --by <agent>   new → in_progress; refuses another agent's or finished work
//   node skills/zp-change-requests/fetch.mjs --release <id>               back to new, claim cleared
//   node skills/zp-change-requests/fetch.mjs --mark-done <id> --note "<commit/summary>"
//   node skills/zp-change-requests/fetch.mjs --set-status <id> reviewed
//   node skills/zp-change-requests/fetch.mjs --delete <id>     test records only
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

export const notesApi='https://zp-player-notes.vl-tansky.workers.dev'
// Voice notes and pictures in issues are still served by Wix Media. The collection is the old store, kept as a copy.
export const wixSite={siteId:'ed87627d-f31f-4105-85d2-f001ac93cb0a',collection:'ZpChangeRequests',api:'https://www.wixapis.com/wix-data/v2'}
export const statuses=['new','in_progress','reviewed','done','archived']
// Statuses that close a request: claiming or releasing one needs --force.
const finished=['done','archived']
const usage=`Usage: fetch.mjs [--all | --status <s>] [--limit <n>] [--out <dir>] [--no-audio] [--no-screenshot] [--json]
       fetch.mjs --claim <id> [--by <agent>] [--force] | --release <id> [--by <agent>] [--force]
       fetch.mjs --mark-done <id> | --set-status <id> <status>   [--by <agent>] [--note <text>]
       fetch.mjs --delete <id>
--by defaults to $ZP_AGENT, then $USER. A refused claim or release exits with code 2.`

// A claim or release the current state does not allow. Exit code 2 tells agents to skip the item.
export class Refused extends Error{}
export const agentName=(env=process.env)=>env.ZP_AGENT||env.USER||'agent'

const extensions={'image/jpeg':'jpg','image/jpg':'jpg','image/png':'png','image/webp':'webp','audio/webm':'webm','audio/mp4':'m4a','audio/x-m4a':'m4a','audio/aac':'aac','audio/ogg':'ogg','audio/opus':'opus',
  'audio/mpeg':'mp3','audio/mp3':'mp3','audio/wav':'wav','audio/x-wav':'wav','audio/wave':'wav','audio/flac':'flac','audio/3gpp':'3gp'}
// File extension for a MIME type; codec parameters are ignored.
export function extensionFor(mime){
  const base=String(mime??'').split(';')[0].trim().toLowerCase()
  return extensions[base]??(/^(?:audio|image)\/([a-z0-9]+)$/.exec(base)?.[1]??'bin')
}

// data:<mime>[;params];base64,<data> → MIME without parameters and the raw bytes.
export function decodeDataUrl(url){
  const match=/^data:([^;,]*)((?:;[^;,]*)*?);base64,([A-Za-z0-9+/=\s]*)$/.exec(String(url??''))
  if(!match)throw new Error('Not a base64 data URL')
  const base64=match[3].replace(/\s+/g,'')
  if(!/^[A-Za-z0-9+/]*={0,2}$/.test(base64)||base64.length%4===1)throw new Error('Malformed base64 data')
  return {mime:match[1]||'application/octet-stream',bytes:Buffer.from(base64,'base64')}
}

// Item ids are UUIDs; anything else is reduced to a safe file name.
export const audioPath=(dir,id,mime)=>join(dir,String(id).replace(/[^\w.-]/g,'_')+'.'+extensionFor(mime))

async function saveData(url,claimed,dir,id){
  const {mime,bytes}=decodeDataUrl(url)
  const type=claimed||mime
  const file=audioPath(dir,id,type)
  await mkdir(dir,{recursive:true})
  await writeFile(file,bytes)
  return {file,bytes:bytes.length,mime:type}
}
export async function saveAudio(item,dir){
  if(item.audioDataUrl)return saveData(item.audioDataUrl,item.audioMime,dir,item.id)
}
// The still of the player's view, next to the voice note: <id>.jpg.
export async function saveScreenshot(item,dir){
  if(item.screenshotDataUrl)return saveData(item.screenshotDataUrl,item.screenshotMime,dir,item.id)
}

export function parseArgs(argv){
  const o={status:'new',limit:50,out:'/tmp/zp-change-requests',json:false,audio:true,screenshot:true}
  const value=(i,flag)=>{
    const v=argv[i]
    if(v===undefined||v.startsWith('--'))throw new Error(flag+' needs a value')
    return v
  }
  for(let i=0;i<argv.length;i++){
    const a=argv[i]
    if(a==='--all')o.status=undefined
    else if(a==='--status')o.status=value(++i,a)
    else if(a==='--limit'){
      o.limit=Number(value(++i,a))
      if(!Number.isInteger(o.limit)||o.limit<1||o.limit>1000)throw new Error('--limit must be 1..1000')
    }
    else if(a==='--out')o.out=resolve(value(++i,a))
    else if(a==='--json')o.json=true
    else if(a==='--no-audio')o.audio=false
    else if(a==='--no-screenshot')o.screenshot=false
    else if(a==='--mark-done')o.update={id:value(++i,a),status:'done'}
    else if(a==='--set-status')o.update={id:value(++i,a),status:value(++i,a)}
    else if(a==='--claim')o.claim=value(++i,a)
    else if(a==='--release')o.release=value(++i,a)
    else if(a==='--by')o.by=value(++i,a).trim()
    else if(a==='--note'){
      // Any text, '' clears the resolution; only a missing value is an error.
      o.note=argv[++i]
      if(o.note===undefined)throw new Error('--note needs a value')
    }
    else if(a==='--force')o.force=true
    else if(a==='--delete')o.remove=value(++i,a)
    else if(a==='--help'||a==='-h')o.help=true
    else throw new Error('Unknown argument '+a)
  }
  if(o.update&&!/^[\w-]{1,20}$/.test(o.update.status))throw new Error('Status must be a short word, e.g. '+statuses.join(', '))
  if([o.update,o.claim,o.release,o.remove].filter(Boolean).length>1)throw new Error('Give one of --claim, --release, --mark-done, --set-status, --delete')
  if(o.by!==undefined&&!/^[^\p{Cc}]{1,60}$/u.test(o.by))throw new Error('--by must be 1..60 characters')
  if(o.note!==undefined&&o.note.length>1000)throw new Error('--note must be at most 1000 characters')
  if((o.by!==undefined||o.force)&&!(o.update||o.claim||o.release))throw new Error('--by and --force go with --claim, --release, --mark-done or --set-status')
  if(o.note!==undefined&&!o.update)throw new Error('--note goes with --mark-done or --set-status')
  return o
}

// Newest first; no status means every item.
export function queryBody({status,limit}){
  return {query:{...(status?{filter:{status}}:{}),sort:[{fieldName:'_createdDate',order:'DESC'}],paging:{limit}}}
}
// SET_FIELD for each given field; others, the audio included, stay as stored. '' clears a field.
export function fieldsPatch(id,fields){
  return {patch:{dataItemId:id,fieldModifications:Object.entries(fields)
    .map(([fieldPath,value])=>({fieldPath,action:'SET_FIELD',setFieldOptions:{value}}))}}
}
export const statusPatch=(id,status)=>fieldsPatch(id,{status})

// Why this agent may not claim the item now, or nothing. Re-claiming your own item is fine.
export function claimRefusal(r,by,force){
  if(force)return
  if(r.status==='in_progress'&&r.claimedBy&&r.claimedBy!==by)
    return `${r.id} is already in_progress, claimed by ${r.claimedBy}${r.claimedAt?' at '+r.claimedAt:''}. Skip it, or pass --force to take it over`
  if(finished.includes(r.status))
    return `${r.id} is already ${r.status}${r.claimedBy?' (by '+r.claimedBy+')':''}${r.resolution?': '+r.resolution:''}. Pass --force to reopen it`
}
// Releasing another agent's claim or a finished request needs --force as well.
export function releaseRefusal(r,by,force){
  if(force)return
  if(r.status==='in_progress'&&r.claimedBy&&r.claimedBy!==by)
    return `${r.id} is claimed by ${r.claimedBy}${r.claimedAt?' at '+r.claimedAt:''}, not ${by}. Pass --by ${r.claimedBy} or --force to release it`
  if(finished.includes(r.status))return `${r.id} is already ${r.status}. Pass --force to reopen it`
}

// A stored note flattened to the fields a reviewer needs.
export function flatten(dataItem){
  const d=dataItem.data??{}
  return {id:dataItem.id??d._id,createdDate:d._createdDate?.$date??d._createdDate,status:d.status,text:d.text??'',placeLabel:d.placeLabel,
    x:d.x,z:d.z,lat:d.lat,lng:d.lng,heading:d.heading,mode:d.mode,vehicleModel:d.vehicleModel,inputMethod:d.inputMethod,lang:d.lang,
    playerName:d.playerName,clientVersion:d.clientVersion,userAgent:d.userAgent,
    audioMime:d.audioMime,audioDurationSec:d.audioDurationSec,audioSizeBytes:d.audioSizeBytes,audioDataUrl:d.audioDataUrl,
    screenshotMime:d.screenshotMime,screenshotSizeBytes:d.screenshotSizeBytes,screenshotDataUrl:d.screenshotDataUrl,
    claimedBy:d.claimedBy||undefined,claimedAt:d.claimedAt||undefined,resolution:d.resolution||undefined}
}

// Claim and resolution in one line, or nothing when neither is recorded.
export function claimLine(r){
  return [r.claimedBy?'claimed by '+r.claimedBy+(r.claimedAt?' at '+r.claimedAt:''):'',r.resolution?'resolution: '+r.resolution:''].filter(Boolean).join(' · ')
}

const kb=bytes=>(bytes/1024).toFixed(1)+' KB'
export function describe(r,saved,shot){
  const coords=[r.x!=null&&r.z!=null?'x '+Math.round(r.x)+', z '+Math.round(r.z):'',
    r.lat!=null&&r.lng!=null?Number(r.lat).toFixed(5)+', '+Number(r.lng).toFixed(5):''].filter(Boolean).join(' · ')
  const mode=r.mode==='car'?'car'+(r.vehicleModel?' '+r.vehicleModel:''):r.vehicleModel||r.mode||'?'
  const audio=r.audioDataUrl||r.audioMime?'audio '+(r.audioDurationSec!=null?r.audioDurationSec+' s':'?')+', '+
    (r.audioSizeBytes!=null?kb(r.audioSizeBytes):'?')+', '+(r.audioMime??'?')+(saved?' → '+saved.file:saved===null?' (decode failed)':''):'no audio'
  const picture=r.screenshotDataUrl||r.screenshotMime?'screenshot '+(r.screenshotSizeBytes!=null?kb(r.screenshotSizeBytes):'?')+', '+(r.screenshotMime??'?')+
    (shot?' → '+shot.file:shot===null?' (decode failed)':''):'no screenshot'
  return [`● ${r.id}  ${r.createdDate??''}  [${r.status??'?'}]`,
    `  place: ${r.placeLabel||'-'} · ${coords||'no coords'} · ${mode} · ${r.inputMethod??''} ${r.lang??''}`.trimEnd(),
    `  text:  ${r.text?r.text.replace(/\n/g,'\n         '):'(audio only)'}`,
    `  ${audio}`,
    `  ${picture}`,
    ...claimLine(r)?['  '+claimLine(r)]:[]].join('\n')
}

// In the workflow GitHub vouches for the run (relay/githubJob.js), so the Worker needs no shared secret.
export async function jobToken(){
  const {ACTIONS_ID_TOKEN_REQUEST_URL:url,ACTIONS_ID_TOKEN_REQUEST_TOKEN:token}=process.env
  if(!url)return
  const response=await fetch(url+'&audience=zp-player-notes',{headers:{authorization:'Bearer '+token}})
  if(!response.ok)throw new Error('Job token → '+response.status)
  return (await response.json()).value
}

// `key` may be a function: a job's token lives for minutes, so it asks for a fresh one.
async function headers(key,base){
  const value=typeof key==='function'?await key():key
  if(base===notesApi){
    if(!value)throw new Error('Set ZP_NOTES_TOKEN in the environment (the NOTES_TOKEN secret of the zp-player-notes Worker)')
    return {authorization:'Bearer '+value,'content-type':'application/json'}
  }
  if(!value)throw new Error('Set WIX_API_KEY in the environment (an API key with Wix Data and Media permissions for the vltansky.com site)')
  return {authorization:value,'wix-site-id':wixSite.siteId,'content-type':'application/json'}
}
export async function call(send,key,method,path,body,base=notesApi){
  const response=await send(base+path,{method,headers:await headers(key,base),...(body?{body:JSON.stringify(body)}:{})})
  const data=await response.json().catch(()=>({}))
  // Only the status and the server's message: never the request headers.
  if(!response.ok)throw new Error(method+' '+path+' → '+response.status+' '+(data.message||data.details?.applicationError?.code||''))
  return data
}

export async function listRequests(o,{key=process.env.ZP_NOTES_TOKEN,send=fetch}={}){
  const data=await call(send,key,'POST','/items/query',queryBody(o))
  const items=(data.dataItems??[]).map(flatten)
  for(const item of items){
    item.saved=undefined;item.shot=undefined
    if(o.audio&&item.audioDataUrl){
      try{item.saved=await saveAudio(item,o.out)}catch{item.saved=null}
    }
    if(o.screenshot!==false&&item.screenshotDataUrl){
      try{item.shot=await saveScreenshot(item,o.out)}catch{item.shot=null}
    }
  }
  return items
}

export async function getRequest(id,{key=process.env.ZP_NOTES_TOKEN,send=fetch}={}){
  const data=await call(send,key,'GET','/items/'+encodeURIComponent(id))
  return flatten(data.dataItem??{id,data:{}})
}
async function patch(id,fields,{key=process.env.ZP_NOTES_TOKEN,send=fetch}={}){
  const data=await call(send,key,'PATCH','/items/'+encodeURIComponent(id),fieldsPatch(id,fields))
  return flatten(data.dataItem??{id,data:fields})
}

// Status only, as before; --by also records who, --note the resolution.
export function setStatus(id,status,{by,note,now=()=>new Date(),...io}={}){
  return patch(id,{status,...by?{claimedBy:by}:{},...by&&status==='in_progress'?{claimedAt:now().toISOString()}:{},...note!==undefined?{resolution:note}:{}},io)
}

// new → in_progress for one agent. Wix has no conditional write, so the claim is read back:
// if another agent patched in between, the last writer holds it and this one is refused.
export async function claimRequest(id,{by=agentName(),force=false,now=()=>new Date(),...io}={}){
  const refusal=claimRefusal(await getRequest(id,io),by,force)
  if(refusal)throw new Refused(refusal)
  await patch(id,{status:'in_progress',claimedBy:by,claimedAt:now().toISOString()},io)
  const held=await getRequest(id,io)
  if(held.claimedBy!==by)throw new Refused(`${id} was claimed by ${held.claimedBy??'someone else'} at the same time. Skip it`)
  return held
}

export async function releaseRequest(id,{by=agentName(),force=false,...io}={}){
  const refusal=releaseRefusal(await getRequest(id,io),by,force)
  if(refusal)throw new Refused(refusal)
  return patch(id,{status:'new',claimedBy:'',claimedAt:''},io)
}

export async function removeRequest(id,{key=process.env.ZP_NOTES_TOKEN,send=fetch}={}){
  await call(send,key,'DELETE','/items/'+encodeURIComponent(id))
}

async function main(argv){
  const o=parseArgs(argv)
  if(o.help){console.log(usage);return}
  const r=o.claim?await claimRequest(o.claim,{by:o.by??agentName(),force:o.force}):
    o.release?await releaseRequest(o.release,{by:o.by??agentName(),force:o.force}):
    o.update?await setStatus(o.update.id,o.update.status,{by:o.by,note:o.note}):undefined
  if(r){
    console.log(o.json?JSON.stringify({id:r.id,status:r.status,claimedBy:r.claimedBy,claimedAt:r.claimedAt,resolution:r.resolution}):
      `${r.id} → ${r.status}${claimLine(r)?' ('+claimLine(r)+')':''}`)
    return
  }
  if(o.remove){
    await removeRequest(o.remove)
    console.log(o.json?JSON.stringify({id:o.remove,deleted:true}):'deleted '+o.remove)
    return
  }
  const items=await listRequests(o)
  if(o.json){
    console.log(JSON.stringify(items.map(({audioDataUrl,screenshotDataUrl,saved,shot,...r})=>({...r,hasAudio:!!audioDataUrl,audioFile:saved?.file??null,
      hasScreenshot:!!screenshotDataUrl,screenshotFile:shot?.file??null})),null,2))
    return
  }
  console.log(`${items.length} request(s)${o.status?' with status "'+o.status+'"':''}, newest first${o.audio||o.screenshot?'; files in '+o.out:''}\n`)
  for(const r of items)console.log(describe(r,r.saved,r.shot)+'\n')
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  main(process.argv.slice(2)).catch(e=>{console.error((e instanceof Refused?'Refused: ':'Error: ')+e.message);process.exitCode=e instanceof Refused?2:1})
}
