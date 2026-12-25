import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {fineCrown,most,nearTrees,range} from '../src/fineCrown.ts'
import {backedCards,canopyCards,columnSprays,crownSprays,overheadSprays,staysPlain} from '../src/crownGeometry.ts'

test('a detailed crown stays inside the silhouette it replaces and within its triangle budget',()=>{
  for(const column of [false,true]){
    const {crown,twigs}=fineCrown(column),p=crown.getAttribute('position'),n=crown.getAttribute('normal')
    assert.ok(crown.index!.count/3<=1600,'leaves '+crown.index!.count/3)
    assert.ok(twigs.index!.count/3<=800,'twigs '+twigs.index!.count/3)
    let top=-1
    for(let i=0;i<p.count;i++){
      assert.ok(Math.hypot(p.getX(i),p.getZ(i))<=.4501)
      // The broad cards start at .14 of the crown, .48 below the centre.
      assert.ok(p.getY(i)>=(column?-.2901:-.3401)&&p.getY(i)<=.5201)
      // Leaves are lit as one round body, so none may face the trunk.
      assert.ok(p.getX(i)*n.getX(i)+p.getZ(i)*n.getZ(i)>=0)
      top=Math.max(top,p.getY(i))
    }
    // The cards reach .52 above the instance centre.
    assert.ok(top>.47,'crown top '+top)
    assert.deepEqual([...fineCrown(column).crown.getAttribute('position').array],[...p.array])
  }
})

test('only trees with a detailed twin fade out near the player',()=>{
  const fades=(g:T.BufferGeometry)=>!!g.getAttribute('fine')
  // A yard crown without the attribute reads zero or one, left by another
  // program. It once lost its leaves next to the player.
  assert.ok(crownSprays.getAttribute('fine').getX(0)>6.5)
  assert.deepEqual(backedCards.map(fades),backedCards.map((_,species)=>species!==4))
  assert.ok(fades(crownSprays)&&fades(columnSprays))
  assert.ok(!canopyCards.some(fades)&&!fades(overheadSprays)&&!fades(staysPlain(crownSprays)))
})

test('a grove thicker than the pool shortens the range and leaves no tree bare',()=>{
  const row=(step:number)=>Array.from({length:120},(_,i)=>({matrix:new T.Matrix4().makeTranslation(i*step,5,0),color:new T.Color(),column:false}))
  const street=nearTrees(row(6),new T.Vector3())
  assert.equal(street.range,range)
  assert.equal(street.trees.length,4)
  const grove=nearTrees(row(.25),new T.Vector3())
  assert.equal(grove.trees.length,most)
  assert.ok(grove.range<most*.25&&grove.range>0)
})
