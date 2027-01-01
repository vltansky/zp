import assert from 'node:assert/strict'
import test from 'node:test'
import {civicLabels,isSchool,schools} from '../src/schoolSites.ts'
import {mapBlocker,planBazaar} from '../src/bazaarPlan.ts'
import {bazaars} from '../src/bazaarGrounds.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {isDrive} from '../src/geography.ts'
import {importSource} from './mount.mjs'
import {withAmstorApron} from '../src/places/scenery/baburkaAmstor.ts'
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

test('the former №102 is a named school across the yard from №32',()=>{
  const molod=block(200241859)
  assert.ok(isSchool(molod)&&buildingStyle(molod).publicHall)
  assert.equal(civicLabels(city).filter(([,name])=>name==='НВК «Молодь»').length,1)
  assert.ok(isSchool(block(10918594)))
  assert.ok(!schools.has(molod.id))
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
      assert.equal(q.sign,id===99009369?15*12:0)
      assert.equal(q.stacks,tower?6:0)
      assert.ok(q.max>=(tower?48:id===99250334?15:12))
    }
    assert.ok(views[0].count>views[2].count)
  }
})

test('Khortytskyi and Kozatskyi retain unsigned trading rows, cross aisles and open boundaries',()=>{
  for(const [osm,count] of [['w99145206',68],['w98944323',24]] as const){
    const m=bazaars.find(v=>v.osm===osm)!
    const plan=planBazaar(m,mapBlocker(city,m.ground))
    assert.equal(plan.gate,undefined)
    assert.equal(plan.stalls.length,count)
    assert.ok(plan.stalls.every(s=>!s.sign))
    assert.ok(plan.aisles.length>=2)
  }
})

test('Nikopol turn service lanes clear the four single-storey market rows',()=>{
  for(const id of [478855951,478855952,478855953,478855954]){
    const b=block(id),s=buildingStyle(b)
    assert.equal(s.levels,1)
    assert.equal(s.rise,3.1)
    const [x,z]=b.p[0],[a,u]=b.p[2]
    assert.ok(world.wall((x+a)/2,(z+u)/2,.35))
  }
  for(const id of [310949648,310949649,310949718]){
    const r=city.roads.find(q=>q.id===id)!
    for(const [i,[x,z]] of r.p.slice(1).entries()){
      const [a,b]=r.p[i],n=Math.ceil(Math.hypot(x-a,z-b))
      for(let j=0;j<=n;j++)assert.ok(!world.wall(a+(x-a)*j/n,b+(z-b)*j/n,.95),[id,i,j].join())
    }
  }
})

test('the low library has an accessible south flight below the brick tower',()=>{
  assert.equal(buildingStyle(block(98942006)).levels,1)
  const tower=buildingStyle(block(98942005))
  assert.ok(tower.brick&&tower.levels===12)
  const a=world.approaches.find(q=>q.buildingId===98942006)!
  assert.ok(a.steps&&a.steps.count===3&&a.u>.97)
  let prev=0
  for(let j=4;j>=0;j--){
    const d=a.steps.landing+(j-.5)*.34,x=a.x-a.v*d,z=a.z+a.u*d
    const h=world.ground(x,z)
    assert.ok(!world.wall(x,z,.35))
    if(j<4)assert.ok(h-prev>=-.025&&h-prev<.21,String(h-prev))
    prev=h
  }
})

