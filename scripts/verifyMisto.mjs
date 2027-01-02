import {readFileSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'

const home='https://mistoua.com', wix='https://www.vltansky.com'
const bundle=process.argv[2]
function check(ok,label){if(!ok)throw Error(label)}

async function read(url,status=200){
  const r=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(20000)})
  check(r.status===status,'Unexpected route status')
  return r
}

async function verify(){
  // Never follow OAuth or print the state or cookies on a public runner.
  const login=await read(home+'/api/auth/login',302)
  const target=new URL(login.headers.get('location'))
  check(target.origin===wix&&target.pathname==='/_api/oauth2/authorize'&&
    target.searchParams.get('redirectUri')===wix+'/api/auth/callback'&&
    /^mistoua\.[\w-]{43}$/.test(target.searchParams.get('state'))&&
    login.headers.get('cache-control')?.includes('no-store'),'Login routing')
  for(const host of [home,wix]){
    const session=await read(host+'/api/zp/account/session')
    check((await session.json()).member===null&&session.headers.get('cache-control')?.includes('no-store'),'Anonymous session')
  }
  const root=await read(home+'/')
  check(/must-revalidate|no-cache|no-store/.test(root.headers.get('cache-control')),'HTML caching')
  const path=(await root.text()).match(/\/zp\/assets\/index-[\w-]+\.js/)?.[0]
  check(path&&(await (await read(wix+'/zp/index.html')).text()).includes(path),'Game entry')
  const asset=await read(home+path)
  check(asset.headers.get('cache-control')?.includes('immutable')&&asset.headers.get('content-type')?.includes('javascript'),'Asset caching')
  await asset.body.cancel()
  for(const name of ['release-assets.json','changelog.json']){
    const suffix='/zp/'+name+'?verify='+Date.now()
    const bytes=Buffer.from(await (await read(home+suffix)).arrayBuffer())
    const data=JSON.parse(bytes.toString())
    if(name==='release-assets.json')check(data.files?.[path.slice(11)]?.bytes>0,'Entry missing from manifest')
    check(bytes.equals(Buffer.from(await (await read(wix+suffix)).arrayBuffer())),name)
    if(bundle)check(bytes.equals(readFileSync(bundle+'/'+name)),name)
  }
}

// During rollout the two routes can briefly serve different releases.
for(let i=0;;i++){
  try{await verify();break}catch(error){
    if(i>=(bundle?11:2))throw error
    await wait(5000)
  }
}
console.log('Verified MistoUA OAuth start, guest sessions, cache policy and both live feeds')
