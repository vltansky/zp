import {sourceOf} from './rules.js'
import {networkCheck} from './vpn.js'

// One dedicated CityMemory instance owns short-lived windows across every
// city. Eviction resets counters. No raw addresses or chat are written to disk.
export function shieldState(){
  const joins=new Map(),tickets=new Map(),lines=new Map()
  let burst=[]
  function remember(map,key,value){
    if(map.size>=4096&&!map.has(key))map.delete(map.keys().next().value)
    map.set(key,value)
  }
  let nextSweep=0
  return ({op,ip,ticket,risk,vpn,source,city,key},now)=>{
    if(now>=nextSweep){
      nextSweep=now+30000
      for(const map of [joins,tickets,lines])for(const [id,v] of map)if(v.until<=now)map.delete(id)
    }
    if(op==='ticket'){
      const id=crypto.randomUUID()
      remember(tickets,id,{ip,until:now+30000})
      return {ticket:id}
    }
    if(op==='join'){
      const claim=tickets.get(ticket)
      const verified=!!claim&&claim.ip===ip&&claim.until>now
      if(verified)tickets.delete(ticket)
      const network=sourceOf(ip)
      const attempts=(joins.get(network)?.times??[]).filter(time=>time>now-60000).slice(-20)
      attempts.push(now)
      remember(joins,network,{times:attempts,until:now+60000})
      // A normal deploy reconnects the whole city at once. Leave headroom
      // above observed restart peaks. Verification can admit real players.
      burst=burst.filter(time=>time>now-10000).slice(-120)
      burst.push(now)
      const reason=risk?'bot':burst.length>120?'surge':attempts.length>(vpn?6:15)?'burst':'normal'
      return {challenge:!verified&&reason!=='normal',reason,verified,vpn}
    }
    if(op==='chat'){
      const recent=(lines.get(key)?.items??[]).filter(item=>item.at>now-20000).slice(-31)
      recent.push({at:now,source,city})
      remember(lines,key,{items:recent,until:now+20000})
      const senders=new Set(recent.map(item=>item.source)).size
      const rooms=new Set(recent.map(item=>item.city)).size
      // Suppress the copy only. A quoted line never creates an account ban.
      return {blocked:senders>=5||senders>=3&&rooms>=3||recent.filter(item=>item.source===source).length>=4}
    }
    throw Error('Unknown gate operation')
  }
}

export function coordinator(state,env){
  const check=shieldState(),vpn=networkCheck(state,env)
  return body=>{
    if(body.op==='join')body.vpn=vpn(body.ip)
    return Response.json(check(body,Date.now()))
  }
}

export async function consult(env,body){
  const gate=env.MEMORY.get(env.MEMORY.idFromName('access'))
  const reply=await gate.fetch('https://memory/access',{method:'POST',body:JSON.stringify(body),signal:AbortSignal.timeout(1000)})
  if(!reply.ok)throw Error('Access guard unavailable')
  return reply.json()
}

export function metric(env,kind,result,network=''){
  try{env.ZP_EVENTS?.writeDataPoint({indexes:['zp_shield'],blobs:[kind,result,network]})}catch{}
}

export async function siteverify(secret,response,hostname){
  const reply=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
    method:'POST',body:new URLSearchParams({secret,response}),signal:AbortSignal.timeout(4500)
  })
  if(!reply.ok)return false
  const check=await reply.json()
  return check.success===true&&check.action==='join'&&check.hostname===hostname
}

export async function copyFlood(env,p,text){
  if(!env.ZP_SHIELD||!env.MEMORY||!p.source)return false
  const line=text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
  if(line.length<16)return false
  try{
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(line))
    const key=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
    const {blocked}=await consult(env,{op:'chat',key,source:p.source,city:p.cityNumber})
    metric(env,'copy',blocked?'blocked':'passed')
    return blocked
  }catch{
    // The per-player throttle and Luna still apply during a coordinator restart.
    metric(env,'copy','unavailable')
    return false
  }
}
