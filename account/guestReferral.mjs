// The guest keeps the running total. Each receipt covers a single browser and
// inviter. A replay forks the same clock, never adds to another tab's balance.
import {guestSeconds} from '../src/referralRewards.ts'

const day=86400000
const keyId='zp-guest-mac'
const bytes=new TextEncoder()
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
const valid=value=>typeof value==='string'&&uuid.test(value)
const cookie='__Host-zp-invite'
const hex=data=>Array.from(new Uint8Array(data),n=>n.toString(16).padStart(2,'0')).join('')
const raw=s=>Uint8Array.from(s.match(/../g),pair=>parseInt(pair,16))

// The private account store arbitrates first boot across server instances.
// Keep this key independent of the admin and VIP signing key.
async function secret(store){
  let row=await store.get(keyId)
  if(!row){
    await store.insertIfAbsent(keyId,{kind:'guest-key',profile:{key:hex(crypto.getRandomValues(new Uint8Array(32)))}})
    row=await store.get(keyId)
  }
  return crypto.subtle.importKey('raw',raw(row.profile.key),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])
}
const tag=async(key,text)=>hex(await crypto.subtle.sign('HMAC',key,bytes.encode(text)))
const claim=async guest=>'zp-g-'+hex(await crypto.subtle.digest('SHA-256',bytes.encode(guest))).slice(0,32)

export function guestBrowser(request,guest){
  const saved=request.headers.get('cookie')?.split(/;\s*/).find(v=>v.startsWith(cookie+'='))?.slice(cookie.length+1)
  return valid(saved)?saved:valid(guest)?guest:undefined
}

// The very same insert decides between a guest qualification and a signup,
// even if the last report arrives while the login callback is in flight.
export async function reserveBrowser(store,guest){
  return !guest||store.insertIfAbsent(await claim(guest),{kind:'guest-claimed'})
}

export const movementKey=member=>member+'-invite-motion'

// Only the edge-supplied address is considered, never a client forwarding list.
// Limit per inviter and UTC day. Store only opaque buckets and a retry tag.
async function admit(store,key,code,address,guest,now){
  const network=await tag(key,'ip:'+code+':'+Math.floor(now/day)+':'+address)
  const retry=await tag(key,'retry:'+network+':'+guest)
  for(let i=0;i<3;i++){
    const id='zp-net-'+network.slice(0,32)+'-'+i
    if(await store.insertIfAbsent(id,{kind:'guest-slot',profile:{retry}}))return i+1
    if((await store.get(id))?.profile.retry===retry)return i+1
  }
  return 0
}

export async function guestProgress(store,request,body,now=Date.now()){
  const {code,seconds,ticket}=body
  const guest=guestBrowser(request,body.guest)
  const address=request.headers.get('cf-connecting-ip')
  if(!address)return {status:'network_missing'}
  if(!guest||!valid(body.guest)||typeof code!=='string'||!/^[a-f0-9]{10}$/.test(code)||
    !Number.isInteger(seconds)||seconds<0||seconds>65)return {status:'invalid'}
  const id=await claim(guest)
  const [claimed,link]=await Promise.all([store.get(id),store.get('zp-ref-'+code)])
  if(claimed)return {status:'duplicate'}
  const inviter=link?.memberId
  if(!inviter)return {status:'unknown'}
  const key=await secret(store)
  const scope='timer:'+guest+':'+code+':'
  let total=0,start=now,overlap=0
  if(ticket!==undefined){
    if(typeof ticket!=='string'||!/^\d{13}:\d{13}:\d{1,3}:[01]:[a-f0-9]{64}$/.test(ticket))return {status:'invalid'}
    const data=ticket.slice(0,-65)
    if(!await crypto.subtle.verify('HMAC',key,raw(ticket.slice(-64)),bytes.encode(scope+data)))return {status:'invalid'}
    const [began,at,previous,together]=data.split(':').map(Number)
    if(now-began>=30*day)return {status:'expired'}
    start=began
    const added=Math.max(0,Math.min(seconds,Math.floor((now-at)/1000)))
    total=previous+added
    // A recent active inviter supports independent play. Different schedules
    // and a missing sample are normal, so this never gates the reward.
    overlap=together
    if(added&&!overlap){
      const motion=await store.get(movementKey(inviter))
      if(motion?.date>=now-60000&&motion.date<=now)overlap=1
    }
  }
  if(total<guestSeconds){
    const data=[start,now,total,overlap].join(':')
    return {status:'progress',seconds:total,ticket:data+':'+await tag(key,scope+data)}
  }
  const slot=await admit(store,key,code,address,guest,now)
  if(!slot)return {status:'limit'}
  const rows=await store.referrals(inviter)
  const burst=rows.filter(r=>r.profile.guest&&r.profile.qualifiedAt>now-600000).length>=5
  const inserted=await store.insertIfAbsent(id,{kind:'referral',memberId:inviter,date:start,ready:true,
    profile:{guest:true,seconds:guestSeconds,at:now,qualifiedAt:now,overlap:!!overlap,slot,burst}})
  return inserted?{status:'qualified',overlap:!!overlap,burst,shared:slot>1}:{status:'duplicate'}
}

export function browserCookie(request,body){
  const guest=guestBrowser(request,body.guest)
  return cookie+'='+guest+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=2592000'
}
