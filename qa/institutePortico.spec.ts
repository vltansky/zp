import assert from 'node:assert/strict'
import test from 'node:test'
import {courtPoint,instituteColumns,instituteColumnDepth,instituteId} from '../src/institutePlan.ts'
import {importSource} from './mount.mjs'
import {surveyWorld} from './surveyWorld.ts'

const {city,world}=surveyWorld
const institute=city.buildings.find(b=>b.id===instituteId)!

test('the close outer pier pairs remain solid and leave a clear bay beside each inner pier',()=>{
  assert.equal(instituteColumns.length,6)
  for(const side of [-1,1]){
    for(const u of [3.14,5.92,7.22])assert.ok(world.wall(...courtPoint(side*u,instituteColumnDepth),.32))
    assert.ok(!world.wall(...courtPoint(side*4.52,instituteColumnDepth),.32))
  }
  for(let d=1;d<6;d+=.25)assert.ok(!world.wall(...courtPoint(0,d),.32))
})

test('the full inscription stays on the court frieze, over the same six plinths at every LOD',async()=>{
  const {inspect}=await importSource(`
    import {batches,Face} from './src/masonry.ts'
    import {instituteBuilding} from './src/instituteBuilding.ts'
    export function inspect(p,lod){
      const b=batches(),labels=[],bases=[],bars=[]
      const {box,text,panel}=Face.prototype
      try{
        Face.prototype.text=function(label,...args){labels.push(label);text.call(this,label,...args)}
        Face.prototype.box=function(x,y,w,h,d,...args){
          if(w===1.16&&h===.23)bases.push(x-this.length/2)
          box.call(this,x,y,w,h,d,...args)
        }
        Face.prototype.panel=function(x,y,w,h,d,...args){
          if(h===.083)bars.push(x)
          panel.call(this,x,y,w,h,d,...args)
        }
        instituteBuilding(b,p,()=>0,lod)
        return {labels,bases,bars:bars.length,sign:b.sign.positions}
      }finally{Object.assign(Face.prototype,{box,text,panel})}
    }`)
  for(const lod of [0,1,2]){
    const {labels,bases,bars,sign}=inspect(institute.p,lod)
    assert.deepEqual(bases.map((x:number)=>Math.round(x*100)/100),instituteColumns)
    assert.equal(bars,lod<2?56:0)
    if(lod===2){assert.equal(sign.length,0);continue}
    assert.deepEqual(labels,['ЗАПОРІЗЬКИЙ ІНСТИТУТ ЕКОНОМІКИ ТА ІНФОРМАЦІЙНИХ ТЕХНОЛОГІЙ'])
    assert.equal(sign.length,labels[0].replaceAll(' ','').length*12)
    const [x,z]=courtPoint(0,2.647),[u,v]=courtPoint(1,2.647)
    for(let i=0;i<sign.length;i+=3){
      const dx=sign[i]-x,dz=sign[i+2]-z
      assert.ok(Math.abs(dx*(u-x)+dz*(v-z))<8.2)
      assert.ok(Math.abs(dx*(v-z)-dz*(u-x))<.02)
      assert.ok(sign[i+1]>10.72&&sign[i+1]<11.47)
    }
  }
})
