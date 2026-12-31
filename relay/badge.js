import {badgeClaim} from '../src/roleBadge.ts'

const hold=3600000,retry=60000
const curve={name:'ECDSA',namedCurve:'P-256'}
const bytes=text=>Uint8Array.from(atob(text.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))

// The site publishes the open half of its key at `url`. A failed load is
// remembered for a minute, so bad passes cannot make the relay flood the site.
// The check answers with the proven role, or undefined.
export function badgeCheck(url){
  let key,until=0
  async function load(){
    try{
      const reply=await fetch(url,{signal:AbortSignal.timeout(5000)})
      if(!reply.ok)throw new Error('Badge key '+reply.status)
      return await crypto.subtle.importKey('jwk',await reply.json(),curve,false,['verify'])
    }catch(error){
      console.error('Badge key:',error?.message)
      until=Date.now()+retry
    }
  }
  return async(badge,now=Date.now())=>{
    const [role,time,sign]=badge.split('.')
    if(Number(time)<=now)return
    if(!key||until<=now){until=now+hold;key=load()}
    const open=await key
    return open&&await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},open,bytes(sign),new TextEncoder().encode(badgeClaim(role,Number(time))))?role:undefined
  }
}
