#!/usr/bin/env node
// Local browser checklist for ZP player change requests.
// Reads from the zp-player-notes Worker via fetch.mjs and saves status/resolution updates back,
// or operates on a local JSON snapshot when --file <path> is passed.
//
//   ZP_NOTES_TOKEN=... node skills/zp-change-requests/board.mjs
//   node skills/zp-change-requests/board.mjs --port 4399 --limit 100
//   node skills/zp-change-requests/board.mjs --file /tmp/requests.json
import {createServer} from 'node:http'
import {readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {agentName,decodeDataUrl,listRequests,setStatus,statuses} from './fetch.mjs'

const validStatuses=new Set(statuses)
const maxPatchBytes=8192
const usage=`Usage: board.mjs [--port <n>] [--limit <n>] [--by <name>] [--file <json>]
Serves a local checklist on http://127.0.0.1:<port> (default 4399).
Reads/writes the zp-player-notes Worker using ZP_NOTES_TOKEN, or a local JSON file with --file.`

export function parseBoardArgs(argv){
  const o={port:4399,limit:100,by:agentName(),file:undefined,help:false}
  const value=(i,flag)=>{
    const v=argv[i]
    if(v===undefined||v.startsWith('--'))throw new Error(flag+' needs a value')
    return v
  }
  for(let i=0;i<argv.length;i++){
    const a=argv[i]
    if(a==='--port'){
      o.port=Number(value(++i,a))
      if(!Number.isInteger(o.port)||o.port<0||o.port>65535)throw new Error('--port must be 0..65535')
    }else if(a==='--limit'){
      o.limit=Number(value(++i,a))
      if(!Number.isInteger(o.limit)||o.limit<1||o.limit>1000)throw new Error('--limit must be 1..1000')
    }else if(a==='--by'){
      o.by=value(++i,a).trim()
      if(!/^[^\p{Cc}]{1,60}$/u.test(o.by))throw new Error('--by must be 1..60 characters')
    }else if(a==='--file')o.file=resolve(value(++i,a))
    else if(a==='--help'||a==='-h')o.help=true
    else throw new Error('Unknown argument '+a)
  }
  return o
}

// Local JSON file backend for offline review or tests; mirrors the Wix backend contract.
export function fileBackend(filePath){
  let items=[]
  async function load(){
    const raw=await readFile(filePath,'utf8')
    const parsed=JSON.parse(raw)
    if(!Array.isArray(parsed))throw new Error('Expected a JSON array in '+filePath)
    items=parsed.map(r=>({status:'new',text:'',...r}))
    return items
  }
  async function update(id,{status,note,by}){
    if(!items.length)await load()
    const item=items.find(r=>String(r.id)===String(id))
    if(!item)return null
    item.status=status
    if(by){
      item.claimedBy=by
      if(status==='in_progress')item.claimedAt=new Date().toISOString()
    }
    if(note!==undefined)item.resolution=note||undefined
    await writeFile(filePath,JSON.stringify(items,null,2)+'\n','utf8')
    return item
  }
  return {source:'file',list:load,update}
}

export function wixBackend({limit=100,key=process.env.ZP_NOTES_TOKEN,send=fetch}={}){
  return {
    source:'wix',
    list:()=>listRequests({limit,audio:false,screenshot:false},{key,send}),
    update:(id,{status,note,by})=>setStatus(id,status,{by,note,key,send})
  }
}

function summarize(item,media){
  const {audioDataUrl,screenshotDataUrl,saved:_,shot:__,...rest}=item
  let hasAudio=Boolean(audioDataUrl)
  let hasScreenshot=Boolean(screenshotDataUrl)
  if(audioDataUrl||screenshotDataUrl){
    const entry=media.get(String(item.id))??{}
    if(audioDataUrl){
      try{
        const decoded=decodeDataUrl(audioDataUrl)
        entry.audio={bytes:decoded.bytes,mime:(item.audioMime||decoded.mime).split(';')[0].trim()||'audio/webm'}
      }catch{hasAudio=false}
    }
    if(screenshotDataUrl){
      try{
        const decoded=decodeDataUrl(screenshotDataUrl)
        entry.screenshot={bytes:decoded.bytes,mime:(item.screenshotMime||decoded.mime).split(';')[0].trim()||'image/jpeg'}
      }catch{hasScreenshot=false}
    }
    media.set(String(item.id),entry)
  }
  return {...rest,hasAudio,hasScreenshot}
}

function sendJson(res,status,body){
  const raw=JSON.stringify(body)
  res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'})
  res.end(raw)
}

async function readJsonBody(req){
  const chunks=[]
  let size=0
  for await (const chunk of req){
    size+=chunk.length
    if(size>maxPatchBytes)throw Object.assign(new Error('Body too large'),{code:413})
    chunks.push(chunk)
  }
  try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}
  catch{throw Object.assign(new Error('Invalid JSON'),{code:400})}
}

