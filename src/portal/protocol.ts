// Town Portals link format, version 1: https://github.com/wzs/town-portals
// Ported from src/protocol.js there, © 2026 Paweł Wrzosek, MIT (LICENSE.txt).

import {outbound} from '../gameUrl.ts'

export interface Town {name:string;url:string;image?:string}
interface Arrival {from:string}

/** A page a portal may open: https, or http on this machine for development. */
export function safeUrl(value:string|null|undefined){
  try{
    const url=new URL(value??'')
    const local=['localhost','127.0.0.1','[::1]'].includes(url.hostname)
    if(url.protocol!=='https:'&&!(local&&url.protocol==='http:')||url.username||url.password)return
    return url
  }catch{return}
}

/** The address to open when a player steps through. */
export function travelUrl(destination:string,self:Town){
  const url=safeUrl(destination)
  if(!url)return
  url.searchParams.set('portal','1')
  url.searchParams.set('from',self.url)
  url.searchParams.set('name',self.name)
  return outbound(url.href)
}

export const throughPortal=(search:string)=>new URLSearchParams(search).get('portal')==='1'

/** Where the visitor came from. Anyone can write such a link, so the name in it is not read. */
export function readArrival(search:string):Arrival|undefined{
  if(!throughPortal(search))return
  const from=safeUrl(new URLSearchParams(search).get('from'))
  return from&&{from:from.href}
}

const at=(url:URL)=>url.origin+url.pathname.replace(/\/?(index\.html)?$/,'/')

/** A town from our own list keeps its name and picture. Any other is shown by its host alone. */
export function wayBack(arrival:Arrival|undefined,towns:readonly Town[]){
  const from=safeUrl(arrival?.from)
  if(!from)return
  const listed=towns.findIndex(t=>at(from).startsWith(at(new URL(t.url))))
  return {listed,town:{...listed<0?{name:from.host}:towns[listed],url:from.href}}
}
