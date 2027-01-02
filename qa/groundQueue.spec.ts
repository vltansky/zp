// Own process: its module hooks replace the terrain worker.
import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'

test('terrain can download before the map and fall back if the worker fails early',async t=>{
  const messages:unknown[]=[]
  class Worker{
    static current:Worker
    constructor(){Worker.current=this}
    postMessage(data:unknown,transfer:Transferable[]=[]){messages.push(structuredClone(data,{transfer}))}
    terminate(){}
    onmessage!:(event:{data:unknown})=>void
    onerror!:(event:{message:string;preventDefault:()=>void})=>void
  }
  const hooks=registerHooks({
    resolve(specifier,context,next){
      if(specifier.endsWith('roundWorker.ts?worker'))return {url:'data:text/javascript,export default globalThis.Worker',shortCircuit:true}
      return next(specifier,context)
    }
  })
  Object.assign(globalThis,{Worker,OffscreenCanvas:class{}})
  t.after(()=>{
    hooks.deregister()
    Reflect.deleteProperty(globalThis,'Worker')
    Reflect.deleteProperty(globalThis,'OffscreenCanvas')
  })
  const {GroundQueue}=await import('../src/groundQueue.ts')
  const local=new GroundQueue('local')
  assert.equal(Worker.current,undefined)
  local.dispose()
  // Without the browser's unpacker the worker could never read the map.
  const native=globalThis.DecompressionStream
  Reflect.deleteProperty(globalThis,'DecompressionStream')
  new GroundQueue().dispose()
  globalThis.DecompressionStream=native
  assert.equal(Worker.current,undefined)
  const queue=new GroundQueue(),tile={i:0,j:0,lod:0 as const,priority:0}
  assert.ok(Worker.current)
  assert.deepEqual(messages,[])
  const bytes=new Uint8Array([7,8])
  queue.start(bytes)
  assert.equal(bytes.byteLength,0)
  queue.plan([tile])
  assert.deepEqual(messages,[new Uint8Array([7,8])])
  Worker.current.onmessage({data:'ready'})
  assert.equal(queue.posted(tile),true)
  assert.equal(messages.length,2)

  // A town's trees reach the worker at once, or with the map after a deferred start.
  queue.plant({nodes:[],pages:[]})
  assert.deepEqual(messages.pop(),{trees:{nodes:[],pages:[]}})
  const phone=new GroundQueue('deferred')
  phone.start(new Uint8Array([5]));phone.plant({nodes:[],pages:[]})
  assert.equal(messages.length,2)
  const kept=Worker.current
  phone.activate()
  assert.deepEqual(messages.splice(2),[new Uint8Array([5]),{trees:{nodes:[],pages:[]}}])
  phone.dispose()
  Worker.current=kept

  const active=Worker.current
  const failed=new GroundQueue()
  t.mock.method(console,'warn',()=>{})
  Worker.current.onerror({message:'404',preventDefault(){}})
  failed.start(new Uint8Array([9]))
  assert.equal(failed.stats.failed,true)
  assert.equal(failed.take(tile),undefined)
  assert.equal(messages.length,2)

  // Reflected light waits behind every wanted tile and reports a lost worker.
  const lit=new GroundQueue(),other={...tile,i:9},third={...tile,i:10},traces:unknown[]=[]
  const glowing=Worker.current
  lit.start(new Uint8Array([3]))
  lit.plan([tile,other,third])
  glowing.onmessage({data:'ready'})
  const sent=messages.length
  lit.light({x:0,z:0,sun:[0,1,0]},data=>traces.push(data))
  assert.equal(lit.lightReady,false)
  assert.equal(messages.length,sent)
  glowing.onmessage({data:{id:1,result:{mask:{close(){}}}}})
  assert.equal(lit.posted(third),true)
  glowing.onmessage({data:{id:2,result:{mask:{close(){}}}}})
  assert.deepEqual(messages.at(-1),{light:true,x:0,z:0,sun:[0,1,0],id:4})
  glowing.onmessage({data:{id:4,light:'traced'}})
  assert.deepEqual(traces,['traced'])
  assert.equal(lit.lightReady,true)
  lit.light({x:32,z:0,sun:[0,1,0]},data=>traces.push(data))
  lit.dispose()
  assert.deepEqual(traces,['traced',null])

  // Map blocks wait behind the street, but come first for a flying visitor.
  for(const urgent of [false,true]){
    const map=new GroundQueue(),worker=Worker.current,job={block:[1,2] as const,lod:2 as const,maskOnly:false}
    map.start(new Uint8Array([4]))
    map.mapBlock(job,()=>{},urgent)
    map.plan([tile,other,third])
    const before=messages.length
    worker.onmessage({data:'ready'})
    assert.equal(messages.slice(before).some(m=>'block' in (m as object)),urgent)
    assert.equal(messages.length,before+2)
    map.dispose()
  }

  // A blocked renderer must not cause an already posted tile to be lost.
  t.mock.timers.enable({apis:['setTimeout']})
  let now=performance.now()+5000
  t.mock.method(performance,'now',()=>now)
  assert.equal(queue.take(tile),null)
  assert.equal(queue.take(tile),null)
  assert.equal(queue.stats.failed,false)
  const result={mask:{}}
  // Deliver the worker reply that was waiting behind the frame.
  active.onmessage({data:{id:1,result,cached:true}})
  assert.equal(queue.take(tile),result)
  assert.equal(queue.stats.cached,1)
  const second={...tile,i:1}
  queue.plan([tile,second])
  now+=5000
  assert.equal(queue.take(second),null)
  active.onmessage({data:{id:2,result}})
  assert.equal(queue.take(tile),result)
  t.mock.timers.tick(101)
  assert.equal(queue.take(second),null,'the preceding job accounted for the wait')
  now+=4001
  assert.equal(queue.take(second),null,'the earlier expiry timer was cancelled')
  active.onmessage({data:{id:3,result}})
  assert.equal(queue.take(second),result)
  queue.plan([tile,second])
  now+=5000
  active.onmessage({data:{id:5,result}})
  assert.equal(queue.take(second),result)
  assert.equal(queue.take(tile),null)
  t.mock.timers.tick(101)
  assert.equal(queue.take(tile),undefined)
  assert.equal(queue.stats.failed,true)

  // Deferred mode skips worker creation during boot, keeps mapWorker true,
  // falls back synchronously in take(), and transfers bytes + districts on activate().
  const beforeDeferred=Worker.current
  const deferred=new GroundQueue('deferred')
  assert.equal(Worker.current,beforeDeferred)
  assert.equal(deferred.mapWorker,true)
  assert.equal(deferred.take(tile),undefined)
  const deferredBytes=new Uint8Array([4,5,6])
  deferred.start(deferredBytes)
  assert.equal(deferredBytes.byteLength,3,'deferred start retains bytes until activate')
  deferred.district([[0,0,'crowns','abc']])
  deferred.plan([tile])
  assert.equal(deferred.posted(tile),false)
  deferred.activate()
  assert.notEqual(Worker.current,beforeDeferred)
  assert.equal(deferredBytes.byteLength,0,'activate transfers bytes to worker')
  assert.deepEqual(messages.at(-1),new Uint8Array([4,5,6]))
  Worker.current.onmessage({data:'ready'})
  assert.equal(deferred.posted(tile),true)
  deferred.dispose()
})
