import {test} from 'node:test'
import assert from 'node:assert/strict'
import {poolGrid} from '../src/lampField.ts'
import {lampPicture,lampPlan,packLamps,unpackLamps} from '../src/lampList.ts'
import type {Cell} from '../src/geography.ts'
import type {Point} from '../src/types.ts'

test('packing keeps every lamp within a hand of its pole and rejects overflow',()=>{
  const lamps:Point[]=[[-9213.75,9426.1],[17130.1,-9919.11],[8130.11,-5619.23],[0,0],[-1458.02,-1327.56],[.1,64.9]]
  const back=unpackLamps(packLamps(lamps)),found=new Set<number>()
  for(let n=0;n<back.length;n+=2){
    const k=lamps.findIndex(([x,z])=>Math.hypot(x-back[n],z-back[n+1])<.18)
    assert.ok(k>=0);found.add(k)
  }
  assert.equal(found.size,lamps.length)
  assert.throws(()=>packLamps([[2**29,0]]))
})

test('the city picture lays the same pool as a street page, and its rim stays dark',()=>{
  // Texel centres of a 4 m picture against page vertices at the same places.
  const lamp:Point=[30,34],plan=lampPlan([0,0,128,128],4),picture=lampPicture(new Float32Array(lamp),plan)
  const cell={i:0,j:0,bulbs:[lamp]} as unknown as Cell,steps=64,grid=poolGrid(cell,steps),step=128/steps
  let compared=0
  for(let j=0;j<plan.height;j++)for(let i=0;i<plan.width;i++){
    const x=plan.left+(i+.5)*4,z=plan.top+(j+.5)*4,value=picture[j*plan.width+i]/255
    if(!i||!j||i===plan.width-1||j===plan.height-1)assert.equal(value,0)
    if(x<0||z<0||x>128||z>128||x%step||z%step)continue
    assert.ok(Math.abs(value-grid[z/step*(steps+1)+x/step])<.004)
    compared++
  }
  assert.ok(compared>500)
})
