import test from 'node:test'
import assert from 'node:assert/strict'
import {kerbSections,kerbShape} from '../src/kerbDetail.ts'

test('crossings lower both ends of the walking strip and taper on either side',()=>{
  for(const near of [true,false]){
    const run=[-2.5,0,2.5].flatMap(x=>kerbSections({x,z:0,dx:2.5,dz:0,span:2.5},near,u=>Math.abs(u)<2))
    assert.ok(run.some(p=>p.lowA&&!p.lowB)&&run.some(p=>!p.lowA&&p.lowB))
    for(const [i,p] of run.entries()){
      if(i)assert.equal(run[i-1].lowB,p.lowA)
      if(Math.abs(p.x)<1.25)assert.ok(p.lowA&&p.lowB)
      assert.ok(p.span>0&&(!near||p.span<=1.25))
    }
    assert.ok(Math.abs(run.reduce((n,p)=>n+p.span,0)-7.5)<1e-8)
  }
})

test('the visible crown keeps its bevel and never projects into a traffic lane',()=>{
  for(const a of [false,true])for(const b of [false,true]){
    const geo=kerbShape(a,b)
    assert.equal(geo,kerbShape(a,b))
    for(const attr of Object.values(geo.attributes))assert.ok(attr.array.every(Number.isFinite))
    geo.computeBoundingBox()
    const bounds=geo.boundingBox!
    assert.ok(bounds.min.z>=-.0951&&bounds.max.z<=.0951)
    assert.ok(Math.abs(bounds.max.y-(a&&b?.022:.115))<1e-6)
    const normals=geo.attributes.normal
    assert.ok(Array.from({length:normals.count},(_,i)=>normals.getY(i)).some(y=>y>.2&&y<.95))
  }
})
