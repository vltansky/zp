import assert from 'node:assert/strict'
import {test} from 'node:test'
import {sleeve} from '../src/lampSleeve.ts'

test('ground collars cover the foot and end flush with the shaft on both kinds of street',()=>{
  for(const avenue of [true,false]){
    const mesh=sleeve(avenue)
    const p=mesh.getAttribute('position'),c=mesh.getAttribute('color')
    const lower=avenue?.15:.145,shaft=avenue?.0985:.085
    let low=Infinity,high=0
    for(let i=0;i<p.count;i++){
      const h=p.getY(i),r=Math.hypot(p.getX(i),p.getZ(i))
      low=Math.min(low,h)
      high=Math.max(high,h)
      assert.ok(r<=lower+.001)
      if(h>=0&&h<2)assert.ok(r>=shaft)
      if(avenue&&h>.22&&h<1)assert.ok(c.getX(i)>c.getZ(i))
      if(avenue&&h>1.1&&h<1.8)assert.ok(c.getZ(i)>c.getX(i))
    }
    assert.ok(low<-.08&&high>2)
    assert.ok(mesh.index!.count/3<=340)
  }
})
