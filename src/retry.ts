// The site's host answers "too many requests" for some files. Without one of
// them the city cannot open.
const pauses=[600,1800,4500]
// Cloudflare in front of the host can take one address for a robot and refuse part of
// its files with 429 and `cf-mitigated: challenge`. Traces of 1 and 2 January 2027 show
// the same files accepted again 1 to 24 seconds later, so 7 seconds ended starts that
// only had to wait. Every pause stays under the 15 second limit of a district pack.
const patience=[...pauses,8000,8000,8000,8000,8000,8000]
const longest=10000
type Wait=(ms:number)=>Promise<void>
// About 200 files start together. Spread their next tries, so they do not return as one burst.
const sleep:Wait=ms=>new Promise(resolve=>setTimeout(resolve,ms*(1+Math.random()/4)))

export type Refusal={asset:'map'|'model'|'image'|'script'|'other';reason:'challenge'|'busy';status:number;ok:boolean;ms:number}
// launch.ts connects this to the statistics. Workers use the retries without it.
export const refusals:{report?:(refusal:Refusal)=>void}={}

const turnedAway=(response?:Response)=>!!response&&(response.status===429||response.headers?.has('cf-mitigated'))

function assetOf(url:string):Refusal['asset']{
  const name=url.split(/[?#]/)[0]
  return /\.glb-[\w-]+\.bin$/.test(name)?'model':/\.bin$/.test(name)?'map':/\.(webp|png|jpe?g|hdr|svg)$/.test(name)?'image':/\.(js|css)$/.test(name)?'script':'other'
}

// One file's refusals, from the first to the answer that settled it.
function refusalWatch(){
  let first:{response:Response;at:number}|undefined
  return {
    add(response:Response){first??={response,at:performance.now()}},
    end(ok:boolean){
      if(!first)return
      const {response,at}=first
      refusals.report?.({asset:assetOf(response.url),reason:response.headers.has('cf-mitigated')?'challenge':'busy',
        status:response.status,ok,ms:performance.now()-at})
    }
  }
}

export async function again<T>(task:()=>Promise<T>,wait=sleep):Promise<T>{
  const watch=refusalWatch()
  let steps=pauses
  for(let n=0;;n++){
    try{
      const value=await task()
      watch.end(true)
      return value
    }catch(error){
      // Three's loaders put the refused answer into their error.
      const response=(error as {response?:Response}|undefined)?.response
      if(response&&turnedAway(response)){steps=patience;watch.add(response)}
      if(n>=steps.length){watch.end(false);throw error}
    }
    await wait(steps[n])
  }
}

// Repeats a lost connection, 429 and server errors. A missing file and a
// timeout are final: asking again would not help or would double the wait.
export function patientFetch(request:()=>Promise<Response>,wait=sleep){
  return patientRead(request,response=>response,wait)
}

// Fetch resolves at the headers. Read streamed maps inside the same retry
// budget so a mid-body disconnect cannot discard the whole startup.
export async function patientRead<T>(request:()=>Promise<Response>,read:(response:Response)=>T|Promise<T>,wait=sleep):Promise<T>{
  const watch=refusalWatch()
  let steps=pauses
  for(let n=0;;n++){
    let pause=steps[n]
    try{
      const response=await request(),away=turnedAway(response)
      if(away){steps=patience;watch.add(response)}
      if(n>=steps.length||!away&&response.status<500){
        const value=await read(response)
        watch.end(response.ok)
        return value
      }
      pause=Math.max(steps[n],Math.min(longest,1000*Number(response.headers.get('retry-after'))||0))
      void response.body?.cancel().catch(()=>{})
    }catch(error){
      if(!(error instanceof TypeError)||n>=steps.length){watch.end(false);throw error}
      pause=steps[n]
    }
    await wait(pause)
  }
}

async function decoded(url:string){
  const image=new Image()
  image.src=url
  await image.decode()
  return image
}

// A failed picture does not say why. Ask for the same file with fetch, which does,
// and draw the bytes it brought, without one more request.
export async function patientImage(url:string,wait=sleep,load:(url:string)=>Promise<HTMLImageElement>=decoded){
  try{return await load(url)}catch{/* The reason comes with the next answer. */}
  await wait(pauses[0])
  const blob=await patientRead(()=>fetch(url),response=>{
    if(!response.ok)throw Error('Image HTTP '+response.status)
    return response.blob()
  },wait)
  const local=URL.createObjectURL(blob)
  try{return await again(()=>load(local),wait)}finally{URL.revokeObjectURL(local)}
}

// A cached CDN miss or a stalled transfer gets one fresh attempt. Keep this
// outside the normal network backoff so it cannot restart the retry budget.
export async function readPack<T>(
  request:(options:{signal:AbortSignal;cache:RequestCache})=>Promise<Response>,
  read:(response:Response,bump:()=>void)=>Promise<T>,timeout:number
){
  const stale=Error('Stale pack'),idle=Error('Map timeout')
  let cache:RequestCache='default'
  for(;;){
    const controller=new AbortController()
    let timer:ReturnType<typeof setTimeout>|undefined
    const bump=()=>{
      clearTimeout(timer)
      timer=setTimeout(()=>controller.abort(idle),timeout)
    }
    const fetchPack=()=>{
      bump()
      return request({signal:controller.signal,cache})
    }
    try{
      if(cache==='reload')return await read(await fetchPack(),bump)
      return await patientRead(fetchPack,response=>{
        if(response.status!==404)return read(response,bump)
        void response.body?.cancel().catch(()=>{})
        throw stale
      })
    }catch(error){
      if(cache==='reload'||error!==stale&&!controller.signal.aborted)
        throw controller.signal.aborted?idle:error
      cache='reload'
    }finally{clearTimeout(timer)}
  }
}
