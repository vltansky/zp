import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:960,height:540}})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))})
  await page.goto(new URL('../dist/Zaporizhzhia.html?qa&reference',import.meta.url).href)
  await page.waitForFunction(()=>window.sim?.stats.frames>5&&!sim.district.queue.length)
  const results=await page.evaluate(async()=>{
    const {world,district,player,renderer}=sim
    const failures=[],targets=new Map(),counts=new Map()
    let approaches=0,checks=0
    for(const [b,doors] of world.walkPlans)for(const {p,to,source} of doors){
      counts.set(source,(counts.get(source)??0)+1)
      if(!to)continue
      approaches++
      const d=Math.hypot(to[0]-p[0],to[1]-p[1])
      for(let k=0;k<=Math.ceil((d-.55)*3);k++){
        const t=Math.min(d,.55+k/3)/d
        const x=p[0]+t*(to[0]-p[0]),z=p[1]+t*(to[1]-p[1])
        const cell=world.near(x,z)
        if(!targets.has(cell))targets.set(cell,[])
        targets.get(cell).push({x,z,id:b.id,source})
      }
    }
    // Sample each point with its owner page resident. Tile-local trees, cars,
    // lamp posts and fences only exist after the close-up mesh is loaded.
    let cells=0
    for(const [cell,probes] of targets){
      const {i,j}=cell
      district.update(i*128+64,j*128+64,0,0)
      district.queue=[{i,j,lod:0,priority:0}]
      district.load(Infinity)
      const loaded=district.pages.get(i*65536+j)
      if(loaded?.lod!==0)throw Error('Missing page '+i+','+j)
      for(const probe of probes){
        const {x,z}=probe
        player.y=world.ground(x,z)
        if(!player.free(x,z,false))failures.push({...probe,block:loaded.blocks.find(([u,v,r])=>Math.hypot(u-x,v-z)<r+.32)})
        checks++
      }
      if(++cells%12===0)await new Promise(requestAnimationFrame)
    }
    return {buildings:world.walkPlans.size,counts:Object.fromEntries(counts),approaches,cells,checks,failures,lost:renderer.getContext().isContextLost()}
  })
  await mkdir('dist/walks',{recursive:true})
  await writeFile('dist/walks/audit.json',JSON.stringify({...results,errors},null,2))
  console.log({...results,failures:results.failures.length})
  assert.ok(results.approaches>1000&&results.checks>10000)
  assert.equal(results.lost,false)
  assert.deepEqual(errors,[])
  assert.deepEqual(results.failures.slice(0,3),[])
}finally{
  await browser.close()
}
