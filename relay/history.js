// Every delivered chat message, kept for the owner of the game.
// It is a separate object on purpose: a Durable Object holds its outgoing
// messages until its own disk write is confirmed, so writing inside City would
// delay everyone's poses. Reading the whole history does not load City either.
export const historyPath='/chat-history'
const pageSize=1000

function json(body,status=200){
  return new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}})
}
const stub=env=>env.HISTORY.get(env.HISTORY.idFromName('history'))

// Never rejects: a failed write loses the record, not the conversation.
export async function record(env,message){
  if(!env?.HISTORY)return
  try{
    const reply=await stub(env).fetch('https://history/',{method:'POST',body:JSON.stringify(message)})
    if(!reply.ok)throw new Error('status '+reply.status)
  }catch(error){console.error('Chat history:',error?.message)}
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
  const token=/^Bearer (.+)$/.exec(request.headers.get('Authorization')??'')?.[1]
  if(!token||await sha256(token)!==env.CHAT_READ_HASH)return json({ok:false,error:'Unauthorized'},401)
  return stub(env).fetch('https://history/'+new URL(request.url).search)
}

export class ChatHistory{
  constructor(state){
    this.sql=state.storage.sql
    // room tells apart guests who got the same number after a restart.
    this.sql.exec(`CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY AUTOINCREMENT,at INTEGER NOT NULL,
      city INTEGER NOT NULL,room TEXT NOT NULL,name TEXT NOT NULL,nick TEXT,text TEXT NOT NULL)`)
  }
  async fetch(request){
    if(request.method==='POST'){
      const {at,city,room,name,nick,text}=await request.json()
      this.sql.exec('INSERT INTO messages(at,city,room,name,nick,text) VALUES(?,?,?,?,?,?)',at,city,room,name,nick??null,text)
      return json({ok:true},201)
    }
    // Oldest first. Pass next back as ?after= until it is null.
    const after=Math.max(0,Math.floor(Number(new URL(request.url).searchParams.get('after')))||0)
    const items=this.sql.exec('SELECT * FROM messages WHERE id>? ORDER BY id LIMIT ?',after,pageSize).toArray()
    return json({ok:true,items,next:items.length===pageSize?items.at(-1).id:null})
  }
}
