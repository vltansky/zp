import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {bundle,mount} from './mount.mjs'

const worker=await bundle(`
  import {groundCache} from './src/groundCache.ts'
  let open
  async function reply({survey,job,value}){
    if(survey){open=await groundCache(new Uint8Array(survey));self.postMessage(!!open);return}
    const slot=open?.(job,[0,0])
    if(value===null){self.postMessage(!!slot);return}
    if(value!==undefined){
      const canvas=new OffscreenCanvas(2,2)
      canvas.getContext('2d').fillRect(0,0,2,2)
      const mask=canvas.transferToImageBitmap()
      const bytes=new Uint8Array([value])
      slot?.write({result:{mask},transfer:[mask,bytes.buffer]})
      self.postMessage(!!slot,{transfer:[mask,bytes.buffer]});return
    }
    const page=await slot?.read()
    self.postMessage(page?new Uint8Array(page.transfer[1])[0]:null)
    page?.result.mask.close()
  }
  self.onmessage=event=>void reply(event.data).catch(error=>self.postMessage({error:String(error)}))
`)
const path='/zp/assets/groundWorker-proof.js'
const pageCode=`
  let worker
  window.ask=async (data)=>new Promise((resolve,reject)=>{
    worker.onmessage=e=>{if(e.data?.error)reject(Error(e.data.error));else resolve(e.data)}
    worker.onerror=reject
    worker.postMessage(data)
  })
  window.restart=async survey=>{
    worker?.terminate()
    worker=new Worker('${path}')
    return ask({survey})
  }
  window.counts=async ()=>new Promise((resolve,reject)=>{
    const request=indexedDB.open('zp-opening-ground')
    request.onerror=()=>reject(request.error)
    request.onsuccess=()=>{
      try{
        const db=request.result,tx=db.transaction(['pages','driving'])
        const opening=tx.objectStore('pages').count(),driving=tx.objectStore('driving').count()
        tx.oncomplete=()=>{db.close();resolve([opening.result,driving.result])}
        tx.onerror=()=>{db.close();reject(tx.error)}
      }catch(error){reject(error)}
    }
  })
`

await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,pageCode,{css:false,route:request=>
    new URL(request.url()).pathname===path?{contentType:'application/javascript',body:worker}:undefined})
  const restart=async survey=>assert.equal(await page.evaluate(survey=>window.restart(survey),survey),true)
  const ask=(job,value)=>page.evaluate(([job,value])=>window.ask({job,value}),[job,value])
  const waitForSlot=job=>page.waitForFunction(job=>window.ask({job,value:null}),job)
  const counts=()=>page.evaluate(()=>window.counts())
  const spawn={i:0,j:0,id:1,lod:0,textureSize:512}
  const street={i:40,j:21,id:80,lod:0,textureSize:512}
  const desktop={...street,textureSize:2048}
  await restart([1])
  assert.equal(await ask(spawn,11),true)
  await waitForSlot(street)
  assert.equal(await ask(street,23),true)
  assert.deepEqual(await counts(),[1,1])
  assert.equal(await ask(street),23,'warm gameplay reuses transferred geometry')
  assert.equal(await ask(desktop),null)
  assert.equal(await ask(desktop,39),true)
  assert.deepEqual(await counts(),[1,2])
  await restart([1])
  await waitForSlot(street)
  assert.equal(await ask(street),23,'a new worker reuses the persisted page')
  assert.equal(await ask(desktop),39,'desktop resolution can persist independently')
  assert.equal(await ask({...street,architecture:1}),null)
  await restart([2])
  await waitForSlot(street)
  assert.equal(await ask(street),null,'a different survey cannot reuse the old output')
  for(let i=0;i<25;i++){
    const remote={...street,i,lod:1}
    // The store refuses a page while the previous one is being written.
    await page.waitForFunction(job=>window.ask({job,value:61}),remote)
  }
  const [opening,driving]=await counts()
  assert.equal(opening,1,'gameplay keeps the startup slot pinned')
  assert.ok(driving<=18,'medium pages replace old slots, preserving both street pages')
  await restart([1])
  await waitForSlot(street)
  assert.equal(await ask(spawn),11)
  assert.equal(await ask(street),23)
  assert.deepEqual(errors,[])
  await page.close()
})
console.log('PASS persistent spawn and gameplay terrain')
