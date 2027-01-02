import {fromJob} from './githubJob.js'
import {normalize,path} from './requests.js'
import {sourceOf} from './rules.js'

// Players' notes from the I form. They were in the Wix CMS until it ran out of room on 1 January 2027.
// Players can only add. Reading and changing needs the owner's NOTES_TOKEN or the job that files issues.
// The private part answers like Wix Data (/items), so the scripts in skills/zp-change-requests kept their shape.
const maxBody=524288,maxImport=30e6,period=600000,perWindow=30,day=86400000,maxPage=40e6
// A day's share of one player, and of everyone together: the store must not fill up (Cloudflare allows 10 GB).
export const daily={each:60,all:3000,bytes:300e6}
// Many players share one address: mobile operators, schools, and home networks counted by /64.
// The page sends its own random id, so the limits above count one player. The address keeps a higher
// ceiling, which still stops one sender who makes up new ids.
export const perAddress={window:150,day:600}
// The id the page keeps in its storage: a UUID, or nothing.
export const senderOf=value=>typeof value==='string'&&/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value)?value.toLowerCase():''
const reply=(body,status=200,headers={})=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...headers}})
const digest=async text=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))
const hex=bytes=>[...bytes].map(b=>b.toString(16).padStart(2,'0')).join('')
// Hashes have one length and no order, so comparing them tells nothing about the token.
async function owner(header,token){
  if(!token)return false
  const [a,b]=await Promise.all([digest(header??''),digest('Bearer '+token)])
  return a.every((v,i)=>v===b[i])
}
const camel=key=>key.replace(/_(\w)/g,(_,c)=>c.toUpperCase())

export default {
  async fetch(request,env){
    const url=new URL(request.url),{method}=request
    const store=env.NOTES.get(env.NOTES.idFromName('notes'))
    const ask=(action,data={})=>store.fetch('https://notes/'+action,{method:'POST',body:JSON.stringify(data)})
    if(url.pathname===path){
      const origin=request.headers.get('Origin')
      if(!env.ORIGINS.split(',').includes(origin))return new Response(null,{status:403})
      const cors={'access-control-allow-origin':origin,vary:'Origin'}
      if(method==='OPTIONS')return new Response(null,{status:204,headers:{...cors,'access-control-allow-methods':'POST','access-control-allow-headers':'content-type','access-control-max-age':'86400'}})
      if(method!=='POST')return reply({ok:false},405,cors)
      const size=Number(request.headers.get('content-length')??0)
      const raw=size>maxBody?'':await request.text()
      if(size>maxBody||raw.length>maxBody)return reply({ok:false,error:'Запит завеликий'},413,cors)
      let body
      try{body=JSON.parse(raw)}catch{return reply({ok:false,error:'Некоректний запит'},400,cors)}
      const {row,error}=normalize(body)
      if(error)return reply({ok:false,error},400,cors)
      row.user_agent??=request.headers.get('User-Agent')?.slice(0,300)
      const data=Object.fromEntries(Object.entries(row).filter(([,v])=>v!==null&&v!==undefined).map(([k,v])=>[camel(k),v]))
      const answer=await ask('add',{who:sourceOf(request.headers.get('CF-Connecting-IP')),sender:senderOf(body.sender),data})
      return reply(await answer.json(),answer.status,cors)
    }
    if(!url.pathname.startsWith('/items'))return reply({message:'Not found'},404)
    const header=request.headers.get('Authorization')
    if(!await owner(header,env.NOTES_TOKEN)&&!await fromJob(header,env))return reply({message:'Unauthorized'},401)
    const id=/^\/items\/([\w-]{1,64})$/.exec(url.pathname)?.[1]
    if(method==='POST'){
      if(Number(request.headers.get('content-length')??0)>maxImport)return reply({message:'Too large'},413)
      const body=await request.json().catch(()=>undefined)
      if(!body)return reply({message:'Not JSON'},400)
      if(id==='query')return ask('query',body.query)
      if(id==='import')return ask('import',body)
    }
    if(id&&method==='GET')return ask('get',{id})
    if(id&&method==='DELETE')return ask('delete',{id})
    if(id&&method==='PATCH')return ask('patch',{id,fields:(await request.json().catch(()=>({}))).patch?.fieldModifications})
    return reply({message:'Not found'},404)
  }
}

