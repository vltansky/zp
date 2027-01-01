import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {runInNewContext} from 'node:vm'
import {cleanAddress,render} from '../changelog.mjs'

const source=cleanAddress.replace(/<\/?script>/g,'')
function shown(address:string){
  const url=new URL(address)
  let result=address
  runInNewContext(source,{location:url,history:{state:null,replaceState:(_:unknown,__:string,to:string)=>{result=new URL(to,url).href}}})
  return result
}

test('pages show their folder address and keep the query and the view',()=>{
  const site='https://example.org/zp/'
  for(const [from,to] of [['index.html',''],['index.html?en#april','?en#april'],['?en#april','?en#april'],
    ['security/index.html','security/'],['security','security/']])assert.equal(shown(site+from),site+to)
  assert.equal(shown('https://example.org/zp?en'),site+'?en')
  assert.equal(shown('file:///tmp/dist/index.html'),'file:///tmp/dist/index.html')
})

test('every public page carries the same line',()=>{
  for(const file of ['index.html','public/security/index.html'])assert.ok(readFileSync(file,'utf8').includes(cleanAddress),file)
  assert.ok(render([]).includes(cleanAddress))
})
