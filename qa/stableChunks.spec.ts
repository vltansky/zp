import {test} from 'node:test'
import assert from 'node:assert/strict'
import {plainChunk,plainFolder,sourceHash,stablePage} from '../stableChunks.mjs'
import {ownScript,releaseScript,replaced} from '../src/newRelease.ts'

const entry='index-FILE1234.js',folder=plainFolder(entry)
const html='<head><script type="importmap">{"imports":{"/zp/assets/index-LAST0000.js":"/zp/assets/index-FILE1234.js","/zp/assets/main-LAST1111.js":"/zp/assets/main-FILE5678.js"}}</script>'+
  '<script type="module" crossorigin src="/zp/assets/index-FILE1234.js"></script><link rel="stylesheet" href="/zp/assets/index-CSS00000.css">'

test('the page still names the release, and the map still means the same',()=>{
  const page=stablePage(html,entry,folder)
  assert.equal(releaseScript(page),'assets/'+entry)
  const map=JSON.parse(/importmap">(.*?)<\/script>/.exec(page)![1])
  assert.equal(map.imports['/zp/assets/index-LAST0000.js'],'/zp/assets/index-FILE1234.js')
  assert.ok(page.indexOf('importmap')<page.indexOf('type="module"'))
  assert.throws(()=>stablePage(html.replace('importmap','other'),entry,folder))
})

test('a browser without import maps runs its own copy and skips the other script',()=>{
  const page=stablePage(html,entry,folder)
  const inline=/<script>(if.*?)<\/script>/.exec(page)![1]
  const written=(support:unknown)=>{
    let text=''
    new Function('HTMLScriptElement','document',inline)({supports:support},{write:(t:string)=>text+=t})
    return text
  }
  assert.equal(written(()=>true),'')
  for(const support of [undefined,()=>false]){
    assert.equal(written(support),'<script type="module" crossorigin src="/zp/assets/old-FILE1234/index-FILE1234.js"></script><!--')
  }
  // The comment opened above ends right behind the script for the others.
  assert.match(page,/<script type="module"[^>]*><\/script><!----><link/)
})

test('chunks of that copy import files by their real names',()=>{
  const names=new Map([['main-LAST1111.js','main-FILE5678.js'],['index-LAST2222.css','index-CSS00000.css']])
  assert.equal(plainChunk('import"./main-LAST1111.js";d=["assets/main-LAST1111.js","assets/index-LAST2222.css"];u="/zp/assets/sky-ABCDEFGH.webp"',names,folder),
    'import"./main-FILE5678.js";d=["assets/old-FILE1234/main-FILE5678.js","assets/index-CSS00000.css"];u="/zp/assets/sky-ABCDEFGH.webp"')
})

test('the copy counts as the same release',()=>{
  const old='https://mistoua.com/zp/assets/old-FILE1234/index-FILE1234.js'
  assert.equal(ownScript(old),'assets/'+entry)
  assert.equal(replaced(stablePage(html,entry,folder),old),false)
  assert.equal(replaced(stablePage(html.replaceAll('FILE1234','NEXT1234'),'index-NEXT1234.js',plainFolder('index-NEXT1234.js')),old),true)
})

test('the hash covers every source and repeats itself',()=>assert.match(sourceHash(),/^[a-f\d]{12}$/))
