#!/usr/bin/env node
// Turns new player change requests from the Wix CMS into public GitHub issues, so any agent can pick them up
// with `gh` alone. Voice notes and screenshots go to the Wix Media Manager and the issue links their public URLs.
// The player name and user agent are never published. Node built-ins only.
//
//   WIX_API_KEY=... GITHUB_TOKEN=... node skills/zp-change-requests/sync.mjs --repo vltansky/zp
//   WIX_API_KEY=... node skills/zp-change-requests/sync.mjs --dry-run      print the issues, upload and write nothing
//
// Runs on a schedule in .github/workflows/change-requests.yml.
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {call,decodeDataUrl,extensionFor,fieldsPatch,listRequests} from './fetch.mjs'

export const label='player-request'
const mediaApi='https://www.wixapis.com/site-media/v1'
const githubApi='https://api.github.com'
// Hidden marker in every issue body: the CMS id, so a re-run never files the same request twice.
export const marker=id=>`<!-- zp-request:${id} -->`
const markerPattern=/<!-- zp-request:([\w-]+) -->/

const usage=`Usage: sync.mjs [--repo <owner/name>] [--limit <n>] [--dry-run]
Needs WIX_API_KEY; GITHUB_TOKEN unless --dry-run. --repo defaults to $GITHUB_REPOSITORY.`

export function parseArgs(argv,env=process.env){
  const o={repo:env.GITHUB_REPOSITORY,limit:20,dryRun:false}
  for(let i=0;i<argv.length;i++){
    const a=argv[i]
    if(a==='--repo')o.repo=argv[++i]
    else if(a==='--limit')o.limit=Number(argv[++i])
    else if(a==='--dry-run')o.dryRun=true
    else if(a==='--help'||a==='-h')o.help=true
    else throw new Error('Unknown argument '+a+'\n'+usage)
  }
  if(!o.help&&!/^[\w.-]+\/[\w.-]+$/.test(o.repo??''))throw new Error('Pass --repo <owner/name> or set GITHUB_REPOSITORY')
  if(!Number.isInteger(o.limit)||o.limit<1||o.limit>100)throw new Error('--limit must be 1..100')
  return o
}

// Upload one data URL to the Media Manager and return its public URL. Audio may be transcoded,
// so its playable URL can sit under media.audio.assets instead of file.url.
export async function uploadMedia(dataUrl,claimedMime,name,{key=process.env.WIX_API_KEY,send=fetch}={}){
  const {mime,bytes}=decodeDataUrl(dataUrl)
  const type=String(claimedMime||mime).split(';')[0].trim().toLowerCase()
  const fileName=name+'.'+extensionFor(type)
  const {uploadUrl}=await call(send,key,'POST','/files/generate-upload-url',
    {mimeType:type,fileName,sizeInBytes:String(bytes.length),filePath:'/zp-change-requests',private:false},mediaApi)
  if(!uploadUrl)throw new Error('Wix returned no upload URL')
  const response=await send(uploadUrl+(uploadUrl.includes('?')?'&':'?')+'filename='+encodeURIComponent(fileName),
    {method:'PUT',headers:{'content-type':type},body:bytes})
  const data=await response.json().catch(()=>({}))
  if(!response.ok)throw new Error('Media upload → '+response.status+' '+(data.message??''))
  const file=data.file??{}
  const url=file.url??file.media?.audio?.assets?.[0]?.url??file.media?.image?.image?.url
  if(!url)throw new Error('Media upload returned no file URL')
  return url
}

