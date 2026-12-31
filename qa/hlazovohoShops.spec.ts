import {test} from 'node:test'
import assert from 'node:assert/strict'
import {surveyWorld} from './surveyWorld.ts'
import {importSource} from './mount.mjs'
import {inArea} from '../src/geography.ts'

test('corner 12 retains its pitched roof, continuous shopping frontage and November 2016 signs',async()=>{
  const {city,world}=surveyWorld
  const b=world.city.buildings.find(b=>b.id===82500382)!
  assert.equal(b.material,'brick')
  assert.deepEqual(b.p,city.buildings.find(o=>o.id===b.id)!.p)
  const apron=world.city.areas.find(a=>a.id===-82500382)!
  assert.ok(inArea(4220,-4047,apron))
  assert.ok(inArea(4202,-4059,apron))
  for(const node of [13201058979,13201058980]){
    const pin=city.items.find(i=>i.node===node)!
    const item=world.city.items.find(i=>i.p[0]===pin.p[0]&&i.p[1]===pin.p[1])
    assert.equal(item?.type,'frontage')
    assert.equal(item?.name,undefined)
  }
  const {sample}=await importSource(`
    import {Face} from './src/masonry.ts'
    import {buildBuildings} from './src/buildings.ts'
    export function sample(block,lod){
      const labels=[],leaves=[],box=Face.prototype.box,text=Face.prototype.text
      try{
        Face.prototype.box=function(x,y,w,h,...args){
          if(w===1.22&&h===2.46)leaves.push([this.x+x*this.u,this.z+x*this.v,-this.v,this.u])
          return box.call(this,x,y,w,h,...args)
        }
        Face.prototype.text=function(label,...args){labels.push(label);return text.call(this,label,...args)}
        const group=buildBuildings([block],()=>0,lod)
        let peak=0
        group.traverse(o=>{
          if(o.geometry){
            o.geometry.computeBoundingBox()
            peak=Math.max(peak,o.geometry.boundingBox.max.y)
            o.geometry.dispose()
          }
        })
        return {labels,leaves,doors:group.userData.doors,peak}
      }finally{Face.prototype.box=box;Face.prototype.text=text}
    }`)
  for(const lod of [0,1,2]){
    const {labels,leaves,doors,peak}=sample(b,lod)
    assert.ok(peak>9)
    assert.deepEqual(labels,lod<2?['НАРОДНА АПТЕКА','ОПТИКА']:[])
    assert.equal(leaves.length,15)
    if(!lod)assert.equal(doors.filter((d:{kind:string})=>d.kind==='shop').length,leaves.length)
    for(const [x,z,u,v] of leaves){
      assert.ok(world.wall(x-.1*u,z-.1*v,.09))
      for(let d=.5;d<=3;d+=.25)assert.ok(!world.wall(x+d*u,z+d*v,.32))
    }
  }
})
