import test from 'node:test'
import assert from 'node:assert/strict'
import {surveyWorld} from './surveyWorld.ts'
import {roofDeck,roofTop} from '../src/roofTops.ts'
import {importSource} from './mount.mjs'

const world=surveyWorld.world
const studio=world.city.buildings.find(b=>b.id===1011546417)!

test('the studio entrance faces Motorobudivnykiv and the raised parapet is not a landing pad',()=>{
  const roof=roofTop(world,studio)
  assert.equal(roof.style.levels,2)
  assert.equal(roofDeck(studio,roof),undefined)
  const [[x,z],[u,v]]=studio.p,w=Math.hypot(u-x,v-z)
  assert.ok(world.wall((x+u)/2,(z+v)/2,.32))
  for(let d=.58;d<15;d+=.2)assert.ok(!world.wall((x+u)/2+(v-z)*d/w,(z+v)/2-(u-x)*d/w,.32))
})

test('the stair bay sits between two window rows below the same flight ceiling at all three distances',async()=>{
  const {place,batches}=await importSource(`
    export {place} from './src/places/aleks.ts'
    export {batches} from './src/masonry.ts'`)
  const [[id,{shell}]]=place.buildings
  assert.equal(id,studio.id)
  const {style}=roofTop(world,studio),top=style.rise*style.levels+.66
  for(const lod of [0,1,2]){
    const b=batches()
    let capY=0
    assert.ok(shell({b,ring:studio.p.slice().reverse(),building:studio,top,y:0,bottom:-1,lod,
      elevation:()=>0,cap:(_:unknown,_ring:unknown,h:number)=>{capY=h}}))
    assert.ok(capY<top)
    assert.ok(Math.abs(Math.max(...b.plain.positions.filter((_:number,i:number)=>i%3===1))-top)<.01)
    const sills=new Set(b.glass.positions.filter((_:number,i:number)=>i%12===1).map((h:number)=>Math.round(h*100)))
    assert.deepEqual([...sills].sort((a,b)=>Number(a)-Number(b)),[9,102,364,425])
    assert.equal(b.sign.positions.length>0,lod!==2)
  }
})
