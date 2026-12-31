import {addWords,english,tr} from '../src/i18n.ts'
import {blockedChat,sharesContact} from '../src/chatFilter.ts'
import {markRole,players,shownName} from '../src/cityHud.ts'
import {isRole,type Role} from '../src/roleBadge.ts'
import {revision} from '../src/cityWire.ts'
import {nickname} from '../src/playerProfile.ts'
import {tagPicker,writeTags,type Person} from '../src/chatTags.ts'

// A slim chat client for /zp-chat. It joins the shared city relay as a listener:
// it never sends a pose, so nobody in the city sees a car or a walker for it,
// while the relay still counts it among the connected guests.
const relay='wss://zp-multiplayer.vl-tansky.workers.dev/'
const localRelay='ws://127.0.0.1:8787/'

type Peer={nick?:string,role?:Role}
const peers=new Map<string,Peer>()
const muted=new Set<string>()
let self='',reports=false,socket:WebSocket|undefined,link:'connecting'|'online'|'reconnecting'|'full'|'banned'|'outdated'='connecting'
let request=0,waiting=0,pending=false,uncertain=false,attempt=0,retry=0,ack=0
let resume=''
const seat='zp-chat-seat'

function address(){
  const host=location.hostname
  if(host==='www.vltansky.com'||host==='vltansky.com')return relay
  if(host==='localhost'||host==='127.0.0.1')return localRelay
  return ''
}

