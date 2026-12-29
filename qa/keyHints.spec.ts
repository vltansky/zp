import test from 'node:test'
import assert from 'node:assert/strict'
import {drivingPrompt,hintMode,hintRows} from '../src/keyHints.ts'
import {bindings} from '../src/pauseMenu.ts'

const foot={drive:false}
test('the key line follows what the player is doing',()=>{
  assert.equal(hintMode(foot),'foot')
  assert.equal(hintMode({drive:true}),'car')
  assert.ok(hintRows('car',true).some(([key])=>key==='Z'))
  assert.equal(hintMode({...foot,swim:{}}),'swim')
  assert.equal(hintMode({...foot,trip:{}}),'guest')
  assert.equal(hintMode({drive:true,ride:{}}),'passenger')
  assert.equal(hintRows('passenger',true)[0][0],'F')
  assert.equal(hintRows('guest',true)[0][0],'E')
  // These have their own prompts or panel.
  for(const own of [{seat:{}},{clubAction:'Увійти'},{craft:{active:'heli'}}])assert.equal(hintMode({...foot,...own}),'none')
})
test('chat, players, map and help stay after lessons fade',()=>{
  for(const mode of ['foot','car','swim','guest','passenger','none'] as const){
    assert.deepEqual(hintRows(mode,false).map(([key])=>key),['T','Tab','M','K'])
    for(const key of ['T','Tab','M','K'])
      assert.equal(hintRows(mode,true).filter(([k])=>k===key).length,1)
  }
})
test('recovery takes priority over rear view even after lessons fade',()=>{
  assert.equal(drivingPrompt(0,100,0),undefined)
  const recover=drivingPrompt(-2,100,200),rear=drivingPrompt(-2,200,200)
  assert.deepEqual(hintRows('car',false,recover)[0],['X','На дорогу'])
  assert.deepEqual(hintRows('car',false,rear)[0],['Q','Вид назад'])
  assert.deepEqual(hintRows('foot',false,recover),hintRows('foot',false))
})
test('every key on the line is in the full list',()=>{
  const listed=new Set(bindings.filter(([name])=>name!=='Геймпад').flatMap(([,rows])=>rows.flatMap(([k])=>k.split(/ · | /))))
  for(const mode of ['foot','car','swim','guest','passenger'] as const)
    for(const key of hintRows(mode,true).flatMap(([k])=>k.split(' ')))assert.ok(listed.has(key),mode+' '+key)
})
test('one action key: the list no longer teaches Y, B, L or N',()=>{
  const keys=bindings.filter(([name])=>name!=='Геймпад').flatMap(([,rows])=>rows.flatMap(([k])=>k.split(/ · | /)))
  for(const old of ['Y','B','L','N'])assert.ok(!keys.includes(old),old)
})
