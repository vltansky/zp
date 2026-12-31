#!/usr/bin/env node
// Prints the whole chat of the shared city, oldest first. Only the owner has the token.
//
//   node relay/chatHistory.mjs           2026-12-31 14:05:09 [1] Нік (Гість 3): текст
//   node relay/chatHistory.mjs --json    one JSON record per line, with the room id
//
// The token is in ~/.config/zp/chat-history-token, or in $ZP_CHAT_TOKEN.
// $ZP_CHAT_URL points at another relay, such as http://127.0.0.1:8787.
import {readFile} from 'node:fs/promises'
import {homedir} from 'node:os'
import {join} from 'node:path'

const file=join(homedir(),'.config/zp/chat-history-token')
const token=process.env.ZP_CHAT_TOKEN||(await readFile(file,'utf8').catch(()=>{
  console.error(`No token. Put it in ${file} or in $ZP_CHAT_TOKEN.`)
  process.exit(1)
})).trim()
const base=process.env.ZP_CHAT_URL||'https://zp-multiplayer.vl-tansky.workers.dev'
const raw=process.argv.includes('--json')
let after=0,total=0
do{
  const reply=await fetch(new URL('/chat-history?after='+after,base),{headers:{Authorization:'Bearer '+token}})
  if(!reply.ok){
    // A cut-off listing must not look like a complete one.
    console.error(`Chat history stopped after ${total} messages: ${reply.status} ${await reply.text()}`)
    process.exit(1)
  }
  const page=await reply.json()
  for(const m of page.items){
    const time=new Date(m.at).toLocaleString('sv',{timeZone:'Europe/Kyiv'})
    console.log(raw?JSON.stringify(m):`${time} [${m.city}] ${m.nick?`${m.nick} (${m.name})`:m.name}: ${m.text}`)
  }
  total+=page.items.length
  after=page.next
}while(after!==null)
console.error(`${total} messages`)
