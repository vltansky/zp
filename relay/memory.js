// What a city must not forget when Cloudflare restarts it: guest names with
// their return keys, mutes and bans.
// A separate object for the same reason as ChatHistory: a Durable Object holds
// its outgoing messages until its own disk write is confirmed, so writing
// inside City would delay everyone's poses.
import {coordinator} from './shield.js'
import {cacheRequest} from './lunaCache.js'
import {defaultWatch} from './watch.js'

const returnTime=600000,guestLimit=2000,purgeEvery=60000,patience=2000
const url='https://memory/'
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')

export class CityMemory{
  purged=0
  constructor(state,env){
    this.guard=coordinator(state,env)
    this.sql=state.storage.sql
    this.sql.exec('CREATE TABLE IF NOT EXISTS luna(key TEXT PRIMARY KEY,until INTEGER NOT NULL)')
    this.sql.exec('CREATE INDEX IF NOT EXISTS lunaExpiry ON luna(until)')
    this.sql.exec('CREATE TABLE IF NOT EXISTS lunaBlocks(key TEXT PRIMARY KEY,result TEXT NOT NULL,until INTEGER NOT NULL)')
    this.sql.exec('CREATE INDEX IF NOT EXISTS lunaBlockExpiry ON lunaBlocks(until)')
    // until is 0 while the guest is connected.
    this.sql.exec('CREATE TABLE IF NOT EXISTS guests(city TEXT NOT NULL,key TEXT NOT NULL,name TEXT NOT NULL,until INTEGER NOT NULL,PRIMARY KEY(city,key))')
    this.sql.exec('CREATE TABLE IF NOT EXISTS penalties(city TEXT NOT NULL,act TEXT NOT NULL,source TEXT NOT NULL,until INTEGER NOT NULL,PRIMARY KEY(city,act,source))')
    this.sql.exec('CREATE TABLE IF NOT EXISTS meetups(city TEXT PRIMARY KEY,list TEXT NOT NULL)')
    this.sql.exec('CREATE TABLE IF NOT EXISTS mask(id INTEGER PRIMARY KEY CHECK(id=1),key TEXT NOT NULL)')
    this.sql.exec("CREATE TABLE IF NOT EXISTS watch(id INTEGER PRIMARY KEY AUTOINCREMENT,kind TEXT NOT NULL,pattern TEXT NOT NULL,UNIQUE(kind,pattern))")
    this.sql.exec('CREATE TABLE IF NOT EXISTS watchMeta(id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL)')
    if(!this.sql.exec('SELECT 1 FROM watchMeta').toArray().length){
      this.sql.exec('INSERT INTO watchMeta VALUES(1,1)')
      for(const w of defaultWatch)this.sql.exec('INSERT INTO watch(kind,pattern) VALUES(?,?)',w.kind,w.pattern)
    }
    // One key for all cities, so an address looks the same in each of them.
    this.sql.exec('INSERT OR IGNORE INTO mask VALUES(1,?)',hex(crypto.getRandomValues(new Uint8Array(32))))
  }
  purge(now){
    this.purged=now
    this.sql.exec('DELETE FROM guests WHERE until>0 AND until<=?',now)
    this.sql.exec('DELETE FROM penalties WHERE until<=?',now)
  }
  watch(){
    return {watch:this.sql.exec('SELECT id,kind,pattern FROM watch ORDER BY id').toArray(),
      revision:this.sql.exec('SELECT revision FROM watchMeta').toArray()[0].revision}
  }
  changeWatch(op){
    let changed=false
    if(op.op==='add'){
      const have=this.sql.exec('SELECT id FROM watch WHERE kind=? AND pattern=?',op.kind,op.pattern).toArray()
      if(!have.length){
        const count=this.sql.exec('SELECT count(*) AS n FROM watch').toArray()[0].n
        if(count>=200)return {ok:false,error:'The watch list holds at most 200 patterns'}
        this.sql.exec('INSERT INTO watch(kind,pattern) VALUES(?,?)',op.kind,op.pattern)
        changed=true
      }
    }else if(op.op==='rm'){
      const rows=op.id!==undefined?this.sql.exec('SELECT id FROM watch WHERE id=?',op.id).toArray()
        :op.kind?this.sql.exec('SELECT id FROM watch WHERE kind=? AND pattern=?',op.kind,op.pattern).toArray()
        :this.sql.exec('SELECT id FROM watch WHERE pattern=?',op.pattern).toArray()
      if(!rows.length)return {ok:false,error:'No such watch list pattern'}
      if(rows.length>1)return {ok:false,error:'Several patterns match; remove by id'}
      this.sql.exec('DELETE FROM watch WHERE id=?',rows[0].id)
      changed=true
    }
    if(changed)this.sql.exec('UPDATE watchMeta SET revision=revision+1')
    return {ok:true,...this.watch()}
  }
  async fetch(request){
    if(request.method==='POST'){
      const body=await request.json()
      if(new URL(request.url).pathname==='/access')return this.guard(body)
      if(new URL(request.url).pathname==='/luna')return cacheRequest(this.sql,body)
      if(body.watch)return Response.json(this.changeWatch(body.watch))
      const {city,ops}=body
      for(const o of ops){
        if(o.op==='guest')this.sql.exec('INSERT OR REPLACE INTO guests VALUES(?,?,?,?)',city,o.key,o.name,o.until)
        else if(o.op==='forget')this.sql.exec('DELETE FROM guests WHERE city=? AND key=?',city,o.key)
        else if(o.op==='meetups')this.sql.exec('INSERT OR REPLACE INTO meetups VALUES(?,?)',city,JSON.stringify(o.list))
        else this.sql.exec('INSERT OR REPLACE INTO penalties VALUES(?,?,?,?)',city,o.act,o.source,o.until)
      }
      const now=Date.now()
      if(now-this.purged>=purgeEvery)this.purge(now)
      return new Response(null,{status:204})
    }
    // Only a city that has just started reads. Whoever it still counted as
    // connected lost the connection with it, so their time to return starts now.
    const city=new URL(request.url).searchParams.get('city'),now=Date.now()
    this.purge(now)
    const cut=this.sql.exec('SELECT 1 FROM guests WHERE city=? AND until=0 LIMIT 1',city).toArray().length>0
    this.sql.exec('UPDATE guests SET until=? WHERE city=? AND until=0',now+returnTime,city)
    return new Response(JSON.stringify({cut,...this.watch(),
      mask:this.sql.exec('SELECT key FROM mask').toArray()[0].key,
      guests:this.sql.exec('SELECT key,name,until FROM guests WHERE city=? ORDER BY rowid DESC LIMIT ?',city,guestLimit).toArray().reverse(),
      penalties:this.sql.exec('SELECT act,source,until FROM penalties WHERE city=?',city).toArray(),
      meetups:JSON.parse(this.sql.exec('SELECT list FROM meetups WHERE city=?',city).toArray()[0]?.list??'[]')}))
  }
}

