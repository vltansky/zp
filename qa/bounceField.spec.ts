import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DataUtils} from 'three'
import {World} from '../src/geography.ts'
import {bounceWindow,layers,probes,probeStep,traceBounce,windowSide,type Block,type BounceData} from '../src/bounceField.ts'
import {groundBounce} from '../src/bounceLight.ts'

const flat=()=>50
const read=(d:BounceData,x:number,z:number,layer:number)=>{
  const n=(layer*probes+Math.round((z-d.z)/probeStep))*probes+Math.round((x-d.x)/probeStep)
  const second=probes*probes*layers
  const f=(k:number)=>DataUtils.fromHalfFloat(d.texels[k])
  return {rgb:[0,1,2].map(c=>f(4*n+c)),toward:[0,1,2].map(c=>f(4*(second+n)+c)),grade:f(4*n+3)}
}
const box=(l:number,t:number,r:number,b:number,tint=0xffffff):Block=>({p:[[l,t],[r,t],[r,b],[l,b]],height:18,tint})
// An east-west street, 24 m wide, with the sun in the south at 45 degrees.
const north=box(30,86,220,100,0xff4040),south=box(30,124,220,138)
const sun=[0,Math.SQRT1_2,Math.SQRT1_2]

test('open ground reflects upward only and a low sun lights it less',()=>{
  const high=traceBounce(0,0,sun,flat,[],[]),low=traceBounce(0,0,[0,.2,Math.sqrt(.96)],flat,[],[])
  const a=read(high,128,128,2),b=read(low,128,128,2)
  assert.equal(high.base,50)
  assert.equal(a.grade,0)
  assert.ok(a.rgb[1]>.03&&a.rgb[1]<.1)
  assert.ok(a.toward[1]<0,'light arrives from below')
  assert.ok(Math.abs(a.toward[0])+Math.abs(a.toward[2])<.004)
  assert.ok(b.rgb[1]<a.rgb[1]*.4)
  // Ground never lights itself.
  const out=new Uint8Array(3)
  groundBounce(high,{count:1,getX:()=>128,getZ:()=>128},out)
  assert.deepEqual([...out],[0,0,0])
})

test('a sunlit wall lights the shaded side of its street with its own colour',()=>{
  const d=traceBounce(0,0,sun,flat,[north,south],[])
  // The north block faces the sun. Its light comes from smaller z.
  const {rgb:[r,g,b],toward}=read(d,128,116,4),luma=.2126*r+.7152*g+.0722*b
  assert.ok(r>.03&&r>2*g,`${r} ${g}`)
  assert.ok(toward[2]<-.2*luma,`${toward} ${luma}`)
  // The same street with the sun behind the north block stays dark.
  const away=traceBounce(0,0,[0,sun[1],-sun[2]],flat,[{...north,tint:0xffffff}],[])
  assert.ok(read(away,128,108,3).rgb[1]<r*.5)
})

test('winding order does not turn a wall inside out',()=>{
  const d=traceBounce(0,0,sun,flat,[north,south],[])
  const turned=traceBounce(0,0,sun,flat,[north,south].map(b=>({...b,p:[...b.p].reverse()})),[])
  const a=read(d,128,116,4).rgb[0],b=read(turned,128,116,4).rgb[0]
  assert.ok(Math.abs(a-b)<.004,`${a} ${b}`)
})

test('crowns shade the ground they stand over and neighbouring windows agree',()=>{
  const crowns=[]
  for(let x=60;x<200;x+=5)for(let z=60;z<200;z+=5)crowns.push([x,z,10,8] as const)
  const grove=traceBounce(0,0,sun,flat,[],crowns),bare=traceBounce(0,0,sun,flat,[],[])
  assert.ok(read(grove,128,128,2).rgb[1]<.5*read(bare,128,128,2).rgb[1])
  const near=traceBounce(0,0,sun,flat,[north,south],[]),moved=traceBounce(32,0,sun,flat,[north,south],[])
  for(const x of [112,128,144,160])for(let l=0;l<layers;l++)
    assert.deepEqual(read(near,x,112,l).rgb,read(moved,x,112,l).rgb)
})

test('the real city stays finite and physically bounded at every hour',()=>{
  const world=new World(JSON.parse(readFileSync('data/city.json','utf8')))
  // District packs carry both canopy encodings, which city.json leaves out.
  const [,,woodland]=JSON.parse(readFileSync('data/woodland.json','utf8'))[0]
  Object.assign(world.near(80,-472),{woodland,crowns:Buffer.from([20,30,0x69,200,90,0x2c]).toString('base64')})
  for(const [x,z] of [[80,-472],[410,-35],[2448,1407]])for(const y of [.08,.5,.95]){
    const across=Math.sqrt(1-y*y)
    const d=bounceWindow(world,{light:true,id:1,x:Math.round(x/32)*32-windowSide/2,z:Math.round(z/32)*32-windowSide/2,
      sun:[across*.6,y,-across*.8]})
    let most=0
    for(let n=0;n<probes*probes*layers;n++)for(let c=0;c<3;c++){
      const v=DataUtils.fromHalfFloat(d.texels[4*n+c])
      assert.ok(v>=0)
      most=Math.max(most,v)
    }
    assert.ok(most>.005&&most<.4,String(most))
  }
})
