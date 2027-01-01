import {chatPosition} from '../src/cityWire.ts'

// Every delivered chat message, kept for the owner of the game.
// It is a separate object on purpose: a Durable Object holds its outgoing
// messages until its own disk write is confirmed, so writing inside City would
// delay everyone's poses. Reading the whole history does not load City either.
export const historyPath='/chat-history'
const added=['x','y','z','yaw','pitch']

// Older games send no view. Their last pose still tells where the player was.
export function chatLocation(view,pose){
  const position=view&&view.x!==null?chatPosition(view.x,view.y,view.z):chatPosition(pose?.x,pose?.y,pose?.z)
  return {...position,yaw:view?.yaw??null,pitch:view?.pitch??null}
}
const pageSize=1000

function json(body,status=200){
  return new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}})
}
const stub=env=>env.HISTORY.get(env.HISTORY.idFromName('history'))

// Never rejects: a failed write loses the record, not the conversation.
// Resolves to the deleted rows, or undefined when the history does not answer.
export async function forget(env,op){
  if(!env?.HISTORY)return
  try{
    const reply=await stub(env).fetch('https://history/',{method:'PUT',body:JSON.stringify(op)})
    if(!reply.ok)throw new Error('status '+reply.status)
    return (await reply.json()).rows
  }catch(error){console.error('Chat history, deleting:',error?.message)}
}

export async function record(env,message){
  if(!env?.HISTORY)return
  try{
    const reply=await stub(env).fetch('https://history/',{method:'POST',body:JSON.stringify(message)})
    if(!reply.ok)throw new Error('status '+reply.status)
  }catch(error){console.error('Chat history:',error?.message)}
}

// The owner's token, shared by /chat-history and the moderation routes.
export async function ownerAllowed(request,env){
  const token=/^Bearer (.+)$/.exec(request.headers.get('Authorization')??'')?.[1]
  return !!token&&await sha256(token)===env.CHAT_READ_HASH
}

async function sha256(text){
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
}

// GET with the owner's token. Only its SHA-256 is in the config, and the token
// is 32 random bytes, so the open repository does not give access.
// No CORS headers: a web page has no reason to read this.
export async function chatHistory(request,env){
  if(request.method!=='GET')return json({ok:false,error:'Method not allowed'},405)
  if(!env.HISTORY||!env.CHAT_READ_HASH)return json({ok:false,error:'Reading is not configured'},503)
  if(!await ownerAllowed(request,env))return json({ok:false,error:'Unauthorized'},401)
  return stub(env).fetch('https://history/'+new URL(request.url).search)
}

export class ChatHistory{
  constructor(state){
    this.sql=state.storage.sql
    // room tells apart guests who got the same number after a restart.
    this.sql.exec(`CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY AUTOINCREMENT,at INTEGER NOT NULL,
      city INTEGER NOT NULL,room TEXT NOT NULL,name TEXT NOT NULL,nick TEXT,text TEXT NOT NULL)`)
    const have=new Set(this.sql.exec('PRAGMA table_info(messages)').toArray().map(c=>c.name))
    for(const name of added)if(!have.has(name))this.sql.exec('ALTER TABLE messages ADD COLUMN '+name+' REAL')
    // Kept apart from messages so reading the chat does not return the sender's HMAC. Never a raw address.
    this.sql.exec('CREATE TABLE IF NOT EXISTS senders(id INTEGER PRIMARY KEY,source TEXT NOT NULL)')
  }
  async fetch(request){
    if(request.method==='POST'){
      const {at,city,room,name,nick,text,x,y,z,yaw,pitch,source}=await request.json()
      this.sql.exec('INSERT INTO messages(at,city,room,name,nick,text,x,y,z,yaw,pitch) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
        at,city,room,name,nick??null,text,x??null,y??null,z??null,yaw??null,pitch??null)
      if(typeof source==='string'&&/^[0-9a-f]{32}$/.test(source))
        this.sql.exec('INSERT INTO senders(id,source) SELECT last_insert_rowid(),?',source)
      return json({ok:true},201)
    }
    if(request.method==='PUT'){
      // Owner moderation: forget one message by id, or a player's messages (by guest name or nick).
      const op=await request.json()
      if(op.op==='sender')return json({ok:true,rows:this.sql.exec('SELECT m.id,m.city,m.name,m.nick,s.source FROM messages m LEFT JOIN senders s ON s.id=m.id WHERE m.id=?',op.id).toArray()})
      let rows
      if(op.op==='delete')rows=this.sql.exec('SELECT id,at,name,nick,text FROM messages WHERE id=?',op.id).toArray()
      else{
        const since=op.since??0
        rows=this.sql.exec('SELECT id,at,name,nick,text FROM messages WHERE (lower(name)=lower(?) OR lower(nick)=lower(?)) AND at>=? ORDER BY id',op.name,op.name,since).toArray()
      }
      for(const r of rows){
        this.sql.exec('DELETE FROM messages WHERE id=?',r.id)
        this.sql.exec('DELETE FROM senders WHERE id=?',r.id)
      }
      return json({ok:true,rows})
    }
    // Oldest first. Pass next back as ?after= until it is null.
    const after=Math.max(0,Math.floor(Number(new URL(request.url).searchParams.get('after')))||0)
    const items=this.sql.exec('SELECT * FROM messages WHERE id>? ORDER BY id LIMIT ?',after,pageSize).toArray()
    return json({ok:true,items,next:items.length===pageSize?items.at(-1).id:null})
  }
}
