import test from 'node:test'
import assert from 'node:assert/strict'
import {drivingPrompt,hintMode,hintRows} from '../src/keyHints.ts'
import {pedals,pedalLayout} from '../src/controlIcons.ts'
import {bindings} from '../src/pauseMenu.ts'

const foot={drive:false}
test('the key line follows what the player is doing',()=>{
  assert.equal(hintMode(foot),'foot')
  assert.equal(hintMode({drive:true}),'car')
  assert.ok(hintRows('car',false).bar.some(([key,what])=>key==='Z'&&what==='Камера'))
  assert.ok(!hintRows('car',true).context.some(([key])=>key==='Z'))
  assert.equal(hintMode({...foot,swim:{}}),'swim')
  assert.equal(hintMode({...foot,trip:{}}),'guest')
  assert.equal(hintMode({...foot,trip:{tram:{}}}),'guest')
  assert.equal(hintMode({...foot,trip:{tram:{driver:{}}}}),'tram')
  assert.deepEqual(hintRows('tram',true).context.map(([key])=>key),['W S','E','G','Пробіл','F'])
  assert.ok(hintRows('tram',false).bar.some(([key,what])=>key==='Z'&&what==='Камера'))
  for(const mode of ['foot','bus','swim','guest','passenger','none'] as const)
    assert.ok(!hintRows(mode,false).bar.some(([key])=>key==='Z'),mode)
  assert.equal(hintMode({drive:true,ride:{}}),'passenger')
  assert.equal(hintRows('passenger',true).context[0][0],'F')
  assert.equal(hintRows('guest',true).context[0][0],'E')
  // These have their own prompts or panel.
  for(const own of [{seat:{}},{clubAction:'Увійти'},{craft:{active:'heli'}}])assert.equal(hintMode({...foot,...own}),'none')
})
test('chat, players, map and help stay after lessons fade',()=>{
  for(const mode of ['foot','car','swim','guest','passenger','none'] as const){
    const {context,bar}=hintRows(mode,false)
    assert.deepEqual(context,[])
    assert.deepEqual(bar.slice(-4).map(([key])=>key),['T','Tab','M','K'])
    assert.deepEqual(hintRows(mode,true).bar,bar)
  }
})
test('Shift stays with the shortcuts only when it has a movement action',()=>{
  for(const [mode,label] of [['car','Нітро'],['bus','Нітро'],['tram','Прискорення'],['foot','Біг'],['swim','Кроль']] as const){
    assert.deepEqual(hintRows(mode,false).bar[0],['Shift',label])
    assert.ok(!hintRows(mode,true).context.some(([key])=>key==='Shift'))
  }
  for(const mode of ['guest','passenger','none'] as const)
    assert.ok(!hintRows(mode,true).bar.some(([key])=>key==='Shift'))
})
test('recovery takes priority over rear view without displacing the shortcuts',()=>{
  assert.equal(drivingPrompt(0,100,0),undefined)
  const recover=drivingPrompt(-2,100,200),rear=drivingPrompt(-2,200,200)
  const {bar}=hintRows('car',false)
  for(const open of [true,false]){
    assert.deepEqual(hintRows('car',open,recover),{kind:'prompt',context:[['X','На дорогу']],bar})
    assert.deepEqual(hintRows('car',open,rear),{kind:'prompt',context:[['Q','Вид назад']],bar})
  }
  assert.deepEqual(hintRows('foot',false,recover),hintRows('foot',false))
})
test('every key on the line is in the full list',()=>{
  const listed=new Set(bindings.filter(([name])=>name!=='Геймпад').flatMap(([,rows])=>rows.flatMap(([k])=>k.split(/ · | /))))
  for(const mode of ['foot','car','swim','guest','passenger'] as const){
    const {context,bar}=hintRows(mode,true)
    for(const key of [...context,...bar].flatMap(([k])=>k.split(' ')))assert.ok(listed.has(key),mode+' '+key)
  }
})
test('one action key: the list no longer teaches Y, B, L or N',()=>{
  const keys=bindings.filter(([name])=>name!=='Геймпад').flatMap(([,rows])=>rows.flatMap(([k])=>k.split(/ · | /)))
  for(const old of ['Y','B','L','N'])assert.ok(!keys.includes(old),old)
})

test('only the combined brake teaches hold to reverse, independently of the rear camera',()=>{
  const transport=bindings.find(([group])=>group==='Транспорт')![1]
  assert.deepEqual(transport.find(([key])=>key==='S · ↓'),['S · ↓','Гальмо в авто · тримайте для заднього ходу'])
  assert.deepEqual(transport.find(([key])=>key==='Q'),['Q','Вид назад'])
  const cue='Назад — тримайте «Гальмо»'
  assert.ok(pedals().includes('id="FootBrake" aria-label="'+cue+'"'))
  const labels:string[]=[]
  const pad={classList:{toggle(){}},querySelector:(id:string)=>{
    assert.equal(id,'#FootBrake')
    return {setAttribute:(attr:string,label:string)=>{assert.equal(attr,'aria-label');labels.push(label)}}
  }} as unknown as HTMLElement
  pedalLayout(pad,true)
  pedalLayout(pad,false)
  assert.deepEqual(labels,['Гальмо',cue])
})
