import assert from 'node:assert/strict'
import test from 'node:test'
import {report} from '../relay/security.js'

const origin='https://www.vltansky.com'
const valid={category:'privacy',description:'Перевірка форми',website:''}
function setup(){
  const sent=[]
  const env={ORIGINS:origin,MAIL:{},REPORT_FROM:'sender@example.org',REPORT_TO:'private@example.org',
    REPORT_RATE:{limit:async({key})=>({success:key==='192.0.2.1'})}}
  async function post(data,headers={},send=async(_,text)=>sent.push(text)){
    const request=new Request('https://example.org/report',{method:'POST',
      headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1',...headers},
      body:JSON.stringify(data)})
    const response=await report(request,env,send)
    assert.equal(await response.text(),'')
    return response.status
  }
  return {sent,env,post}
}

test('private report supports Ukrainian and optional contact',async()=>{
  const {sent,post}=setup()
  assert.equal(await post(valid),204)
  assert.equal(await post({...valid,contact:' a@example.org '}),204)
  assert.deepEqual(sent,['privacy\n\nПеревірка форми\n\n—','privacy\n\nПеревірка форми\n\na@example.org'])
})

test('invalid reports, spam and excessive requests do not reach mail',async()=>{
  const {sent,post}=setup()
  for(const patch of [{description:' '.repeat(11)},{description:'x'.repeat(5001)},{description:3},
    {contact:'x'.repeat(251)},{category:'other\nBCC: x'},{website:'spam'},{extra:'x'.repeat(33000)}])
    assert.equal(await post({...valid,...patch}),400)
  assert.equal(await post(valid,{Origin:'https://example.org'}),403)
  assert.equal(await post(valid,{'Content-Type':'text/plain'}),415)
  assert.equal(await post(valid,{'CF-Connecting-IP':'192.0.2.2'}),429)
  assert.deepEqual(sent,[])
})

test('missing secrets and provider failures fail closed',async()=>{
  const {sent,post,env}=setup()
  assert.equal(await post(valid,{},async()=>{throw Error('provider error')}),503)
  delete env.REPORT_TO
  assert.equal(await post(valid),503)
  assert.deepEqual(sent,[])
})

test('mail adapter keeps the approved recipient fixed and user text out of headers',async()=>{
  const {registerHooks}=await import('node:module')
  const hooks=registerHooks({
    resolve(id,context,next){
      if(id!=='cloudflare:email')return next(id,context)
      const mock='export class EmailMessage { constructor(from,to,raw){Object.assign(this,{from,to,raw})} }'
      return {shortCircuit:true,url:'data:text/javascript,'+encodeURIComponent(mock)}
    }
  })
  const worker=await import('../relay/securityMail.js').finally(()=>hooks.deregister())
  const {env,sent}=setup()
  env.MAIL={send:async message=>sent.push(message)}
  const data={...valid,description:'Перевірка доставки\nSubject: test',contact:'other@example.org'}
  const url='https://example.org/report'
  const headers={Origin:origin,'CF-Connecting-IP':'192.0.2.1','Content-Type':'application/json'}
  const preflight=await worker.default.fetch(new Request(url,{headers,method:'OPTIONS'}),env)
  assert.equal(preflight.status,204)
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'),origin)
  const response=await worker.default.fetch(new Request(url,{headers,method:'POST',body:JSON.stringify(data)}),env)
  assert.equal(response.status,204)
  assert.equal(sent.length,1)
  assert.equal(sent[0].to,env.REPORT_TO)
  const [head,body]=sent[0].raw.split('\r\n\r\n')
  assert.equal(head.match(/Subject:/g).length,1)
  assert.equal(Buffer.from(body,'base64').toString(),[data.category,data.description,data.contact].join('\n\n'))
})