test('the pavilion shutters face outwards and library doors remain on their landing at street LOD',async()=>{
  const {render}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {batches} from './src/masonry.ts'
    import {doorways} from './src/doorways.ts'
    export function render(building,lod,top){
      const b=batches(),doors=[]
      doorways.set(b,doors)
      const ok=buildingHooks.get(building.id).facade({building,lod,b,y:0,bottom:-1,top,tint:0xd9d6cc,elevation:()=>0})
      return {ok,doors,count:b.plain.positions.length,sign:b.sign.positions.length}
    }`)
  for(const [id,edge] of [[478855951,1],[478855952,3],[478855953,3],[478855954,1],[98942006,2]]){
    const b=block(id),s=buildingStyle(b),[a,z]=b.p[edge],[u,v]=b.p[(edge+1)%4]
    const views=[0,1,2].map(lod=>render(b,lod,s.rise+.66))
    assert.ok(views.every(q=>q.ok&&!q.sign))
    assert.ok(views[0].count>views[2].count)
    assert.ok(views[0].doors.length>=(id===98942006?1:8))
    for(const d of views[0].doors){
      assert.ok((v-z)*d.nx-(u-a)*d.nz>0)
      assert.ok(!world.wall(d.x+.8*d.nx,d.z+.8*d.nz,.35))
    }
  }
})

test('ATB at Rubana keeps one shop door and an unsigned glazed highway return',async()=>{
  const {shopfronts}=await import('../src/storefronts.ts')
  const building=block(357563055),fronts=shopfronts.get(building)!
  assert.equal(fronts.size,1)
  assert.equal(fronts.get(building.p[3])?.[0].name,'АТБ-Маркет')
  const {sample}=await importSource(`
    import {doorways} from './src/doorways.ts'
    import {buildingHooks} from './src/places/registry.ts'
    import {batches} from './src/masonry.ts'
    import {shopfronts,clockwise} from './src/storefronts.ts'
    import {Face} from './src/masonry.ts'
    export function sample(building,fronts,lod){
      const b=batches(),doors=[]
      doorways.set(b,doors)
      shopfronts.set(building,fronts)
      const ok=buildingHooks.get(building.id).facade({b,building,ring:clockwise(building.p),
        bottom:-1,y:0,top:5.16,elevation:()=>0,lod})
      const face=new Face(building.p[0],building.p[3],b)
      const count=buf=>buf.positions.filter((x,i,p)=>{
        if(i%3)return false
        const dx=x-face.x,dz=p[i+2]-face.z,u=dx*face.u+dz*face.v
        return u>1&&u<face.length-1&&Math.abs(dz*face.u-dx*face.v)<.5
      }).length
      return {ok,doors,glass:count(b.glass),sign:count(b.sign)}
    }`)
  for(const lod of [0,1,2]){
    const {ok,doors,glass,sign}=sample(building,fronts,lod)
    assert.ok(ok&&glass>0)
    assert.equal(sign,0)
    if(lod)continue
    assert.equal(doors.length,1)
    const [d]=doors
    assert.ok(d.nx>.55&&d.nz>.8)
    for(let t=.5;t<6;t+=.25)assert.ok(!world.wall(d.x+d.nx*t,d.z+d.nz*t,.35))
  }
})

test('Amstor roof lettering and the doors below it face the paved parking approach',async()=>{
  const {front}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {doorways} from './src/doorways.ts'
    import {batches} from './src/masonry.ts'
    export function front(building,elevation,lod){
      const b=batches(),doors=[]
      doorways.set(b,doors)
      buildingHooks.get(building.id).facade({building,lod,b,top:12,bottom:-1,elevation})
      return {doors,sign:b.sign.positions}
    }`)
  const mall=block(99009369)
  assert.equal(withAmstorApron(city).areas.filter(a=>a.id===-mall.id).length,1)
  const [x,z]=mall.p[2],[a,b]=mall.p[1],len=Math.hypot(a-x,b-z),u=(a-x)/len,v=(b-z)/len
  for(const lod of [0,1,2]){
    const {doors,sign}=front(mall,world.height.bind(world),lod)
    for(let i=0;i<sign.length;i+=3){
      const dx=sign[i]-x,dz=sign[i+2]-z
      assert.ok(dx*u+dz*v>58&&dx*u+dz*v<95)
      assert.ok(dz*u-dx*v>0&&dz*u-dx*v<.26)
    }
    assert.equal(doors.length,lod===0?2:0)
    for(const d of doors){
      assert.ok(Math.abs(Math.abs((d.x-x)*u+(d.z-z)*v-65.5)-3.89)<.02)
      for(let s=.4;s<=16;s+=.2)assert.ok(!world.wall(d.x-s*v,d.z+s*u,.3))
    }
  }
})

test('Novhorodska 13 reaches the nine-storey roofline without extending across the walks',()=>{
  const b=block(200241867)
  assert.equal(b.number,'13')
  assert.equal(buildingStyle(b).levels,9)
  assert.equal(b.roof,'flat')
  assert.ok(world.wall(-5961,3335,.32))
  assert.ok(!world.wall(-5976,3335,.32))
  assert.ok(!world.wall(-5948,3335,.32))
})
