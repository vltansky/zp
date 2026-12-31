import assert from 'node:assert/strict'
import test from 'node:test'
import {schools} from '../src/schoolSites.ts'
import {mapBlocker,planBazaar} from '../src/bazaarPlan.ts'
import {bazaars} from '../src/bazaarGrounds.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {isDrive} from '../src/geography.ts'
import {importSource} from './mount.mjs'
import {surveyWorld} from './surveyWorld.ts'

const {world}=surveyWorld
const city=world.city
const block=(id:number)=>city.buildings.find(b=>b.id===id)!

test('Baburka road approaches remain open through the three main corridors',()=>{
  for(const id of [48688228,916014268,98850150,156980616,156980614,156980615,156980624]){
    const r=city.roads.find(q=>q.id===id)!
    assert.ok(isDrive(r)&&r.w>=6.7)
    for(const [i,[x,z]] of r.p.slice(1).entries()){
      const [a,b]=r.p[i],n=Math.ceil(Math.hypot(x-a,z-b)/4)
      for(let j=0;j<=n;j++)assert.ok(!world.wall(a+(x-a)*j/n,b+(z-b)*j/n,.9),[id,i,j].join())
    }
  }
})

test('Yuvileinyi food rows have walking aisles and no unverified arch or lettering',()=>{
  const b=bazaars.find(q=>q.osm==='w98977350')!
  const p=planBazaar(b,mapBlocker(city,b.ground))
  assert.equal(p.gate,undefined)
  assert.ok(p.stalls.length>=30&&p.stalls.every(q=>!q.sign&&q.style==='shed'))
  assert.ok(p.aisles.length>=2)
})

test('school numbers belong to the classroom blocks and №92 stairs face Lakhtynska',()=>{
  for(const [id,n] of [[99145195,91],[99256205,92],[51014156,106],[50884890,108],[200241943,45]]){
    assert.equal(schools.get(id),n)
    assert.equal(block(id).type,'school')
  }
  const a=world.approaches.find(q=>q.buildingId===99256205)!
  assert.ok(a.steps&&a.steps.count===6&&-a.v>.9&&a.u<0)
  let previous=-Infinity
  for(let j=7;j>=0;j--){
    const d=a.steps.landing+(j-.5)*.34,x=a.x-a.v*d,z=a.z+a.u*d
    assert.ok(!world.wall(x,z,.32))
    const h=world.ground(x,z)
    assert.ok(j===7||h>=previous-.025&&h-previous<.21,String(h-previous))
    previous=h
  }
})

test('palace and retail entrances face clear aprons and retain their solid shells',()=>{
  for(const [id,edge] of [[99250334,1],[99009369,1]]){
    const p=block(id).p,[x,z]=p[edge],[a,b]=p[edge+1],l=Math.hypot(a-x,b-z)
    for(const d of [-1,.5,1,2,4,8,12,16,20]){
      assert.equal(world.wall((x+a)/2+d*(b-z)/l,(z+b)/2-d*(a-x)/l,.32),d<0,[id,d].join())
    }
  }
})

test('the stepped hall, glass frontage and six cantilevers persist through LOD',async()=>{
  const {render}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {cap} from './src/roofline.ts'
    import {batches} from './src/masonry.ts'
    export function render(building,lod){
      const b=batches(),hooks=buildingHooks.get(building.id)
      const ok=(hooks.shell??hooks.facade)({building,ring:[...building.p].reverse(),lod,b,cap,y:0,bottom:-1,top:building.levels===16?49.46:12,elevation:()=>0})
      const xyz=b.plain.positions
      return {ok,count:xyz.length,max:Math.max(...xyz.filter((_,i)=>i%3===1)),sign:b.sign.positions.length,
        stacks:building.p.filter((_,i)=>hooks.upperBay?.(i,0)).length}
    }`)
  for(const id of [99250334,99009369,99982611,200241785]){
    const b=block(id),tower=b.levels===16
    if(tower)assert.equal(buildingStyle(b).levels,16)
    const views=[0,1,2].map(lod=>render(b,lod))
    for(const q of views){
      assert.equal(q.ok,!tower)
      assert.equal(q.sign,0)
      assert.equal(q.stacks,tower?6:0)
      assert.ok(q.max>=(tower?48:id===99250334?15:12))
    }
    assert.ok(views[0].count>views[2].count)
  }
})
