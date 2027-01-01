#!/usr/bin/env node
// Owner moderation of the shared city chat, from the relay's admin routes.
//
//   node qa/mod.mjs online                 who is online, per city
//   node qa/mod.mjs ban <name> [minutes]   ban by address in every city (default 1440, max 43200)
//   node qa/mod.mjs mute <name> [minutes]
//   node qa/mod.mjs kick <name>            disconnect only
//   node qa/mod.mjs rename <name> [minutes] strip the nick and keep it off
//   node qa/mod.mjs delete <id>            delete one stored message
//   node qa/mod.mjs purge <name> [minutes] delete a player's messages (default: all)
//
// <name> is the guest name («Гість 12») or the nick. Add --city N to look in one city.
// The token is $ZP_CHAT_HISTORY_TOKEN.
const token=(process.env.ZP_CHAT_HISTORY_TOKEN??'').replace(/[^0-9a-f]/gi,'')
const base=process.env.ZP_CHAT_URL||'https://zp-multiplayer.vl-tansky.workers.dev'
const args=process.argv.slice(2)
const cityAt=args.indexOf('--city')
const city=cityAt<0?undefined:Number(args.splice(cityAt,2)[1])
const [cmd,target,minutes]=args
const usage=()=>{console.error('usage: node qa/mod.mjs online|ban <name> [min]|mute <name> [min]|kick <name>|rename <name> [min]|delete <id>|purge <name> [min] [--city N]');process.exit(2)}
if(!token){console.error('No token in ZP_CHAT_HISTORY_TOKEN');process.exit(1)}
if(!cmd)usage()
let path='/mod',init={method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/json'}}
if(cmd==='online'){path='/mod/online';init={headers:init.headers}}
else if(['ban','mute','kick','rename','purge'].includes(cmd)){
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
}else console.log(reply.status+' '+text)
process.exit(reply.ok?0:1)
