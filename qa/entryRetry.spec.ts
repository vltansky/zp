// The inline script in index.html is all that runs when the host refuses the
// game's own entry file, so it must bring the player back or say what happened.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {runInNewContext} from 'node:vm'
import {mayReload,reachedCity,reloadLoop} from '../src/autoReload.ts'

const source=/<script>(addEventListener\('error'[\s\S]*?)<\/script>/.exec(readFileSync('index.html','utf8'))![1]

function openPage(answers:(Response|Error)[],{tag='script',reloadedAt='',playing=false,storage=true,forgets=false,href='https://example.org/zp/#april'}={}){
  const waits:number[]=[],visits:string[]=[],shown:string[]=[],store=new Map<string,string>()
  if(reloadedAt)store.set('zp-reload',reloadedAt)
  let refuse!:(event:unknown)=>void,asked=0,button:{onclick?:()=>void}|undefined
  const meter={replaceChildren(text:string,retry:typeof button){shown.push(text);button=retry}}
  runInNewContext(source,{
    URL,Date,Number,Math,Promise,
    addEventListener:(_:string,handler:typeof refuse)=>{refuse=handler},
    setTimeout:(done:()=>void,ms:number)=>{waits.push(ms);queueMicrotask(done)},
    document:{readyState:'interactive',documentElement:{lang:'uk'},createElement:()=>({}),
      getElementById:()=>playing?null:{},querySelector:()=>playing?null:meter},
    window:{},location:{href,search:new URL(href).search,replace:(url:string)=>visits.push(url),reload:()=>visits.push('reload')},
    sessionStorage:{getItem:(key:string)=>{if(!storage)throw Error('no storage');return store.get(key)??null},
      setItem:(key:string,value:unknown)=>{if(!storage)throw Error('no storage');if(!forgets)store.set(key,String(value))}},
    fetch:async()=>{
      const answer=answers[Math.min(asked++,answers.length-1)]
      if(answer instanceof Error)throw answer
      return answer
    }
  })
  const fail=async()=>{
    refuse({target:{matches:(list:string)=>list.includes(tag),tagName:tag.toUpperCase()}})
    await new Promise(resolve=>setTimeout(resolve,20))
  }
  return {fail,waits,visits,shown,press:()=>button!.onclick!(),get asked(){return asked}}
}
const busy=(after?:string)=>new Response(null,{status:429,headers:after?{'retry-after':after}:{}})

test('a refused entry file opens the page again only once the host answers',async()=>{
  const page=openPage([busy('8'),new TypeError('offline'),new Response('page')])
  await page.fail()
  assert.deepEqual(page.waits,[2500,8000,10000])
  assert.equal(page.visits.length,1)
  assert.match(page.visits[0],/^https:\/\/example\.org\/zp\/\?fresh=\d+#april$/)
  assert.deepEqual(page.shown,[])
})

test('a host that keeps refusing leaves a message and a retry button',async()=>{
  const page=openPage([busy()])
  await page.fail()
  assert.equal(page.asked,3)
  assert.deepEqual(page.visits,[])
  assert.equal(page.shown.length,1)
  page.press()
  assert.deepEqual(page.visits,['reload'])
})

test('a longer wait than a player would sit through is not cut short',async()=>{
  const page=openPage([busy('120')])
  await page.fail()
  assert.equal(page.asked,1)
  assert.equal(page.shown.length,1)
})

test('a second refusal within ten minutes and a browser without storage never loop',async()=>{
  const minute=Date.now()-60000
  for(const options of [{reloadedAt:String(minute)},{reloadedAt:Date.now()-900000+','+minute},{storage:false},{forgets:true},
    // Storage that forgets between pages: only the mark of the last reload is left.
    {href:'https://example.org/zp/?fresh='+minute+'#april'}]){
    const page=openPage([new Response('page')],options)
    await page.fail()
    assert.deepEqual([page.asked,page.visits.length,page.shown.length],[0,0,1])
  }
})

test('two refused files share one reload, and a late one never leaves a running game',async()=>{
  const both=openPage([new Response('page')])
  await Promise.all([both.fail(),both.fail()])
  assert.equal(both.visits.length,1)
  const playing=openPage([busy(),new Response('page')],{tag:'link',playing:true})
  await playing.fail()
  assert.deepEqual([playing.asked,playing.visits.length,playing.shown.length],[1,0,0])
})

// The game's own reloads (src/autoReload.ts) share the count with the inline script.
function tab({forgets=false,broken=false}={}){
  const store=new Map<string,string>()
  return {
    getItem:(key:string)=>{if(broken)throw Error('no storage');return store.get(key)??null},
    setItem:(key:string,value:string)=>{if(broken)throw Error('no storage');if(!forgets)store.set(key,value)},
    removeItem:(key:string)=>{store.delete(key)},
  } as unknown as Storage
}
const page='https://example.org/zp/'

test('a tab reloads by itself a couple of times in ten minutes, then leaves it to the player',()=>{
  const storage=tab(),t=1_800_000_000_000
  assert.deepEqual([1,2,3].map(n=>mayReload(2,storage,page,t+n*1000)),[true,true,false])
  // A limit of one shares the count: the entry and the replaced page no longer reload.
  assert.equal(mayReload(1,storage,page,t+5000),false)
  assert.equal(mayReload(2,storage,page,t+11*60000),true)
  // The inline script in index.html wrote a single time. It still counts.
  const old=tab()
  old.setItem('zp-reload',String(t))
  assert.equal(mayReload(1,old,page,t+60000),false)
})

test('storage that is missing or forgets between pages never reloads by itself',()=>{
  const t=1_800_000_000_000
  assert.equal(mayReload(2,tab({broken:true}),page,t),false)
  assert.equal(mayReload(2,tab({forgets:true}),page,t),false)
  // The address keeps the mark of the last reload, the new page has no count beside it.
  assert.equal(mayReload(2,tab(),page+'?fresh='+(t-1000),t),false)
  assert.equal(mayReload(2,tab(),page+'?fresh='+(t-11*60000),t),true)
})

test('a tab that keeps opening without reaching the city stops reloading by itself',()=>{
  const storage=tab(),t=1_800_000_000_000
  // The player's own reloads never count, and reaching the city forgets the opens.
  assert.equal(reloadLoop(storage,'reload',t),false)
  for(let n=0;n<7;n++)assert.equal(reloadLoop(storage,'navigate',t+n*1000),false)
  reachedCity(storage)
  for(let n=0;n<7;n++)assert.equal(reloadLoop(storage,'navigate',t+n*1000),false)
  // Opens spread over more than two minutes are a player coming back.
  assert.equal(reloadLoop(storage,'navigate',t+200000),false)
  const loop=tab()
  const opens=Array.from({length:8},(_,n)=>reloadLoop(loop,'navigate',t+n*1000))
  assert.deepEqual(opens,[false,false,false,false,false,false,false,true])
  assert.equal(mayReload(2,tab(),page,t+9000),false)
})
