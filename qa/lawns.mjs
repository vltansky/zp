import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {chromium} from 'playwright'

const [file='dist/Zaporizhzhia.html',output='dist/lawns.json']=process.argv.slice(2)
const list=async name=>JSON.parse(await readFile('qa/'+name+'.json','utf8'))
const poses=[...await list('lightViews'),...await list('rowViews'),...await list('walkViews')]
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[],report=[]
try{
  const page=await browser.newPage({viewport:{width:900,height:580}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,290))})
  await page.goto(pathToFileURL(resolve(file)).href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>5)
  // Revisit a courtyard after eviction to catch stale material caches,
  // quality-dependent seed changes and grass attached to the previous tile.
  const visits=['from-entrance','diagonal','hall-path','tree-court','second','slab-entry',
    'avenue-pair','lane-138150854','south','north','stadium','bulvar','damba','station','diagonal','from-entrance']
  for(const [step,id] of visits.entries()){
    const pose=poses.find(p=>p.id===id)
    assert.ok(pose,id)
    const frame=await page.evaluate(({p,q})=>{
      const {jump,sky,city,stats,resize}=sim
      sky.quality=q;sky.set()
      jump({...city.places[0],p:[p.x,p.z],target:[p.x+Math.sin(p.yaw),p.z-Math.cos(p.yaw)]},p)
      resize()
      return stats.frames
    },{p:pose,q:step%3})
    await page.waitForFunction(n=>sim.stats.frames>n+4&&!sim.district.queue.length,frame)
    const row=await page.evaluate(()=>{
      const {district,renderer,player,sky}=sim
      const grass=district.scene.getObjectByName('lawn')
      const m=grass.instanceMatrix.array,seen=new Set(),masks=new Map()
      let hard=0,missing=0,hash=17
      for(let k=0;k<grass.count;k++){
        const offset=k*16,x=m[offset+12],z=m[offset+14]
        seen.add(x+','+z)
        for(let t=0;t<16;t++)hash=Math.imul(hash,31)+Math.round(m[offset+t]*1e4)|0
        const i=Math.floor(x/128),j=Math.floor(z/128),key=i*65536+j
        const ground=district.pages.get(key)?.ground
        if(!ground){missing++;continue}
        const canvas=ground.material.map.image
        if(!masks.has(key))masks.set(key,canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data)
        const rate=canvas.width/130
        const index=4*(Math.floor((z-128*j+1)*rate)*canvas.width+Math.floor((x-128*i+1)*rate))
        const pixels=masks.get(key)
        if(pixels[index+1]>42||pixels[index+2]>42||pixels[index]<80)hard++
      }
      return {quality:sky.quality,hash,roots:grass.count,unique:seen.size,missing,hard,
        free:player.free(player.x,player.z),lost:renderer.getContext().isContextLost()}
    })
    report.push({id,...row})
  }
  await writeFile(output,JSON.stringify({report,errors},null,2))
  console.table(report)
  assert.deepEqual(errors,[])
  assert.ok(report.every(r=>r.free&&!r.lost&&r.roots===r.unique&&!r.missing&&!r.hard))
  assert.ok(report.some(r=>r.roots>100))
  for(const r of report.slice(-2))assert.equal(r.hash,report.find(p=>p.id===r.id).hash)
}finally{await browser.close()}
