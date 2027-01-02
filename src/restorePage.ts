import {bridge,challenge,home,identity,nonce,peer,pending,result,supported} from './siteBridge.ts'
import {restore,snapshot} from './siteTransfer.ts'
import {countPhotos,photos,savePhoto,type Photograph} from './photoStore.ts'
import {nextSaveScope} from './playerSave.ts'

const lang=()=>localStorage.getItem('zp-lang')==='en'
const label=(uk:string,en:string)=>{try{return lang()?en:uk}catch{return uk}}
const note=document.querySelector('p')!,button=document.querySelector('button')!,leave=document.querySelector('a')!
const start=location.origin===home?'/':'/zp/'
const [op,id]=location.hash.slice(1).split('.')
history.replaceState(null,'',location.pathname)
leave.href=start
leave.textContent=label('До гри','Back to game')
note.textContent=label('Перевіряємо збереження…','Checking saved progress…')

async function exchange(data:object){
  const response=await fetch('/api/zp/account/handoff',{method:'POST',cache:'no-store',signal:AbortSignal.timeout(12000),
    headers:{'content-type':'application/json'},body:JSON.stringify(data)})
  if(!response.ok)throw Error('Unavailable')
  return response.json()
}

function readReturn(){
  const record=JSON.parse(sessionStorage.getItem(pending)??'null')
  if(!record||!nonce.test(record.verifier)||Date.now()-record.at>180000)throw Error('Expired')
  const back=new URL(record.back)
  if(back.origin!==location.origin||!['/','/zp','/zp/','/zp/index.html'].includes(back.pathname))throw Error('Invalid return')
  leave.href=back.href
  return record
}

const offer=async()=>{
  if(!/^[a-f0-9]{64}$/.test(id))throw Error('Unknown request')
  const member=await identity()
  if(!member&&localStorage.getItem('zp-wix-last-player'))throw Error('Session unavailable')
  const data=snapshot(localStorage,member)
  const pictures=await countPhotos().catch(()=>0)
  if(!member&&!pictures&&!JSON.parse(data).values.some(([key]:[string,string])=>key!=='zp-lang'))return 'empty'
  const {ticket}=await exchange({op:'offer',member,challenge:id,data:JSON.stringify({data,pictures})})
  if(!nonce.test(ticket))throw Error('Unavailable')
  return ticket
}

// Photographs never enter the server packet. A first-party window on the
// other site sends them only to its opener, after both identities match.
async function sendAlbum(){
  if(!window.opener||!nonce.test(id))throw Error('No receiver')
  const member=await identity()
  const channel=new MessageChannel()
  window.opener.postMessage({id,member},peer,[channel.port2])
  const port=channel.port1
  port.onmessage=async event=>{
    if(event.data!=='ready')return
    try{
      const ids=await photos('readonly',s=>s.getAllKeys())
      for(const key of ids){
        const photo=await photos('readonly',s=>s.get(key))
        if(!photo)continue
        await new Promise<void>((resolve,reject)=>{
          const timer=setTimeout(()=>reject(Error('Timeout')),15000)
          port.onmessage=reply=>{clearTimeout(timer);reply.data==='next'?resolve():reject(Error('Stopped'))}
          port.postMessage(photo)
        })
      }
      port.postMessage('done')
    }catch{port.postMessage('failed')}
    finally{port.close();window.close()}
  }
}
function album(member:string|null){
  button.hidden=false
  button.textContent=label('Скопіювати фото з іншого сайту','Copy photos from the other site')
  button.onclick=()=>{
    const key=crypto.randomUUID(),popup=window.open(peer+bridge+'#album.'+key,'_blank','popup,width=420,height=380')
    if(!popup){note.textContent=label('Дозвольте спливні вікна для фото.','Allow pop-ups to copy photos.');return}
    button.disabled=true
    const abort=new AbortController()
    const stop=(ok:boolean)=>{
      clearTimeout(timer);abort.abort();button.disabled=false;button.hidden=ok
      note.textContent=ok?label('Фото скопійовано.','Photos copied.'):label('Фото залишились на іншому сайті. Спробуйте ще раз.','Photos remain on the other site. Try again.')
      if(!popup.closed)popup.close()
    }
    const timer=setTimeout(()=>stop(false),120000)
    window.addEventListener('message',async e=>{
      if(e.source!==popup||e.origin!==peer||e.data?.id!==key||!e.ports[0])return
      abort.abort()
      const port=e.ports[0]
      if(e.data.member!==member||await identity().catch(()=>undefined)!==member)return stop(false)
      port.onmessage=async({data})=>{
        if(data==='done'||data==='failed')return stop(data==='done')
        try{
          const photo=data as Photograph
          if(typeof photo.id!=='string'||!(photo.blob instanceof Blob))throw Error('Bad photo')
          if(!await photos('readonly',store=>store.getKey(photo.id)))await savePhoto(photo)
          port.postMessage('next')
        }catch{stop(false)}
      }
      port.postMessage('ready')
    },{signal:abort.signal})
  }
}

async function run(){
  if(!supported())throw Error('Unsupported')
  if(op==='album')return sendAlbum()
  if(op==='give'){
    if(window.opener||!id||document.referrer&&new URL(document.referrer).origin!==peer)throw Error('Wrong sender')
    const ticket=await offer().catch(()=>'failed')
    location.replace(peer+bridge+'#take.'+ticket)
    return
  }
  const record=readReturn()
  if(op==='begin'){
    location.replace(peer+bridge+'#give.'+await challenge(record.verifier))
    return
  }
  if(op!=='take')throw Error('Unexpected step')
  sessionStorage.removeItem(pending)
  const back=()=>location.replace(leave.href)
  if(id==='empty'){
    sessionStorage.setItem(result,'empty')
    if(!record.manual)return back()
    note.textContent=label('На іншому сайті збережень немає.','No save found on the other site.')
    return
  }
  if(!nonce.test(id))throw Error('No transfer')
  const {member,data}=await exchange({op:'claim',ticket:id,verifier:record.verifier})
  if(await identity()!==member)throw Error('Account changed')
  const packet=JSON.parse(data)
  restore(localStorage,member,packet.data)
  if(member)nextSaveScope(member)
  sessionStorage.setItem(result,member?'member':'guest')
  note.textContent=label('Прогрес відновлено.','Progress restored.')
  if(packet.pictures){album(member);return}
  if(!record.manual)back()
}
run().catch(()=>{
  note.textContent=label('Не вдалося перенести прогрес. Оригінал залишився на іншому сайті.','Could not restore progress. Your original save is still on the other site.')
  try{
    sessionStorage.setItem(result,'failed')
    if(op==='take')leave.focus()
  }catch{/* The return link works without storage. */}
})
