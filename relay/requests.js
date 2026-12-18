// Player change requests: what is missing or wrong on the map.
// Submissions are private. Reading needs the REQUESTS_READ_TOKEN secret.
export const path='/api/change-requests'
const site=['https://www.vltansky.com','https://vltansky.com']
// A voice note of up to 255 KB arrives as a base64 data URL of about 340 KB and a screenshot of up to 100 KB as
// about 134 KB; the body cap leaves room for the rest.
const maxBody=524288,maxText=2000,maxAudio=255000,maxShot=100000,maxAudioSec=60,period=600000,perWindow=10
const columns=['id','created_at','text','input_method','lang','x','z','lat','lng','heading','mode','vehicle_model','place_label','player_name','status','user_agent','client_version',
  'audio_mime','audio_duration_sec','audio_size_bytes','screenshot_mime','screenshot_size_bytes']
// Base64 media, returned only on request.
const media=['audio_data_url','screenshot_data_url']
// Columns added after the first table version, with their SQLite types.
const added={audio_data_url:'TEXT',audio_mime:'TEXT',audio_duration_sec:'REAL',audio_size_bytes:'INTEGER',
  screenshot_data_url:'TEXT',screenshot_mime:'TEXT',screenshot_size_bytes:'INTEGER'}

function json(body,status=200,headers={}){
  return new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8',...headers}})
}
function cors(request,env){
  const origin=request.headers.get('Origin')
  const allowed=new Set([...site,...(env.ORIGINS??'').split(',').filter(Boolean)])
  if(!origin||!allowed.has(origin))return
  return {'access-control-allow-origin':origin,'access-control-allow-methods':'POST, GET, OPTIONS',
    'access-control-allow-headers':'content-type, authorization','access-control-max-age':'86400',vary:'Origin'}
}
function line(value,max){
  if(typeof value!=='string')return null
  // Labels stay on one line; the request text keeps its line breaks.
  const text=value.replace(/[\p{Cc}‪-‮⁦-⁩]/gu,' ').replace(/\s+/g,' ').trim()
  return text?[...text].slice(0,max).join(''):null
}
function number(value,bound){
  return typeof value==='number'&&Number.isFinite(value)&&Math.abs(value)<=bound?value:null
}

