// Play statistics: the page posts small batches, each event becomes one Analytics
// Engine point. Nothing here is readable from outside; queries need the owner's token.
import {decode} from '../src/telemetryWire.ts'
import {sourceOf} from './rules.js'

const maxBody=32768

export async function telemetry(request,env){
  const origin=request.headers.get('Origin')
  if(!origin||!(env.ORIGINS??'').split(',').includes(origin))return new Response(null,{status:403})
  const headers={'access-control-allow-origin':origin,'access-control-allow-methods':'POST','access-control-allow-headers':'content-type',
    'access-control-max-age':'86400',vary:'Origin'}
  const answer=status=>new Response(null,{status,headers})
  if(request.method==='OPTIONS')return answer(204)
  if(request.method!=='POST')return answer(405)
  // Without the dataset events would vanish behind a polite 204.
  if(!env.ZP_EVENTS)return answer(503)
  // Mobile operators put many players behind one address, so the limit is generous.
  // The address is only a counter key: it is never written to the dataset.
  if(env.ZP_EVENTS_RATE&&!(await env.ZP_EVENTS_RATE.limit({key:sourceOf(request.headers.get('CF-Connecting-IP'))})).success)return answer(429)
  if(Number(request.headers.get('content-length'))>maxBody)return answer(413)
  const raw=await request.text()
  if(new TextEncoder().encode(raw).length>maxBody)return answer(413)
  let body
  try{body=JSON.parse(raw)}catch{return answer(400)}
  const points=decode(body)
  if(!points)return answer(400)
  for(const point of points)env.ZP_EVENTS.writeDataPoint(point)
  return answer(204)
}
