import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mount,plaqueWidth} from '../src/platePlan.ts'

test('the number on the school corner stays between the downpipe and grille',()=>{
  const p=mount(34.74,.38,2.73,0,()=>0,[[.3,.47,0,9],[.95,3.2,1,4]],'home')
  assert.ok(p&&p.x-.19>.47&&p.x+.19<.95)
})
test('avoid cover over glass, canopies and signs, including the opposite corner',()=>{
  const p=mount(18,.5,2.45,.4,()=>0,[[0,9,0,8]])
  assert.ok(p&&p.x>15)
  assert.equal(mount(18,.5,2.45,.4,()=>0,[[0,18,0,8]]),undefined)
  assert.equal(mount(18,.5,2.45,.4,()=>4,[]),undefined)
  assert.ok(plaqueWidth('115-Б')>plaqueWidth('6'))
})

test('the street photograph places 186 to the right of the last window at the postal end',()=>{
  const p=mount(145.54,.5,2.11,.76,()=>0,[[144.4,145.54,0,12],[142.1,143.61,1,3.3]],'post')
  assert.ok(p&&p.x>143.9&&p.x<144.11)
})

test('a projecting wall in front of the preferred corner forces a move to the other end',()=>{
  const p=mount(33,.5,2.42,.76,()=>0,[],undefined,x=>x<5)
  assert.ok(p&&p.x>30)
})

test('every exported house number fits the glyph atlas without skipped letters',async()=>{
  const {readFileSync}=await import('node:fs')
  const {digits,styles}=await import('../src/plateAtlas.ts')
  const data=JSON.parse(readFileSync('data/plates.json','utf8'))
  const seen=new Set()
  for(const [id,number,,,style] of data){
    assert.ok(!seen.has(id))
    seen.add(id)
    assert.ok(!style||styles.includes(style))
    for(const char of number.toUpperCase())assert.ok(digits.includes(char))
  }
})
