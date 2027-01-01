import {readBadge} from '../src/roleBadge.ts'
import {badgeCheck} from './badge.js'

// The stored chat for /zp-chat. A Worker of its own: updating the game relay
// disconnects every player, and this one can change at any time.
// Admins get what was said, not where the player stood: that stays with the owner.
const shared=['id','at','city','room','name','nick','text']
let proven

export default {
  async fetch(request,env){
    const origin=request.headers.get('Origin')
    if(!env.ORIGINS.split(',').includes(origin))return new Response(null,{status:403})
    const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store','access-control-allow-origin':origin,vary:'Origin'}
    const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers})
    if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,
      'access-control-allow-methods':'GET','access-control-allow-headers':'authorization','access-control-max-age':'86400'}})
    if(request.method!=='GET')return json({ok:false,error:'Method not allowed'},405)
    const badge=readBadge(/^Bearer (.+)$/.exec(request.headers.get('Authorization')??'')?.[1])
    proven??=badgeCheck(env.BADGE_KEY)
    if(!badge||await proven(badge)!=='admin')return json({ok:false,error:'Unauthorized'},401)
    const after=Math.max(0,Math.floor(Number(new URL(request.url).searchParams.get('after')))||0)
    const reply=await env.HISTORY.get(env.HISTORY.idFromName('history')).fetch('https://history/?after='+after)
    if(!reply.ok)return json({ok:false,error:'History is unavailable'},502)
    const {items,next}=await reply.json()
    return json({ok:true,items:items.map(m=>Object.fromEntries(shared.map(k=>[k,m[k]]))),next})
  }
}
