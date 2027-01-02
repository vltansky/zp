// This worker has no game, chat, analytics or GitHub bindings.
const categories=new Set(['geo','cyber','privacy','cooperation','other'])
const maxBytes=32768

async function readReport(request){
  const reader=request.body?.getReader()
  if(!reader)return
  const decoder=new TextDecoder('utf-8',{fatal:true})
  let size=0,text=''
  while(true){
    const {done,value}=await reader.read()
    if(done)break
    size+=value.length
    if(size>maxBytes){
      await reader.cancel()
      return
    }
    text+=decoder.decode(value,{stream:true})
  }
  const {category,description,contact='',website}=JSON.parse(text+decoder.decode())
  if(website!==''||!categories.has(category)||typeof description!=='string'||typeof contact!=='string'
    ||description.trim().length<10||description.length>5000||contact.length>250||/[\r\n]/.test(contact))return
  return [category,description.trim(),contact.trim()||'—'].join('\n\n')
}

export async function report(request,env,send){
  const origin=request.headers.get('Origin')
  if(!origin||!env.ORIGINS?.split(',').includes(origin)||new URL(request.url).pathname!=='/report')
    return new Response(null,{status:403})
  const headers={
    'Access-Control-Allow-Origin':origin,'Vary':'Origin','Cache-Control':'no-store',
    'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'Content-Type'
  }
  const reply=status=>new Response(null,{status,headers})
  if(request.method==='OPTIONS')return reply(204)
  if(request.method!=='POST')return reply(405)
  if(request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return reply(415)
  const key=request.headers.get('CF-Connecting-IP')
  if(!key||!env.REPORT_TO||!env.REPORT_FROM||!env.MAIL||!env.REPORT_RATE)return reply(503)
  try{
    if(!(await env.REPORT_RATE.limit({key})).success)return reply(429)
    const text=await readReport(request).catch(()=>null)
    if(!text)return reply(400)
    await send(env,text)
    return reply(204)
  }catch{
    // Never return or log provider errors, addresses or report bodies.
    return reply(503)
  }
}
