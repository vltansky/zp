import {closeAtEdge,crawling,joinGate,limited,verify} from './ingress.js'
import {metric} from './shield.js'
import city from './city.js'
import {citiesPath} from '../src/cityWire.ts'
import {spawnPath} from '../src/spawnStreets.ts'
import {historyPath} from './history.js'
import {path as telemetryPath} from '../src/telemetryWire.ts'
import {telemetry} from './telemetry.js'
export {City,ChatHistory,CityMemory} from './city.js'
function countAccess(env,kind,result){
  // No address, country history, URL or resume key. Counters must never gate entry.
  try{env.ZP_EVENTS?.writeDataPoint({indexes:['zp_relay_access'],blobs:[kind,result]})}
  catch{console.warn('Relay access telemetry unavailable')}
}

export default {
  async fetch(request,env){
    const {pathname}=new URL(request.url)
    const socket=pathname==='/'&&request.method==='GET'&&request.headers.get('Upgrade')?.toLowerCase()==='websocket'
      &&(env.ORIGINS??'').split(',').includes(request.headers.get('Origin'))
    // Only the ingress Worker's Cloudflare metadata is authoritative. A missing
    // classification is not evidence of a blocked IP, and headers are untrusted.
    const country=request.cf?.country
    if(country==='RU'){
      countAccess(env,socket?'socket':'http','denied_ru')
      if(!socket)return new Response(null,{status:403,headers:{'cache-control':'no-store'}})
      // Browsers hide handshake errors and would reconnect forever on 403.
      // Close at the edge using the existing terminal code, before touching City.
      return closeAtEdge(4005,'region')
    }
    if(pathname==='/robots.txt')return new Response('User-agent: *\nDisallow: /\n')
    if(crawling(request)){
      metric(env,'crawler',socket?'socket':'http')
      return new Response(null,{status:403,headers:{'cache-control':'no-store'}})
    }
    if(pathname==='/verify')return verify(request,env)
    if(socket){
      countAccess(env,'socket',!country||country==='XX'?'unknown':'passed')
      const denied=await joinGate(request,env)
      if(denied)return denied
    }
    if((pathname==='/'+citiesPath||pathname==='/'+spawnPath)&&await limited(env,'ZP_READ_RATE',request)){
      return new Response(null,{status:429,headers:{'retry-after':'60','cache-control':'no-store'}})
    }
    if(pathname===telemetryPath)return telemetry(request,env)
    // Besides statistics, only game sockets, the choice of a spawn and the player
    // counts are public here. Chat history needs the owner's token. Feedback remains on the site.
    // Moderation by the owner uses POST /mod and GET /mod/online, both with the owner's token.
    if(pathname==='/mod'||pathname==='/mod/online'||pathname==='/mod/meetups')return city.fetch(request,env)
    if(!['/','/'+spawnPath,'/'+citiesPath,historyPath].includes(pathname)||request.method!=='GET')return new Response(null,{status:404})
    return city.fetch(request,env)
  }
}
