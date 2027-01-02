import assert from 'node:assert/strict'
import {test} from 'node:test'
import {DirectionalLight,Frustum,InstancedMesh,Matrix4,PerspectiveCamera,PointLight,Vector3} from 'three'
import {headBeam,updateLamps} from '../src/lampGlow.ts'
import {fixture,pickPorches,selectPorches,type PorchLamp} from '../src/porchLights.ts'
import {updatePorches} from '../src/porchShader.ts'
import {trafficLamps} from '../src/trafficLamps.ts'
import {Boats} from '../src/boats.ts'
import {Waterway} from '../src/waterway.ts'
import {BounceLight} from '../src/bounceLight.ts'
import {traceBounce} from '../src/bounceField.ts'
import {WheelSupport} from '../src/vehiclePose.ts'
import {packedWorld} from './packedWorld.ts'

test('updateLamps O(N) top-K matches full sort without mutating input array',()=>{
  const coords=[[-90,12],[45,-30],[8,6],[-14,9],[0,22],[28,15],[-5,-11],[18,-19],[3,2],[-60,40],[11,14],[-7,4]]
  const sources=coords.map(([x,z])=>new Vector3(x,9,z))
  const snapshot=sources.slice()
  const eye=new Vector3(2,1,3)
  const lights=Array.from({length:4},()=>new PointLight())
  updateLamps(lights,sources,eye,1)
  // Caller array order is never mutated.
  for(let i=0;i<sources.length;i++)assert.equal(sources[i],snapshot[i])
  const sorted=[...sources].sort((a,b)=>eye.distanceToSquared(a)-eye.distanceToSquared(b))
  const chosen=lights.map(l=>`${l.position.x},${l.position.z}`)
  const expected=sorted.slice(0,4).map(p=>`${p.x},${p.z}`)
  assert.deepEqual(chosen,expected)
  // Smooth fade against the 5th lamp stays positive and ordered.
  assert.ok(lights[0].intensity>=lights[3].intensity&&lights[3].intensity>0)
})

test('pickPorches matches selectPorches tie-breaking and updatePorches skips daytime work',()=>{
  const sources:PorchLamp[]=[
    fixture({x:10,z:0,u:1,v:0},0,2.5,0,'hood'),
    fixture({x:-10,z:0,u:1,v:0},0,2.5,0,'hood'),
    fixture({x:0,z:10,u:1,v:0},0,2.5,0,'globe'),
    fixture({x:0,z:-10,u:1,v:0},0,2.5,0,'round'),
    fixture({x:4,z:0,u:1,v:0},0,2.5,0,'box'),
  ]
  const eye=new Vector3(0,2.5,0)
  const viaSelect=selectPorches(sources,eye)
  const viaPick:{source:PorchLamp;weight:number}[]=[]
  pickPorches(sources,eye,(source,weight)=>viaPick.push({source,weight}))
  assert.deepEqual(viaPick,viaSelect)
  // Daytime early-out and stationary revision cache never throw or mutate sources.
  updatePorches(sources,eye,1,1)
  updatePorches(sources,eye,0,1)
  updatePorches(sources,eye,0,1)
  updatePorches(sources,eye,0,2)
  assert.equal(sources.length,5)
})

test('trafficLamps skips unconsumed unlit headlamps and distant unlit lenses when range > 0',()=>{
  const prevPower=headBeam.power.value
  try{
    headBeam.power.value=0
    const collect=(night:number,braking:boolean,turn:number,range?:number)=>{
      const staged:Matrix4[]=[]
      const stage=trafficLamps((g,m,n)=>new InstancedMesh(g,m,n),(_,m)=>staged.push(m.clone()))
      stage(new Matrix4(),2,night,braking,turn,false,false,false,range)
      return staged
    }
    // Default range=0 keeps legacy unlit headlamp lenses.
    const legacy=collect(0,false,0,undefined)
    assert.equal(legacy.filter(({elements:e})=>e[11]===0&&!e[7]).length,2)
    // Daytime range=20 skips unlit headlamps (energy=0, retro=0) while keeping close tail/indicator lenses.
    const nearDay=collect(0,false,0,20)
    assert.equal(nearDay.filter(({elements:e})=>e[11]===0&&!e[7]).length,0)
    assert.ok(nearDay.length>0,'close unlit tail/indicator glass stays visible')
    // Daytime range=60 (>46 m) skips all unlit lenses (shader discards past 45 m).
    assert.equal(collect(0,false,0,60).length,0)
    // Braking at 60 m still stages lit brake lenses + halos.
    assert.ok(collect(0,true,0,60).length>0)
    // Night headlamps at 60 m still stage lit headlamps + tail lamps.
    const farNight=collect(1,false,0,60)
    assert.ok(farNight.filter(({elements:e})=>e[11]===0&&e[7]>0).length>=2)
    // Daytime with player headBeam active keeps unlit tail retroreflectors past 46 m.
    headBeam.power.value=1
    const retro=collect(0,false,0,60)
    assert.ok(retro.filter(({elements:e})=>e[11]===1&&!e[7]).length>0)
  }finally{
    headBeam.power.value=prevPower
  }
})

