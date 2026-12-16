import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'

test('summer sleeves have two connected arms, with no open edges except the cuffs and wrists',()=>{
  const {position,skinIndex,skinWeight,index,far,wrist,cut}=JSON.parse(readFileSync('data/forearms.json','utf8'))
  assert.equal(wrist.length,80)
  assert.ok(new Set(wrist).size===80&&cut.length>400)
  const size=position.length/3
  assert.equal(skinIndex.length,size*4)
  assert.equal(skinWeight.length,size*4)
  for(let i=0;i<size;i++){
    const weights=skinWeight.slice(i*4,i*4+4)
    assert.ok(weights.every((x:number)=>x>=0&&x<=1))
    assert.ok(Math.abs(weights.reduce((a:number,b:number)=>a+b)-1)<.00001)
  }
  assert.ok(far.length<index.length/2)
  // UV duplicates are coincident in space. Weld before testing for cracks.
  const p=(i:number)=>position.slice(3*i,3*i+3).join(',')
  const edges=new Map<string,number>()
  for(let i=0;i<index.length;i++){
    const a=index[i],b=index[i%3===2?i-2:i+1]
    assert.ok(a>=0&&a<size&&a!==b)
    const key=[p(a),p(b)].sort().join('/')
    edges.set(key,1+(edges.get(key)??0))
  }
  assert.equal([...edges.values()].filter(n=>n===1).length,120)
  assert.ok([...edges.values()].every(n=>n<=2))
})
