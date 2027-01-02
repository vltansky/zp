import {deepEqual,equal,match,notEqual,ok} from 'node:assert/strict'
import {get} from 'node:http'
import {test} from 'node:test'
import {runInNewContext} from 'node:vm'
import {page as html} from '../appLoginPage.mjs'
import {browserLogin} from '../desktop/login.mjs'

const cookie=(role:string)=>encodeURIComponent(JSON.stringify({clientId:'x',tokens:{accessToken:{value:'a.b',expiresAt:1},refreshToken:{role,value:'secret-'+'r'.repeat(900)}}}))
// The very function that runs in the player's browser.
const code=html.slice(html.indexOf('const bytes='),html.indexOf('async function check'))
const browser=runInNewContext(code+'\n;({seal,bytes})',{crypto,atob,btoa,TextEncoder,Uint8Array}) as {seal:(value:string,key:Uint8Array)=>Promise<string>;bytes:(text:string)=>Uint8Array}

const visit=(port:string,path:string,headers={})=>new Promise<{status:number;location?:string}>((done,failed)=>
  get({host:'127.0.0.1',port,path,headers},reply=>{reply.resume();done({status:reply.statusCode!,location:reply.headers.location})}).on('error',failed))

async function app(provider?:string){
  const taken:string[]=[],opened:string[]=[]
  const login=browserLogin({page:'https://game.example/app-login/',open:(url:string)=>void opened.push(url),take:async(value:string)=>void taken.push(value)})
  await login.start(provider)
  const sent=new URLSearchParams(new URL(opened[0]).hash.slice(1))
  return {login,taken,opened,port:sent.get('port')!,key:sent.get('key')!,provider:sent.get('provider')}
}

test('the browser hands the session to the app once, and nothing readable passes between them',async()=>{
  const {taken,port,key,provider}=await app('google')
  equal(provider,'google')
  match(port,/^\d{4,5}$/);match(key,/^[\w-]{87}$/)
  const sealed=await browser.seal(cookie('member'),browser.bytes(key))
  equal(Buffer.from(sealed,'base64url').includes('secret-'),false)
  notEqual(sealed,await browser.seal(cookie('member'),browser.bytes(key)))
  deepEqual(await visit(port,'/?session='+sealed),{status:302,location:'https://game.example/app-login/#done'})
  deepEqual(taken,[cookie('member')])
  const again=await visit(port,'/?session='+sealed).catch(()=>({status:0}))
  ok([0,404].includes(again.status))
  equal(taken.length,1)
})

test('only a member session for this very attempt is taken, and a wrong one does not end the wait',async()=>{
  const {login,taken,port,key}=await app(),other=await app()
  const good=await browser.seal(cookie('member'),browser.bytes(key))
  const wrong=[await browser.seal(cookie('member'),browser.bytes(other.key)),await browser.seal(cookie('visitor'),browser.bytes(key)),
    await browser.seal('a; Domain=example.com',browser.bytes(key)),'','x'.repeat(200),good.slice(0,-4)]
  for(const sealed of wrong)equal((await visit(port,'/?session='+sealed)).status,400)
  equal((await visit(port,'/?session='+good,{host:'evil.example:'+port})).status,404)
  equal((await visit(port,'/other?session='+good)).status,404)
  deepEqual(taken,[])
  equal((await visit(port,'/?session='+good)).status,302)
  equal(taken.length,1)
  login.stop();other.login.stop()
})

test('a second click replaces the first attempt',async()=>{
  const {login,taken,opened,port,key}=await app()
  await login.start(null)
  const next=new URLSearchParams(new URL(opened[1]).hash.slice(1))
  notEqual(next.get('key'),key)
  equal(next.has('provider'),false)
  const old=await visit(port,'/?session='+await browser.seal(cookie('member'),browser.bytes(key))).catch(()=>({status:0}))
  ok([0,404].includes(old.status))
  equal((await visit(next.get('port')!,'/?session='+await browser.seal(cookie('member'),browser.bytes(next.get('key')!)))).status,302)
  equal(taken.length,1)
})
