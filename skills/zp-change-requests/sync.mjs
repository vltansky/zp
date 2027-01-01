#!/usr/bin/env node
// Turns new player change requests from the zp-player-notes Worker into public GitHub issues, so any agent can pick them up
// with `gh` alone. Voice notes and screenshots go to the Wix Media Manager and the issue links their public URLs.
// The nickname the player chose in the game is published, the user agent never. Node built-ins only.
//
//   ZP_NOTES_TOKEN=... WIX_API_KEY=... GITHUB_TOKEN=... node skills/zp-change-requests/sync.mjs --repo vltansky/zp
//   ZP_NOTES_TOKEN=... node skills/zp-change-requests/sync.mjs --dry-run      print the issues, upload and write nothing
//
// Runs on a schedule in .github/workflows/change-requests.yml.
import {execFile} from 'node:child_process'
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {promisify} from 'node:util'
import {call,decodeDataUrl,extensionFor,fieldsPatch,getRequest,jobToken,listRequests} from './fetch.mjs'
import {sensitive} from './sensitive.mjs'

export const label='player-request'
const mediaApi='https://www.wixapis.com/site-media/v1'
const githubApi='https://api.github.com'
// Hidden marker in every issue body: the CMS id, so a re-run never files the same request twice.
export const marker=id=>`<!-- zp-request:${id} -->`
const markerPattern=/<!-- zp-request:([\w-]+) -->/

const usage=`Usage: sync.mjs [--repo <owner/name>] [--limit <n>] [--dry-run]
Needs WIX_API_KEY for media and ZP_NOTES_TOKEN, or a workflow run with id-token: write; GITHUB_TOKEN unless --dry-run. --repo defaults to $GITHUB_REPOSITORY.`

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

// Audio the Media Manager accepts as is. Browsers record webm/ogg (Opus), which it refuses
// with UNSUPPORTED_FILE_FORMAT, so those are converted to mp3 first.
const wixAudio=new Set(['audio/mpeg','audio/mp3','audio/wav','audio/x-wav','audio/wave','audio/aac','audio/flac','audio/mp4','audio/x-m4a'])

// What browsers record, each with the one ffmpeg reader it needs. Left to guess, ffmpeg would also open
// playlists and scripts that point at other files and sites. It gets no keys from our environment either.
const readers=new Map([['audio/webm','matroska'],['audio/ogg','ogg'],['audio/opus','ogg']])

// ffmpeg reads files, not a pipe: mp4/m4a input needs seeking to find its index.
export async function toMp3(bytes,type){
  const reader=readers.get(type)
  if(!reader)throw new Error('This audio type is not converted: '+type)
  const dir=await mkdtemp(join(tmpdir(),'zp-voice-'))
  try{
    const input=join(dir,'in.'+extensionFor(type)),output=join(dir,'out.mp3')
    await writeFile(input,bytes)
    await promisify(execFile)('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-protocol_whitelist','file','-f',reader,'-i',input,'-vn','-ac','1','-c:a','libmp3lame','-q:a','5',output],{env:{PATH:process.env.PATH},timeout:60000})
    return await readFile(output)
  }catch(e){
    throw new Error(e.code==='ENOENT'?'ffmpeg is not installed, and Wix does not accept '+type:'ffmpeg: '+String(e.stderr||e.message).trim().slice(0,120))
  }finally{await rm(dir,{recursive:true,force:true})}
}

