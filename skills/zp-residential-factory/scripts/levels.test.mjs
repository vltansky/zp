import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {runInNewContext} from 'node:vm'
import {levelHook,measurement} from './levels.mjs'

const source=readFileSync(new URL('../../../src/buildingStyle.ts',import.meta.url),'utf8')
const [pattern,replacement]=levelHook

test('trace guards the exact selection expression',()=>{
  assert.equal(source.match(pattern)?.length,1)
  assert.equal(source.replace("??(type==='apartments'?5:2)","??(type==='apartments'?6:2)").match(pattern),null)
})

test('trace preserves short circuit selection, even for equal inputs',()=>{
  const [original]=source.match(pattern)
  const traced=original.replace(pattern,replacement)
  const cases=[
    ['stall',{stall:true}],['profile',{profile:[4],seen:[4]}],['seen',{seen:[4]}],
    ['wing',{wing:4}],['mass',{mass:{levels:4},mappedRows:4}],['levels',{mappedRows:4,guess:4}],
    ['heritage',{heritage:[0,4]}],['market',{market:true}],['estimated',{estimated:4,guess:4}],
    ['height',{building:{height:12.8}}],['typical',{typical:[4]}],['small',{small:true}],
    ['school',{school:true}],['compact',{compact:true}],['guess',{guess:5}],
    ['apartment',{}],['other',{type:'yes'}]
  ]
  for(const [rule,overrides] of cases){
    const inputs={building:{},type:'apartments',stall:false,profile:null,seen:null,wing:null,
      mass:null,mappedRows:null,heritage:null,market:false,estimated:null,typical:null,
      small:false,school:false,compact:false,guess:null,...overrides}
    const levelTrace=new WeakMap()
    const expected=runInNewContext(original+';levels',{...inputs})
    const levels=runInNewContext(traced+';levels',{...inputs,levelTrace})
    assert.equal(levels,expected,rule)
    assert.equal(measurement(inputs.building,{levels},levelTrace).rule,rule)
  }
})

test('missing, stale or nonfinite results are rejected',()=>{
  const b={id:1},trace=new WeakMap()
  trace.set({...b},{value:4})
  assert.throws(()=>measurement(b,{levels:4},trace),/trace/)
  trace.set(b,{value:5})
  assert.throws(()=>measurement(b,{levels:4},trace),/trace/)
  trace.set(b,{value:Infinity})
  assert.throws(()=>measurement(b,{levels:Infinity},trace),/trace/)
})
