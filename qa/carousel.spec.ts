import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {drawPlay} from '../src/detailPlay.ts'
import type {PlayUnit} from '../src/mapDetail.ts'
import type {Batch} from '../src/street.ts'

const plans:Record<string,PlayUnit[]>=JSON.parse(readFileSync('data/playgrounds.json','utf8')).plans

test('only the reported Sobornyi carousel has a continuous deck and paired seats',()=>{
  const verified=[]
  for(const [id,units] of Object.entries(plans))for(const unit of units){
    if(unit.kind!=='roundabout')continue
    for(const lod of [0,1,2]){
      let decks=0,seats=0,parts=0
      const batch={
        shadow(){},
        stamp(_geometry:unknown,_material:unknown,x:number,y:number,z:number,w:number,h:number,d:number){
          parts++
          assert.ok(Number.isFinite(x+y+z+w+h+d))
          if(w>2&&d>2&&h<.1){
            decks++
            assert.ok(Math.hypot(x-unit.x,z-unit.z)<.001)
            assert.ok(w<=unit.width&&d<=unit.length)
          }
          if(w>.65&&d>.25&&d<.4&&h<.08)seats++
        }
      } as unknown as Batch
      drawPlay(batch,{id,kind:'playground',p:[],play:[unit]},()=>0,lod)
      const paired=id==='mtm/170'&&lod<2
      assert.equal(decks,paired?1:0,id+' deck at '+lod)
      assert.equal(seats,paired?3:0,id+' seats at '+lod)
      if(lod===2)assert.equal(parts,0)
      if(paired&&lod===0)verified.push(id)
    }
  }
  assert.deepEqual(verified,['mtm/170'])
})
