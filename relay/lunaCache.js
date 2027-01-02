// Dedicated CityMemory instance shared across rooms. Disk writes inside City
// would hold back every outgoing pose until the write was confirmed.
const day=86400000
export function cacheRequest(sql,{op,key,folded,kind,result}){
  const now=Date.now(),until=now+(kind==='nick'?30:1)*day
  const expiry=id=>sql.exec('SELECT until FROM luna WHERE key=? AND until>?',id,now).toArray()[0]?.until
  const save=(id,end)=>sql.exec('INSERT OR REPLACE INTO luna VALUES(?,?)',id,end)
  // An exact-case marker estimates what the previous cache would have saved.
  // It can never approve text. Only the folded approval can do that.
  const seen='seen:'+key,shared='allow:'+folded
  if(op==='get'||op==='phrase'){
    const violation=sql.exec('SELECT result FROM lunaBlocks WHERE key=? AND until>?',key,now).toArray()[0]
    if(violation&&op==='get')return Response.json({source:'violation',result:violation.result})
    const exact=expiry(key)
    const repeat=exact||expiry(seen)
    if(op==='phrase'){
      if(!repeat)save(seen,until)
      return Response.json({source:repeat?'cache':'phrase',result:'allow'})
    }
    const approved=expiry(shared)||expiry(folded)
    if(!exact&&!approved)return Response.json(null)
    // Migrate a pre-existing mixed-case approval without refreshing its lifetime.
    if(exact){
      if(!approved||key===folded)save(shared,exact)
      sql.exec('DELETE FROM luna WHERE key=?',key)
      save(seen,exact)
    }else if(!repeat)save(seen,until)
    return Response.json({source:repeat?'cache':'case',result:'allow'})
  }
  // Hits never extend approval. Limit cleanup work even after a long idle period.
  sql.exec('DELETE FROM luna WHERE key IN (SELECT key FROM luna WHERE until<=? ORDER BY until LIMIT 32)',now)
  sql.exec('DELETE FROM lunaBlocks WHERE key IN (SELECT key FROM lunaBlocks WHERE until<=? ORDER BY until LIMIT 32)',now)
  if(op==='allow'){
    save(shared,until)
    save(seen,until)
    sql.exec('DELETE FROM lunaBlocks WHERE key=?',key)
  }else if(op==='forget'||op==='block'){
    sql.exec('DELETE FROM luna WHERE key IN (?,?,?,?)',key,folded,seen,shared)
    // A mistaken rejection should expire quickly and never spread to other spellings.
    if(op==='block')sql.exec('INSERT OR REPLACE INTO lunaBlocks VALUES(?,?,?)',key,result,now+3600000)
  }
  return new Response(null,{status:204})
}

async function digest(model,policy,kind,text){
  const bytes=new TextEncoder().encode(JSON.stringify([model,policy,kind,text]))
  const hash=await crypto.subtle.digest('SHA-256',bytes)
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
}

// A rule or model change starts cold. Neither the storage object nor telemetry
// receives player text. Preserve punctuation, spacing and alphabet distinctions.
export async function decisionCache(memory,model,policy,kind,text){
  const key=await digest(model,policy,kind,text)
  const lower=text.toLowerCase()
  const folded=text===lower?key:await digest(model,policy,kind,lower)
  return async (op,result)=>{
    try{
      const stub=memory.get(memory.idFromName('luna-cache'))
      const reply=await stub.fetch('https://memory/luna',{method:'POST',signal:AbortSignal.timeout(750),
        body:JSON.stringify({op,key,folded,kind,result})})
      if(reply.ok)return reply.status===204?null:await reply.json()
    }catch{}
    // Lost storage is a miss, never permission to publish unchecked text.
    console.warn('Luna cache unavailable',op)
    return null
  }
}
