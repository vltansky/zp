import {remember,finishMove,resume,bridge,challenge,home,identity,nonce,peer,pending,result,supported} from './siteBridge.ts'
import {restore,snapshot} from './siteTransfer.ts'
import {countPhotos,photos,savePhoto,type Photograph} from './photoStore.ts'
import {nextSaveScope} from './playerSave.ts'

const lang=()=>localStorage.getItem('zp-lang')==='en'
const label=(uk:string,en:string)=>{try{return lang()?en:uk}catch{return uk}}
const note=document.querySelector('p')!,button=document.querySelector('button')!,leave=document.querySelector('a')!
const recovery='https://www.vltansky.com/zp/?legacy=1'
const start=location.origin===home?'/':recovery
const [op,id,hash,kind]=location.hash.slice(1).split('.')
history.replaceState(null,'',location.pathname)
leave.href=start
leave.textContent=label('До гри','Back to game')
note.textContent=label('Перевіряємо збереження…','Checking saved progress…')

async function exchange(data:object){
  const response=await fetch('/api/zp/account/handoff',{method:'POST',cache:'no-store',signal:AbortSignal.timeout(12000),
    headers:{'content-type':'application/json'},body:JSON.stringify(data)})
  if(!response.ok)throw Error('http_'+response.status)
  return response.json()
}

async function readReturn(){
  const record=await resume(hash)
  const back=new URL(record.back)
  if(back.origin!==location.origin||!['/','/zp','/zp/','/zp/index.html'].includes(back.pathname))throw Error('Invalid return')
  leave.href=back.href
  return record
}

let stage='return'
let scope='unknown'
const offer=async()=>{
  stage='identity'
  if(!/^[a-f0-9]{64}$/.test(id))throw Error('Unknown request')
  const member=await identity()
  scope=member?'member':'guest'
  stage='session'
  if(!member&&localStorage.getItem('zp-wix-last-player'))throw Error('Session unavailable')
  stage='snapshot'
  const data=snapshot(localStorage,member)
  const pictures=await countPhotos().catch(()=>0)
  if(!member&&!pictures&&!JSON.parse(data).values.some(([key]:[string,string])=>key!=='zp-lang'))return 'empty'
  stage='offer'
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
      if(ok)finishMove('complete')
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
    stage='sender'
    if(window.opener||!id||document.referrer&&new URL(document.referrer).origin!==peer)throw Error('Wrong sender')
    const ticket=await offer().catch(()=>'failed_'+scope+'_'+stage)
    location.replace(peer+bridge+'#take.'+ticket+'.'+id+'.'+scope)
    return
  }
  if(!op)stage='fragment'
  const record=await readReturn()
  // A browser reload after the history scrub can drop the return fragment.
  // Re-offer once from a validated pending tab. Never guess or replay a ticket.
  if(!record.retried&&location.origin===home&&!window.opener&&
    (!op||op==='take'&&/^failed_(unknown_identity|guest_offer|member_offer)$/.test(id))){
    remember(record.verifier,record.manual,record.back,true)
    location.replace(peer+bridge+'#give.'+await challenge(record.verifier))
    return
  }
  if(op==='begin'){
    location.replace(peer+bridge+'#give.'+await challenge(record.verifier))
    return
  }
  if(op!=='take')throw Error('Unexpected step')
  sessionStorage.removeItem(pending)
  const back=()=>location.replace(leave.href)
  if(id==='empty'){
    finishMove('empty')
    sessionStorage.setItem(result,'empty')
    if(!record.manual)return back()
    note.textContent=label('На іншому сайті збережень немає.','No save found on the other site.')
    return
  }
  if(!nonce.test(id)){
    stage=/^failed_(unknown|guest|member)_(identity|session|snapshot|offer)$/.test(id)?id.slice(7):'ticket'
    throw Error('No transfer')
  }
  stage=(kind==='member'||kind==='guest'?kind:'unknown')+'_claim'
  const {member,data}=await exchange({op:'claim',ticket:id,verifier:record.verifier})
  scope=member?'member':'guest'
  stage=scope+'_identity'
  if(await identity()!==member)throw Error('Account changed')
  stage=scope+'_save'
  const packet=JSON.parse(data)
  restore(localStorage,member,packet.data)
  if(member)nextSaveScope(member)
  finishMove(packet.pictures?'photos':'complete')
  sessionStorage.setItem(result,member?'member':'guest')
  note.textContent=label('Прогрес відновлено.','Progress restored.')
  if(packet.pictures&&record.manual){album(member);return}
  if(!record.manual)back()
}
run().catch(error=>{
  if(op!=='album'){
    button.hidden=false
    button.textContent=label('Відкрити оригінал','Open original save')
    button.onclick=()=>location.replace(recovery)
  }
  note.textContent=label('Не вдалося перенести прогрес. Оригінал залишився на іншому сайті.','Could not restore progress. Your original save is still on the other site.')
  try{
    if(op==='album')return
    if(stage==='return'&&['missing','expired','mismatch'].includes(error?.message))stage=error.message
    const status=/^http_\d{3}$/.test(error?.message)?'_'+error.message:''
    sessionStorage.setItem(result,'failed_'+stage+status)
    sessionStorage.removeItem(pending)
    if(location.origin===home)finishMove('retry')
    if(op==='take')leave.focus()
  }catch{/* The return link works without storage. */}
})
