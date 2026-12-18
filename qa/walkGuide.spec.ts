import {test} from 'node:test'
import assert from 'node:assert/strict'
import {polyakWalk,walkGuide} from '../src/polyakWalk.ts'

test('both walking tours lead along the path, including the first tight turn and the last metre',()=>{
  for(const way of [polyakWalk,polyakWalk.toReversed()]){
    let last=Infinity
    for(const [i,p] of way.entries()){
      const guide=walkGuide(p,way)
      assert.ok(guide.metres<last)
      if(!i)assert.ok(guide.metres>400&&guide.metres<403)
      if(i===way.length-1)assert.equal(guide.metres,0)
      else assert.deepEqual(guide.next,way[i+1])
      last=guide.metres
    }
    const [x,z]=way[4]
    const drift=walkGuide([x-15,z+8],way)
    assert.ok(drift.metres>0)
    assert.ok(drift.path.length>=2)
  }
})

test('a small sidestep on a long straight section gives a gradual correction in either direction',()=>{
  for(const sign of [1,-1]){
    const way:[number,number][]=[[0,0],[100*sign,0],[100*sign,10]]
    let previous=0
    for(let i=0;i<=100;i++){
      const drift=i/10
      const {next}=walkGuide([25*sign,drift],way)
      const correction=Math.atan2(drift-next[1],(next[0]-25*sign)*sign)
      assert.ok(correction>=0&&Math.abs(correction-previous)<.06,'jump at '+drift+' m')
      if(drift>=2&&drift<=3)assert.ok(correction>.15&&correction<.55)
      if(drift>=9)assert.deepEqual(next,[25*sign,0])
      previous=correction
    }
    assert.deepEqual(walkGuide([99*sign,-1],way).next,way[1])
  }
})
