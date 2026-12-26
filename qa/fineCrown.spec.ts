import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {fineCrown,most,nearTrees,range} from '../src/fineCrown.ts'
import {backedCards,canopyCards,columnSprays,crownSprays,overheadSprays,staysPlain} from '../src/crownGeometry.ts'
import {encodeShoots} from '../src/shootCode.ts'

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

test('the width of a shoot instance names its species and stem clearance',()=>{
  // readCrown() in src/foliage.ts decodes the same number after the matrix has
  // passed through the 32-bit instance buffer.
  const matrix=new T.Matrix4(),turn=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),2.3)
  for(let species=0;species<12;species++)for(const clearance of [0,1.34,2,3.1]){
    matrix.compose(new T.Vector3(4900,40,-3100),turn,new T.Vector3(7.3,11,7.3*encodeShoots(species,clearance)))
    const e=new Float32Array(matrix.elements)
    const code=Math.floor((Math.hypot(e[8],e[9],e[10])/Math.hypot(e[0],e[1],e[2])-1)*2000+.5)
    assert.equal((code-1)%16,species)
    assert.equal(Math.floor((code-1)/16)*.5,Math.floor(clearance*2)/2)
  }
})

test('every fan names its limb, and side branches can be missed one by one',()=>{
  for(const sprays of [crownSprays,columnSprays]){
    const puff=sprays.getAttribute('puff'),limbs=new Set<number>()
    for(let i=0;i<puff.count;i++){
      limbs.add(Math.floor(puff.getW(i)-7))
      const size=puff.getW(i)%1
      assert.ok(size>.2&&size<.6)
    }
    assert.deepEqual([...limbs],Array.from({length:12},(_,i)=>i))
  }
  const foot=fineCrown().crown.getAttribute('crownFoot')
  const values=new Set<number>()
  for(let i=0;i<foot.count;i++){assert.ok(foot.getX(i)<=-1);values.add(foot.getX(i))}
  assert.ok(values.size>80)
})