// Localhost CSRF guard: reject mutations coming from non-loopback browser origins.
function allowedOrigin(req){
  const origin=req.headers.origin
  if(!origin)return true
  try{
    const u=new URL(origin)
    return u.protocol==='http:'&&(u.hostname==='127.0.0.1'||u.hostname==='localhost')
  }catch{return false}
}

export function validatePatch(body){
  if(!body||typeof body!=='object'||Array.isArray(body))return {error:'Invalid update'}
  if(!validStatuses.has(body.status))return {error:'status must be one of '+statuses.join(', ')}
  let note
  if('note' in body){
    if(body.note!==null&&typeof body.note!=='string')return {error:'note must be a string'}
    note=body.note===null?'':body.note.trim()
    if(note.length>1000)return {error:'note must be at most 1000 characters'}
  }
  let by
  if('by' in body&&body.by!==undefined&&body.by!==null&&body.by!==''){
    if(typeof body.by!=='string'||!/^[^\p{Cc}]{1,60}$/u.test(body.by.trim()))return {error:'by must be 1..60 characters'}
    by=body.by.trim()
  }
  return {patch:{status:body.status,note,by}}
}

export function renderPage(){
  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="data:,">
<title>Заметки игроков · ZP</title>
<style>
  :root{
    --bg:#f4f2ec;--surface:#fffdf8;--ink:#1b1a17;--muted:#686357;--line:#ded8ca;
    --accent:#1f5e3b;--accent-soft:#e6f2ea;--warn:#9a5b13;--warn-soft:#fbf0dd;
    --info:#1e4f82;--info-soft:#e7f0fa;--archive:#5f5b52;--archive-soft:#ece9e1;
    --danger:#a12828;--danger-soft:#fce8e8;
    font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Roboto,sans-serif;
  }
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--ink);font-size:14px;line-height:1.45}
  header{position:sticky;top:0;z-index:10;background:var(--surface);border-bottom:1px solid var(--line);padding:14px 20px}
  .top{max-width:1040px;margin:0 auto;display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between}
  h1{margin:0;font-size:18px;font-weight:700;letter-spacing:-.01em}
  .progress{font-size:13px;color:var(--muted);font-variant-numeric:tabular-nums}
  .controls{max-width:1040px;margin:10px auto 0;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}
  .tabs{display:flex;flex-wrap:wrap;gap:6px}
  .tab{border:1px solid var(--line);background:var(--surface);color:var(--ink);padding:5px 10px;border-radius:999px;cursor:pointer;font-size:13px;font-variant-numeric:tabular-nums}
  .tab[aria-pressed="true"]{background:var(--ink);color:#fff;border-color:var(--ink)}
  .right{display:flex;gap:8px;align-items:center}
  input[type="search"],input[type="text"],select{border:1px solid var(--line);background:#fff;color:var(--ink);border-radius:6px;padding:6px 9px;font-size:13px}
  input[type="search"]{width:210px}
  button{border:1px solid var(--line);background:#fff;color:var(--ink);border-radius:6px;padding:6px 11px;font-size:13px;cursor:pointer}
  button:hover:not(:disabled){background:#f0ece2}
  button:disabled{opacity:.55;cursor:default}
  main{max-width:1040px;margin:16px auto 48px;padding:0 20px;display:flex;flex-direction:column;gap:10px}
  .banner{padding:10px 14px;border-radius:8px;background:var(--danger-soft);color:var(--danger);border:1px solid #f0b8b8;display:none}
  .banner.show{display:block}
  .empty{padding:40px 20px;text-align:center;color:var(--muted);background:var(--surface);border:1px dashed var(--line);border-radius:10px}
  .card{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:14px 16px;display:grid;grid-template-columns:28px 1fr auto;gap:10px 14px;align-items:start}
  .card.is-done{opacity:.72;background:#faf9f4}
  .card.is-done .text{text-decoration:line-through;color:var(--muted)}
  .check{width:20px;height:20px;margin-top:2px;accent-color:var(--accent);cursor:pointer}
  .meta{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;font-size:12px;color:var(--muted);margin-bottom:6px}
  .badge{display:inline-block;padding:2px 8px;border-radius:999px;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:.03em}
  .s-new{background:var(--warn-soft);color:var(--warn)}
  .s-in_progress{background:var(--info-soft);color:var(--info)}
  .s-reviewed{background:#efe8fb;color:#5a2d91}
  .s-done{background:var(--accent-soft);color:var(--accent)}
  .s-archived{background:var(--archive-soft);color:var(--archive)}
  .text{white-space:pre-wrap;word-break:break-word;font-size:14px;margin:0 0 8px}
  .media{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:8px 0}
  audio{height:34px;max-width:300px}
  .thumb{width:136px;height:80px;object-fit:cover;border-radius:6px;border:1px solid var(--line);cursor:zoom-in;display:block}
  .note-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:8px}
  .note-input{flex:1;min-width:220px}
  .save-state{font-size:12px;color:var(--muted)}
  .save-state.ok{color:var(--accent)}
  .save-state.err{color:var(--danger)}
  .side{display:flex;flex-direction:column;gap:6px;align-items:flex-end}
  a{color:var(--info);text-decoration:none}
  a:hover{text-decoration:underline}
  dialog{border:none;border-radius:10px;padding:8px;max-width:94vw;max-height:94vh;background:#111}
  dialog::backdrop{background:rgba(0,0,0,.72)}
  dialog img{max-width:90vw;max-height:86vh;display:block;border-radius:6px}
  @media(max-width:680px){
    .card{grid-template-columns:24px 1fr}
    .side{grid-column:2;flex-direction:row;align-items:center;justify-content:flex-start}
  }
</style>
</head>
<body>
<header>
  <div class="top">
    <h1>Заметки игроков · ZP</h1>
    <div class="progress" id="progress">Загрузка...</div>
  </div>
  <div class="controls">
    <div class="tabs" id="tabs"></div>
    <div class="right">
      <input type="search" id="search" placeholder="Поиск по тексту и месту">
      <button type="button" id="reload">Обновить</button>
    </div>
  </div>
</header>
<main>
  <div class="banner" id="banner" role="alert"></div>
  <div id="list"></div>
</main>
<dialog id="lightbox"><img id="lightbox-img" alt="Скриншот из игры"></dialog>
<script>
const TAB_LABELS={all:'Все',new:'Новые',in_progress:'В работе',reviewed:'Разобраны',done:'Сделано',archived:'Архив'}
const ITEM_LABELS={new:'Новая',in_progress:'В работе',reviewed:'Разобрана',done:'Сделано',archived:'Архив'}
const ORDER=['all','new','in_progress','reviewed','done','archived']
const STATUSES=['new','in_progress','reviewed','done','archived']
let items=[],filter='all',query='',source=''
const savedMarks=new Map()

const $=id=>document.getElementById(id)
const banner=$('banner'),listEl=$('list'),tabsEl=$('tabs'),progressEl=$('progress'),lightbox=$('lightbox'),lightboxImg=$('lightbox-img')

function showError(msg){
  banner.textContent=msg||''
  banner.classList.toggle('show',Boolean(msg))
}
function shortDate(iso){
  if(!iso)return ''
  const d=new Date(iso)
  return Number.isNaN(d.getTime())?iso:d.toLocaleString('ru-RU',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})
}
function el(tag,attrs,text){
  const node=document.createElement(tag)
  if(attrs)for(const [k,v] of Object.entries(attrs)){
    if(v===undefined||v===null)continue
    if(k==='class')node.className=v
    else if(k in node&&typeof v==='boolean')node[k]=v
    else node.setAttribute(k,String(v))
  }
  if(text!==undefined)node.textContent=text
  return node
}

async function patchItem(item,payload,statusLabel){
  showError('')
  if(statusLabel){statusLabel.textContent='Сохранение...';statusLabel.className='save-state'}
  const res=await fetch('/api/requests/'+encodeURIComponent(item.id),{
    method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify(payload)
  })
  const data=await res.json().catch(()=>({}))
  if(!res.ok){
    const msg=data.error||('Ошибка сохранения ('+res.status+')')
    if(statusLabel){statusLabel.textContent=msg;statusLabel.className='save-state err'}
    showError(msg)
    return false
  }
  Object.assign(item,data.item)
  savedMarks.set(item.id,Date.now())
  render()
  setTimeout(()=>{if(Date.now()-(savedMarks.get(item.id)||0)>=1900){savedMarks.delete(item.id);render()}},2000)
  return true
}

function renderTabs(){
  tabsEl.replaceChildren()
  const counts=new Map(ORDER.map(k=>[k,0]))
  counts.set('all',items.length)
  for(const r of items)counts.set(r.status||'new',(counts.get(r.status||'new')||0)+1)
  for(const key of ORDER){
    const btn=el('button',{type:'button',class:'tab','aria-pressed':String(filter===key),'data-filter':key},TAB_LABELS[key]+' ('+(counts.get(key)||0)+')')
    btn.addEventListener('click',()=>{filter=key;render()})
    tabsEl.append(btn)
  }
  const doneCount=counts.get('done')||0
  const archivedCount=counts.get('archived')||0
  progressEl.textContent=doneCount+' из '+items.length+' сделано'+(archivedCount?' · '+archivedCount+' в архиве':'')+(source?' · '+source:'')
}

function visibleItems(){
  const q=query.trim().toLowerCase()
  return items.filter(r=>{
    const st=r.status||'new'
    if(filter!=='all'&&st!==filter)return false
    if(!q)return true
    return [r.text,r.placeLabel,r.resolution,r.id,r.claimedBy,r.mode,r.vehicleModel].some(v=>String(v||'').toLowerCase().includes(q))
  })
}

function render(){
  renderTabs()
  listEl.replaceChildren()
  const shown=visibleItems()
  if(!shown.length){
    listEl.append(el('div',{class:'empty'},items.length?'Нет заметок по текущему фильтру':'Заметок пока нет'))
    return
  }
  for(const r of shown){
    const st=r.status||'new'
    const card=el('article',{class:'card'+(st==='done'?' is-done':''),'data-id':r.id})

    const check=el('input',{type:'checkbox',class:'check','aria-label':'Отметить сделанным',checked:st==='done'})
    const body=el('div')
    const meta=el('div',{class:'meta'})
    meta.append(el('span',{class:'badge s-'+st},ITEM_LABELS[st]||st))
    if(r.createdDate)meta.append(el('span',null,shortDate(r.createdDate)))
    if(r.placeLabel)meta.append(el('span',null,r.placeLabel))
    if(r.lat!=null&&r.lng!=null){
      const lat=Number(r.lat).toFixed(5),lng=Number(r.lng).toFixed(5)
      meta.append(el('a',{href:'https://www.openstreetmap.org/?mlat='+lat+'&mlon='+lng+'#map=17/'+lat+'/'+lng,target:'_blank',rel:'noopener'},lat+', '+lng))
    }
    const mode=[r.mode,r.vehicleModel].filter(Boolean).join(' ')
    if(mode)meta.append(el('span',null,mode))
    if(r.inputMethod)meta.append(el('span',null,r.inputMethod+(r.audioDurationSec?' '+r.audioDurationSec+'s':'')))
    if(r.claimedBy)meta.append(el('span',null,'взял: '+r.claimedBy))
    meta.append(el('span',null,String(r.id).slice(0,8)))
    body.append(meta)

    body.append(el('p',{class:'text'},r.text||'(только голосовой запрос)'))

    if(r.hasAudio||r.hasScreenshot){
      const media=el('div',{class:'media'})
      if(r.hasAudio){
        media.append(el('audio',{controls:true,preload:'none',src:'/api/media/'+encodeURIComponent(r.id)+'/audio'}))
      }
      if(r.hasScreenshot){
        const img=el('img',{class:'thumb',src:'/api/media/'+encodeURIComponent(r.id)+'/screenshot',alt:'Вид из игры'})
        img.addEventListener('click',()=>{lightboxImg.src=img.src;lightbox.showModal()})
        media.append(img)
      }
      body.append(media)
    }

    const noteRow=el('div',{class:'note-row'})
    const noteInput=el('input',{type:'text',class:'note-input',value:r.resolution||'',placeholder:'Комментарий или SHA коммита'})
    const saveBtn=el('button',{type:'button'},'Сохранить')
    const saveState=el('span',{class:savedMarks.has(r.id)?'save-state ok':'save-state'},savedMarks.has(r.id)?'Сохранено':'')
    const saveNote=async()=>{
      saveBtn.disabled=true
      await patchItem(r,{status:r.status||'new',note:noteInput.value},saveState)
      saveBtn.disabled=false
    }
    saveBtn.addEventListener('click',saveNote)
    noteInput.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();saveNote()}})
    noteRow.append(noteInput,saveBtn,saveState)
    body.append(noteRow)

    const side=el('div',{class:'side'})
    const select=el('select',{'aria-label':'Статус заметки'})
    for(const opt of STATUSES){
      select.append(el('option',{value:opt,selected:opt===st},ITEM_LABELS[opt]||opt))
    }
    select.addEventListener('change',async()=>{
      select.disabled=true
      const ok=await patchItem(r,{status:select.value,note:noteInput.value},saveState)
      if(!ok)select.value=r.status||'new'
      select.disabled=false
    })
    check.addEventListener('change',async()=>{
      check.disabled=true
      const next=check.checked?'done':'new'
      const ok=await patchItem(r,{status:next,note:noteInput.value},saveState)
      if(!ok)check.checked=(r.status||'new')==='done'
      check.disabled=false
    })
    side.append(select)

    card.append(check,body,side)
    listEl.append(card)
  }
}

async function load(){
  showError('')
  $('reload').disabled=true
  try{
    const res=await fetch('/api/requests')
    const data=await res.json().catch(()=>({}))
    if(!res.ok)throw new Error(data.error||('Ошибка загрузки ('+res.status+')'))
    items=data.items||[]
    source=data.source||''
    render()
  }catch(e){
    showError(e.message)
    progressEl.textContent='Ошибка загрузки'
  }finally{
    $('reload').disabled=false
  }
}

$('search').addEventListener('input',e=>{query=e.target.value;render()})
$('reload').addEventListener('click',load)
lightbox.addEventListener('click',()=>lightbox.close())
load()
</script>
</body>
</html>`
}

export function createBoardServer(backend,{by=agentName()}={}){
  // Per-item decoded media cache populated on /api/requests so the list response stays compact.
  const media=new Map()
  return createServer(async(req,res)=>{
    try{
      const url=new URL(req.url||'/','http://127.0.0.1')
      if(req.method==='GET'&&url.pathname==='/'){
        res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'})
        res.end(renderPage())
        return
      }
      if(req.method==='GET'&&url.pathname==='/api/requests'){
        const raw=await backend.list()
        media.clear()
        const items=raw.map(item=>summarize(item,media))
        sendJson(res,200,{ok:true,source:backend.source,items})
        return
      }
      const mediaMatch=/^\/api\/media\/([^/]+)\/(audio|screenshot)$/.exec(url.pathname)
      if(req.method==='GET'&&mediaMatch){
        let id
        try{id=decodeURIComponent(mediaMatch[1])}catch{sendJson(res,400,{ok:false,error:'Invalid id'});return}
        const kind=mediaMatch[2]
        const file=media.get(id)?.[kind]
        if(!file){sendJson(res,404,{ok:false,error:'Not found'});return}
        res.writeHead(200,{'content-type':file.mime,'content-length':file.bytes.length,'cache-control':'no-store'})
        res.end(file.bytes)
        return
      }
      const patchMatch=/^\/api\/requests\/([^/]+)$/.exec(url.pathname)
      if(req.method==='PATCH'&&patchMatch){
        if(!allowedOrigin(req)){sendJson(res,403,{ok:false,error:'Forbidden origin'});return}
        let id
        try{id=decodeURIComponent(patchMatch[1])}catch{sendJson(res,400,{ok:false,error:'Invalid id'});return}
        const body=await readJsonBody(req)
        const {patch,error}=validatePatch(body)
        if(error){sendJson(res,400,{ok:false,error});return}
        const updated=await backend.update(id,{status:patch.status,note:patch.note,by:patch.by??by})
        if(!updated){sendJson(res,404,{ok:false,error:'Not found'});return}
        sendJson(res,200,{ok:true,item:{id:updated.id,status:updated.status,claimedBy:updated.claimedBy,claimedAt:updated.claimedAt,resolution:updated.resolution}})
        return
      }
      sendJson(res,404,{ok:false,error:'Not found'})
    }catch(e){
      const code=Number.isInteger(e?.code)?e.code:500
      sendJson(res,code,{ok:false,error:e?.message||'Internal error'})
    }
  })
}

async function main(argv){
  const o=parseBoardArgs(argv)
  if(o.help){console.log(usage);return}
  if(!o.file&&!process.env.ZP_NOTES_TOKEN){
    throw new Error('Set ZP_NOTES_TOKEN in the environment, or pass --file <path> for a local JSON snapshot')
  }
  const backend=o.file?fileBackend(o.file):wixBackend({limit:o.limit})
  const server=createBoardServer(backend,{by:o.by})
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(o.port,'127.0.0.1',ok)})
  const {port}=server.address()
  console.log(`ZP change requests board (${backend.source}): http://127.0.0.1:${port}/`)
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  main(process.argv.slice(2)).catch(e=>{console.error('Error: '+e.message);process.exitCode=1})
}
