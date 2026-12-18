import narrow from './narrowViews.json' with {type:'json'}
import frontages from './frontageSurveyViews.json' with {type:'json'}
import parkPlay from './parkPlayViews.json' with {type:'json'}
import yards from './yardViews.json' with {type:'json'}
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import college from './collegeViews.json' with {type:'json'}
import verges from './vergeViews.json' with {type:'json'}
import views from './prospectViews.json' with {type:'json'}

const [folder,file='dist/Zaporizhzhia.html']=process.argv.slice(2)
assert.ok(folder)
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[],report=[]
try{
  const page=await browser.newPage({viewport:{width:1120,height:680}})
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(pathToFileURL(file).href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>4)
  const routes=['vernLane','bel','belLane','voliWalk','glorySouth','polyWalk'].map(id=>views.find(v=>v.id===id))
  // Follow the surveyed path under each new canopy. Static walks isolate
  // permanent obstructions from the moving pedestrians in the drive survey.
  for(const id of ['v1p797316762','v2p797316762','v1p1436222592','v1p162941904','v2p162941904','v1p162946561']){
    const view=views.find(v=>v.id===id)
    assert.ok(view,id)
    routes.push({...view,staticOnly:true})
  }
  // The view toward the towers crosses a concrete bollard. Walk the
  // parallel line on the fountain side as a separate clearance check.
  routes.push({...routes.find(v=>v.id==='polyWalk'),id:'polyClear',z:-437})
  routes.push({id:'festival',x:2056,z:1306,yaw:1.15,pitch:0,fov:68,hour:14})
  // Walk along the rim, the diagonal through Pioneers and the outer
  // path at the trade union square after nearby blockers have loaded.
  for(const [id,x,z,yaw] of [
    ['platformClear',5659,5069,-1.32],
    ['terminalClear',5590,5052,1.83],
    ['memoryNorthClear',558,-115,2.256],
    ['memorySouthClear',523.15,-85,2.224],
    ['festClear',2131.73,1324.26,2.251],
    ['pionClear',5467.75,4386.9,2.445],
    ['profClear',2432.71,944.23,-2.448]
  ])routes.push({id,x,z,yaw,pitch:0,fov:68,hour:14})
  // Test the same hill on parallel lines. The ascent is walkable, but
  // the line through the figure must end just short of the stone itself.
  for(const [id,x,z,yaw] of [
    // These parallel paths cross different parts of the memorial grounds.
    // Keep the gap between the bowl and the obelisk traversable.
    ['unityThrough',-2901.21,-1227.48,-.33],
    ['unityEastRise',-2857.51,-1213.72,-.15],
    ['museumCourtClear',-2880,-1179,Math.PI],
    ['alexRailClear',5607.36,3276.46,-.33356],
    ['alexHallClear',5553.22,3120.88,-.329],
    ['baidaAcross',2333,1255,2.247],
    ['vernAcross',3322,2124,Math.PI/2],
    ['metalAcross',-1248.9,-1182,Math.PI/2],
    ['voliGap',4949.5,3767.4,2.44],
    ['maternalWall',-2425.3,-2834.3,-2.487],
    ['beaconPass',158.04,4255.3,0],
    ['barrowSide',173.5,4232.1,0],['barrowFigure',171.54,4232.1,0],
    ['lapidaryCross',165.41,4100.67,-1.072],['ringExit',-1300.45,-1246.4,0]
  ])routes.push({id,x,z,yaw,pitch:0,fov:68,hour:14,staticOnly:true})
  // Parallel approaches from the lawn must stop at the pedestal but
  // continue beyond it on the side path, even after streaming in.
  for(const offset of [0,8.9]){
    const yaw=.65,dx=Math.sin(yaw),dz=Math.cos(yaw)
    routes.push({id:offset?'kombatPath':'kombatBase',yaw,pitch:0,fov:60,hour:14,staticOnly:true,
      x:704.73-12*dx+offset*dz,z:-209.84+12*dz+offset*dx})
  }
  // Use both banks of the widened approach so a trunk cannot close a side lane.
  for(const side of [-1,1])routes.push({id:side<0?'tbiliskaNorth':'tbiliskaSouth',
    x:-693.32,z:1186.34+side*2.2,yaw:Math.atan2(25.21,3.2),pitch:0,fov:68,hour:14,staticOnly:true})
  // Cross the displaced canopy peaks in both directions with fixed blockers.
  for(const view of frontages)if(!view.id.endsWith('Side'))routes.push({...view,staticOnly:true})
  for(const view of parkPlay)if(view.id!=='parkPlaySwing')routes.push({...view,staticOnly:true})
  for(const view of yards)if(!view.id.endsWith('Side'))routes.push({...view,staticOnly:true})
  for(const view of verges)routes.push({...view,staticOnly:true})
  // Follow the sidewalk axes on both banks of Peremohy and across
  // the frontage. Side views in the photo set point into the road.
  for(const v of college)if(v.id.startsWith('road-')&&!v.id.endsWith('-side'))routes.push({...v,staticOnly:true})
  // Check both sides of the wide garden approach and the radial
  // paths directly after streaming in the additional canopy.
  for(const [id,x,z,dx,dz] of [
    ['unionRight',2447.22,956.82,-24.16,29.62],
    ['unionNorth',2461.82,926.46,19.83,-26.25],
    ['unionWest',2432.29,940.98,-44.49,-.61],
    ['unionEast',2468.03,936.30,48.71,-6.18],
    ['unionVerge',2339.72,999.33,72.77,57.85]
  ])routes.push({id,x,z,yaw:Math.atan2(dx,-dz),pitch:0,fov:68,hour:14,staticOnly:true})
  // End against the wall between paired columns, not against the rail or the first tread.
  for(const offset of [-3.12,3.12]){
    const u=.63247743,v=.77457879
    routes.push({id:'znuDoor'+(offset<0?'Left':'Right'),x:5365.92+u*offset-v*12,z:3351.03+v*offset+u*12,
      yaw:Math.atan2(v,u),pitch:0,fov:68,hour:14,staticOnly:true})
  }
  // Use the same sidewalk axis in both directions to catch a trunk
  // intruding into the walk on either side of the photographed verge.
  for(const view of narrow)routes.push({...view,staticOnly:true})
  for(const v of routes){
    const start=await page.evaluate(v=>{
      const {jump,city,stats}=sim
      sim.ui.traffic=!v.staticOnly
      jump({...city.places[0],p:[v.x,v.z],target:[v.x+Math.sin(v.yaw),v.z-Math.cos(v.yaw)]},v)
      return stats.frames
    },v)
    // Collision meshes stream after the jump. A walk on an empty page
    // cannot detect a trunk or a bench blocking a path.
    await page.waitForFunction(f=>sim.stats.frames>f+5&&!sim.district.queue.length,start)
    const result=await page.evaluate(()=>{
      const {player:p,stats}=sim
      const from=[p.x,p.z]
      const initial=p.y
      let peak=initial
      for(let i=0;i<600;i++){
        p.tick(1/60,1,0,false,false,false)
        peak=Math.max(peak,p.y)
      }
      p.speed=p.side=0
      return {from,gain:peak-initial,to:[p.x,p.z],metres:Math.hypot(p.x-from[0],p.z-from[1]),
        free:p.free(p.x,p.z),walking:!p.drive,frame:stats.frames}
    })
    await page.waitForFunction(f=>sim.stats.frames>f+5&&!sim.district.queue.length,result.frame)
    await page.screenshot({path:folder+'/'+v.id+'.png'})
    console.log(v.id,result.metres,result.free)
    const expected=v.id.startsWith('znuDoor')
      ? result.metres>11&&result.metres<12.1&&result.gain>.65
      : v.id==='kombatBase'
      ? Math.abs(result.metres-10.4)<.15
      : v.id==='polyWalk'
      ? Math.hypot(result.to[0]-107.06,result.to[1]+434.94)<.35
      : v.id==='barrowFigure'
        ? result.gain>1.9&&Math.abs(result.to[1]-4222.93)<.15
        : result.metres>=17&&(v.id!=='barrowSide'||result.gain>1.6)
    const occupied=await page.evaluate(()=>{
      const {player:p,foot}=sim
      return foot.obstacle(p.x+Math.sin(p.yaw)*.1,p.z-Math.cos(p.yaw)*.1,.32)
    })
    // Reference frames freeze pedestrians. Only a verified contact may
    // enqueue a second pass. It must meet the same distance with all
    // permanent blockers present, and cannot itself trigger another retry.
    const crowdStop=!expected&&!v.staticOnly&&v.id!=='polyWalk'&&occupied
    if(crowdStop)routes.push({...v,id:v.id+'Static',staticOnly:true})
    report.push({id:v.id,...result,crowdStop})
    if(!result.walking||!result.free||(!expected&&!crowdStop))errors.push(v.id)
  }
  await writeFile(folder+'/walk.json',JSON.stringify({report,errors},null,2))
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
}
