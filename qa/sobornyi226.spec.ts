import {buildingStyle} from '../src/buildingStyle.ts'
import {applyFloorGuesses} from '../src/floorGuess.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {importSource} from './mount.mjs'
import type {City,Point} from '../src/types.ts'
import {surveyWorld} from './surveyWorld.ts'

const {World,shopfronts,buildBuildings,onFrontage}=await importSource(`
  export {World} from './src/geography.ts'
  export {shopfronts} from './src/storefronts.ts'
  export {buildBuildings} from './src/buildings.ts'
  export {onFrontage} from './src/frontageSurvey.ts'
`)
const city:City=surveyWorld.city
const malls=city.buildings.filter(b=>b.shop==='mall')
const world=surveyWorld.world
const hall=malls.find(b=>b.id===163553759)!

test('Sobornyi 226 keeps the 2015 shops and a walkable forecourt up to the verge',()=>{
  assert.deepEqual(shopfronts.get(hall).get(hall.p[0]).map(s=>s.name).sort(),['Банк Південний','Эльдорадо'])
  const [[x,z],,,[endX,endZ]]=hall.p
  const w=Math.hypot(endX-x,endZ-z),u=(endX-x)/w,v=(endZ-z)/w
  for(let s=1;s<w;s+=.5){
    const point=(d:number):Point=>[x+u*s-v*d,z+v*s+u*d]
    assert.ok(world.wall(...point(.02),.24))
    assert.ok(!world.wall(...point(1),.24))
    for(const d of [.5,5,9.7])assert.ok(onFrontage(...point(d)))
    assert.ok(!onFrontage(...point(11)))
  }
})

test('Aurora has five customer floors within the original parapet',()=>{
  const mall=structuredClone(world.city.buildings.find(b=>b.id===300598215)!)
  applyFloorGuesses([mall])
  const {levels,rise}=buildingStyle(mall)
  assert.equal(levels,5)
  assert.equal(levels*rise+.66,23)
})

test('both avenue malls keep their ground-floor curtain walls through all LODs',()=>{
  // All other shop=mall outlines in the city extract. A new mall needs a review.
  const other=[60908531,118934176,199519495,235295090,312042813,378959351,768655275,
    1367410059,154151550,890644042,154157904,300628699,311086751,1482253614,200028071,112565554,112619600,112619603,113385785]
  const reviewed=malls.filter(b=>!other.includes(b.id))
  assert.deepEqual(reviewed.map(b=>b.id),[163553759,300598215])
  for(const b of reviewed)for(const lod of [0,1,2]){
    const model=buildBuildings([b],()=>0,lod)
    for(const edge of b===hall?[0]:[2,4,5]){
      const [x,z]=b.p[edge],[tx,tz]=b.p[(edge+b.p.length-1)%b.p.length]
      const w=Math.hypot(tx-x,tz-z),u=(tx-x)/w,v=(tz-z)/w
      const covered=new Set<number>()
      model.traverse(m=>{
        if(m.material?.name!=='glass')return
        const a=m.geometry.attributes.position.array
        for(let i=0;i<a.length;i+=12){
          const y=a[i+1],top=a[i+7]
          if(y>1.4||top<1.4)continue
          const dx=a[i]-x,dz=a[i+2]-z,depth=u*dz-v*dx
          if(depth<0||depth>.6)continue
          const start=u*dx+v*dz,end=u*(a[i+3]-x)+v*(a[i+5]-z)
          for(let k=Math.ceil(start*10);k<end*10&&k<w*10;k++)if(k>=0)covered.add(k)
        }
      })
      assert.ok(covered.size>w*8.5,`${b.number} edge ${edge} LOD ${lod}: ${covered.size/10} of ${w} m`)
    }
  }
})
