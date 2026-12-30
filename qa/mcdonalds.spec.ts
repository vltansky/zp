import {surveyWorld} from './surveyWorld.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {walls} from '../src/storefronts.ts'

const {city,world}=surveyWorld
const building=city.buildings.find(b=>b.id===428980449)!
const faces=walls(building)

test('Sobornyi 218-A has the street façades used by the dining room and entrance',()=>{
  assert.equal(faces.length,8)
  assert.equal(building.levels,2)
  assert.ok(faces[0].length>37&&faces[0].length<38)
  assert.ok(faces[7].length>13&&faces[7].length<14)
  assert.deepEqual(faces[7].a,[-410.64,-934.4])
  assert.deepEqual(faces[7].end,faces[0].a)
  const base=building.p.reduce((sum,p)=>sum+world.height(...p),0)/building.p.length-.33
  assert.ok(Math.abs(world.ground(-405.45,-929.975)-base)<.12)
})

test('a walker reaches the double doors from Sobornyi and stops at the glass',()=>{
  const {a,end,length}=faces[7]
  const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length
  for(const offset of [-.55,.55]){
    const x=a[0]+(length/2+offset)*u,z=a[1]+(length/2+offset)*v
    for(const d of [7,3,1,.5])assert.ok(!world.wall(x-v*d,z+u*d,.3))
    assert.ok(world.wall(x-v*.2,z+u*.2,.3))
  }
})

test('the McDrive speaker follows its own kerb height on the single order lane',async()=>{
  const {importSource}=await import('./mount.mjs')
  const {driveAt}=await import('../src/restaurantCourt.ts')
  const {mcDrive}=await importSource("export {mcDrive} from './src/mcDrive.ts'")
  const [x,z]=driveAt(6.5,2.53)
  const speaker=(u:number,v:number)=>Math.hypot(u-x,v-z)<.8
  for(const lod of [0,1,2]){
    let top=-Infinity
    const letters:[number,number][]=[]
    const batch={vertex(u:number,h:number,v:number){
      if(speaker(u,v))top=Math.max(top,h)
    },quad(){}}
    const sign={vertex(u:number,h:number,v:number){
      if(speaker(u,v)&&h>3.12&&h<3.6)letters.push([u,v])
    },quad(){}}
    mcDrive({plain:batch,sign},(u:number,v:number)=>speaker(u,v)?2:0,lod)
    assert.equal(letters.length,4)
    const [[a,b],[c,d]]=letters,[px,pz]=driveAt(1,0)
    assert.ok((c-a)*(pz-b)-(d-b)*(px-a)>0,'speaker faces the approaching driver')
    assert.ok(Math.abs(top-4)<.01,`speaker top at LOD ${lod}: ${top}`)
  }
})
