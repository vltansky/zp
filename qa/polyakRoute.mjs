import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {blockSidewalk} from '../src/paths.ts'
import {polyakViews,polyakWalk} from './polyakWalk.ts'

const krut=process.argv[2]==='--krut'
const quarter=process.argv[2]==='--quarter16'
const [game='dist/Zaporizhzhia.html',folder='dist/validation']=process.argv.slice(krut||quarter?3:2)
if(game==='--views'){
  const hour=Number(process.argv[3]??14),weather=process.argv[4]??'Clear'
  assert.ok(hour>=0&&hour<24&&['Clear','Overcast','Rain','Mist'].includes(weather))
  console.log('[\n  '+polyakViews(hour,weather).map(v=>JSON.stringify(v)).join(',\n  ')+'\n]')
  process.exit(0)
}

// Keep this separate from the 401 m guide. The long street has a
// footway on each side, with different endpoints on the riverfront bend.
const routes=new Map()
if(krut){
  const {roads}=JSON.parse(await readFile('data/city.json','utf8'))
  const way=roads.find(r=>r.id===36577543)
  assert.ok(way&&way.p.length>=16)
  assert.deepEqual([way.p[0],way.p.at(-1)],[[69.09,-426.61],[-1017.71,917.78]])
  routes.set('krut-left',blockSidewalk(way,1))
  routes.set('krut-right',blockSidewalk(way,-1))
}else if(quarter){
  // Survey checkpoints follow the existing routes. The short links off the
  // mapped axes sample pedestrian clearance without asserting a paved path.
  routes.set('clock-side-east',[[246.69,-293.02],[233.41,-276.75]])
  routes.set('clock-side-west',[[240.22,-298.31],[226.93,-282.02]])
  routes.set('poliak-bridge',[[154.51,-369.94],[152.69,-367.81],[151.45,-366.11],[148.91,-363.13]])
  routes.set('clock-to-krut3a',[
    [248.5,-302.13],[240.71,-292.75],[230.92,-280.07],[219.67,-266.02],
    [213.17,-271.98],[187.99,-293.99],[187.59,-296.04],[188.49,-301.6],
    [188.09,-303.77],[187.5,-304.6],[174.65,-314.36],[131.27,-349.03]
  ])
  routes.set('clock-to-zhabotynskoho',[
    [240.71,-292.75],[230.92,-280.07],[219.67,-266.02],[213.17,-271.98],
    [92.27,-116.07]
  ])
  routes.set('quarter-playground-3691',[[200.46,-81.93],[223.27,-111.58],[186.84,-140.7],[183.12,-129.02]])
  routes.set('quarter-playground-3690',[[200.46,-81.93],[223.27,-111.58],[234.59,-126.02],[230.4,-141.94]])
}else routes.set('polyakRoute',polyakWalk)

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
  const traverse=path=>{
    const {player:p,district,ui,sky,city,jump,renderer,world}=sim
    ui.paused=true
    // The only placement on this pavement. Reverse from the actual arrival, retaining
    // the player's speed, floor and collision state across the turnaround.
    jump({...city.places.find(q=>q.id==='home'),p:path[0],target:path[1]})
    if(Math.hypot(p.x-path[0][0],p.z-path[0][1])>.001)throw Error('Start obstructed at '+path[0]+' moved to '+[p.x,p.z])
    function walk(points){
      const cells=new Set(),roads=new Set()
      let ticks=0,metres=0,maxStep=0,updates=0,slowSteps=0
      const checkpoints=[]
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
          const stride=Math.hypot(p.x-a,p.z-b)
          if(stride>1.86/60+.00001)throw Error('Discontinuous step at '+[a,b])
          if(stride<.03&&ticks>30)slowSteps++
          if(i>limit||!p.free(p.x,p.z)||stride<.0001)return {blocked:[p.x,p.z],target:[x,z],ticks,metres}
          const {d,edge}=world.street(p.x,p.z,false,true)
          if(edge&&d<=edge.r.w/2)roads.add(edge.r.id)
          metres+=stride
          maxStep=Math.max(maxStep,Math.abs(p.y-h))
          left=Math.hypot(x-p.x,z-p.z)
          ticks++
        }
        checkpoints.push({target:[x,z],at:[p.x,p.z],metres,ticks})
      }
      return {at:[p.x,p.z],ticks,seconds:ticks/60,metres,metresPerSecond:metres*60/ticks,maxStep,updates,slowSteps,checkpoints,cells:[...cells],roads:[...roads],
        revisions:district.shadowRevision-revision}
    }
    const out=walk(path),back=out.blocked?undefined:walk(path.toReversed())
    return {out,back,lost:renderer.getContext().isContextLost()}
  }
  await mkdir(folder,{recursive:true})
  for(const [name,path] of routes){
    const result=await page.evaluate(traverse,path)
    const file=folder+'/'+name+'.json'
    await writeFile(file,JSON.stringify({sha256,errors,...result},null,2)+'\n')
    assert.deepEqual(errors,[])
    assert.equal(result.lost,false)
    const length=path.slice(1).reduce((sum,[x,z],i)=>sum+Math.hypot(x-path[i][0],z-path[i][1]),0)
    for(const [direction,run] of [['out',result.out],['back',result.back]]){
      assert.ok(run&&!run.blocked,name+' '+direction+' '+JSON.stringify(run))
      const {checkpoints,...summary}=run
      console.log(name,direction,summary)
      assert.equal(checkpoints.length,path.length-1)
      assert.ok(run.maxStep<.3)
      if(!quarter)assert.ok(run.cells.length>=4&&run.revisions>0)
      if(krut){
        assert.ok(length>1725&&length<1740)
        assert.ok(Math.abs(run.metres-length)<.15)
        assert.equal(run.slowSteps,0,'interrupted stride on '+name+' '+direction)
        assert.equal(run.cells.length,20)
        assert.ok(run.updates>=run.cells.length)
        assert.ok(run.roads.includes(816457060)&&run.roads.includes(873413978))
        for(const {at:[x,z],target:[u,v]} of checkpoints)assert.ok(Math.hypot(x-u,z-v)<=.045)
      }else if(quarter){
        assert.ok(Math.abs(run.metres-length)<.25,name+' '+direction+' route length')
        assert.equal(run.slowSteps,0,name+' '+direction+' interrupted stride')
      }else{
        const roads=[31960621,516076219,516076220,529064373,516076217]
        assert.deepEqual(run.roads,direction==='out'?roads:roads.toReversed())
      }
    }
    // Only the long sidewalks are monotone in tile space. The courtyard
    // guide can revisit a previous cell while winding toward the shelter.
    if(krut){
      assert.deepEqual(result.back.cells,result.out.cells.toReversed())
      assert.deepEqual(result.back.roads,result.out.roads.toReversed())
    }
  }
}finally{
  await browser.close()
}
