// The inline script in index.html is all that runs when the host refuses the
// game's own entry file, so it must bring the player back or say what happened.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {runInNewContext} from 'node:vm'

const source=/<script>(addEventListener\('error'[\s\S]*?)<\/script>/.exec(readFileSync('index.html','utf8'))![1]

function openPage(answers:(Response|Error)[],{tag='script',reloadedAt=0,playing=false,storage=true}={}){
  const waits:number[]=[],visits:string[]=[],shown:string[]=[],store=new Map<string,string>()
  if(reloadedAt)store.set('zp-reload',String(reloadedAt))
  let refuse!:(event:unknown)=>void,asked=0,button:{onclick?:()=>void}|undefined
  const meter={replaceChildren(text:string,retry:typeof button){shown.push(text);button=retry}}
  runInNewContext(source,{
    URL,Date,Number,Math,Promise,
    addEventListener:(_:string,handler:typeof refuse)=>{refuse=handler},
    setTimeout:(done:()=>void,ms:number)=>{waits.push(ms);queueMicrotask(done)},
    document:{readyState:'interactive',documentElement:{lang:'uk'},createElement:()=>({}),
      getElementById:()=>playing?null:{},querySelector:()=>playing?null:meter},
    window:{},location:{href:'https://example.org/zp/#april',search:'',replace:(url:string)=>visits.push(url),reload:()=>visits.push('reload')},
    sessionStorage:{getItem:(key:string)=>{if(!storage)throw Error('no storage');return store.get(key)??null},
      setItem:(key:string,value:unknown)=>{if(!storage)throw Error('no storage');store.set(key,String(value))}},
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
  for(const options of [{reloadedAt:Date.now()-60000},{storage:false}]){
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
