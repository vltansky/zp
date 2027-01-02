import assert from 'node:assert/strict'
import test from 'node:test'
import {BoxGeometry,Mesh} from 'three'
import {checkRoof,checkShops,early} from './placeEarly.mjs'

const hall={id:'hall',x:-6312,z:2933,yaw:1,pitch:0,fov:60,
  clearance:{from:[-6312,2933],to:[-6311,2933],mode:'walk'}}

test('early checks exercise Kosmos shops, Baburka approach and a surveyed pedestrian tunnel',async()=>{
  assert.deepEqual(await early([195056869,310983661,6152833],[hall]),{
    ways:[195056869,310983661,6152833],shops:4,brands:1,passages:1,poses:1,routes:1
  })
})

test('a walk from the apron into the hall wall fails before capture',async()=>{
  await assert.rejects(early([310983661],[{...hall,clearance:{...hall.clearance,to:[-6306,2933]}}]),
    /hall walk approach blocked at/)
})

test('large roof reversed across the wall fails, trim and a lower canopy are allowed',()=>{
  const b={id:42,p:[[0,0],[16,0],[16,10],[0,10]]}
  const roof=new Mesh(new BoxGeometry(16,.2,10))
  roof.position.set(8,10,5)
  checkRoof(b,roof,10,1)
  roof.position.z=-5
  assert.throws(()=>checkRoof(b,roof,10,1),/way 42 LOD 1 roof.*outside footprint/)
  roof.position.y=3
  checkRoof(b,roof,10,1)
  roof.geometry=new BoxGeometry(16,.2,.2)
  roof.position.set(8,10,-.1)
  checkRoof(b,roof,10,1)
})

test('a missing pane, wrong brand or obstructed display identifies the tenant and distance',()=>{
  const report={pages:1,missing:[],wrongMarks:[],blocked:[],overlaps:[]}
  for(const key of ['missing','wrongMarks','blocked','overlaps']){
    const row={id:195056869,lod:1,name:'Народна аптека'}
    assert.throws(()=>checkShops({...report,[key]:[row]}),new RegExp('195056869 LOD 1.*Народна аптека.*'+key))
  }
})
