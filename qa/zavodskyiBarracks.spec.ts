import {test} from 'node:test'
import assert from 'node:assert/strict'
import {surveyWorld} from './surveyWorld.ts'
import {importSource} from './mount.mjs'

test('the six postwar blocks retain their footprints and share two red plaster rows and pitched roofs',async()=>{
  const {city,world}=surveyWorld
  const raw=city.buildings.filter(b=>b.type==='house'&&b.p.every(([x,z])=>x>4020&&x<4145&&z>-4700&&z<-4460))
  assert.equal(raw.length,6)
  const {sample}=await importSource(`
    import {Face} from './src/masonry.ts'
    import {buildBuildings} from './src/buildings.ts'
    export function sample(block,lod){
      const rows=new Set(),red=[],doors=[],stacks=[],win=Face.prototype.roomWindow,box=Face.prototype.box,panel=Face.prototype.panel
      try{
        Face.prototype.roomWindow=function(x,y,...args){
          rows.add(y)
          return win.call(this,x,y,...args)
        }
        Face.prototype.box=function(x,y,w,h,d,t,c,...args){
          if(c===0x654737&&h===2.21)doors.push([this.x+x*this.u,this.z+x*this.v,this.u,this.v])
          if(c===0x835842)stacks.push(x)
          return box.call(this,x,y,w,h,d,t,c,...args)
        }
        Face.prototype.panel=function(x,y,w,h,d,c,buf,...args){
          if(buf===this.batches.stucco&&(c>>16)>(c&255)*1.5)red.push(w)
          return panel.call(this,x,y,w,h,d,c,buf,...args)
        }
        const group=buildBuildings([block],()=>0,lod)
        let peak=0
        group.traverse(o=>{
          if(o.geometry){
            o.geometry.computeBoundingBox()
            peak=Math.max(peak,o.geometry.boundingBox.max.y)
            o.geometry.dispose()
          }
        })
        return {rows:rows.size,red:red.length,doors,stacks:stacks.length,peak}
      }finally{Face.prototype.roomWindow=win;Face.prototype.box=box;Face.prototype.panel=panel}
    }`)
  for(const original of raw){
    const house=world.city.buildings.find(b=>b.id===original.id)!
    assert.deepEqual(house.p,original.p)
    assert.equal(house.levels,2)
    assert.equal(house.material,'plaster')
    for(const lod of [0,1,2]){
      const {rows,red,doors,stacks,peak}=sample(house,lod)
      assert.deepEqual([rows,red,doors.length,stacks],[2,4,1,2])
      assert.ok(peak>9&&peak<10.5,String(peak))
      const [[x,z,u,v]]=doors
      assert.ok(world.wall(x+v,z-u,.32))
      for(let d=.5;d<=4;d+=.25)assert.ok(!world.wall(x-v*d,z+u*d,.32))
    }
  }
})
