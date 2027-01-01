import assert from 'node:assert/strict'
import {test} from 'node:test'
import {buildingStyle} from '../src/buildingStyle.ts'
import {inArea} from '../src/geography.ts'
import {institutions} from '../src/institutionPlan.ts'
import {clinicDoor,withIstorychnaClinic} from '../src/places/scenery/istorychnaClinic.ts'
import {packedWorld} from './packedWorld.ts'
import {importSource} from './mount.mjs'

const {world,city}=packedWorld
const clinic=world.city.buildings.find(b=>b.id===311086644)!

test('Istorychna 65 keeps the clinic plan and both mapped entrances across the grade break',()=>{
  assert.equal(clinic.number,'65')
  const i=institutions.get(clinic)!
  assert.equal(i.kind,'clinic')
  assert.equal(buildingStyle(clinic).levels,2)
  assert.deepEqual(clinicDoor(clinic,3)!.point(0,0),i.front!.door)
  const once=withIstorychnaClinic(city)
  assert.equal(withIstorychnaClinic(once),once)
  assert.equal(once.buildings,city.buildings)
  for(const [edge,id] of [[3,-311086644],[4,-311086645]]){
    const {point}=clinicDoor(clinic,edge)!
    const area=world.city.areas.find(a=>a.id===id)!
    for(const s of [-.55,0,.55])for(let d=.5;d<=6;d+=.25){
      const p=point(s,d)
      assert.ok(inArea(...p,area))
      assert.ok(!world.wall(...p,.32))
    }
  }
})

test('doors and period medical lettering are on the two street faces',async()=>{
  const {sample}=await importSource(`
    import {batches,Face} from './src/masonry.ts'
    import {doorways} from './src/doorways.ts'
    import {institutions} from './src/institutionPlan.ts'
    import {buildingHooks} from './src/places/registry.ts'
    export function sample(building,plan,lod){
      const b=batches(),doors=[],signs=[]
      doorways.set(b,doors)
      institutions.set(building,plan)
      const text=Face.prototype.text,window=Face.prototype.roomWindow,rows=new Set()
      Face.prototype.roomWindow=function(x,y,...rest){rows.add(y);return window.call(this,x,y,...rest)}
      Face.prototype.text=str=>signs.push(str)
      try{
        const ok=buildingHooks.get(building.id).facade({b,building,lod,y:0,bottom:-1,top:7.5,elevation:()=>0})
        return {ok,doors,signs,rows:rows.size}
      }finally{Face.prototype.text=text;Face.prototype.roomWindow=window}
    }`)
  for(const lod of [0,1,2]){
    const {ok,doors,signs,rows}=sample(clinic,institutions.get(clinic),lod)
    assert.ok(ok)
    assert.equal(doors.length,2)
    assert.equal(rows,2)
    for(const [a,c] of clinic.entrances!)
      assert.ok(doors.some(({x,z}:typeof doors[number])=>Math.hypot(x-a,z-c)<.21))
    assert.deepEqual(signs,lod===2?[]:['ПОЛІКЛІНІКА №4','ПОЛІКЛІНІКА №4'])
  }
})
