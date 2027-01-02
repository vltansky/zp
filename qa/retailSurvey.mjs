import {browserTurns} from './schedule.mjs'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {withBrowser,openGame,settle} from './harness.mjs'
import {interiors,kinds} from '../src/retail.ts'
import {targets} from './shopTargets.mjs'

const [out='dist/displays',game,...layouts]=process.argv.slice(2)
const requested=new Set(layouts.length?layouts:interiors.slice(kinds.length))
// A building can have several windows of the same layout without individual
// node IDs. Allocate names in survey order before pages split the work.
const counts=new Map()
const allRows=targets.filter(t=>!t.owned&&!t.period&&!t.surveyed&&requested.has(interiors[t.cell])).map(t=>{
  const base=interiors[t.cell]+'-'+(t.node??t.id)+(t.bay!=null?'-'+t.bay:'')
  const n=(counts.get(base)??0)+1
  counts.set(base,n)
  return {t,id:n===1?base:base+'-view'+n}
})
assert.ok(allRows.length>0,'No mapped fronts for the selected layouts')
// Optional 1-indexed shard (`ZP_SURVEY_SHARD=2/3`) for CI sweep parallelism;
// slice after ID allocation so filenames stay identical to an unsharded run.
let rows=allRows
if(process.env.ZP_SURVEY_SHARD){
  const m=/^(\d+)\/(\d+)$/.exec(process.env.ZP_SURVEY_SHARD)
  assert.ok(m,'ZP_SURVEY_SHARD must be <index>/<total>, e.g. 1/3')
  const index=Number(m[1]),total=Number(m[2])
  assert.ok(index>=1&&index<=total,'ZP_SURVEY_SHARD index out of range')
  rows=allRows.filter((_,i)=>i%total===index-1)
}
const maxPages=Number(process.env.ZP_SURVEY_PAGES??1)
assert.ok(Number.isSafeInteger(maxPages)&&maxPages>0,'ZP_SURVEY_PAGES must be a positive integer')

const report=[]
await browserTurns('retailSurvey',rows,batch=>withBrowser(async browser=>{
  await mkdir(out,{recursive:true})
  // The iterator checks for new browser waiters between groups of ten.
  // Claim work only when a page is ready so late arrivals get a turn.
  const items=batch[Symbol.iterator]()
  const concurrency=Math.min(rows.length-report.length,maxPages)
  const part=[],allErrors=[]
  let nextIndex=0
  await Promise.all(Array.from({length:concurrency},async()=>{
    const {page,errors}=await openGame(browser,{noRaster:'runner',file:game,viewport:{width:800,height:480},frames:3,console:true})
    try{
      for(;;){
        const item=items.next()
        if(item.done)break
        // Reserve the report position before any await. Pages can finish out of order.
        const {t,id}=item.value,index=nextIndex++
        await page.evaluate(async t=>{
          const {city,world,player,jump,stats,district}=sim
          // Web builds stream collision data. Until it arrives player.free
          // rejects every candidate in the district, even on an open pavement.
          await streamTo(t.x,t.z)
          document.body.classList.add('clean')
          const close=Math.max(3.4,t.width*.81)
          const wide=t.width>9
          const alley=1.15,along=t.width/2+3.5
          for(const distance of [...(wide?[t.width*.8]:[]),6.6,5.3,8.1,close,close+.35,9.5,alley]){
            const narrow=distance<5.3
            for(const offset of distance===alley?[along,-along]:narrow||wide?[0,.44,-.44]:[1.4,-1.4,0,2.8,-2.8]){
              const x=t.x-t.v*distance+t.u*offset,z=t.z+t.u*distance+t.v*offset
              if(world.wall(x,z,.5)||world.wet(x,z))continue
              if(distance===alley){
                const clear=side=>{
                  const dx=t.x+t.u*side-x,dz=t.z+t.v*side-z
                  const n=Math.ceil(Math.hypot(dx,dz)/.1)
                  for(let i=1;i<n;i++)if(world.wall(x+dx*i/n,z+dz*i/n,.04))return false
                  return true
                }
                if(![-t.width/2,0,t.width/2].every(clear))continue
              }
              const yaw=Math.atan2(t.x-x,z-t.z)
              jump({...city.places[0],p:[x,z],target:[t.x,t.z]},{yaw,pitch:narrow?-.053:.04,fov:51})
              if(Math.hypot(player.x-x,player.z-z)<.01&&player.free(x,z))return stats.frames
            }
          }
          throw Error('No free approach to '+t.name)
        },t)
        // On GPU-less Linux runners noRaster:'runner' skips all PNG screenshots and
        // only checks camera projection and free footing; skip the 12-frame glazing wait.
        await settle(page,process.platform==='linux'?{frames:0,glazing:false,drain:true}:{frames:12})
        const state=await page.evaluate(t=>{
          const {district,cam,player,renderer}=sim
          let hit
          for(const {group} of district.pages.values())group.traverse(o=>{
            if(hit||!o.geometry?.attributes.aperture)return
            const {position:p,uv}=o.geometry.attributes
            for(let i=0;i<p.count;i+=4){
              if(uv.getX(i)<2||Math.floor(uv.getY(i))!==t.cell)continue
              if(Math.hypot((p.getX(i)+p.getX(i+2))/2-t.x,(p.getZ(i)+p.getZ(i+2))/2-t.z)>.045)continue
              hit=[0,1,2,3].map(k=>{
                const v=cam.position.clone().fromBufferAttribute(p,i+k).project(cam)
                return [Math.round((1+v.x)*innerWidth/2),Math.round((1-v.y)*innerHeight/2)]
              })
              break
            }
          })
          return {hit,x:player.x,z:player.z,yaw:player.yaw,pitch:player.pitch,fov:cam.fov,free:player.free(player.x,player.z),lost:renderer.getContext().isContextLost()}
        },t)
        assert.ok(state.free&&!state.lost,id)
        assert.ok(state.hit?.every(([x,y])=>x>=0&&x<800&&y>=0&&y<480),id+' window outside view')
        await page.screenshot({path:out+'/'+id+'.png'})
        part[index]={id,shop:t.name,way:t.id,layout:interiors[t.cell],...state}
        console.log(id,t.name)
      }
      allErrors.push(...errors)
    }finally{await page.close()}
  }))
  assert.deepEqual(allErrors,[])
  report.push(...part)
})).catch(error=>{
  if(error.exitCode!==75)throw error
  console.error(error.message)
  process.exit(75)
})
assert.equal(report.length,rows.length)
await writeFile(out+'/report.json',JSON.stringify(report,null,2))
