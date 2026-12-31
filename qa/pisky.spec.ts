import test from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {importSource} from './mount.mjs'
import {approachPoint,fronts,marketPoint,rows,withPisky} from '../src/places/scenery/piskyPlan.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {schools} from '../src/schoolSites.ts'
import {inside} from '../src/geography.ts'

const {world,city}=packedWorld
const block=(id:number)=>world.city.buildings.find(b=>b.id===id)!

test('Pisky keeps the old arterial, classroom blocks and tower identities',()=>{
  assert.equal(withPisky(world.city),world.city)
  // World smooths curves after the place pass. Check the input identity here
  // and drive the actual smoothed centre lines below.
  assert.equal(withPisky(city).roads,city.roads)
  for(const [id,n] of [[1586481,97],[112579543,103],[112678890,107],[112565559,110]]){
    assert.equal(schools.get(id),n)
    assert.ok(buildingStyle(block(id)).publicHall)
  }
  assert.ok(buildingStyle(block(112678890)).brick)
  const [x,z]=block(112678890).entrances![0]
  assert.ok(x>5083&&x<5085&&z>8109&&z<8111)
  for(let d=.7;d<7;d+=.25)assert.ok(!world.wall(x,z-d,.4))
  assert.equal(buildingStyle(block(112569895)).tint,0xb96353)
  assert.equal(world.doors.get(block(112569895))?.length,5)
  assert.equal(buildingStyle(block(385354803)).levels,16)
  for(const id of [791855665,30909579,30909581,791855669,30909489]){
    const road=world.city.roads.find(r=>r.id===id)!
    for(const [i,[x,z]] of road.p.slice(1).entries()){
      const [a,b]=road.p[i],n=Math.ceil(Math.hypot(x-a,z-b))
      for(let k=0;k<=n;k++)assert.ok(!world.wall(a+(x-a)*k/n,b+(z-b)*k/n,.93),String(id))
    }
  }
})

test('schools 97 and 103 and the sports hall open onto their own clear forecourts',()=>{
  for(const [id,front] of fronts){
    const b=block(id)
    assert.equal(buildingStyle(b).levels,front.levels)
    assert.deepEqual(b.entrances,[approachPoint(b,0,0)])
    const apron=world.city.areas.find(a=>a.id===-id)!
    for(let d=.6;d<=7;d+=.25){
      const p=approachPoint(b,0,d)
      assert.ok(inside(...p,apron.p)&&!world.wall(...p,.42),id+' '+p)
    }
  }
})

test('Pisky market roof groups are solid but leave a continuous aisle, sidewalk and cross lanes',()=>{
  const site=city.campuses!.find(c=>c.id==='w112605947')!
  assert.equal(rows.length,12)
  for(const {id,west,east,north,south} of rows){
    assert.ok(block(id).p.every(([x,z])=>inside(x,z,site.p)),String(id))
    assert.ok(world.wall(...marketPoint((west+east)/2,(north+south)/2),.3))
  }
  for(let s=16;s<=196;s+=.5)for(const u of [-2,2,18]){
    const p=marketPoint(u,s)
    assert.ok(!world.wall(...p,.42),p.join())
  }
  for(const s of [61,102])for(let u=-2;u<=31;u+=.5)assert.ok(!world.wall(...marketPoint(u,s),.42))
})

test('Pisky facades retain the parking-side sign, west school gate and finite meshes at all distances',async()=>{
  const {render}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {batches} from './src/masonry.ts'
    import {cap} from './src/roofline.ts'
    export function render(building,lod,top){
      const b=batches(),hook=buildingHooks.get(building.id)
      const owns=(hook.shell??hook.facade)({b,building,lod,elevation:()=>0,cap,y:0,bottom:-1,top,ring:building.p.slice().reverse()})
      const positions=[b.plain,b.glass,b.sign,b.brick].flatMap(batch=>batch.positions)
      return {owns,sign:b.sign.positions,finite:positions.every(Number.isFinite),size:positions.length}
    }`)
  for(const id of [...fronts.keys(),112619600,113385785,112678890,385354803,...rows.map(r=>r.id)]){
    const b=block(id),style=buildingStyle(b)
    const sizes=[]
    for(const lod of [0,1,2]){
      const {owns,sign,finite,size}=render(b,lod,style.rise*style.levels+.66)
      assert.equal(owns,id!==385354803)
      assert.ok(finite&&size>0)
      sizes.push(size)
      if(id===113385785){
        assert.equal(sign.length,72)
        for(let i=0;i<sign.length;i+=3)assert.ok((sign[i]-b.p[5][0])*.838-(sign[i+2]-b.p[5][1])*.545>.2)
      }else assert.equal(sign.length,0)
    }
    assert.ok(sizes[0]>sizes[2])
  }
  for(const [x,z] of [[5035,8102],[5050,8106],[5085,8107],[5485,7793],[5546,7493],[5502,7798],[5468,8344],[5946,8312],[5163,8151],[5440,8359]])assert.ok(!world.wall(x,z,.42),[x,z].join())
})
