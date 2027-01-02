import {cities} from '../src/cityWire.ts'
import {forget,ownerAllowed} from './history.js'
import {watchStore} from './watch.js'

// Moderation by the owner from outside the game, with the /chat-history token.
//   GET  /mod/online                      who is in each city, with a recent chat count
//   POST /mod {act,name,minutes?,city?}   ban | mute | kick | rename
//   POST /mod {act:'delete',id}           forget one stored message
//   POST /mod {act:'purge',name,minutes?} forget a player's messages, all or the last minutes
//   GET  /mod/meetups                     player meetups («Збори») in each city
//   POST /mod {act:'unmeetup',id,city?}   remove one meetup; {act:'unmeetup',name} removes those of a player online
// Deleted messages also leave every connected chat, through a chat-erase event.
// Bans and mutes go by the player's address to every city, as an in-game admin's do,
// and last as long as asked (a day by default, 30 days at most).
export const modPaths=['/mod','/mod/online','/mod/meetups']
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
    if(path==='/mod/meetups'){
      if(request.method!=='GET')return json({ok:false,error:'Method not allowed'},405)
      const lists=await Promise.all(numbers.map(n=>ask(env,n,{op:'meetups'}).then(l=>({...l,city:n}),e=>({city:n,error:String(e?.message),meetups:[]}))))
      return json({ok:true,cities:lists})
    }
    if(request.method!=='POST')return json({ok:false,error:'Method not allowed'},405)
    const body=await request.json().catch(()=>null)
    const act=body?.act,name=typeof body?.name==='string'?body.name.trim():''
    if(act==='unmeetup'){
      const only=body.city===undefined?undefined:Number(body.city)
      if(only!==undefined&&!numbers.includes(only))return json({ok:false,error:'No such city'},400)
      const op={op:'unmeetup'}
      if(body.id!==undefined){
        if(!Number.isSafeInteger(body.id)||body.id<=0)return json({ok:false,error:'Need a meetup id'},400)
        op.id=body.id
      }else if(name)op.name=name
      else return json({ok:false,error:'Need a meetup id or a name'},400)
      const per=await Promise.all((only?[only]:numbers).map(n=>ask(env,n,op).then(l=>({...l,city:n}),e=>({city:n,error:String(e?.message),removed:[]}))))
      const removed=per.flatMap(c=>(c.removed??[]).map(m=>({...m,city:c.city})))
      if(!removed.length&&!per.some(c=>c.error))return json({ok:false,error:'No such meetup',removed},404)
      return json({ok:!per.some(c=>c.error),act,removed},per.some(c=>c.error)?502:200)
    }
    if(typeof act==='string'&&['watch-add','watch-list','watch-rm'].includes(act)){
      if(!env.MEMORY)return json({ok:false,error:'Watch list storage is not configured'},503)
      if(act==='watch-list')return json(await watchStore(env))
      const op={op:act.slice(6)}
      if(body.kind!==undefined){
        if(!['nick','text'].includes(body.kind))return json({ok:false,error:'Kind must be nick or text'},400)
        op.kind=body.kind
      }
      if(body.pattern!==undefined){
        if(typeof body.pattern!=='string')return json({ok:false,error:'Need a pattern'},400)
        op.pattern=body.pattern.normalize('NFKC').toLowerCase().replace(/[\p{Cf}\p{M}]/gu,'').trim()
      }
      if(act==='watch-add'){
        if(!op.kind||!op.pattern||op.pattern.length>140)return json({ok:false,error:'Need kind nick or text and a pattern of 1 to 140 characters'},400)
      }else{
        if(body.id!==undefined){
          if(!Number.isSafeInteger(body.id)||body.id<=0)return json({ok:false,error:'Need a watch list id'},400)
          op.id=body.id
        }else if(!op.pattern)return json({ok:false,error:'Need a watch list id or pattern'},400)
      }
      const result=await watchStore(env,op)
      if(!result.ok)return json(result,400)
      const per=await Promise.all(numbers.map(n=>ask(env,n,{op:'watch',watch:result.watch,revision:result.revision}).catch(e=>({error:String(e?.message)}))))
      return json({...result,cities:per.some(c=>c.error)?'some cities did not answer':'all'})
    }
    if((act==='ban'||act==='mute')&&body.msg!==undefined){
      const id=body.msg
      if(!Number.isSafeInteger(id)||id<=0)return json({ok:false,error:'Need a message id'},400)
      if(body.name!==undefined||body.city!==undefined)return json({ok:false,error:'Use msg without name or city'},400)
      const minutes=body.minutes===undefined?day/60000:Number(body.minutes)
      if(!Number.isFinite(minutes)||minutes<=0||minutes>longest/60000)return json({ok:false,error:'minutes must be 1 to 43200'},400)
      const rows=await forget(env,{op:'sender',id})
      if(!rows)return json({ok:false,error:'Chat history did not answer'},502)
      if(!rows.length)return json({ok:false,error:'No such message',id},404)
      const {source,...sender}=rows[0]
      if(!source)return json({ok:false,error:'This message has no saved sender; only messages sent after the offline moderation deploy can be used',id},409)
      const until=Date.now()+Math.round(minutes*60000)
      const per=await Promise.all(numbers.map(n=>ask(env,n,{op:'sentence-source',act,source,until}).catch(e=>({city:n,error:String(e?.message)}))))
      const ok=!per.some(c=>c.error)
      return json({ok,act,msg:id,minutes,until:new Date(until).toISOString(),sender,cities:per.length,results:per.filter(c=>c.error||c.hit?.length)},ok?200:502)
    }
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
