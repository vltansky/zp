#!/usr/bin/env node
// Owner moderation of the shared city chat, from the relay's admin routes.
//
//   node qa/mod.mjs online                 who is online, per city
//   node qa/mod.mjs ban <name> [minutes]   ban by address in every city (default 1440, max 43200)
//   node qa/mod.mjs mute <name> [minutes]
//   node qa/mod.mjs ban --msg <id> [minutes]  ban the sender of a chat history message, also offline
//   node qa/mod.mjs mute --msg <id> [minutes] mute the sender of a chat history message, also offline
//   node qa/mod.mjs watch add nick|text <pattern>
//   node qa/mod.mjs watch list
//   node qa/mod.mjs watch rm <id>|[nick|text] <pattern>
//   node qa/mod.mjs kick <name>            disconnect only
//   node qa/mod.mjs rename <name> [minutes] strip the nick and keep it off
//   node qa/mod.mjs delete <id>            delete one stored message
//   node qa/mod.mjs purge <name> [minutes] delete a player's messages (default: all)
//   node qa/mod.mjs meetups               player meetups («Збори») in each city
//   node qa/mod.mjs unmeetup <id>         remove one meetup (ids from meetups)
//   node qa/mod.mjs unmeetup <name>       remove the meetups of a player online
//
// --msg works only for messages sent after the offline moderation deploy.
// <name> is the guest name («Гість 12») or the nick. Add --city N to look in one city.
// The token is $ZP_CHAT_HISTORY_TOKEN.
const token=(process.env.ZP_CHAT_HISTORY_TOKEN??'').replace(/[^0-9a-f]/gi,'')
const base=process.env.ZP_CHAT_URL||'https://zp-multiplayer.vl-tansky.workers.dev'
const args=process.argv.slice(2)
const cityAt=args.indexOf('--city')
const city=cityAt<0?undefined:Number(args.splice(cityAt,2)[1])
const [cmd,target,minutes]=args
const usage=()=>{console.error('usage: node qa/mod.mjs online|ban <name> [min]|mute <name> [min]|ban --msg <id> [min]|mute --msg <id> [min]|kick <name>|rename <name> [min]|delete <id>|purge <name> [min] [--city N]|watch add nick|text <pattern>|watch list|watch rm <id>|[nick|text] <pattern>'+'\n--msg: only messages sent after the offline moderation deploy.');process.exit(2)}
if(!cmd||['help','--help','-h'].includes(cmd))usage()
if(!token){console.error('No token in ZP_CHAT_HISTORY_TOKEN');process.exit(1)}
if(!cmd)usage()
let path='/mod',init={method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/json'}}
if(cmd==='online'||cmd==='meetups'){path='/mod/'+cmd;init={headers:init.headers}}
else if(cmd==='unmeetup'){
  if(!target)usage()
  init.body=JSON.stringify({act:'unmeetup',.../^\d+$/.test(target)?{id:Number(target)}:{name:target},...city!==undefined&&{city}})
}
else if((cmd==='ban'||cmd==='mute')&&target==='--msg'){
  if(!minutes||city!==undefined||args.length>4)usage()
  const duration=args[3]
  init.body=JSON.stringify({act:cmd,msg:Number(minutes),...duration!==undefined&&{minutes:Number(duration)}})
}else if(cmd==='watch'){
  const sub=target
  if(sub==='list'&&args.length===2)init.body=JSON.stringify({act:'watch-list'})
  else if(sub==='add'&&['nick','text'].includes(minutes)&&args[3])init.body=JSON.stringify({act:'watch-add',kind:minutes,pattern:args.slice(3).join(' ')})
  else if(sub==='rm'&&['nick','text'].includes(minutes)&&args[3])init.body=JSON.stringify({act:'watch-rm',kind:minutes,pattern:args.slice(3).join(' ')})
  else if(sub==='rm'&&args.length===3&&/^\d+$/.test(minutes))init.body=JSON.stringify({act:'watch-rm',id:Number(minutes)})
  else if(sub==='rm'&&minutes)init.body=JSON.stringify({act:'watch-rm',pattern:args.slice(2).join(' ')})
  else usage()
}else if(['ban','mute','kick','rename','purge'].includes(cmd)){
  if(!target)usage()
  init.body=JSON.stringify({act:cmd,name:target,...minutes!==undefined&&{minutes:Number(minutes)},...city!==undefined&&{city}})
}else if(cmd==='delete'){
  if(!target)usage()
  init.body=JSON.stringify({act:'delete',id:Number(target)})
}else usage()
const reply=await fetch(new URL(path,base),init)
const text=await reply.text()
if(cmd==='online'&&reply.ok){
  const data=JSON.parse(text)
  console.log('online: '+data.total)
  for(const c of data.cities){
    if(!c.players.length&&!c.error)continue
    console.log('city '+c.city+(c.error?' error '+c.error:''))
    for(const p of c.players)console.log('  '+p.name+(p.nick?' ('+p.nick+')':'')+(p.role?' ['+p.role+']':'')+(p.muted?' [muted]':'')+' chats30m='+p.chats)
  }
}else if(cmd==='meetups'&&reply.ok){
  const data=JSON.parse(text)
  for(const c of data.cities){
    if(!c.meetups?.length&&!c.error)continue
    console.log('city '+c.city+(c.error?' error '+c.error:''))
    for(const m of c.meetups??[])console.log('  #'+m.id+'  '+m.kind+'  '+m.by+(m.nick?' ('+m.nick+')':'')+'  '+m.x+','+m.z+'  start '+m.start+'  going '+m.going)
  }
}else if(cmd==='watch'&&reply.ok){
  const data=JSON.parse(text)
  for(const w of data.watch)console.log(w.id+'  '+w.kind+'  '+w.pattern)
  if(!data.watch.length)console.log('watch list is empty')
  if(data.cities&&data.cities!=='all')console.log(data.cities)
}else console.log(reply.status+' '+text)
process.exit(reply.ok?0:1)