// Upload one data URL to the Media Manager and return its public URL. Audio may be transcoded,
// so its playable URL can sit under media.audio.assets instead of file.url.
export async function uploadMedia(dataUrl,claimedMime,name,{key=process.env.WIX_API_KEY,send=fetch,transcode=toMp3}={}){
  let {mime,bytes}=decodeDataUrl(dataUrl)
  let type=String(claimedMime||mime).split(';')[0].trim().toLowerCase()
  if(type.startsWith('audio/')&&!wixAudio.has(type)){bytes=await transcode(bytes,type);type='audio/mpeg'}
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

// The form sends the nickname only after showing it in the public notice. The same characters and length as
// nickname() in src/playerProfile.ts: a visitor can write this CMS field without the game.
export const author=r=>{
  const name=[...String(r.playerName??'').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} _.’'-]/gu,'').trim().replace(/ +/g,' ')].slice(0,20).join('')
  return sensitive(name)?'':name
}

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
    author(r)?'**Player:** '+code(author(r))+'\n':'',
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

// Every labelled issue with a marker, open or closed (up to 1000): CMS id, number, URL and body.
export async function filedIssues(repo,{token,send=fetch,pages=10}={}){
  const issues=[]
  for(let page=1;page<=pages;page++){
    const r=await github(send,token,'GET',`/repos/${repo}/issues?labels=${label}&state=all&per_page=100&page=${page}`)
    if(!r.ok)throw new Error('List issues → '+r.status+' '+(r.data.message??''))
    for(const issue of r.data){
      const id=markerPattern.exec(issue.body??'')?.[1]
      if(id)issues.push({id,number:issue.number,url:issue.html_url,body:issue.body})
    }
    if(r.data.length<100)break
  }
  return issues
}
// CMS id → issue URL.
export const filedIds=async(repo,io)=>new Map((await filedIssues(repo,io)).map(i=>[i.id,i.url]))

async function ensureLabel(repo,{token,send}){
  const r=await github(send,token,'POST',`/repos/${repo}/labels`,{name:label,color:'1d76db',description:'Change request a player sent from the game (I)'})
  // 422: the label already exists.
  if(!r.ok&&r.status!==422)throw new Error('Create label → '+r.status+' '+(r.data.message??''))
}

// One request → media uploads → issue → CMS marked reviewed with the issue URL.
// The CMS write comes last: if it fails, the marker still prevents a duplicate on the next run.
export async function syncOne(r,{repo,token,key,mediaKey,send=fetch,transcode,dryRun=false,filed=new Map()}){
  // Filed before but the CMS write failed: finish it now instead of filing again.
  if(filed.has(r.id))return markReviewed(r.id,filed.get(r.id),{key,send},'already filed')
  if(sensitive(r.text))return hold(r.id,{key,send,dryRun})
  const media=dryRun?{}:await uploadAll(r,{},{mediaKey,send,transcode})
  const issue={title:issueTitle(r),body:issueBody(r,media),labels:[label]}
  if(dryRun)return {id:r.id,issue}
  const created=await github(send,token,'POST',`/repos/${repo}/issues`,issue)
  if(!created.ok)throw new Error('Create issue for '+r.id+' → '+created.status+' '+(created.data.message??''))
  const url=created.data.html_url
  filed.set(r.id,url)
  return markReviewed(r.id,url,{key,send})
}

const mediaFields=[['audioDataUrl','audioMime','audioUrl','audioError','-voice'],['screenshotDataUrl','screenshotMime','screenshotUrl','screenshotError','-view']]
// Uploads each medium of the request that has no URL in `media` yet; a failure becomes an error line in the issue.
async function uploadAll(r,media,{mediaKey,send,transcode}){
  for(const [field,mime,urlKey,errKey,suffix] of mediaFields){
    if(!r[field]||media[urlKey])continue
    try{media[urlKey]=await uploadMedia(r[field],r[mime],'zp-'+r.id+suffix,{key:mediaKey,send,transcode})}
    catch(e){media[errKey]=e.message.slice(0,200)}
  }
  return media
}

// Issues whose voice note or screenshot failed to upload are retried on later runs. URLs that
// did upload are read back from the body, so nothing is uploaded twice.
const failedMedia=/(?:Voice note|Screenshot) not uploaded \(/
const linkedMedia={audioUrl:/\[Voice note[^\]]*\]\((https:\/\/[^)\s]+)\)/,screenshotUrl:/!\[View when the request was sent\]\((https:\/\/[^)\s]+)\)/}
export const needsRepair=issue=>failedMedia.test(issue.body??'')
export async function repairOne(issue,{repo,token,key,mediaKey,send=fetch,transcode}){
  const r=await getRequest(issue.id,{key,send})
  const media={}
  for(const [k,pattern] of Object.entries(linkedMedia)){const m=pattern.exec(issue.body);if(m)media[k]=m[1]}
  await uploadAll(r,media,{mediaKey,send,transcode})
  const body=issueBody(r,media)
  const still=media.audioError||media.screenshotError
  if(body!==issue.body){
    const res=await github(send,token,'PATCH',`/repos/${repo}/issues/${issue.number}`,{body})
    if(!res.ok)throw new Error('Update issue #'+issue.number+' → '+res.status+' '+(res.data.message??''))
  }
  return {id:issue.id,url:issue.url,repaired:!still,...(still?{warning:'media still not uploaded: '+still}:{})}
}

