import assert from 'node:assert/strict'
import {parentPort,workerData} from 'node:worker_threads'
import {indexedCityJson,runWorkers} from './headlessDom.mjs'
import {createHeadlessScene} from './headlessScene.mjs'
import {centre,Sight} from './cityFacts.mjs'
import {inside} from '../src/planar.ts'

// Prefer the survey positions. Search across the longest wall first, then
// around the other sides if a street is missing or the pavement is blocked.
function* candidates(survey,p,[cx,cz],height){
  yield* survey
  const edges=p.map(([x,z],i)=>{
    const [a,b]=p.at(i-1)
    return {length:Math.hypot(x-a,z-b),angle:Math.atan2(z-b,x-a)}
  })
  const {angle}=edges.sort((a,b)=>b.length-a.length)[0]
  const radius=Math.max(...p.map(([x,z])=>Math.hypot(x-cx,z-cz)))
  const distance=Math.max(18,height*1.15,radius*1.2)
  for(const scale of [1,.75,.5,1.3])for(const step of [0,8,2,10,-2,6,4,12,1,9,3,11,5,13,7,15]){
    const theta=angle+step*Math.PI/8
    yield {x:cx-distance*scale*Math.sin(theta),z:cz+distance*scale*Math.cos(theta)}
  }
}

function walk({world,district,player},sampleClearance,x,z,yaw){
  player.y=world.ground(x,z)
  district.update(x,z,yaw,0)
  district.queue=[]
  // Same 6 m halo as placeEarly, plus 2 m on either side of the camera.
  for(let i=Math.floor((x-8)/128);i<=Math.floor((x+8)/128);i++)
    for(let j=Math.floor((z-8)/128);j<=Math.floor((z+8)/128);j++)
      district.queue.push({i,j,lod:0,architecture:0,priority:0})
  district.load(Infinity)
  if(!player.free(x,z,false))return
  for(const angle of [yaw,yaw+Math.PI/2,yaw+Math.PI/4,yaw-Math.PI/4]){
    const dx=2*Math.cos(angle),dz=2*Math.sin(angle)
    const clearance={mode:'walk',from:[x-dx,z-dz],to:[x+dx,z+dz]}
    if(!sampleClearance(clearance,player).blocked)return clearance
  }
}

// A surveyed edge is indexed in the original footprint. Keep the first
// choice perpendicular to that wall, then try either side of the same view.
export function wallCandidates(p,edge,height){
  if(!Number.isInteger(edge)||edge<0||edge>=p.length)return []
  const [x,z]=p[edge],[a,b]=p[(edge+1)%p.length],width=Math.hypot(a-x,b-z)
  if(width<1)return []
  const turn=Math.sign(p.reduce((sum,[x,z],i)=>{
    const [a,b]=p[(i+1)%p.length]
    return sum+x*b-z*a
  },0))
  const dx=(a-x)/width,dz=(b-z)/width,focus=[(a+x)/2,(b+z)/2]
  const out=[]
  for(const k of [1.35,1.9,1,.8])for(const offset of [0,.55,-.55,.95,-.95]){
    const d=Math.max(18,height*k)
    out.push({x:focus[0]+d*(turn*dz+offset*dx),z:focus[1]+d*(-turn*dx+offset*dz),focus})
  }
  return out
}

async function plan({ways,poses,mode,edges}){
  const {sampleClearance,validateViews}=await import('./placeCapture.mjs')
  const scene=await createHeadlessScene(await indexedCityJson())
  const {buildingStyle}=await import('../src/buildingStyle.ts')
  const {world}=scene,roof=mode==='roof'
  const sight=new Sight({buildings:world.city.buildings,roads:[]})
  if(mode==='district'){
    const targets=ways.map(way=>world.city.buildings.find(b=>b.id===way))
    assert(targets.every(Boolean),'Missing district target')
    const [cx,cz]=centre(targets.map(b=>centre(b.p)))
    const target=world.height(cx,cz)+18
    const views=[]
    for(const d of [250,700,900,1600]){
      let found=false
      for(let j=0;j<32;j++){
        const yaw=(j%2?-1:1)*Math.ceil(j/2)*Math.PI/16
        const x=cx-d*Math.sin(yaw),z=cz+d*Math.cos(yaw)
        const clearance=walk(scene,sampleClearance,x,z,yaw)
        if(!clearance)continue
        const eyeM=d===250?108:48
        views.push({id:d===250?'district':'skyline-'+d,x,z,yaw,pitch:Math.atan2(target-scene.player.y-eyeM,d),eyeM,
          fov:d===250?65:40,hour:13,viewportWidth:960,viewportHeight:504,clearance})
        found=true
        break
      }
      assert(found,'No free district camera at '+d)
    }
    return views
  }
  const views=[]
  for(const way of ways){
    const b=world.city.buildings.find(b=>b.id===way)
    assert(b,'Unknown way '+way)
    const {rise,levels}=buildingStyle(b),height=rise*levels
    const center=centre(b.p)
    const target=b.p.reduce((s,p)=>s+world.height(...p),0)/b.p.length+height*(roof?1:.5)
    const nearby=sight.near(sight.walls,center,200).filter(n=>n!==b)
    const neighbors=new Sight({buildings:nearby,roads:[]})
    const survey=poses.filter(p=>p.id.startsWith('h'+way+'-'))
    const pair=[]
    const aimed=roof?[]:wallCandidates(b.p,edges[way],height)
    // A low shop annex can hide the base but leave the upper wall visible.
    // Only try this after clear views of the measured edge are exhausted.
    const upper=aimed.length?new Sight({buildings:nearby.filter(n=>{
      const style=buildingStyle(n)
      return style.levels*style.rise+2>height*.35
    }),roads:[]}):null
    const options=[...aimed,...aimed.map(c=>({...c,high:true})),...survey]
    for(const {x,z,focus=center,high} of candidates(options,b.p,center,height)){
      const [cx,cz]=focus
      const d=Math.hypot(cx-x,cz-z),yaw=Math.atan2(cx-x,z-cz)
      if(!Number.isFinite(d)||d<3||inside(x,z,b.p))continue
      if(high){
        if(neighbors.blocked([x,z],[(cx+x)/2,(cz+z)/2])||upper.blocked([x,z],focus))continue
      }else if(neighbors.blocked([x,z],focus))continue
      if(pair.some(v=>Math.hypot(v.x-x,v.z-z)<6||Math.cos(yaw-v.yaw)>Math.cos(Math.PI/12)))continue
      const clearance=walk(scene,sampleClearance,x,z,yaw)
      if(!clearance)continue
      const pitch=Math.atan2(target+(high?.22*height:0)-scene.player.y-(roof?56:1.64),d)
      pair.push({id:'h'+way+'-'+(pair.length+1),x,z,yaw,pitch,fov:60,hour:13,
        viewportWidth:1211,viewportHeight:636,...roof?{eyeM:56}:{},clearance})
      if(pair.length===2)break
    }
    assert(pair.length===2,'Need two clear angles for '+way+'. Supply custom poses.')
    views.push(...pair)
  }
  validateViews(views)
  return views
}

export async function planAngles(ways,poses,mode,edges={}){
  assert(['wall','roof','district'].includes(mode),'Expected wall, roof or district')
  assert(Array.isArray(ways)&&ways.length&&ways.every(Number.isSafeInteger)&&Array.isArray(poses),'Expected way IDs and poses')
  const [views]=await runWorkers(import.meta.url,[{placeAngles:true,ways,poses,mode,edges}])
  return views
}
if(workerData?.placeAngles)parentPort.postMessage(await plan(workerData))