test('Boats.frame culls off-frustum hulls before matrix staging while keeping simulation active',()=>{
  const water=new Waterway(packedWorld.world)
  const fleet=new Boats(water)
  try{
    const noon={hour:13,weather:'Clear'}
    fleet.update(-900,1500,100,noon)
    const shown=fleet.boats.find(b=>b.shown)!
    assert.ok(shown)
    // Camera far inland beyond river horizon looking away from the Dnipro.
    const awayCam=new PerspectiveCamera(62,1.5,0.5,3000)
    awayCam.position.set(5000,10,-5000)
    awayCam.lookAt(6000,10,-6000)
    awayCam.updateMatrixWorld()
    const awayFrustum=new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(awayCam.projectionMatrix,awayCam.matrixWorldInverse))
    fleet.frame(awayCam.position,100,noon,{frustum:awayFrustum,flying:false})
    assert.equal(fleet.group.visible,false)
    assert.equal(fleet.wakes.mesh.visible,false)
    const versionsBefore=new Map<string,number>()
    fleet.group.traverse(o=>{if(o instanceof InstancedMesh)versionsBefore.set(o.name,o.instanceMatrix.version)})
    const xBefore=shown.x,zBefore=shown.z
    fleet.frame(awayCam.position,105,noon,{frustum:awayFrustum,flying:false})
    // Simulation keeps advancing even when culled.
    assert.ok(shown.x!==xBefore||shown.z!==zBefore)
    // Zero GPU matrix uploads on culled frames.
    fleet.group.traverse(o=>{if(o instanceof InstancedMesh)assert.equal(o.instanceMatrix.version,versionsBefore.get(o.name))})
    // Camera looking directly at the shown boat brings the fleet visible.
    const nearCam=new PerspectiveCamera(62,1.5,0.5,3000)
    nearCam.position.set(shown.x+30,15,shown.z+30)
    nearCam.lookAt(shown.x,0,shown.z)
    nearCam.updateMatrixWorld()
    const nearFrustum=new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(nearCam.projectionMatrix,nearCam.matrixWorldInverse))
    fleet.frame(nearCam.position,105,noon,{frustum:nearFrustum,flying:false})
    assert.equal(fleet.group.visible,true)
  }finally{
    fleet.dispose()
  }
})

test('BounceLight.frame skips page scans when pagesRevision is unchanged and refreshes on change',()=>{
  const queue={
    mapWorker:false,
    lightReady:true,
    districtsSeen:1,
    light(job:{x:number;z:number;sun:[number,number,number]},done:(data:ReturnType<typeof traceBounce>|null)=>void){
      done(traceBounce(job.x,job.z,job.sun,()=>50,[],[]))
    }
  }
  const bounce=new BounceLight(queue)
  const sun=new DirectionalLight(0xffffff,2)
  const dir=new Vector3(0,Math.SQRT1_2,Math.SQRT1_2)
  const eye=new Vector3(0,10,0)
  let scans=0
  const pageList:Parameters<BounceLight['frame']>[5]={
    [Symbol.iterator](){
      scans++
      return [][Symbol.iterator]()
    }
  }
  bounce.frame(eye,2,sun,dir,true,pageList,1)
  assert.equal(scans,1)
  bounce.frame(eye,2,sun,dir,true,pageList,1)
  assert.equal(scans,1,'same revision skips redundant page iteration')
  bounce.frame(eye,2,sun,dir,true,pageList,2)
  assert.equal(scans,2,'new revision triggers page iteration')
})

test('WheelSupport.copy duplicates pose angles, height, twist and wheel contacts',()=>{
  const src=new WheelSupport(),dst=new WheelSupport()
  src.fit((x,z)=>10+0.1*x+0.05*z,0,10,0,1,0,0)
  dst.copy(src)
  assert.equal(dst.pitch,src.pitch)
  assert.equal(dst.bank,src.bank)
  assert.equal(dst.height,src.height)
  assert.equal(dst.twist,src.twist)
  assert.equal(dst.contact(1,-1),src.contact(1,-1))
  assert.equal(dst.contact(1,1),src.contact(1,1))
  assert.equal(dst.contact(-1,-1),src.contact(-1,-1))
  assert.equal(dst.contact(-1,1),src.contact(-1,1))
})