// Player text is untrusted: a fence longer than any backtick run inside keeps it from rendering
// as markdown, so it cannot ping @users, link #issues or embed images.
export function fenced(text){
  const run=Math.max(2,...[...String(text).matchAll(/`+/g)].map(m=>m[0].length))
  return '`'.repeat(run+1)+'text\n'+text+'\n'+'`'.repeat(run+1)
}

// Any CMS field can be written by a visitor, so short values outside the fence go in code spans.
export const code=v=>'`'+String(v).replace(/[`\p{Cc}]/gu,' ').trim().slice(0,120)+'`'

const street=r=>String(r.placeLabel??'').split('·')[0].trim()
export function issueTitle(r){
  const first=String(r.text??'').split('\n').map(s=>s.trim()).find(Boolean)
  const head=first?(first.length>70?first.slice(0,69)+'…':first):'Голосовий запит'
  // Control characters out; GitHub caps titles at 256.
  return (head+(street(r)?' · '+street(r):'')).replace(/\p{Cc}/gu,' ').slice(0,256)
}

export function issueBody(r,{audioUrl,screenshotUrl,audioError,screenshotError}={}){
  const coords=Number.isFinite(r.x)&&Number.isFinite(r.z)?`x ${Math.round(r.x)}, z ${Math.round(r.z)}`:''
  const map=Number.isFinite(r.lat)&&Number.isFinite(r.lng)?`[${Number(r.lat).toFixed(5)}, ${Number(r.lng).toFixed(5)}](https://www.openstreetmap.org/?mlat=${Number(r.lat)}&mlon=${Number(r.lng)}#map=19/${Number(r.lat)}/${Number(r.lng)})`:''
  const mode=r.mode==='car'?'car'+(r.vehicleModel?' '+r.vehicleModel:''):r.mode||''
  const place=[r.placeLabel?code(r.placeLabel):'',coords,map,Number.isFinite(r.heading)?`heading ${Math.round(r.heading)}°`:'',mode?code(mode):''].filter(Boolean).join(' · ')
  // Wix values are not trusted either: only the http(s) URLs we got back from the upload are linked.
  const audio=audioUrl?`[Voice note${Number.isFinite(r.audioDurationSec)?', '+Math.round(r.audioDurationSec)+' s':''}](${audioUrl})${r.lang?' '+code(r.lang):''}`:
    audioError?`Voice note not uploaded (${audioError}); it is in the CMS item.`:''
  const shot=screenshotUrl?`![View when the request was sent](${screenshotUrl})`:screenshotError?`Screenshot not uploaded (${screenshotError}).`:''
  return [r.text?fenced(r.text):'_No text: listen to the voice note._','',
    '**Place:** '+(place||'unknown'),
    audio,shot,'',
    `<sub>CMS ${code(r.id)}${r.createdDate?' · '+code(r.createdDate):''}${r.clientVersion?' · client '+code(r.clientVersion):''}${r.inputMethod?' · '+code(r.inputMethod):''}</sub>`,
    marker(r.id)].filter((line,i,all)=>line!==''||all[i-1]!=='').join('\n')
}

async function github(send,token,method,path,body){
  const response=await send(githubApi+path,{method,headers:{authorization:'Bearer '+token,accept:'application/vnd.github+json',
    'x-github-api-version':'2022-11-28','content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})})
  const data=await response.json().catch(()=>({}))
  return {ok:response.ok,status:response.status,data}
}

// CMS id → issue URL for every labelled issue, open or closed (up to 1000).
export async function filedIds(repo,{token,send=fetch,pages=10}={}){
  const ids=new Map()
  for(let page=1;page<=pages;page++){
    const r=await github(send,token,'GET',`/repos/${repo}/issues?labels=${label}&state=all&per_page=100&page=${page}`)
    if(!r.ok)throw new Error('List issues → '+r.status+' '+(r.data.message??''))
    for(const issue of r.data){const id=markerPattern.exec(issue.body??'')?.[1];if(id)ids.set(id,issue.html_url)}
    if(r.data.length<100)break
  }
  return ids
}

async function ensureLabel(repo,{token,send}){
  const r=await github(send,token,'POST',`/repos/${repo}/labels`,{name:label,color:'1d76db',description:'Change request a player sent from the game (I)'})
  // 422: the label already exists.
  if(!r.ok&&r.status!==422)throw new Error('Create label → '+r.status+' '+(r.data.message??''))
}

// One request → media uploads → issue → CMS marked reviewed with the issue URL.
// The CMS write comes last: if it fails, the marker still prevents a duplicate on the next run.
export async function syncOne(r,{repo,token,key,send=fetch,dryRun=false,filed=new Map()}){
  // Filed before but the CMS write failed: finish it now instead of filing again.
  if(filed.has(r.id))return markReviewed(r.id,filed.get(r.id),{key,send},'already filed')
  const media={}
  if(!dryRun){
    for(const [field,urlKey,errKey,mime] of [['audioDataUrl','audioUrl','audioError',r.audioMime],['screenshotDataUrl','screenshotUrl','screenshotError',r.screenshotMime]]){
      if(!r[field])continue
      try{media[urlKey]=await uploadMedia(r[field],mime,'zp-'+r.id+(field==='audioDataUrl'?'-voice':'-view'),{key,send})}
      catch(e){media[errKey]=e.message.slice(0,200)}
    }
  }
  const issue={title:issueTitle(r),body:issueBody(r,media),labels:[label]}
  if(dryRun)return {id:r.id,issue}
  const created=await github(send,token,'POST',`/repos/${repo}/issues`,issue)
  if(!created.ok)throw new Error('Create issue for '+r.id+' → '+created.status+' '+(created.data.message??''))
  const url=created.data.html_url
  filed.set(r.id,url)
  return markReviewed(r.id,url,{key,send})
}

async function markReviewed(id,url,{key,send},skipped){
  try{await call(send,key,'PATCH','/items/'+encodeURIComponent(id),fieldsPatch(id,{status:'reviewed',resolution:url}))}
  catch(e){return {id,url,skipped,warning:'CMS not updated: '+e.message}}
  return {id,url,skipped}
}

export async function sync(o,{key=process.env.WIX_API_KEY,token=process.env.GITHUB_TOKEN,send=fetch}={}){
  if(!o.dryRun&&!token)throw new Error('Set GITHUB_TOKEN (issues: write on '+o.repo+'), or pass --dry-run')
  const items=await listRequests({status:'new',limit:o.limit,audio:false,screenshot:false},{key,send})
  // Oldest first, so issue numbers follow the order players sent them.
  items.reverse()
  if(o.dryRun)return Promise.all(items.map(r=>syncOne(r,{dryRun:true})))
  await ensureLabel(o.repo,{token,send})
  const filed=await filedIds(o.repo,{token,send})
  const results=[]
  for(const r of items){
    try{results.push(await syncOne(r,{repo:o.repo,token,key,send,filed}))}
    catch(e){results.push({id:r.id,error:e.message})}
  }
  return results
}

async function main(argv){
  const o=parseArgs(argv)
  if(o.help){console.log(usage);return}
  const results=await sync(o)
  for(const r of results){
    if(r.issue)console.log(`--- ${r.id}\n# ${r.issue.title}\n${r.issue.body}\n`)
    else console.log(`${r.id}: ${r.url??''}${r.skipped?' skipped, '+r.skipped:''}${r.warning?' WARNING '+r.warning:''}${r.error?' ERROR '+r.error:''}`)
  }
  console.log(`${results.length} new request(s)${o.dryRun?' (dry run)':''}`)
  if(results.some(r=>r.error))process.exitCode=1
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  main(process.argv.slice(2)).catch(e=>{console.error('Error: '+e.message);process.exitCode=1})
}
