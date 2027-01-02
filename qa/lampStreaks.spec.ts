import {afterEach,test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PerspectiveCamera} from 'three'
import {coatLamps,lampHidden,lampPoles,lampRank,roadStreaks,streakHead,streakSlots,streakUniforms,updateLampStreaks} from '../src/lampStreaks.ts'
import {nightPower} from '../src/lampGlow.ts'

type Streets=Parameters<typeof updateLampStreaks>[2]
const block=(p:[number,number][],height:number)=>({height:()=>0,near:()=>({walls:[{p,height}]})}) as unknown as Streets
const open=block([],0)
const lamps=streakUniforms.streakLamps.value
const facing=(x:number,z:number)=>{
  const camera=new PerspectiveCamera()
  camera.position.set(x,1.7,z)
  camera.updateMatrixWorld()
  return camera
}
// Ten poles ahead of a camera that looks along -z.
const street=Array.from({length:10},(_,i)=>[4,9,-15-25*i,140]).flat()
afterEach(()=>{nightPower.value=0;updateLampStreaks([],facing(0,0),open)})

test('a lamp ahead outranks the same lamp behind the camera',()=>{
  assert.equal(lampRank(0,-40,0,-1),40)
  assert.ok(lampRank(0,40,0,-1)>100)
  assert.ok(lampRank(30,0,0,-1)>30)
})

test('the heads of one pole share a streak and the road lamp leads it',()=>{
  const poles=lampPoles([1,6,0,-26,0,9,0,140,2,6,0,-26,30,9,0,140,400,9,0,140],0,0,130)
  assert.deepEqual(poles.map(p=>[p.x,p.y,p.power]),[[0,9,1],[30,9,1]])
})

test('the nearest lamps ahead fill the slots and the last one fades out',()=>{
  nightPower.value=1
  updateLampStreaks(street,facing(0,0),open)
  const lit=lamps.filter(l=>l.w>.01)
  assert.ok(lit.length>=4&&lit.length<=streakSlots)
  assert.equal(lamps[0].z,-15)
  assert.equal(lamps[0].w,1)
  for(let i=1;i<lit.length;i++)assert.ok(lit[i].w<=lit[i-1].w)
})

test('driving down a street never switches a lamp on or off in one step',()=>{
  nightPower.value=1
  const weights=()=>new Map(lamps.filter(l=>l.w).map(l=>[l.z,l.w]))
  updateLampStreaks(street,facing(0,0),open)
  for(let z=0,before=weights();z>-200;z-=.5){
    updateLampStreaks(street,facing(0,z),open)
    const now=weights()
    for(const key of new Set([...before.keys(),...now.keys()])){
      const change=Math.abs((now.get(key)??0)-(before.get(key)??0))
      assert.ok(change<.16,`lamp ${key} jumps by ${change} at ${z}`)
    }
    before=now
  }
})

test('a house hides the lamp behind it, a low wall does not',()=>{
  const lamp={x:0,y:9,z:-40},across:[number,number][]=[[-10,-20],[10,-20],[10,-25],[-10,-25]]
  assert.equal(lampHidden(block(across,12),0,1.7,0,lamp),true)
  assert.equal(lampHidden(block(across,2),0,1.7,0,lamp),false)
  assert.equal(lampHidden(open,0,1.7,0,lamp),false)
  nightPower.value=1
  updateLampStreaks([0,9,-40,140],facing(0,0),block(across,12))
  assert.ok(lamps[0].w>0&&lamps[0].w<=1e-4)
})

test('at dusk a streak is weaker than the light of its lamp',()=>{
  nightPower.value=.4
  updateLampStreaks(street,facing(0,0),open)
  assert.ok(Math.abs(lamps[0].w-.4)<1e-6)
})

test('by day the list is empty and the loops stop at the first lamp',()=>{
  nightPower.value=1
  updateLampStreaks(street,facing(0,0),open)
  nightPower.value=0
  updateLampStreaks(street,facing(0,0),open)
  assert.ok(lamps.every(l=>l.w===0))
  for(const code of [roadStreaks('1.','.3'),coatLamps]){
    assert.match(code,/nightPower>\.001&&streakLamps\[0\]\.w>0\./)
    assert.match(code,/if\(lamp\.w<=0\.\)break;/)
    // The ground already binds nearly every sampler a phone allows.
    assert.doesNotMatch(code+streakHead,/sampler|texture/)
  }
})

test('the strongest mirror of a lamp lies on the road between it and the eye',()=>{
  // The numbers of the shader for one lamp 60 m ahead and 9 m up.
  const streak=(z:number,x=0,lobe=.3)=>{
    const beam=[0-x,9,-60-z],eye=[0-x,1.7,0-z],unit=(v:number[])=>v.map(c=>c/Math.hypot(...v))
    const b=unit(beam),e=unit(eye),h=unit(b.map((c,i)=>c+e[i])),rise=h[1]**2,meet=b[0]*h[0]+b[1]*h[1]+b[2]*h[2]
    return (.04+.96*(1-meet)**5)*Math.exp((1-1/rise)/lobe**2)/(rise**2*meet**2)*b[1]/(Math.hypot(...beam)**2+400)
  }
  const near=streak(-3),middle=streak(-16),under=streak(-58)
  assert.ok(middle>near*2&&middle>under*5)
  // It is long towards the eye and narrow across.
  assert.ok(streak(-16,5)<middle*.5&&streak(-26)>middle*.5)
})

test('the road and the cars bind the same lamps',()=>{
  const read=(name:string)=>readFileSync(new URL(`../src/${name}.ts`,import.meta.url),'utf8')
  assert.match(read('surface'),/Object\.assign\(shader\.uniforms,streakUniforms\)/)
  assert.match(read('surface'),/\$\{streakHead\}/)
  assert.match(read('carFinish'),/streakUniforms,\{nightPower\}/)
  assert.match(read('carFinish'),/\$\{coatLamps\}/)
  assert.match(read('main'),/updateLampStreaks\(district\.heads,cam,world\)/)
})

test('a low beam keeps its far end above a rising road',()=>{
  const cars=readFileSync(new URL('../src/movingCars.ts',import.meta.url),'utf8')
  assert.match(cars,/customProgramCacheKey=\(\)=>'dipped-footprint'/)
  assert.match(cars,/if\(closer\.w>0\.&&gl_Position\.w>0\.\)gl_Position\.z=/)
})
