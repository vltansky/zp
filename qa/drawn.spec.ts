import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'

test('the quick check lists what the game draws by a house and refuses a wrong point',()=>{
  const run=(...args:string[])=>execFileSync(process.execPath,['qa/drawn.mjs',...args],{encoding:'utf8',stdio:'pipe'})
  // Правди, 6: a bench that the game adds by the door, and the house itself.
  const text=run('5,-150')
  assert.match(text,/bench at 2\.42,-147\.66/)
  assert.match(text,/Building 138150860 No\. 6: 3 floors/)
  assert.throws(()=>run('here'))
})
