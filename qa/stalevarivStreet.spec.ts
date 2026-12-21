import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {importSource} from './mount.mjs'
import type {City} from '../src/types.ts'

test('street signs and entrances survive all three meshes on both sides of Stalevariv',async()=>{
  const {inspect}=await importSource(`
    import {World} from './src/geography.ts'
    import {Face} from './src/masonry.ts'
    import {buildBuildings} from './src/buildings.ts'
    export function inspect(city,ids){
      const world=new World(city),rows=[]
      const text=Face.prototype.text
      try{
        for(const b of city.buildings.filter(b=>ids.includes(b.id))){
          for(const lod of [0,1,2]){
            const signs=[]
            Face.prototype.text=function(label,x,y,h,d,...args){
              const px=this.x+x*this.u-this.v*(d+1),pz=this.z+x*this.v+this.u*(d+1)
              signs.push([label,world.wall(px,pz,.31)])
              return text.call(this,label,x,y,h,d,...args)
            }
            const group=buildBuildings([b],world.height,lod,world.doors,[],(x,z,r)=>world.wall(x,z,r))
            group.traverse(o=>o.geometry?.dispose())
            rows.push({id:b.id,lod,signs})
          }
        }
      }finally{Face.prototype.text=text}
      return rows
    }`)
  const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
  const labels=new Map([[164367176,['Shantaram']],[122638418,['РЕМОНТ ОБУВИ','SECOND HAND']],[47497167,['МЕБЕЛЬ']],
    [112577428,['ІНДУСТРІАЛБАНК']],[164367169,['ЗВЕЗДА ВОСТОКА']]])
  const rows=inspect(city,[...labels.keys()])
  assert.equal(rows.length,labels.size*3)
  for(const {id,lod,signs} of rows){
    for(const word of labels.get(id)!)assert.deepEqual(signs.filter(([name]:[string])=>name===word),[[word,false]],word+' '+lod)
  }
})
