import {createServer} from 'node:http'

// Google refuses to sign people in inside an app window, so the player signs in with the usual
// browser. The page at /zp/app-login/ (appLoginPage.mjs in the repository root) then opens an
// address on this computer with the session, sealed with a key that exists only for this attempt.
const {subtle}=globalThis.crypto
const curve={name:'ECDH',namedCurve:'P-256'}
const minutes=10

/** The session from the browser, as the value of the site's cookie. Throws for anything else. */
export async function unseal(sealed,pair,key){
  const bytes=Buffer.from(sealed,'base64url')
  const theirs=await subtle.importKey('raw',bytes.subarray(0,65),curve,false,[])
  const secret=await subtle.importKey('raw',await subtle.deriveBits({name:'ECDH',public:theirs},pair.privateKey,256),'HKDF',false,['deriveKey'])
  const lock=await subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:key,info:new TextEncoder().encode('zp-app-login')},secret,{name:'AES-GCM',length:256},false,['decrypt'])
  const value=new TextDecoder().decode(await subtle.decrypt({name:'AES-GCM',iv:bytes.subarray(65,77)},lock,bytes.subarray(77)))
  // A guest has a session too. Only a player's own one is worth taking.
  if(!/^[\w%.~!*'()+-]+$/.test(value)||JSON.parse(decodeURIComponent(value)).tokens?.refreshToken?.role!=='member')throw new Error('Not a member session')
  return value
}

/** Opens the browser and waits. A second call ends the first wait. */
export function browserLogin({page,open,take}){
  let waiting
  const stop=()=>{
    if(!waiting)return
    clearTimeout(waiting.timer)
    waiting.server.close()
    waiting=undefined
  }
  async function start(provider){
    stop()
    const pair=await subtle.generateKey(curve,false,['deriveBits'])
    const key=new Uint8Array(await subtle.exportKey('raw',pair.publicKey))
    const server=createServer((request,answer)=>void reply(request,answer).catch(()=>{
      if(!answer.headersSent)answer.writeHead(400).end()
    }))
    const mine={server,timer:setTimeout(()=>{if(waiting===mine)stop()},minutes*60_000)}
    waiting=mine
    async function reply(request,answer){
      const {port}=server.address()
      const url=new URL(request.url,'http://127.0.0.1:'+port)
      // The address is checked, so no other site can reach this under a name of its own.
      if(request.method!=='GET'||request.headers.host!=='127.0.0.1:'+port||url.pathname!=='/'||waiting!==mine)return void answer.writeHead(404).end()
      const session=await unseal(url.searchParams.get('session')??'',pair,key)
      if(waiting!==mine)return void answer.writeHead(404).end()
      stop()
      await take(session)
      answer.writeHead(302,{Location:page+'#done','Cache-Control':'no-store','Referrer-Policy':'no-referrer',Connection:'close'}).end()
    }
    // Only this computer can connect.
    await new Promise((ready,failed)=>server.once('error',failed).listen(0,'127.0.0.1',ready))
    if(waiting!==mine)return void server.close()
    open(page+'#'+new URLSearchParams({port:String(server.address().port),key:Buffer.from(key).toString('base64url'),...(provider&&{provider})}))
  }
  return {start,stop}
}
