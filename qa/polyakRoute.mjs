import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {polyakViews,polyakWalk} from './polyakWalk.ts'

const [game='dist/Zaporizhzhia.html',folder='dist/validation']=process.argv.slice(2)
if(game==='--views'){
  const hour=Number(process.argv[3]??14),weather=process.argv[4]??'Clear'
  assert.ok(hour>=0&&hour<24&&['Clear','Overcast','Rain','Mist'].includes(weather))
  console.log('[\n  '+polyakViews(hour,weather).map(v=>JSON.stringify(v)).join(',\n  ')+'\n]')
  process.exit(0)
}

const sha256=createHash('sha256').update(await readFile(game)).digest('hex')
const errors=[]
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1120,height:680}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  page.setDefaultTimeout(120000)
  await page.goto(pathToFileURL(game).href+'?qa&reference&traffic=off#home')
  await page.waitForFunction(()=>window.sim?.stats.frames>2)
  const result=await page.evaluate(path=>{
    const {player:p,district,ui,sky,city,jump,renderer,world}=sim
    ui.paused=true
    // The only placement in the run. Reverse from the actual arrival, retaining
    // the player's speed, floor and collision state across the turnaround.
    jump({...city.places.find(q=>q.id==='home'),p:path[0],target:path[1]})
    if(Math.hypot(p.x-path[0][0],p.z-path[0][1])>.001)throw Error('Door obstructed')
    function walk(points){
      const cells=new Set(),roads=new Set()
      let ticks=0,metres=0,maxStep=0,updates=0
      const revision=district.shadowRevision
      for(const [x,z] of points.slice(1)){
        let left=Math.hypot(x-p.x,z-p.z)
        const limit=Math.ceil((left+1)*60/1.86)
        for(let i=0;left>.045;i++){
          p.yaw=Math.atan2(x-p.x,p.z-z)
          // Drain each change of visibility before moving. Without this a
          // synchronous walk can outrun furniture in the next district.
          const previous=district.last
          district.update(p.x,p.z,p.yaw,sky.quality)
          if(previous!==district.last||district.queue.length){
            district.load(Infinity)
            updates++
          }
          const key=Math.floor(p.x/128)*65536+Math.floor(p.z/128)
          if(district.pages.get(key)?.lod!==0)throw Error('Missing near cell '+key)
          cells.add(key)
          const {x:a,z:b,y:h}=p
          p.tick(1/60,1,0,false,false,false)
          if(i>limit||!p.free(p.x,p.z))return {blocked:[p.x,p.z],target:[x,z],ticks}
          const {d,edge}=world.street(p.x,p.z,false,true)
          if(edge&&d<=edge.r.w/2)roads.add(edge.r.id)
          metres+=Math.hypot(p.x-a,p.z-b)
          maxStep=Math.max(maxStep,Math.abs(p.y-h))
          left=Math.hypot(x-p.x,z-p.z)
          ticks++
        }
      }
      return {at:[p.x,p.z],ticks,seconds:ticks/60,metres,metresPerSecond:metres*60/ticks,maxStep,updates,cells:[...cells],roads:[...roads],
        revisions:district.shadowRevision-revision}
    }
    const out=walk(path),back=out.blocked?undefined:walk(path.toReversed())
    return {out,back,lost:renderer.getContext().isContextLost()}
  },polyakWalk)
  console.log(result)
  await mkdir(folder,{recursive:true})
  await writeFile(folder+'/polyakRoute.json',JSON.stringify({sha256,errors,...result},null,2)+'\n')
  assert.deepEqual(errors,[])
  assert.equal(result.lost,false)
  const roads=[31960621,516076219,516076220,529064373,516076217]
  for(const run of [result.out,result.back]){
    assert.ok(run&&!run.blocked,JSON.stringify(run))
    assert.ok(run.cells.length>=4&&run.revisions>0&&run.maxStep<.3)
    assert.deepEqual(run.roads,run===result.out?roads:roads.toReversed())
  }
}finally{
  await browser.close()
}
