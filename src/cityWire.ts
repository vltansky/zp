// Bump when coordinates or the garage ordering change between builds.
export const revision='zp-1-map1-garage5'
export type Pose={type:'pose',seq:number,x:number,y:number,z:number,yaw:number,model:number,jump:boolean}
type Chat={type:'chat',id:number,text:string}
export function decode(raw:string):Pose|Chat|null{
  if(typeof raw!=='string'||raw.length>2048||new TextEncoder().encode(raw).length>2048)return null
  let data
  try{data=JSON.parse(raw)}catch{return null}
  if(!data)return null
  const {type,id,seq,x,y,z,yaw,model,jump}=data
  if(type==='chat'&&Number.isSafeInteger(id)&&id>0&&typeof data.text==='string'){
    const text=data.text.trim()
    if(text&&[...text].length<=140&&!/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\u202a-\u202e\u2066-\u2069]/u.test(data.text))
      return {type,id,text}
  }
  if(type==='pose'&&Number.isSafeInteger(seq)&&seq>0&&typeof jump==='boolean'&&
    Number.isInteger(model)&&model>=-1&&model<=4&&[x,y,z,yaw].every(Number.isFinite)&&
    Math.abs(x)<50000&&Math.abs(z)<50000&&Math.abs(y)<2000&&Math.abs(yaw)<=Math.PI)
    return {type,seq,x,y,z,yaw,model,jump}
  return null
}

// The same HTML is used for local previews and the offline build. Only the
// two deployed origins may send their players into the public city.
export function configuredCity(url:URL,host:string){
  if(url.origin==='https://vltansky.com'||url.origin==='https://www.vltansky.com')return host
  return ['localhost','127.0.0.1'].includes(url.hostname)&&host==='ws://127.0.0.1:8787/'?host:''
}

export function endpoint(url:URL,host:string){
  const q=url.searchParams
  // Fixed views and performance replays must not exchange poses with real players.
  if(url.protocol==='file:'||url.hash||q.has('reference')||q.has('benchmark'))return
  if(['localhost','127.0.0.1'].includes(url.hostname)&&(q.get('multiplayer')==='local'||!q.has('qa')&&host==='ws://127.0.0.1:8787/'))return 'ws://127.0.0.1:8787/'
  if(!q.has('qa')&&host.startsWith('wss://'))return host
}
