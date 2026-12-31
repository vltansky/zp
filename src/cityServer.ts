import {configuredCity,endpoint} from './cityWire.ts'

// The shared city runs in several copies. A full one sends its next player on:
// from the first to the second, from the second to the third.
export const cityServers=3,onlinePath='online'
export type CityServer={id:number;online:number;full:boolean}

/** Who is playing where. Undefined when the relay does not say, so nothing false is shown. */
export async function askOnline(url:URL,host:string,ask:typeof fetch=fetch):Promise<CityServer[]|undefined>{
  const address=endpoint(url,configuredCity(url,host))
  if(!address)return
  try{
    const reply=await ask(new URL(onlinePath,address.replace(/^ws/,'http')),{signal:AbortSignal.timeout(4000)})
    if(!reply.ok)return
    const {servers,seats}:{servers?:unknown,seats?:unknown}=await reply.json()
    if(!Array.isArray(servers)||typeof seats!=='number'||!servers.every(n=>Number.isInteger(n)&&n>=0))return
    return servers.map((online:number,i)=>({id:i+1,online,full:online>=seats}))
  }catch{/* The lobby works without the numbers. */}
}

/** Where a player goes who chooses nothing: the first server with people and a free seat. */
export const firstServer=(servers:readonly CityServer[])=>servers.find(s=>s.online&&!s.full)?.id

// Lasts for this tab's visit, reloads included, like the solo choice.
const slot='zp-server'
export function pickServer(id?:number){
  try{
    if(id)sessionStorage.setItem(slot,String(id))
    else sessionStorage.removeItem(slot)
  }catch{/* Storage may be blocked: the relay then chooses. */}
}
export function pickedServer(){
  try{
    const id=Number(sessionStorage.getItem(slot))
    if(Number.isInteger(id)&&id>0&&id<=cityServers)return id
  }catch{/* Same as above. */}
}

/** The server that gave out this seat key. Keys of the first one carry no number. */
export const seatServer=(key:string)=>Number(/^(\d)-/.exec(key)?.[1]??1)
