import assert from 'node:assert/strict'
import {test} from 'node:test'
import {around,far,type Thing} from '../src/discover/around.ts'

test('one nearest thing of each sort, in a steady order',()=>{
  const things:Thing<string>[]=[
    {sort:'craft',p:[10,0],what:'boat'},{sort:'place',p:[300,0],what:'clock'},{sort:'place',p:[0,200],what:'spire'},
    {sort:'task',p:[900,0],what:'a'},{sort:'task',p:[-50,0],what:'b'},{sort:'game',p:[20,0],what:'meet'},{sort:'player',p:[9000,0],what:'friend'}]
  assert.deepEqual(around(things,[0,0]).map(t=>[t.what,t.d]),[['b',50],['meet',20],['spire',200],['friend',9000],['boat',10]])
  assert.deepEqual(around([{sort:'craft',p:[far.craft+1,0],what:0}],[0,0]),[],'too far to call nearby')
  assert.deepEqual(around([],[0,0]),[])
})
