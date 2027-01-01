import assert from 'node:assert/strict'
import test from 'node:test'
import {markCell} from '../src/chains.ts'
import {importSource} from './mount.mjs'
import {surveyWorld} from './surveyWorld.ts'

const {Face,batches,shoppingCentre,shopfronts}=await importSource(`
  export {Face,batches} from './src/masonry.ts'
  export {shoppingCentre} from './src/shoppingCentre.ts'
  export {shopfronts} from './src/storefronts.ts'`)

function signs(id:number,edge:number,height:number,lod:number){
  const b=surveyWorld.city.buildings.find(b=>b.id===id)!
  const f=new Face(b.p[edge],b.p[edge-1],batches())
  const rows=new Map<string,{x:number,y:number}>()
  f.text=(label:string,x:number,y:number)=>rows.set(label,{x,y})
  f.imprint=(x:number,y:number,_w:number,_h:number,_d:number,l:number,t:number)=>{
    for(const id of ['eva','allo','foxtrot','silpo'] as const){
      const cell=markCell(id)
      if(l===1024+cell.l&&t===cell.t)rows.set(id,{x,y})
    }
  }
  shoppingCentre(f,b,0,height,-1,lod,()=>0,shopfronts.get(b)?.get(b.p[edge])??[],edge)
  return rows
}

test('Aurora has a vertical stack to the right of the two-column poster frame',()=>{
  for(const lod of [0,1,2]){
    const wall=signs(300598215,4,23,lod)
    const toys=wall.get('БУДИНОК ІГРАШОК')!,sport=wall.get('СПОРТ')!,cinema=wall.get('МУЛЬТИПЛЕКС')!
    assert.ok(toys.x>22&&toys.x<25&&Math.abs(toys.x-sport.x)<.05&&sport.x===cinema.x)
    assert.ok(toys.y>4&&toys.y<sport.y&&sport.y<cinema.y&&cinema.y<17)
    assert.ok(!wall.has('ЗНИЖКИ'))
  }
})

test('Amstor keeps EVA over the service sign and rooftop letters over a bare wing',()=>{
  for(const lod of [0,1,2]){
    const wall=signs(162939766,3,11.8,lod)
    const eva=wall.get('eva')!,service=wall.get('SERVICE')!,market=wall.get('silpo')!
    assert.ok(Math.abs(eva.x-service.x)<.1&&eva.y>service.y&&eva.x<market.x)
    assert.ok(wall.get('АМСТОР')!.y>11.8)
    assert.ok(!wall.has('allo')&&!wall.has('foxtrot'))
  }
})
