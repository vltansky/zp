import {test} from 'node:test'
import assert from 'node:assert/strict'
import {decode,endpoint} from '../src/cityWire.ts'
import city from '../data/city.json' with {type:'json'}

test('every destination and driving mode can be relayed without copying client identity',()=>{
  for(const {p:[x,z]} of city.places)for(const model of [-1,0,1,2,3,4]){
    const pose={type:'pose',x,z,y:80,yaw:0,model,seq:1,jump:false}
    assert.deepEqual(decode(JSON.stringify({...pose,name:'spoof'})),pose)
  }
})
test('reject malformed movement and control characters, preserve Ukrainian and plain markup',()=>{
  const message=(text:string)=>JSON.stringify({type:'chat',id:1,text})
  for(const bad of ['{','null','{}',message(' '),message('x'.repeat(141)),message('a\nb'),message('\u202e'),JSON.stringify({type:'pose',model:55})])assert.equal(decode(bad),null)
  assert.deepEqual(decode(message(' Привіт <b> ')),{type:'chat',id:1,text:'Привіт <b>'})
})
test('isolated routes never dial the public relay',()=>{
  for(const url of ['file:///game.html','https://site/zp/?qa','https://site/zp/?reference','https://site/zp/?qa&multiplayer=local'])
    assert.equal(endpoint(new URL(url),'wss://relay.test/'),undefined)
  assert.equal(endpoint(new URL('http://localhost:5193/zp/?qa&multiplayer=local'),''),'ws://127.0.0.1:8787/')
})

test('a configured city connects from Play without a room and ignores benchmark and viewpoint links',()=>{
  const host='wss://relay.test/'
  for(const path of ['/zp','/zp/','/zp/index.html']){
    const game=new URL(path,'https://site.test')
    assert.equal(endpoint(game,host),host)
    for(const suffix of ['?benchmark=qa','?benchmark=qa&mobile=1','#arch-afina']){
      assert.equal(endpoint(new URL(path+suffix,game),host),undefined,suffix)
    }
  }
})

test('the automatic city preview permits plain sockets only on loopback',()=>{
  const local='ws://127.0.0.1:8787/'
  assert.equal(endpoint(new URL('http://127.0.0.1:5193/zp/'),local),local)
  assert.equal(endpoint(new URL('https://site.test/zp/'),local),undefined)
  assert.equal(endpoint(new URL('http://localhost:5193/zp/?qa'),local),undefined)
})

test('the shipped game joins one relay only from its two production origins',async()=>{
  const {readFile}=await import('node:fs/promises')
  const html=await readFile(new URL('../index.html',import.meta.url),'utf8')
  const host=html.match(/<meta name="zp-relay" content="([^"]+)"/)?.[1]
  assert.equal(host,'wss://zp-multiplayer.vl-tansky.workers.dev/')
  const {configuredCity}=await import('../src/cityWire.ts')
  for(const path of ['/zp','/zp/','/zp/index.html']){
    for(const origin of ['https://vltansky.com','https://www.vltansky.com']){
      const url=new URL(path,origin)
      assert.equal(endpoint(url,configuredCity(url,host)),host)
    }
    for(const origin of ['http://localhost:5193','https://elsewhere.test','https://vltansky.com:4000']){
      assert.equal(configuredCity(new URL(path,origin),host),'')
    }
  }
})