const app=document.getElementById('app')!
let allowed=false
function startChat(){
app.innerHTML=`
<header class="top">
  <div class="brand"><b>${tr('Чат міста')}</b><small>${tr('Запоріжжя')}</small></div>
  <button type="button" id="online" aria-expanded="false" aria-controls="people"><i></i><b></b><span>${tr('онлайн')}</span></button>
  <a id="play" href="/zp/">${tr('Грати')}</a>
</header>
<aside id="people" aria-labelledby="peopleTitle"><h2 id="peopleTitle">${tr('Хто в місті')}</h2><ul id="peopleList"></ul></aside>
<section id="feed" role="log" aria-live="polite"></section>
<footer class="bottom">
  <div id="quick">${['Привіт!','Дякую','Їдь за мною','Підвези'].map(p=>'<button type="button">'+tr(p)+'</button>').join('')}</div>
  <form id="form"><button id="tagPlayer" type="button"></button><input id="text" maxlength="280" aria-label="${tr('Усім')}" placeholder="${tr('Усім')}" autocomplete="off" dir="auto">
  <button id="send" type="submit">${tr('Надіслати')}</button></form>
  <output id="note"></output>
</footer>`

const $=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T
const feed=$('feed'),online=$<HTMLButtonElement>('online'),people=$('people'),peopleList=$('peopleList')
const form=$<HTMLFormElement>('form'),input=$<HTMLInputElement>('text'),note=$('note'),sendBtn=$<HTMLButtonElement>('send')

function display(name:string){
  const nick=name===self?myNick:peers.get(name)?.nick
  return shownName(name,nick??'')
}
const everyone=():Person[]=>[...(self?[self]:[]),...peers.keys()].map(name=>({name,label:display(name),me:name===self}))
const tags=tagPicker(input,$<HTMLButtonElement>('tagPlayer'),()=>everyone().filter(p=>!muted.has(p.name)))
form.before(tags.list)
input.addEventListener('keydown',e=>{if(!e.isComposing&&tags.key(e.key))e.preventDefault()})
input.addEventListener('blur',tags.close)
let myNick=''
try{myNick=nickname(localStorage.getItem('zp-nick'));if(blockedChat(myNick))myNick=''}catch{/* No saved nickname. */}

function status(){
  const n=peers.size+(self?1:0)
  const text=link==='online'?tr('Онлайн · ')+players(n):
    link==='connecting'?tr('З’єднання…'):link==='reconnecting'?tr('Відновлення…'):
    link==='full'?tr('Місто зайняте'):link==='banned'?tr('Вхід призупинено'):tr('Оновіть гру')
  online.querySelector('b')!.textContent=link==='online'?String(n):''
  online.dataset.tone=link==='online'?'online':link==='connecting'||link==='reconnecting'?'pending':'offline'
  online.title=text
  online.setAttribute('aria-label',text)
  $('peopleTitle').textContent=text
  renderPeople()
  const usable=link==='online'
  input.disabled=sendBtn.disabled=$<HTMLButtonElement>('tagPlayer').disabled=!usable
  for(const b of document.querySelectorAll<HTMLButtonElement>('#quick button'))b.disabled=!usable
}

function renderPeople(){
  const names=[...(self?[self]:[]),...peers.keys()]
  peopleList.replaceChildren(...names.map(name=>{
    const row=document.createElement('li'),label=document.createElement('bdi')
    label.textContent=display(name)
    markRole(label,peers.get(name)?.role)
    row.append(label)
    if(name===self){
      const you=document.createElement('small')
      you.textContent=tr('Ви')
      row.append(you)
    }else if(muted.has(name)){
      const off=document.createElement('small')
      off.textContent=tr('Вимкнути повідомлення')
      row.append(off)
    }
    return row
  }))
}

function setPeople(open:boolean){
  people.classList.toggle('open',open)
  online.setAttribute('aria-expanded',String(open))
}
online.onclick=()=>setPeople(!people.classList.contains('open'))

// Local notices, as in the game: on connection, then the alpha notice every five
// minutes and the community link every twenty.
const notices:{every:number,prefix:string,href?:string,text?:string}[]=[
  {every:4,prefix:tr('Спільнота:'),href:'https://t.me/gta_zp',text:'t.me/gta_zp'},
  {every:1,prefix:tr('Це альфа-версія! Всі ідеї та претензії щодо локацій бажано висловлювати через внутрішню ігрову кнопку "I" прив\'язкою по місцевості')}
]
let round=0,noticeTimer=0,greeted=false
function showNotices(){
  for(const row of [...feed.querySelectorAll('.chatNotice')])row.remove()
  for(const item of notices){
    if(round%item.every)continue
    const row=document.createElement('div')
    row.className='chatSystem'
    row.append(item.prefix)
    if(item.href){
      const a=document.createElement('a')
      a.href=item.href
      a.target='_blank'
      a.rel='noopener noreferrer'
      a.textContent=item.text!
      row.append(' ',a)
    }else row.classList.add('chatNotice')
    feed.append(row)
  }
  round++
  scroll()
}
function startNotices(){
  if(greeted)return
  greeted=true
  round=0
  showNotices()
  clearInterval(noticeTimer)
  noticeTimer=window.setInterval(showNotices,5*60*1000)
}

function scroll(){
  const near=feed.scrollHeight-feed.scrollTop-feed.clientHeight<80
  if(near)feed.scrollTop=feed.scrollHeight
}

function mute(name:string,why:string){
  muted.add(name)
  for(const row of [...feed.children])if((row as HTMLElement).dataset.sender===name)row.remove()
  toast(display(name)+why)
  renderPeople()
}
function toast(text:string){
  note.textContent=text
  clearTimeout(toastTimer)
  toastTimer=window.setTimeout(()=>{if(note.textContent===text)note.textContent=''},4000)
}
let toastTimer=0

function append(name:string,text:string){
  if(muted.has(name))return
  const mine=name===self
  const row=document.createElement('div'),sender=document.createElement('button'),body=document.createElement('bdi')
  row.dataset.sender=name
  if(mine)row.classList.add('mine')
  sender.type='button'
  sender.className='who'
  sender.textContent=display(name)
  markRole(sender,peers.get(name)?.role)
  sender.disabled=mine
  sender.title=mine?tr('Ви'):tr('Вимкнути повідомлення')
  sender.onclick=()=>mute(name,tr(' · повідомлення вимкнено'))
  if(writeTags(body,text,everyone())&&!mine)row.classList.add('tagged')
  row.append(sender,' ',body)
  if(reports&&!mine){
    const flag=document.createElement('button')
    flag.type='button'
    flag.className='report'
    flag.textContent='⚑'
    flag.title=flag.ariaLabel=tr('Поскаржитися')
    flag.onclick=()=>{
      if(socket?.readyState===WebSocket.OPEN){
        socket.send(JSON.stringify({type:'report',name}))
        mute(name,tr(' · скаргу надіслано, повідомлення вимкнено'))
      }else toast(tr('Немає зв’язку'))
    }
    row.append(' ',flag)
  }
  const stick=feed.scrollHeight-feed.scrollTop-feed.clientHeight<80
  feed.append(row)
  while(feed.childElementCount>200)feed.firstChild!.remove()
  if(stick)feed.scrollTop=feed.scrollHeight
}

function finish(failure='',unknown=false){
  if(!pending&&!uncertain)return
  pending=false
  uncertain=unknown
  if(!failure)input.value=''
  note.textContent=failure
}

function submit(text:string,retry=false){
  if(pending)return
  if(!text)return
  if([...text].length>140||/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}‪-‮⁦-⁩]/u.test(text)){
    note.textContent=tr('До 140 символів без керівних знаків')
    return
  }
  if(blockedChat(text)){
    note.textContent=tr('Повідомлення заблоковано. Змініть текст і спробуйте ще раз.')
    return
  }
  if(sharesContact(text)){
    note.textContent=tr('Посилання й номери телефонів у чаті не надсилаються')
    return
  }
  if(socket?.readyState!==WebSocket.OPEN||link!=='online'){
    note.textContent=tr('Немає зв’язку')
    return
  }
  pending=true
  if(!retry||!waiting)waiting=++request
  try{socket.send(JSON.stringify({type:'chat',text,id:waiting}))}
  catch{pending=false;note.textContent=tr('Немає зв’язку');return}
  clearTimeout(ack)
  ack=window.setTimeout(()=>finish(tr('Доставку не підтверджено'),true),5000)
}
form.onsubmit=e=>{
  e.preventDefault()
  submit(input.value.trim(),uncertain)
}
input.oninput=()=>{uncertain=false;if(note.textContent)note.textContent=''}
for(const b of document.querySelectorAll<HTMLButtonElement>('#quick button'))b.onclick=()=>{
  uncertain=false
  input.value=b.textContent!.trim()
  submit(input.value)
  input.focus()
}

