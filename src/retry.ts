// The site's host answers "too many requests" for some files, mostly in the
// first minutes after a release. Without one of them the city cannot open.
const pauses=[600,1800,4500]
const longest=10000
type Wait=(ms:number)=>Promise<void>
const sleep:Wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))

export async function again<T>(task:()=>Promise<T>,wait=sleep):Promise<T>{
  for(const ms of pauses){
    try{return await task()}catch{await wait(ms)}
  }
  return task()
}

// Repeats a lost connection, 429 and server errors. A missing file and a
// timeout are final: asking again would not help or would double the wait.
export function patientFetch(request:()=>Promise<Response>,wait=sleep){
  return patientRead(request,response=>response,wait)
}

// Fetch resolves at the headers. Read streamed maps inside the same retry
// budget so a mid-body disconnect cannot discard the whole startup.
export async function patientRead<T>(request:()=>Promise<Response>,read:(response:Response)=>T|Promise<T>,wait=sleep):Promise<T>{
  for(const ms of pauses){
    let pause=ms
    try{
      const response=await request()
      if(response.status!==429&&response.status<500)return await read(response)
      pause=Math.max(ms,Math.min(longest,1000*Number(response.headers.get('retry-after'))||0))
      void response.body?.cancel().catch(()=>{})
    }catch(error){
      if(!(error instanceof TypeError))throw error
    }
    await wait(pause)
  }
  return read(await request())
}

export function patientImage(url:string){
  return again(async()=>{
    const image=new Image()
    image.src=url
    await image.decode()
    return image
  })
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