// Base64 data URL of an allowed type: its MIME and decoded size, or nothing.
function decoded(value,type){
  const match=typeof value==='object'&&value!==null&&typeof value.dataUrl==='string'&&
    /^data:([\w-]+\/[\w.+-]+)(?:;[\w.+-]+=[\w.+-]+)*;base64,([A-Za-z0-9+/]+={0,2})$/.exec(value.dataUrl)
  if(!match||!type.test(match[1]))return
  const base64=match[2]
  return {mime:match[1],size:Math.floor(base64.length*3/4)-(base64.endsWith('==')?2:base64.endsWith('=')?1:0)}
}
// A voice note: base64 audio under the cap.
function audio(value){
  if(value===undefined||value===null)return {}
  const file=decoded(value,/^audio\//)
  if(!file)return {error:'Некоректний аудіозапис'}
  if(file.size>maxAudio)return {error:'Запис завеликий'}
  return {audio:{audio_data_url:value.dataUrl,audio_mime:file.mime,audio_duration_sec:number(value.durationSec,maxAudioSec+5),audio_size_bytes:file.size}}
}
// A still of the view: JPEG, WebP or PNG under the cap.
function screenshot(value){
  if(value===undefined||value===null)return {}
  const file=decoded(value,/^image\/(jpeg|webp|png)$/)
  if(!file)return {error:'Некоректний знімок'}
  if(file.size>maxShot)return {error:'Знімок завеликий'}
  return {shot:{screenshot_data_url:value.dataUrl,screenshot_mime:file.mime,screenshot_size_bytes:file.size}}
}

// Returns a row ready to store, or a Ukrainian error for the player.
export function normalize(body){
  if(!body||typeof body!=='object'||Array.isArray(body))return {error:'Некоректний запит'}
  if(typeof body.text!=='string')return {error:'Порожній запит'}
  const text=body.text.replace(/\r\n?/g,'\n').replace(/[\0-\x08\x0b-\x1f\x7f‪-‮⁦-⁩]/g,'').trim()
  const voice=audio(body.audio)
  if(voice.error)return {error:voice.error}
  const still=screenshot(body.screenshot)
  if(still.error)return {error:still.error}
  // A voice note alone is a complete request.
  if(!text&&!voice.audio)return {error:'Порожній запит'}
  if([...text].length>maxText)return {error:'Не більше '+maxText+' символів'}
  const pos=body.pos&&typeof body.pos==='object'?body.pos:{}
  const heading=number(body.heading,1e6)
  const lang=typeof body.lang==='string'&&/^[a-z]{2,3}(-[A-Za-z0-9]{2,8}){0,3}$/.test(body.lang)?body.lang:'uk'
  return {row:{
    text,
    input_method:['text','voice','mixed'].includes(body.inputMethod)?body.inputMethod:'text',
    lang,
    x:number(pos.x,50000),z:number(pos.z,50000),lat:number(pos.lat,90),lng:number(pos.lng,180),
    heading:heading===null?null:Math.round(((heading%360)+360)%360*10)/10,
    mode:body.mode==='car'?'car':'foot',
    vehicle_model:line(body.vehicleModel,60),
    place_label:[line(body.street,120),line(body.district,120)].filter(Boolean).join(' · ')||null,
    player_name:line(body.playerName,60),
    user_agent:line(body.userAgent,300),
    client_version:line(body.clientVersion,60),
    ...voice.audio,
    ...still.shot
  }}
}

function csvCell(value){
  if(value===null||value===undefined)return ''
  let text=String(value)
  // Spreadsheets run cells that start like formulas.
  if(/^[=+\-@\t\r]/.test(text)&&typeof value==='string')text="'"+text
  return /[",\n\r]/.test(text)?'"'+text.replaceAll('"','""')+'"':text
}
export function csv(rows){
  return '﻿'+[columns.join(','),...rows.map(r=>columns.map(c=>csvCell(r[c])).join(','))].join('\r\n')+'\r\n'
}
function authorized(header,token){
  const given=new TextEncoder().encode(header??''),wanted=new TextEncoder().encode('Bearer '+token)
  let diff=given.length^wanted.length
  for(let i=0;i<wanted.length;i++)diff|=wanted[i]^(given[i]??0)
  return diff===0
}

export async function changeRequests(request,env){
  const headers=cors(request,env)
  const store=()=>env.REQUESTS.get(env.REQUESTS.idFromName('requests'))
  if(request.method==='OPTIONS')return new Response(null,{status:headers?204:403,headers})
  if(request.method==='POST'){
    // Browsers always send Origin on a cross-site POST. Other callers have no business here.
    if(!headers)return json({ok:false,error:'Заборонено'},403)
    const size=Number(request.headers.get('content-length')??0)
    if(size>maxBody)return json({ok:false,error:'Запит завеликий'},413,headers)
    const raw=await request.text()
    if(raw.length>maxBody)return json({ok:false,error:'Запит завеликий'},413,headers)
    let body
    try{body=JSON.parse(raw)}catch{return json({ok:false,error:'Некоректний запит'},400,headers)}
    const {row,error}=normalize(body)
    if(error)return json({ok:false,error},400,headers)
    row.user_agent??=line(request.headers.get('User-Agent'),300)
    const ip=request.headers.get('CF-Connecting-IP')||'local'
    const response=await store().fetch('https://requests/insert',{method:'POST',body:JSON.stringify({ip,row})})
    return json(await response.json(),response.status,headers)
  }
  if(request.method==='GET'){
    if(!env.REQUESTS_READ_TOKEN)return json({ok:false,error:'Reading is not configured'},503,headers)
    if(!authorized(request.headers.get('Authorization'),env.REQUESTS_READ_TOKEN))
      return json({ok:false,error:'Unauthorized'},401,{...headers,'www-authenticate':'Bearer'})
    const q=new URL(request.url).searchParams
    const response=await store().fetch('https://requests/list?'+q)
    const page=await response.json()
    if(q.get('format')==='csv')return new Response(csv(page.items),{headers:{...headers,'content-type':'text/csv; charset=utf-8',
      'content-disposition':'attachment; filename="zp-change-requests.csv"','cache-control':'no-store'}})
    return json(page,200,{...headers,'cache-control':'no-store'})
  }
  return json({ok:false,error:'Method not allowed'},405,{...headers,allow:'POST, GET, OPTIONS'})
}

async function digest(text){
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('zp-requests:'+text))
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
}

// One SQLite-backed instance holds every request. The rate table keeps only IP hashes.
export class Requests{
  constructor(state){
    this.sql=state.storage.sql
    this.sql.exec(`CREATE TABLE IF NOT EXISTS requests(id INTEGER PRIMARY KEY AUTOINCREMENT,created_at TEXT NOT NULL,
      text TEXT NOT NULL,input_method TEXT NOT NULL,lang TEXT NOT NULL,x REAL,z REAL,lat REAL,lng REAL,heading REAL,
      mode TEXT NOT NULL,vehicle_model TEXT,place_label TEXT,player_name TEXT,status TEXT NOT NULL DEFAULT 'new',
      user_agent TEXT,client_version TEXT)`)
    const have=new Set(this.sql.exec('PRAGMA table_info(requests)').toArray().map(c=>c.name))
    for(const [name,type] of Object.entries(added))if(!have.has(name))this.sql.exec(`ALTER TABLE requests ADD COLUMN ${name} ${type}`)
    this.sql.exec('CREATE TABLE IF NOT EXISTS rate(ip TEXT NOT NULL,at INTEGER NOT NULL)')
    this.sql.exec('CREATE INDEX IF NOT EXISTS rate_ip ON rate(ip,at)')
  }
  async fetch(request){
    const url=new URL(request.url)
    if(url.pathname==='/insert')return this.insert(await request.json())
    if(url.pathname==='/list')return json(this.list(url.searchParams))
    return json({ok:false},404)
  }
  async insert({ip,row}){
    const now=Date.now(),key=await digest(ip)
    this.sql.exec('DELETE FROM rate WHERE at<=?',now-period)
    const [{count}]=this.sql.exec('SELECT COUNT(*) AS count FROM rate WHERE ip=?',key).toArray()
    if(count>=perWindow)return json({ok:false,error:'Забагато запитів. Спробуйте пізніше'},429)
    this.sql.exec('INSERT INTO rate(ip,at) VALUES(?,?)',key,now)
    const fields=[...columns.filter(c=>!['id','created_at','status'].includes(c)),...media]
    const [{id}]=this.sql.exec(`INSERT INTO requests(created_at,${fields.join(',')}) VALUES(?,${fields.map(()=>'?').join(',')}) RETURNING id`,
      new Date(now).toISOString(),...fields.map(f=>row[f]??null)).toArray()
    return json({ok:true,id},201)
  }
  // ?audio=1 adds the voice notes and screenshots themselves, at most 20 per page.
  list(q){
    const withAudio=q.get('audio')==='1'
    const limit=Math.min(withAudio?20:200,Math.max(1,Math.floor(Number(q.get('limit'))||(withAudio?20:50))))
    const before=Math.floor(Number(q.get('before')))
    const status=q.get('status')
    const where=[],args=[]
    if(before>0){where.push('id<?');args.push(before)}
    if(status){where.push('status=?');args.push(status.slice(0,20))}
    const items=this.sql.exec(`SELECT ${[...columns,...withAudio?media:[]].join(',')} FROM requests ${where.length?'WHERE '+where.join(' AND '):''} ORDER BY id DESC LIMIT ?`,
      ...args,limit).toArray()
    return {ok:true,items,next:items.length===limit?items.at(-1).id:null}
  }
}
