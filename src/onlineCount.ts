import {configuredCity,endpoint} from './cityWire.ts'

export const onlinePath='online'

/** How many people are playing now. Undefined when the relay does not say, so nothing false is shown. */
export async function askOnline(url:URL,host:string,ask:typeof fetch=fetch):Promise<number|undefined>{
  const address=endpoint(url,configuredCity(url,host))
  if(!address)return
  try{
    const reply=await ask(new URL(onlinePath,address.replace(/^ws/,'http')),{signal:AbortSignal.timeout(4000)})
    if(!reply.ok)return
    const {online}:{online?:unknown}=await reply.json()
    return typeof online==='number'&&Number.isInteger(online)&&online>=0?online:undefined
  }catch{/* The lobby works without the number. */}
}
