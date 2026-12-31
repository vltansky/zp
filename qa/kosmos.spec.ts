import assert from 'node:assert/strict'
import {test} from 'node:test'
import {buildingStyle} from '../src/buildingStyle.ts'
import {isDrive} from '../src/geography.ts'
import {schools} from '../src/schoolSites.ts'
import {importSource} from './mount.mjs'
import {surveyWorld} from './surveyWorld.ts'

const {world}=surveyWorld
const building=(id:number)=>world.city.buildings.find(b=>b.id===id)!

test('Kosmichna stays open past 98, the merge and the shopping centre',()=>{
  for(const id of [163063849,163063850,163063853,516078575,30909483,839905243,1115165787]){
    const road=world.city.roads.find(r=>r.id===id)!
    const drive=id!==1115165787
    assert.equal(isDrive(road),drive)
    for(const [i,[x,z]] of road.p.slice(1).entries()){
      const [u,v]=road.p[i],n=Math.ceil(Math.hypot(x-u,z-v)/2)
      for(let j=0;j<=n;j++)assert.ok(!world.wall(u+(x-u)*j/n,v+(z-v)*j/n,drive?.95:.38),[id,i,j].join())
    }
  }
  for(const id of [195056869,300505633])assert.equal(world.city.areas.filter(a=>a.id===-id&&a.use==='forecourt').length,1)
  assert.equal(schools.get(195056875),80)
  assert.equal(schools.get(195056876),7)
  assert.equal(buildingStyle(building(195056699)).levels,14)
})

test('119 faces the southwest apron at every LOD, with no shop lettering or ground obstruction',async()=>{
  const {probe}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {batches} from './src/masonry.ts'
    import {clockwise} from './src/storefronts.ts'
    export function probe(building,lod,top){
      const b=batches(),ring=clockwise(building.p)
      const ok=buildingHooks.get(building.id).facade({b,building,ring,bottom:-1,top,y:0,lod})
      const xyz=b.plain.positions
      return {ok,sign:b.sign.positions.length,n:xyz.length,peak:Math.max(...xyz.filter((_,i)=>i%3===1))}
    }`)
  const mall=building(300505633),s=buildingStyle(mall),top=s.levels*s.rise+.66
  const count=[]
  for(const lod of [0,1,2]){
    const m=probe(mall,lod,top)
    assert.ok(m.ok&&m.peak>top+.95)
    assert.equal(m.sign,0)
    count.push(m.n)
    for(const id of [195056869,195056695,195056699,195056858,195056859,195056866,195056867,195056868,195056870,195056698]){
      const r=probe(building(id),lod,40)
      assert.ok(!r.ok&&r.peak>40,String(id))
    }
  }
  assert.ok(count[0]>count[1]&&count[1]>count[2])
  const [[x,z],...rest]=mall.p,[u,v]=rest.at(-1)!,w=Math.hypot(u-x,v-z)
  for(let d=1;d<19;d+=.5){
    const t=.45-6/w
    assert.ok(!world.wall(x+(u-x)*t-(v-z)*d/w,z+(v-z)*t+(u-x)*d/w,.4))
  }
})