// Kept out of the public repository: no issue, no upload. The run log is public too, so it names only the id.
async function hold(id,{key,send,dryRun}){
  if(dryRun)return {id,held:true}
  try{await call(send,key,'PATCH','/items/'+encodeURIComponent(id),fieldsPatch(id,{status:'archived',resolution:'not published: owner to review'}))}
  catch(e){return {id,held:true,warning:'CMS not updated: '+e.message}}
  return {id,held:true}
}

async function markReviewed(id,url,{key,send},skipped){
  try{await call(send,key,'PATCH','/items/'+encodeURIComponent(id),fieldsPatch(id,{status:'reviewed',resolution:url}))}
  catch(e){return {id,url,skipped,warning:'CMS not updated: '+e.message}}
  return {id,url,skipped}
}

export async function sync(o,{key=process.env.ZP_NOTES_TOKEN||jobToken,mediaKey=process.env.WIX_API_KEY,token=process.env.GITHUB_TOKEN,send=fetch,transcode=toMp3}={}){
  if(!o.dryRun&&!token)throw new Error('Set GITHUB_TOKEN (issues: write on '+o.repo+'), or pass --dry-run')
  const items=await listRequests({status:'new',limit:o.limit,audio:false,screenshot:false},{key,send})
  // Oldest first, so issue numbers follow the order players sent them.
  items.reverse()
  if(o.dryRun)return Promise.all(items.map(r=>syncOne(r,{dryRun:true})))
  await ensureLabel(o.repo,{token,send})
  const issues=await filedIssues(o.repo,{token,send})
  const filed=new Map(issues.map(i=>[i.id,i.url]))
  const results=[]
  for(const r of items){
    try{results.push(await syncOne(r,{repo:o.repo,token,key,mediaKey,send,transcode,filed}))}
    catch(e){results.push({id:r.id,error:e.message})}
  }
  for(const issue of issues.filter(needsRepair).slice(0,o.limit)){
    try{results.push(await repairOne(issue,{repo:o.repo,token,key,mediaKey,send,transcode}))}
    catch(e){results.push({id:issue.id,url:issue.url,warning:'repair failed: '+e.message})}
  }
  return results
}

async function main(argv){
  const o=parseArgs(argv)
  if(o.help){console.log(usage);return}
  const results=await sync(o)
  for(const r of results){
    if(r.issue)console.log(`--- ${r.id}\n# ${r.issue.title}\n${r.issue.body}\n`)
    else console.log(`${r.id}: ${r.url??''}${r.repaired?' media repaired':''}${r.skipped?' skipped, '+r.skipped:''}${r.held?'not published, waits for the owner in the CMS':''}${r.warning?' WARNING '+r.warning:''}${r.error?' ERROR '+r.error:''}`)
  }
  const repaired=results.filter(r=>'repaired' in r||r.warning?.startsWith('repair')).length
  console.log(`${results.length-repaired} new request(s)${repaired?', '+repaired+' issue(s) retried for media':''}${o.dryRun?' (dry run)':''}`)
  if(results.some(r=>r.error))process.exitCode=1
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  main(process.argv.slice(2)).catch(e=>{console.error('Error: '+e.message);process.exitCode=1})
}
