import {browserTurns} from './schedule.mjs'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {withBrowser,openGame,settle} from './harness.mjs'
import {interiors,kinds} from '../src/retail.ts'
import {targets} from './shopTargets.mjs'

const [out='dist/displays',game,...layouts]=process.argv.slice(2)
const requested=new Set(layouts.length?layouts:interiors.slice(kinds.length))
const rows=targets.filter(t=>!t.owned&&!t.period&&!t.surveyed&&requested.has(interiors[t.cell]))
assert.ok(rows.length>0,'No mapped fronts for the selected layouts')
const report=[]
await browserTurns('retailSurvey',rows,batch=>withBrowser(async browser=>{
  await mkdir(out,{recursive:true})
  const {page,errors}=await openGame(browser,{file:game,viewport:{width:800,height:480},frames:3,console:true})
  for(const t of batch){
    const id=interiors[t.cell]+'-'+(t.node??t.id)
    await page.evaluate(t=>{
      const {city,world,player,jump,stats}=sim
      document.body.classList.add('clean')
      // Keep the same lens. Try a modest lateral offset, then look straight
      // at the frontage from either side of a parked car or a lamp post.
      // A parallel row of shops is only 4.6 m from the south market.
      // Scale the fallback to the bay, keeping the camera on this side.
      const close=Math.max(3.4,t.width*.81)
      // Full-width displays such as PROSTOR exceed the horizontal field
      // at 6.6 m. Frame them head-on with a margin before trying offsets.
      const wide=t.width>9
      // Deep forecourts such as Шиноман need a final position behind the parked row.
      // A parallel building can leave less than two metres in front of the
      // pane. As a last resort look along the alley from beyond either jamb.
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
    await settle(page,{frames:12})
    const state=await page.evaluate(t=>{
      const {district,cam,player,renderer}=sim
      let hit
      // Recover the target pane by its surveyed centre, then project its
      // real corners. A frame can contain several windows of the same type.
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
    report.push({id,shop:t.name,way:t.id,layout:interiors[t.cell],...state})
    console.log(id,t.name)
  }
  assert.deepEqual(errors,[])
})).catch(error=>{
  if(error.exitCode!==75)throw error
  console.error(error.message)
  process.exit(75)
})
assert.equal(report.length,rows.length)
await writeFile(out+'/report.json',JSON.stringify(report,null,2))
