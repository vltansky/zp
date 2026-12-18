import {wix} from './wixRequests.ts'
import {revision} from './cityWire.ts'

const encode=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
const bytes=(s:string)=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
const utf=new TextEncoder()
export const newInvite=()=>encode(crypto.getRandomValues(new Uint8Array(32)))
export function invitePage(url:URL){
  return (url.protocol==='https:'&&['www.vltansky.com','vltansky.com'].includes(url.hostname)||
    ['localhost','127.0.0.1'].includes(url.hostname))&&/^\/zp(?:\/(?:index\.html)?)?$/.test(url.pathname)&&
    !['qa','multiplayer','reference','benchmark'].some(k=>url.searchParams.has(k))
}
export function invitation(url:URL){
  if(invitePage(url))return /^#join=([\w-]{43})$/.exec(url.hash)?.[1]
}

// Only the fragment holders know this key. Wix sees two unrelated item IDs and ciphertext.
// Binding the role and protocol prevents an offer from being replayed as an answer.
export async function signalBox(code:string,role:'offer'|'answer'){
  const additionalData=utf.encode(revision+':'+role)
  const key=await crypto.subtle.importKey('raw',bytes(code),'AES-GCM',false,['encrypt','decrypt'])
  const digest=await crypto.subtle.digest('SHA-256',utf.encode(revision+':'+role+':'+code))
  const id=Array.from(new Uint8Array(digest,0,16),b=>b.toString(16).padStart(2,'0')).join('')
  return {id,
    async seal(sdp:string,now=Date.now()){
      const iv=crypto.getRandomValues(new Uint8Array(12))
      const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData},key,utf.encode(JSON.stringify({now,sdp})))
      return encode(iv)+encode(new Uint8Array(data))
    },
    async open(box:string,now=Date.now()):Promise<string>{
      if(typeof box!=='string'||box.length>32000)throw Error('Invalid signal')
      const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(box.slice(0,16)),additionalData},key,bytes(box.slice(16)))
      const packet=JSON.parse(new TextDecoder().decode(data))
      if(typeof packet?.sdp!=='string'||!Number.isFinite(packet.now)||Math.abs(now-packet.now)>300000)throw Error('Expired signal')
      return packet.sdp
    }}
}

const collection='ZpCitySignals'
export async function mailbox(code:string,signal:AbortSignal){
  const options=()=>({signal:AbortSignal.any([signal,AbortSignal.timeout(12000)]),credentials:'omit' as const,
    redirect:'error' as const,cache:'no-store' as const,referrerPolicy:'no-referrer' as const})
  const token=await fetch(wix.token,{...options(),method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({clientId:wix.clientId,grantType:'anonymous'})})
  if(!token.ok)throw Error('Visitor '+token.status)
  const {access_token:authorization}=await token.json()
  if(!authorization)throw Error('No visitor')
  return {
    async post(role:'offer'|'answer',sdp:string){
      const box=await signalBox(code,role)
      const res=await fetch(wix.items,{...options(),method:'POST',headers:{authorization,'content-type':'application/json'},
        body:JSON.stringify({dataCollectionId:collection,dataItem:{id:box.id,data:{box:await box.seal(sdp)}}})})
      if(!res.ok||(await res.json()).dataItem?.id!==box.id)throw Error('Invitation write '+res.status)
    },
    async read(role:'offer'|'answer'){
      const box=await signalBox(code,role)
      const res=await fetch(wix.items+'/'+box.id+'?dataCollectionId='+collection+'&consistentRead=true',{...options(),headers:{authorization}})
      if(res.status===404)return
      if(!res.ok)throw Error('Invitation read '+res.status)
      return box.open((await res.json()).dataItem?.data?.box)
    }}
}
