import {readBadge} from '../src/roleBadge.ts'
import {badgeCheck} from './badge.js'
import {dayShift,kpiQueries,kpiSummary,periods} from './kpiQueries.js'

// The main numbers for /zp-kpi. A Worker of its own, like zp-chat-history:
// updating it disconnects nobody. It answers admins only, and only with totals:
// no visitor, account or address leaves it.
const keep=60000
const ready=new Map()
let proven

async function ask(env,sql){
  const reply=await fetch(`https://api.cloudflare.com/client/v4/accounts/${env.ACCOUNT_ID}/analytics_engine/sql`,
    {method:'POST',headers:{Authorization:'Bearer '+env.ANALYTICS_TOKEN},body:sql+'\nFORMAT JSON',signal:AbortSignal.timeout(20000)})
  if(!reply.ok)throw new Error('Analytics Engine '+reply.status+': '+(await reply.text()).slice(0,300))
  return (await reply.json()).data
}
async function load(env,hours,now){
  const queries=Object.entries(kpiQueries(hours,Math.floor((now/1000+dayShift)/86400)))
  return kpiSummary(hours,now,Object.fromEntries(await Promise.all(queries.map(async([name,sql])=>[name,await ask(env,sql)]))))
}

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
    const hours=Number(new URL(request.url).searchParams.get('hours')??24)
    if(!periods.includes(hours))return json({ok:false,error:'Unknown period'},400)
    if(!env.ANALYTICS_TOKEN)return json({ok:false,error:'ANALYTICS_TOKEN is not set'},503)
    // Several admins, or one with an open tab, share the same answer for a minute.
    const now=Date.now(),held=ready.get(hours)
    const answer=held&&now-held.at<keep?held:{at:now,data:load(env,hours,now)}
    ready.set(hours,answer)
    try{return json({ok:true,...await answer.data})}
    catch(error){
      if(ready.get(hours)===answer)ready.delete(hours)
      console.error('KPI:',error?.message)
      return json({ok:false,error:'Statistics are unavailable'},502)
    }
  }
}
