#!/usr/bin/env node
// Lists player change requests from the Wix CMS collection ZpChangeRequests, saves their voice notes
// and screenshots to local files and updates their status. Node built-ins only. Needs WIX_API_KEY in the environment.
//
//   node skills/zp-change-requests/fetch.mjs                  new requests, audio and screenshots to /tmp/zp-change-requests
//   node skills/zp-change-requests/fetch.mjs --all --limit 20 every status
//   node skills/zp-change-requests/fetch.mjs --status reviewed --json
//   node skills/zp-change-requests/fetch.mjs --mark-done <id>
//   node skills/zp-change-requests/fetch.mjs --set-status <id> reviewed
//   node skills/zp-change-requests/fetch.mjs --delete <id>     test records only
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

export const wixSite={siteId:'ed87627d-f31f-4105-85d2-f001ac93cb0a',collection:'ZpChangeRequests',api:'https://www.wixapis.com/wix-data/v2'}
export const statuses=['new','reviewed','done','archived']
const usage=`Usage: fetch.mjs [--all | --status <s>] [--limit <n>] [--out <dir>] [--no-audio] [--no-screenshot] [--json]
       fetch.mjs --mark-done <id> | --set-status <id> <status> | --delete <id>`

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

// Item ids come from Wix (UUIDs); anything else is reduced to a safe file name.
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
    else if(a==='--delete')o.remove=value(++i,a)
    else if(a==='--help'||a==='-h')o.help=true
    else throw new Error('Unknown argument '+a)
  }
  if(o.update&&!/^[\w-]{1,20}$/.test(o.update.status))throw new Error('Status must be a short word, e.g. '+statuses.join(', '))
  return o
}

// Newest first; no status means every item.
export function queryBody({status,limit}){
  return {dataCollectionId:wixSite.collection,query:{...(status?{filter:{status}}:{}),sort:[{fieldName:'_createdDate',order:'DESC'}],paging:{limit}}}
}
export function statusPatch(id,status){
  return {dataCollectionId:wixSite.collection,patch:{dataItemId:id,fieldModifications:[{fieldPath:'status',action:'SET_FIELD',setFieldOptions:{value:status}}]}}
}

// A Wix data item flattened to the fields a reviewer needs.
export function flatten(dataItem){
  const d=dataItem.data??{}
  return {id:dataItem.id??d._id,createdDate:d._createdDate?.$date??d._createdDate,status:d.status,text:d.text??'',placeLabel:d.placeLabel,
    x:d.x,z:d.z,lat:d.lat,lng:d.lng,heading:d.heading,mode:d.mode,vehicleModel:d.vehicleModel,inputMethod:d.inputMethod,lang:d.lang,
    playerName:d.playerName,clientVersion:d.clientVersion,userAgent:d.userAgent,
    audioMime:d.audioMime,audioDurationSec:d.audioDurationSec,audioSizeBytes:d.audioSizeBytes,audioDataUrl:d.audioDataUrl,
    screenshotMime:d.screenshotMime,screenshotSizeBytes:d.screenshotSizeBytes,screenshotDataUrl:d.screenshotDataUrl}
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
    `  ${picture}`].join('\n')
}

function headers(key){
  if(!key)throw new Error('Set WIX_API_KEY in the environment (an API key with Wix Data permissions for the vltansky.com site)')
  return {authorization:key,'wix-site-id':wixSite.siteId,'content-type':'application/json'}
}
async function call(send,key,method,path,body){
  const response=await send(wixSite.api+path,{method,headers:headers(key),...(body?{body:JSON.stringify(body)}:{})})
  const data=await response.json().catch(()=>({}))
  // Only the status and Wix's message: never the request headers.
  if(!response.ok)throw new Error(method+' '+path+' → '+response.status+' '+(data.message??''))
  return data
}

export async function listRequests(o,{key=process.env.WIX_API_KEY,send=fetch}={}){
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

export async function setStatus(id,status,{key=process.env.WIX_API_KEY,send=fetch}={}){
  const data=await call(send,key,'PATCH','/items/'+encodeURIComponent(id),statusPatch(id,status))
  return flatten(data.dataItem??{id,data:{status}})
}

export async function removeRequest(id,{key=process.env.WIX_API_KEY,send=fetch}={}){
  await call(send,key,'DELETE','/items/'+encodeURIComponent(id)+'?dataCollectionId='+wixSite.collection)
}

async function main(argv){
  const o=parseArgs(argv)
  if(o.help){console.log(usage);return}
  if(o.update){
    const r=await setStatus(o.update.id,o.update.status)
    console.log(o.json?JSON.stringify({id:r.id,status:r.status}):`${r.id} → ${r.status}`)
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
  main(process.argv.slice(2)).catch(e=>{console.error('Error: '+e.message);process.exitCode=1})
}
