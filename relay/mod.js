import {cities} from '../src/cityWire.ts'
import {forget,ownerAllowed} from './history.js'

// Moderation by the owner from outside the game, with the /chat-history token.
//   GET  /mod/online                      who is in each city, with a recent chat count
//   POST /mod {act,name,minutes?,city?}   ban | mute | kick | rename
//   POST /mod {act:'delete',id}           forget one stored message
//   POST /mod {act:'purge',name,minutes?} forget a player's messages, all or the last minutes
// Deleted messages also leave every connected chat, through a chat-erase event.
// Bans and mutes go by the player's address to every city, as an in-game admin's do,
// and last as long as asked (a day by default, 30 days at most).
export const modPaths=['/mod','/mod/online']
const day=86400000,longest=30*day
const numbers=Array.from({length:cities},(_,i)=>i+1)
const cityOf=(env,n)=>env.CITY.get(env.CITY.idFromName(n>1?'public-'+n:'public'))
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}})
const ask=async(env,n,op)=>{
  const reply=await cityOf(env,n).fetch(new Request('https://city/?mod='+encodeURIComponent(JSON.stringify(op)),{headers:{'X-City':'mod','X-Mod':encodeURIComponent(JSON.stringify(op))}}))
  if(!reply.ok)throw new Error('city '+n+' status '+reply.status)
  return reply.json()
}

export async function moderate(request,env){
  const path=new URL(request.url).pathname
  if(!env.CHAT_READ_HASH)return json({ok:false,error:'Moderation is not configured'},503)
  if(!await ownerAllowed(request,env))return json({ok:false,error:'Unauthorized'},401)
  try{
    if(path==='/mod/online'){
      if(request.method!=='GET')return json({ok:false,error:'Method not allowed'},405)
      const lists=await Promise.all(numbers.map(n=>ask(env,n,{op:'online'}).catch(e=>({city:n,error:String(e?.message),players:[]}))))
      return json({ok:true,total:lists.reduce((s,l)=>s+l.players.length,0),cities:lists})
    }
    if(request.method!=='POST')return json({ok:false,error:'Method not allowed'},405)
    const body=await request.json().catch(()=>null)
    const act=body?.act,name=typeof body?.name==='string'?body.name.trim():''
    if(act==='delete'||act==='purge'){
      const id=Number(body.id)
      if(act==='delete'&&(!Number.isSafeInteger(id)||id<=0))return json({ok:false,error:'Need a message id'},400)
      if(act==='purge'&&!name)return json({ok:false,error:'Need a name'},400)
      const span=body.minutes===undefined?undefined:Number(body.minutes)
      if(span!==undefined&&(!Number.isFinite(span)||span<=0))return json({ok:false,error:'minutes must be positive'},400)
      const rows=await forget(env,act==='delete'?{op:'delete',id}:{op:'purge',name,...span!==undefined&&{since:Date.now()-span*60000}})
      if(!rows)return json({ok:false,error:'Chat history did not answer'},502)
      // Purge also clears what the player wrote under another guest number in the last while.
      const names=[...new Set([...rows.map(r=>r.name),...act==='purge'?[name]:[]])]
      const items=rows.map(r=>({name:r.name,text:r.text}))
      const citiesErased=await Promise.all(numbers.map(n=>ask(env,n,{op:'erase',items,names:act==='purge'&&span===undefined?names:[]}).catch(e=>({error:String(e?.message)}))))
      return json({ok:true,act,deleted:rows.length,ids:rows.map(r=>r.id),cities:citiesErased.filter(c=>c.error).length?'some cities did not answer':'all'})
    }
    if(!['ban','mute','kick','rename'].includes(act))return json({ok:false,error:'Unknown act'},400)
    if(!name)return json({ok:false,error:'Need a name'},400)
    const only=body.city===undefined?undefined:Number(body.city)
    if(only!==undefined&&!numbers.includes(only))return json({ok:false,error:'No such city'},400)
    const minutes=body.minutes===undefined?day/60000:Number(body.minutes)
    if(!Number.isFinite(minutes)||minutes<=0||minutes>longest/60000)return json({ok:false,error:'minutes must be 1 to 43200'},400)
    const until=Date.now()+Math.round(minutes*60000)
    // Find the player first: names repeat across cities, and the address is only known while connected.
    const found=(await Promise.all((only?[only]:numbers).map(n=>ask(env,n,{op:'find',name}).then(r=>r.found.map(f=>({...f,city:n}))))))
      .flat()
    if(!found.length)return json({ok:false,error:'Nobody online with that name or nick',name},404)
    const addresses=[...new Set(found.map(f=>f.address))]
    const results=[]
    for(const address of addresses){
      const per=await Promise.all(numbers.map(n=>ask(env,n,{op:act,address,until,name})))
      results.push({address:address?'known':'unknown',cities:per.filter(r=>r.hit.length||r.changed)})
    }
    return json({ok:true,act,name,minutes:act==='ban'||act==='mute'||act==='rename'?minutes:undefined,
      until:act==='ban'||act==='mute'||act==='rename'?new Date(until).toISOString():undefined,
      targets:found.map(({address,...f})=>f),results})
  }catch(error){
    return json({ok:false,error:String(error?.message??error)},502)
  }
}
