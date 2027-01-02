// Chrome check for road bridges raised over the streets they cross (issue #20).
// Usage: node qa/roadOverpasses.mjs [out-dir] [standalone.html]
// Frames each lifted crossing from the street below and from the side, then
// puts the player under the deck and checks it stays at street level.
import assert from 'node:assert/strict'
import {withBrowser,openGame,settle,jumpTo,shot} from './harness.mjs'

const dir=process.argv[2]??'dist/road-overpasses'
const file=process.argv[3]
// Crossing points of the deck centreline with the street centreline, with the
// street direction, from roadCrossings() in src/roadOverpasses.ts.
const crossings=[
  {id:'velychara',x:-1409.85,z:313.4,dir:[-.322,.947]},
  {id:'sichi',x:-2534.6,z:1107.2,dir:[.573,.819]},
  {id:'naukovoho-mistechka',x:-2342.9,z:974.9,dir:[.366,.931]},
  {id:'west-ramp-street',x:-2435,z:1008.4,dir:[-.597,-.802]},
  {id:'west-pair',x:-3278.28,z:3963.23,dir:[-0.680,0.733]},
  {id:'khortytsia-approach',x:-1168.8,z:712.9,dir:[.912,-.409]},
]
const heading=([px,pz],[tx,tz])=>Math.atan2(tx-px,pz-tz)

await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file,viewport:{width:1280,height:800}})
  await page.evaluate(()=>document.body.classList.add('clean'))
  // Every crossing is shot before the verdict, so a failing build still leaves a full set.
  const failures=[]
  for(const c of crossings){
    for(const [view,back,side,pitch] of [['street',34,0,.1],['side',8,40,.02]]){
      const p=[c.x-c.dir[0]*back+c.dir[1]*side,c.z-c.dir[1]*back-c.dir[0]*side],target=[c.x,c.z]
      await jumpTo(page,{id:'overpass-'+c.id,name:c.id,current:'',note:'',p,target},{yaw:heading(p,target),pitch,fov:62})
      await shot(page,dir,c.id+'-'+view)
    }
    // Stand under the deck on the street. Ground and rails must use the
    // street level, not snap the walker onto the deck above.
    const state=await page.evaluate(({x,z})=>{
      const p=sim.player,road=sim.world.height(x,z)
      p.x=x;p.z=z;p.y=road
      return {road,free:p.free(x,z,false),drive:p.free(x,z,true,p.yaw),obstacle:p.obstacle(x,z,.93)}
    },c)
    await settle(page,{frames:20,glazing:false})
    const y=await page.evaluate(()=>sim.player.y)
    if(!state.free||!state.drive)failures.push(c.id+' blocked under the deck '+JSON.stringify(state))
    if(Math.abs(y-state.road)>1)failures.push(c.id+' lifted onto the deck: '+y.toFixed(2)+' over '+state.road.toFixed(2))
  }
  assert.deepEqual(failures,[])
  assert.deepEqual(errors,[])
})
console.log('road overpasses ok, shots in',dir)