function readNick(pose:unknown){
  const nick=(pose as {nick?:unknown}|undefined)?.nick
  return typeof nick==='string'?nickname(nick):undefined
}

function receive(raw:string){
  if(raw==='pong')return
  let event:Record<string,unknown>
  try{event=JSON.parse(raw)}catch{return}
  const type=event.type
  if(type==='welcome'){
    self=String(event.name??'')
    reports=event.reports===true
    if(typeof event.resume==='string')resume=event.resume
    peers.clear()
    for(const p of (event.roster as {name:string,role?:unknown,pose?:unknown}[]|undefined)??[]){
      if(!p||typeof p.name!=='string'||p.name===self)continue
      peers.set(p.name,{nick:readNick(p.pose),role:isRole(p.role)?p.role:undefined})
    }
    link='online'
    attempt=0
    status()
    startNotices()
  }else if(type==='join'&&typeof event.name==='string'){
    if(event.name!==self&&!peers.has(event.name))peers.set(event.name,{})
    status()
  }else if(type==='leave'&&typeof event.name==='string'){
    peers.delete(event.name)
    status()
  }else if(type==='role'&&typeof event.name==='string'&&isRole(event.role)){
    const p=peers.get(event.name)
    if(p)p.role=event.role
    renderPeople()
  }else if(type==='pose'&&typeof event.name==='string'){
    const p=peers.get(event.name)
    const nick=readNick(event)
    if(p&&nick!==undefined&&p.nick!==nick){p.nick=nick;renderPeople()}
  }else if(type==='poses'&&Array.isArray(event.list)){
    let changed=false
    for(const pose of event.list as {name?:string}[]){
      const p=pose?.name?peers.get(pose.name):undefined
      const nick=readNick(pose)
      if(p&&nick!==undefined&&p.nick!==nick){p.nick=nick;changed=true}
    }
    if(changed)renderPeople()
  }else if(type==='chat'||type==='reject'){
    const id=Number(event.id)
    if(waiting&&id===waiting&&(type==='reject'||event.name===self)){
      clearTimeout(ack)
      waiting=type==='reject'&&event.reason!=='moderation'?waiting:0
      finish(type==='reject'?(event.reason==='moderation'?tr('Повідомлення заблоковано. Змініть текст і спробуйте ще раз.'):tr('Зачекайте й повторіть')):'')
    }
    if(type==='chat'&&typeof event.name==='string'&&typeof event.text==='string'){
      if(blockedChat(event.text)||sharesContact(event.text))return
      const seen=seenChat.get(event.name)??0
      if(id>seen){
        seenChat.set(event.name,id)
        append(event.name,event.text)
      }
    }
  }
}
const seenChat=new Map<string,number>()

function takeSeat(){
  try{resume=sessionStorage.getItem(seat)??resume;sessionStorage.removeItem(seat)}catch{/* New guest. */}
}
takeSeat()
window.addEventListener('pagehide',()=>{
  if(resume)try{sessionStorage.setItem(seat,resume)}catch{/* Ignore. */}
})

