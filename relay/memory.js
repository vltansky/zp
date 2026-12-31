// What a city must not forget when Cloudflare restarts it: guest names with
// their return keys, mutes and bans.
// A separate object for the same reason as ChatHistory: a Durable Object holds
// its outgoing messages until its own disk write is confirmed, so writing
// inside City would delay everyone's poses.
const returnTime=600000,guestLimit=2000,purgeEvery=60000,patience=2000
const url='https://memory/'
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')

export class CityMemory{
  purged=0
  constructor(state){
    this.sql=state.storage.sql
    // until is 0 while the guest is connected.
    this.sql.exec('CREATE TABLE IF NOT EXISTS guests(city TEXT NOT NULL,key TEXT NOT NULL,name TEXT NOT NULL,until INTEGER NOT NULL,PRIMARY KEY(city,key))')
    this.sql.exec('CREATE TABLE IF NOT EXISTS penalties(city TEXT NOT NULL,act TEXT NOT NULL,source TEXT NOT NULL,until INTEGER NOT NULL,PRIMARY KEY(city,act,source))')
    this.sql.exec('CREATE TABLE IF NOT EXISTS mask(id INTEGER PRIMARY KEY CHECK(id=1),key TEXT NOT NULL)')
    // One key for all cities, so an address looks the same in each of them.
    this.sql.exec('INSERT OR IGNORE INTO mask VALUES(1,?)',hex(crypto.getRandomValues(new Uint8Array(32))))
  }
  purge(now){
    this.purged=now
    this.sql.exec('DELETE FROM guests WHERE until>0 AND until<=?',now)
    this.sql.exec('DELETE FROM penalties WHERE until<=?',now)
  }
  async fetch(request){
    if(request.method==='POST'){
      const {city,ops}=await request.json()
      for(const o of ops){
        if(o.op==='guest')this.sql.exec('INSERT OR REPLACE INTO guests VALUES(?,?,?,?)',city,o.key,o.name,o.until)
        else if(o.op==='forget')this.sql.exec('DELETE FROM guests WHERE city=? AND key=?',city,o.key)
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
    return new Response(JSON.stringify({cut,
      mask:this.sql.exec('SELECT key FROM mask').toArray()[0].key,
      guests:this.sql.exec('SELECT key,name,until FROM guests WHERE city=? ORDER BY rowid DESC LIMIT ?',city,guestLimit).toArray().reverse(),
      penalties:this.sql.exec('SELECT act,source,until FROM penalties WHERE city=?',city).toArray()}))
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
