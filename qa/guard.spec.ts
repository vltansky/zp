import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {compareGuard,comparePicture,growth,guardReportName,parseGuardPart,pictureStats} from './guardRules.mjs'

const saved=JSON.parse(readFileSync(new URL('guard.json',import.meta.url),'utf8'))

// A striped picture with colour, 400 x 200.
const paint=(edit=(rgb:number[],_x:number)=>rgb)=>{
  const data=new Uint8Array(400*200*3)
  for(let y=0;y<200;y++)for(let x=0;x<400;x++)data.set(edit((x>>2)%2?[150,110,80]:[90,70,60],x),(y*400+x)*3)
  return pictureStats(data,400,200)
}

test('recorded limits accept themselves and say why they were set',()=>{
  assert.ok(saved.reason.length>10)
  assert.deepEqual(compareGuard(saved.views,saved.views),{failures:[],gains:[]})
  for(const part of ['files','day','dark','phone'])assert.ok(Object.keys(saved.views).some(v=>v.startsWith(part)),part)
})

test('every recorded number fails once it grows past its allowance',()=>{
  for(const [view,{numbers}] of Object.entries<any>(saved.views))for(const key of Object.keys(numbers)){
    const worse=structuredClone(saved.views),[share,flat]=(growth as any)[key]??growth.fileMB
    worse[view].numbers[key]=numbers[key]+Math.max(numbers[key]*share,flat)*1.1
    assert.equal(compareGuard(saved.views,worse).failures.length,1,`${view} ${key}`)
  }
})

test('savings pass, vanished content and unmeasured numbers do not',()=>{
  const want={a:{numbers:{triangles:1e6,programs:200,geometryMB:90}}}
  const check=(numbers:any)=>compareGuard(want,{a:{numbers:{...want.a.numbers,...numbers}}})
  assert.equal(check({triangles:6e5}).failures.length,0)
  assert.equal(check({triangles:6e5}).gains.length,1)
  assert.match(check({geometryMB:60}).failures[0],/may be missing/)
  assert.match(compareGuard(want,{a:{numbers:{}}}).failures[0],/not measured/)
  assert.match(compareGuard(want,{b:{numbers:{}}}).failures[0],/no recorded limits/)
})

test('a picture may drift a little but not blur, darken, fade or lose a part',()=>{
  const want=paint()
  assert.deepEqual(comparePicture(want,paint(c=>c.map(v=>v+2))),[])
  assert.match(comparePicture(want,paint(c=>c.map(v=>v*.85))).join(),/light/)
  assert.match(comparePicture(want,paint(()=>[120,90,70])).join(),/detail/)
  assert.match(comparePicture(want,paint(c=>[90,90,90].map(v=>v+(c[0]-120)*.7))).join(),/colour/)
  assert.match(comparePicture(want,paint((c,x)=>x<80?[10,10,10]:c)).join(),/looks different/)
})

test('parseGuardPart supports full parts, view subsets with original indices, and safe report names',()=>{
  const views={day:[{id:'courtyard'},{id:'avenue'},{id:'car'}],dark:[{id:'rain'},{id:'night'}]}
  assert.deepEqual(parseGuardPart('files',views),{part:'files',selected:[],runShaderStops:false})
  const full=parseGuardPart('day',views)
  assert.equal(full.part,'day')
  assert.equal(full.runShaderStops,true)
  assert.deepEqual(full.selected.map(s=>[s.v.id,s.index]),[['courtyard',0],['avenue',1],['car',2]])

  const head=parseGuardPart('day:courtyard,avenue',views)
  assert.equal(head.part,'day')
  assert.equal(head.runShaderStops,true)
  assert.deepEqual(head.selected.map(s=>[s.v.id,s.index]),[['courtyard',0],['avenue',1]])

  const tail=parseGuardPart('day:car',views)
  assert.equal(tail.part,'day')
  assert.equal(tail.runShaderStops,false)
  assert.deepEqual(tail.selected.map(s=>[s.v.id,s.index]),[['car',2]])

  assert.throws(()=>parseGuardPart('unknown',views),/Unknown part/)
  assert.throws(()=>parseGuardPart('day:',views),/Unknown view filter/)
  assert.throws(()=>parseGuardPart('day:missing',views),/Unknown view "missing"/)

  assert.equal(guardReportName(['files','phone','day']),'report-files-phone-day.json')
  assert.equal(guardReportName(['day:courtyard,avenue']),'report-day_courtyard_avenue.json')
})
