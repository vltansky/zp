import {test} from 'node:test'
import assert from 'node:assert/strict'
import {probeCell} from './cityRoundProbe.mjs'

test('the city survey loads only the live target request, including promoted architecture on the reverse trip',()=>{
  const i=2,j=-4,key=i*65536+j
  const pages=new Map()
  const requests=[2,1,0,1,2].map(lod=>({i,j,lod,architecture:lod===1?0:lod}))
  let updates=0,loads=0
  const district={
    pages,queue:[] as typeof requests,
    update(){
      const request=requests[updates++]
      this.queue=[{...request,i:3},request,{...request,j:3}]
    },
    load(){
      assert.equal(this.queue.length,1)
      assert.equal(this.queue[0],requests[loads++])
      pages.set(key,{...this.queue[0],blocks:[1,2]})
      this.queue=[]
    },
  }
  const result=probeCell([300,-499],{district,world:{near:()=>({i,j})}})
  assert.deepEqual(result.row,[[2,2,2],[1,0,2],[0,0,2],[1,0,2],[2,2,2]])
  assert.equal(loads,5)
})

test('a page must stay live while its next LOD is waiting',()=>{
  const pages=new Map([[0,{lod:1}]])
  const district={pages,update(){pages.clear()}}
  assert.throws(()=>probeCell([1,1],{district,world:{near:()=>({i:0,j:0})}}),/retired before replacement/)
})