function connect(){
  if(!allowed)return
  clearTimeout(retry)
  const base=address()
  if(!base){link='outdated';status();return}
  const url=new URL(base)
  url.searchParams.set('v',revision)
  if(resume)url.searchParams.set('resume',resume)
  link=socket||attempt?'reconnecting':'connecting'
  status()
  let ws:WebSocket
  try{ws=new WebSocket(url)}catch{lost();return}
  socket=ws
  ws.onmessage=e=>{if(socket===ws&&typeof e.data==='string')receive(e.data)}
  ws.onclose=e=>{
    if(socket!==ws)return
    socket=undefined
    if(pending)finish(tr('Доставку не підтверджено'),true)
    if(e.code===4001){link='outdated';status();return}
    if(e.code===4005){link='banned';status();return}
    if(e.code===4002){link='full';status();schedule(30000);return}
    lost()
  }
}
function lost(){
  link='reconnecting'
  status()
  const base=Math.min(30000,1000*2**attempt)
  attempt++
  schedule(base*(.8+.4*Math.random()))
}
function schedule(delay:number){
  clearTimeout(retry)
  if(document.hidden||!navigator.onLine)return
  retry=window.setTimeout(connect,delay)
}
document.addEventListener('visibilitychange',()=>{if(allowed&&!document.hidden&&!socket)connect()})
window.addEventListener('online',()=>{if(allowed&&!socket)connect()})
setInterval(()=>{if(allowed&&socket?.readyState===WebSocket.OPEN)socket.send('ping')},10000)

  if(english){
    document.querySelector('.brand b')!.textContent=tr('Чат міста')
    document.querySelector('.brand small')!.textContent=tr('Запоріжжя')
    online.querySelector('span')!.textContent=tr('онлайн')
    $('play').textContent=tr('Грати')
    input.placeholder=input.ariaLabel=tr('Усім')
    sendBtn.textContent=tr('Надіслати')
    const phrases=['Привіт!','Дякую','Їдь за мною','Підвези']
    document.querySelectorAll('#quick button').forEach((b,i)=>b.textContent=tr(phrases[i]))
  }
  status()
  connect()
}

async function words(){
  if(!english)return
  const [chat,controls,requests,world,account]=await Promise.all([
    import('../src/en/multiplayer.ts'),import('../src/en/controls.ts'),import('../src/en/requests.ts'),import('../src/en/world.ts'),import('../src/en/account.ts')
  ])
  for(const part of [chat,controls,requests,world,account])addWords(part.default)
}
await words()

const back='/zp-chat'
function loginUrl(provider?:string){
  const q=new URLSearchParams({returnToUrl:back})
  if(provider)q.set('idp',provider)
  return '/api/auth/login?'+q
}

function gate(kind:'wait'|'guest'|'member'|'error'){
  const signed=kind==='member'
  app.innerHTML=`<section id="gate">
    <b>${tr('Чат міста')}</b>
    <p>${kind==='wait'?tr('Перевіряємо вхід…'):signed?tr('Цей обліковий запис не має доступу до чату.'):kind==='error'?tr('Не вдалося перевірити вхід.'):tr('Чат міста лише для адміністраторів.')}</p>
    ${kind==='guest'||kind==='error'?`<div class="gateActions">
      <a href="${loginUrl('google')}">${tr('Увійти через Google')}</a>
      <a href="${loginUrl('facebook')}">${tr('Увійти через Facebook')}</a>
      <form action="/api/auth/login" method="post">
        <input type="hidden" name="returnToUrl" value="${back}">
        <input name="email" type="email" autocomplete="username" required placeholder="${tr('Електронна пошта')}" aria-label="${tr('Електронна пошта')}">
        <input name="password" type="password" autocomplete="current-password" required placeholder="${tr('Пароль')}" aria-label="${tr('Пароль')}">
        <button type="submit">${tr('Увійти')}</button>
      </form>
    </div>`:''}
    ${signed?`<a class="gateOut" href="/api/auth/logout?returnToUrl=${encodeURIComponent(back)}">${tr('Вийти з облікового запису')}</a>`:''}
    <a class="gatePlay" href="/zp/">${tr('Грати')}</a>
  </section>`
}

async function admit(){
  gate('wait')
  try{
    const reply=await fetch('/api/zp/account/session',{credentials:'same-origin',cache:'no-store'})
    if(!reply.ok)throw new Error('session')
    const session=await reply.json() as {member?:string|null,role?:string}
    if(session.member&&session.role==='admin'){
      allowed=true
      startChat()
      return
    }
    gate(session.member?'member':'guest')
  }catch{
    gate('error')
  }
}
void admit()
