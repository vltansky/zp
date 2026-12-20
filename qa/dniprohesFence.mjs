// Frames the Dniproges outer parapet from the sidewalk and from the road,
// reports the parapet section colours drawn around each lamp mast.
// Usage: node qa/dniprohesFence.mjs [shots dir]
import assert from 'node:assert/strict'
import {withBrowser,openGame,settle,shot} from './harness.mjs'

const dir=process.argv[2]
const spillwayWay=810577360
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{viewport:{width:1280,height:800}})
  await page.evaluate(()=>{document.body.classList.add('clean');sim.ui.traffic=false})
  const views=await page.evaluate(id=>{
    const run=sim.world.damCrossings.get(id),{curb,half}=run.profile
    const masts=[...run.masts()],m=masts[4]
    const walk=(curb+half)/2
    return [
      ['sidewalk',run.pos(m-14,-walk,1.6),run.pos(m+10,-half,1)],
      ['road',run.pos(m-24,-curb*.35,1.5),run.pos(m+6,-half,1)],
      ['far',run.pos(m+40,half+18,6),run.pos(m+40,-half,1)],
    ]
  },spillwayWay)
  const paths=[]
  for(const [name,p,q] of views){
    await page.evaluate(({p,q})=>{
      sim.jump({...sim.city.places[0],p:[p[0],p[2]],target:[q[0],q[2]]},
        {x:p[0],z:p[2],yaw:Math.atan2(q[0]-p[0],p[2]-q[2]),hour:14,pitch:Math.atan2(q[1]-p[1],Math.hypot(q[0]-p[0],q[2]-p[2])),fov:60})
    },{p,q})
    await settle(page)
    paths.push(await shot(page,dir,name))
  }
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({paths},null,1))
})
