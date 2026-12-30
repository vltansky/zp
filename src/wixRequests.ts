import {tr} from './i18n.ts'
// Change requests in the Wix CMS of vltansky.com: collection ZpChangeRequests.
// The site's public app id grants an anonymous visitor token. Visitors may only insert; reading needs the dashboard.
import type {Payload} from './changeRequests.ts'

export const wix={clientId:'131e64f6-3afe-4ed4-b71c-9f7da0d3e097',collection:'ZpChangeRequests',
  token:'https://www.wixapis.com/oauth2/token',items:'https://www.wixapis.com/wix-data/v2/items'}
export type Reply={status:number,id?:string|number,error?:string}
type Send=typeof fetch

const line=(value:string|undefined,max:number)=>value?.trim().slice(0,max)||undefined

// Same columns as the relay's SQLite table, in the collection's camelCase field keys. Audio and screenshot fields only when attached.
export function wixItem(body:Payload){
  const data={text:body.text,inputMethod:body.inputMethod,lang:body.lang,x:body.pos.x,z:body.pos.z,lat:body.pos.lat,lng:body.pos.lng,
    heading:body.heading,mode:body.mode,vehicleModel:line(body.vehicleModel,60),
    placeLabel:[line(body.street,120),line(body.district,120)].filter(Boolean).join(' · ')||undefined,
    playerName:line(body.playerName,60),status:'new',userAgent:line(body.userAgent,300),clientVersion:line(body.clientVersion,60),
    audioDataUrl:body.audio?.dataUrl,audioMime:body.audio?.mime,audioDurationSec:body.audio?.durationSec,audioSizeBytes:body.audio?.sizeBytes,
    screenshotDataUrl:body.screenshot?.dataUrl,screenshotMime:body.screenshot?.mime,screenshotSizeBytes:body.screenshot?.sizeBytes}
  return Object.fromEntries(Object.entries(data).filter(([,v])=>v!==undefined))
}

// Keeps one visitor token in memory, renews it a minute before expiry and once after a 401.
export function wixClient(now=()=>Date.now()){
  let token:{value:string,until:number}|undefined,pending:Promise<Reply&{token?:string}>|undefined
  async function fetchToken(send:Send):Promise<Reply&{token?:string}>{
    try{
      const response=await send(wix.token,{method:'POST',headers:{'content-type':'application/json'},credentials:'omit',
        body:JSON.stringify({clientId:wix.clientId,grantType:'anonymous'})})
      const data=await response.json().catch(()=>({})) as {access_token?:string,expires_in?:number}
      if(!response.ok||!data.access_token)return {status:response.ok?502:response.status}
      token={value:data.access_token,until:now()+Math.max(0,(data.expires_in??0)-60)*1000}
      return {status:200,token:data.access_token}
    }catch{return {status:0}}
  }
  function visitor(send:Send){
    if(token&&now()<token.until)return Promise.resolve({status:200,token:token.value})
    return pending??=fetchToken(send).finally(()=>{pending=undefined})
  }
  async function insert(item:Record<string,unknown>,access:string,send:Send):Promise<Reply>{
    try{
      const response=await send(wix.items,{method:'POST',headers:{authorization:access,'content-type':'application/json'},credentials:'omit',
        body:JSON.stringify({dataCollectionId:wix.collection,dataItem:{data:item}})})
      const data=await response.json().catch(()=>({})) as {dataItem?:{id?:string,_id?:string},message?:string}
      const id=data.dataItem?.id??data.dataItem?._id
      // A 200 without an id is not a stored item.
      if(response.status===200&&id)return {status:200,id}
      // WDE0009: the item crosses the 500 KB document limit.
      return {status:response.status===200?502:response.status,...(/WDE0009|too large/i.test(data.message??'')?{error:tr('Запит завеликий. Скоротіть голосове повідомлення')}:{})}
    }catch{return {status:0}}
  }
  return {
    async post(body:Payload,send:Send):Promise<Reply>{
      const item=wixItem(body)
      for(let attempt=0;attempt<2;attempt++){
        const access=await visitor(send)
        if(!access.token)return access
        const reply=await insert(item,access.token,send)
        if(reply.status!==401)return reply
        token=undefined
      }
      return {status:401}
    }
  }
}