export class Notes{
  constructor(ctx){
    this.sql=ctx.storage.sql
    this.sql.exec('CREATE TABLE IF NOT EXISTS notes(id TEXT PRIMARY KEY,created TEXT NOT NULL,status TEXT NOT NULL,data TEXT NOT NULL)')
    this.sql.exec('CREATE INDEX IF NOT EXISTS notes_status ON notes(status,created)')
    this.sql.exec('CREATE TABLE IF NOT EXISTS rate(who TEXT NOT NULL,at INTEGER NOT NULL)')
    this.sql.exec('CREATE TABLE IF NOT EXISTS today(one INTEGER PRIMARY KEY,day INTEGER NOT NULL,salt TEXT NOT NULL,n INTEGER NOT NULL,bytes INTEGER NOT NULL)')
  }
  rows(query,...args){return this.sql.exec(query,...args).toArray()}
  item({id,created,data}){return {id,data:{...JSON.parse(data),_id:id,_createdDate:{$date:created}}}}
  async fetch(request,now=Date.now()){
    const action=new URL(request.url).pathname.slice(1),q=await request.json()
    if(action==='add'){
      const date=Math.floor(now/day)
      // Addresses are kept only as hashes with a salt that changes every day, so yesterday's cannot be matched.
      if(this.rows('SELECT day FROM today')[0]?.day!==date){
        this.sql.exec('INSERT OR REPLACE INTO today VALUES(1,?,?,0,0)',date,hex(crypto.getRandomValues(new Uint8Array(16))))
        this.sql.exec('DELETE FROM rate')
      }
      const salt=this.rows('SELECT salt FROM today')[0].salt
      const address=hex(await digest(salt+'ip:'+q.who))
      // An older page sends no id; then only the address ceiling applies, so players behind one address are not counted as one.
      const player=q.sender?hex(await digest(salt+'player:'+q.sender)):address
      const count=key=>this.rows('SELECT count(*) n,coalesce(sum(at>?),0) lately FROM rate WHERE who=?',now-period,key)[0]
      const mine=count(player),shared=q.sender?count(address):mine
      const all=this.rows('SELECT n,bytes FROM today')[0],size=JSON.stringify(q.data).length
      const why=q.sender&&mine.lately>=perWindow?'window':q.sender&&mine.n>=daily.each?'day':
        shared.lately>=perAddress.window?'address-window':shared.n>=perAddress.day?'address-day':
        all.n>=daily.all||all.bytes+size>daily.bytes?'everyone':''
      if(why){
        console.log(JSON.stringify({note:'refused',why,today:all.n,bytes:all.bytes}))
        return reply({ok:false,error:'Забагато запитів. Спробуйте пізніше'},429)
      }
      const id=crypto.randomUUID()
      this.sql.exec('UPDATE today SET n=n+1,bytes=bytes+?',size)
      this.sql.exec('INSERT INTO rate VALUES(?,?)',player,now)
      if(address!==player)this.sql.exec('INSERT INTO rate VALUES(?,?)',address,now)
      this.sql.exec('INSERT INTO notes VALUES(?,?,?,?)',id,new Date(now).toISOString(),'new',JSON.stringify({...q.data,status:'new'}))
      return reply({ok:true,id},201)
    }
    if(action==='query'){
      const status=q?.filter?.status,limit=Math.min(1000,Math.max(1,Math.floor(q?.paging?.limit)||50)),offset=Math.max(0,Math.floor(q?.paging?.offset)||0)
      const ids=this.rows(`SELECT id FROM notes ${status?'WHERE status=?':''} ORDER BY created DESC,id LIMIT ? OFFSET ?`,...status?[String(status)]:[],limit,offset)
      const dataItems=[]
      let size=0
      // Voice and pictures make a note up to half a megabyte, so a long page ends early.
      for(const {id} of ids){
        const row=this.rows('SELECT * FROM notes WHERE id=?',id)[0]
        if((size+=row.data.length)>maxPage&&dataItems.length)break
        dataItems.push(this.item(row))
      }
      return reply({dataItems,total:this.rows(`SELECT count(*) n FROM notes ${status?'WHERE status=?':''}`,...status?[String(status)]:[])[0].n})
    }
    if(action==='import'){
      let added=0
      for(const {id,created,data} of q.items??[]){
        if(!/^[\w-]{1,64}$/.test(id??'')||!Number.isFinite(Date.parse(created))||!data||typeof data!=='object')return reply({message:'Bad item '+String(id).slice(0,64),added},400)
        // A note that is already here may have moved on, so it stays as it is.
        added+=this.rows('INSERT OR IGNORE INTO notes VALUES(?,?,?,?) RETURNING id',id,new Date(created).toISOString(),String(data.status??'new'),JSON.stringify(data)).length
      }
      return reply({added})
    }
    const row=this.rows('SELECT * FROM notes WHERE id=?',q.id)[0]
    if(!row)return reply({message:'Not found'},404)
    if(action==='patch'){
      if(!Array.isArray(q.fields)||!q.fields.length)return reply({message:'Nothing to change'},400)
      const data=JSON.parse(row.data)
      for(const {fieldPath,setFieldOptions} of q.fields)if(/^[a-zA-Z]{1,40}$/.test(fieldPath))data[fieldPath]=setFieldOptions?.value
      this.sql.exec('UPDATE notes SET status=?,data=? WHERE id=?',String(data.status??'new'),JSON.stringify(data),row.id)
      return reply({dataItem:this.item({...row,data:JSON.stringify(data)})})
    }
    if(action==='delete')this.sql.exec('DELETE FROM notes WHERE id=?',row.id)
    return reply({dataItem:this.item(row)})
  }
}
