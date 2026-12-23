import test from 'node:test'
import assert from 'node:assert/strict'
import {deferPaint,paint,paintCity} from '../src/startupPaint.ts'

test('only city import defers texture work, with the same paint order and no replay',()=>{
  const calls:string[]=[]
  function* draw(name:string){
    calls.push(name)
    yield
    calls.push(name+' done')
  }
  paint(draw('street'))
  deferPaint()
  paint(draw('leaves'))
  paint(draw('iron'))
  assert.deepEqual(calls,['street','street done'])
  const batch=paintCity()
  batch.next()
  assert.equal(calls.at(-1),'leaves')
  Array.from(batch)
  Array.from(paintCity())
  paint(draw('late'))
  assert.deepEqual(calls,['street','street done','leaves','leaves done','iron','iron done','late','late done'])
})
