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
