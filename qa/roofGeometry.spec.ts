import assert from 'node:assert/strict'
import {test} from 'node:test'
import {importSource} from './mount.mjs'
import type {Batches} from '../src/masonry.ts'
import type {Point} from '../src/types.ts'

const {batches,roofline,domesticRoof,hipRoof,cap,Face,fittedEave}=await importSource(`
  export {batches,Face} from './src/masonry.ts'
  export {fittedEave} from './src/roofBounds.ts'
  export {roofline,cap} from './src/roofline.ts'
  export {domesticRoof} from './src/compactDwelling.ts'
  export {hipRoof} from './src/hipRoof.ts'`)

// Integrate the actual triangles, including the zero-area half of each
// triangular hip. Exclude chimney boxes and ridge trim from roof area.
function measure(mesh:Batches,area:number,rise:number,count=mesh.plain.indices.length,start=0){
  const {positions:p,indices:t}=mesh.plain
  let sum=0,low=Infinity,high=-Infinity
  for(let i=start;i<start+count;i+=3){
    const a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3
    sum+=Math.abs((p[b]-p[a])*(p[c+2]-p[a+2])-(p[b+2]-p[a+2])*(p[c]-p[a]))/2
    low=Math.min(low,p[a+1],p[b+1],p[c+1])
    high=Math.max(high,p[a+1],p[b+1],p[c+1])
  }
  assert.ok(Math.abs(sum-area)<1e-7,`projected ${sum} vs ${area}`)
  assert.ok(Math.abs(high-low-rise)<1e-7,`rise ${high-low} vs ${rise}`)
}

for(const degrees of [0,17,45,90,152,271]){
  const angle=degrees*Math.PI/180,u=Math.cos(angle),v=Math.sin(angle)
  const rotate=([x,z]:Point):Point=>[2150+x*u-z*v,-1800+x*v+z*u]
  const rect:Point[]=[[0,0],[32,0],[32,-12],[0,-12]]
  const p=rect.map(rotate)
  test(`roof area and rise at ${degrees}°`,()=>{
    for(const roof of ['gabled','hipped','pyramidal',undefined]){
      const mesh=batches()
      roofline(mesh,{id:1,type:'house',p,roof},p,10,0)
      measure(mesh,32.62*12.62,12*.167-.02)
    }
    const flat=batches()
    cap(flat,p,10,0)
    roofline(flat,{id:1,type:'house',p,roof:'flat'},p,10,0)
    measure(flat,32*12,0)
    // The first is a gable of asbestos sheet, the other a hipped roof.
    for(const [id,rise] of [[1,2.9],[4,2.34]]){
      const compact=batches()
      assert.equal(domesticRoof(compact,p,10,id,0),true)
      measure(compact,32.44*12.44,rise,24)
    }
    const inset=batches()
    assert.equal(hipRoof(inset,p,10,1,0,0,false),true)
    measure(inset,32.84*12.84,5.4*.6+.06)
    // Each wing is a separate rectangle meeting the other at the valley.
    const plan:Point[]=[[0,0],[32,0],[32,-12],[12,-12],[12,-32],[0,-32]]
    const wings=batches(),ring=plan.map(rotate)
    roofline(wings,{id:1,type:'apartments',p:ring,levels:2},ring,10,0)
    measure(wings,32.62*12.62,2.36,24)
    measure(wings,32.62*12.62,2.36,24,24+2*2*36)
  })
}

test('a skew parallelogram leaves only the existing cap, with no stray triangles',()=>{
  const p:Point[]=[[0,0],[30,0],[22,-10],[-8,-10]]
  const mesh=batches()
  cap(mesh,p,10,0)
  assert.equal(roofline(mesh,{id:1,type:'house',p},p,10,0),'flat')
  measure(mesh,300,0)
})

test('a 1 cm ridge tolerance is independent of the designed eave projection',()=>{
  const ring:Point[]=[[0,0],[30,0],[30,-10],[0,-10]]
  // A gable ends right at the end walls, even if its eave is longer.
  for(const offset of [.009,.011,NaN]){
    const f=new Face([offset,0],[30+offset,0],batches())
    assert.equal(fittedEave(ring,f,10,0,.31),offset<.01?.31:undefined)
  }
})
