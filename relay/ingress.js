import {sourceOf} from './rules.js'
import {consult,metric,siteverify} from './shield.js'

// User agents are hints, never credentials. A crawler cannot claim an
// exemption from origin checks, rate limits or moderation by changing its name.
const crawler=/\b(?:GPTBot|ClaudeBot|CCBot|Bytespider|Amazonbot|PetalBot|AhrefsBot|SemrushBot|MJ12bot|DotBot|DataForSeoBot|Googlebot|bingbot|YandexBot|Baiduspider|facebookexternalhit|Twitterbot|Discordbot|Applebot|Scrapy|crawler|spider)\b/i
export const crawling=request=>request.cf?.botManagement?.verifiedBot===true||crawler.test(request.headers.get('user-agent')??'')

export function closeAtEdge(code,reason){
  const [client,server]=Object.values(new WebSocketPair())
  server.accept()
  server.close(code,reason)
  return new Response(null,{status:101,webSocket:client})
}

export async function limited(env,binding,request){
  if(!env[binding])return false
  try{
    const key=sourceOf(request.headers.get('CF-Connecting-IP'))
    const {success}=await env[binding].limit({key})
    if(!success)metric(env,'rate',binding)
    return !success
  }catch{
    metric(env,'rate','unavailable')
    return false
  }
}

export async function verify(request,env){
  const origin=request.headers.get('Origin')
  if(!origin||!env.ORIGINS.split(',').includes(origin))return new Response(null,{status:403})
  const headers={'access-control-allow-origin':origin,'cache-control':'no-store',vary:'Origin'}
  const deny=status=>new Response(null,{headers,status})
  if(request.method!=='POST'||!env.ZP_TURNSTILE_SECRET)return deny(403)
  if(await limited(env,'ZP_VERIFY_RATE',request))return deny(429)
  // Only accept fixed-size browser POSTs. Don't buffer an unbounded chunked body.
  const size=Number(request.headers.get('content-length'))
  if(!size||size>2048)return deny(400)
  const token=await request.text()
  if(!token||token.length>2048)return deny(400)
  try{
    if(!await siteverify(env.ZP_TURNSTILE_SECRET,token,new URL(origin).hostname)){
      metric(env,'verify','invalid')
      return deny(403)
    }
    const ip=request.headers.get('CF-Connecting-IP')
    const {ticket}=await consult(env,{op:'ticket',ip})
    metric(env,'verify','success')
    return new Response(ticket,{headers})
  }catch{
    metric(env,'verify','unavailable')
    return deny(503)
  }
}

export async function joinGate(request,env){
  if(await limited(env,'ZP_JOIN_RATE',request))return closeAtEdge(4003,'busy')
  if(!env.ZP_SHIELD)return
  const ip=request.headers.get('CF-Connecting-IP')
  const risk=request.cf?.botManagement?.score===1
  const ticket=new URL(request.url).searchParams.get('ticket')?.slice(0,36)
  try{
    const verdict=await consult(env,{op:'join',ip,risk,ticket})
    const network=verdict.vpn===null?'unknown':verdict.vpn?'vpn':'other'
    metric(env,'join',verdict.verified?'verified':verdict.reason,network)
    if(verdict.challenge)return closeAtEdge(env.ZP_TURNSTILE_SECRET?4006:4003,'verify')
  }catch{
    // During a restart keep the edge and room caps. Don't wave known bots through.
    metric(env,'join','unavailable')
    if(risk)return closeAtEdge(4003,'busy')
  }
}