// The city's side. Resolves to undefined when the storage does not answer:
// the city then opens without its past, because a game matters more than names.
export async function recall(env,city){
  const stub=env.MEMORY.get(env.MEMORY.idFromName('memory'))
  let past
  // A deploy restarts both objects at once, so the first call may fail.
  for(let left=2;left&&!past;left--)try{
    const reply=await stub.fetch(url+'?city='+city,{signal:AbortSignal.timeout(patience)})
    if(!reply.ok)throw new Error('status '+reply.status)
    past=await reply.json()
  }catch(error){console.error('City memory, reading:',error?.message)}
  if(!past)return
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(past.mask),{name:'HMAC',hash:'SHA-256'},false,['sign'])
  let queue=[],busy=false
  return {
    past,
    // Addresses are never stored. Equal ones still give equal marks.
    mark:async source=>hex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(source))).slice(0,32),
    // One request at a time keeps the order. Never rejects and never blocks the game.
    async save(op){
      queue.push(op)
      if(busy)return
      busy=true
      while(queue.length){
        const ops=queue
        queue=[]
        try{
          const reply=await stub.fetch(url,{method:'POST',body:JSON.stringify({city,ops})})
          if(!reply.ok)throw new Error('status '+reply.status)
        }catch(error){console.error('City memory, writing:',error?.message)}
      }
      busy=false
    }
  }
}
