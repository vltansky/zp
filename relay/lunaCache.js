// Dedicated CityMemory instance shared across rooms. Disk writes inside City
// would hold back every outgoing pose until the write was confirmed.
const day=86400000
export function cacheRequest(sql,{op,key,kind}){
  const now=Date.now()
  if(op==='get'){
    const hit=sql.exec('SELECT 1 FROM luna WHERE key=? AND until>?',key,now).toArray().length>0
    return Response.json(hit)
  }
  if(op==='forget')sql.exec('DELETE FROM luna WHERE key=?',key)
  else if(op==='allow'){
    // Hits never extend approval. Limit cleanup work even after a long idle period.
    sql.exec('DELETE FROM luna WHERE key IN (SELECT key FROM luna WHERE until<=? ORDER BY until LIMIT 32)',now)
    sql.exec('INSERT OR REPLACE INTO luna VALUES(?,?)',key,now+(kind==='nick'?30:1)*day)
  }
  return new Response(null,{status:204})
}

// Include policy and model in the digest so a rule change starts cold.
// Neither the cache nor telemetry needs to receive the original string.
export async function approval(memory,model,policy,kind,text){
  const bytes=new TextEncoder().encode(JSON.stringify([model,policy,kind,text]))
  const digest=await crypto.subtle.digest('SHA-256',bytes)
  const key=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')
  return async op=>{
    try{
      const stub=memory.get(memory.idFromName('luna-cache'))
      const reply=await stub.fetch('https://memory/luna',{method:'POST',signal:AbortSignal.timeout(750),
        body:JSON.stringify({op,key,kind})})
      if(reply.ok)return op==='get'?(await reply.json())===true:true
    }catch{}
    // Lost storage is a miss, never permission to publish unchecked text.
    console.warn('Luna cache unavailable',op)
    return false
  }
}
