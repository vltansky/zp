import {test} from 'node:test'
import assert from 'node:assert/strict'
import {importSource} from './mount.mjs'
import {surveyWorld} from './surveyWorld.ts'
import {gymnasium11} from '../src/edu/oldTown.ts'

// Sample actual pane widths at each LOD. Check ordinary schools and the
// photographed block separately from the individually modelled neighbours.
test('regular classroom bays preserve masonry between windows at three distances',async()=>{
  const source=`
    import {surveyWorld} from './qa/surveyWorld.ts'
    import {Face} from './src/masonry.ts'
    import {buildBuildings} from './src/buildings.ts'
    export function sample(city){
      const world=surveyWorld.world,result=[]
      for(const id of [47497166,49037742,60905820,475839945,353802200,103801283,354789990,475669939]){
        const b=world.city.buildings.find(b=>b.id===id)
        for(const lod of [0,1,2]){
          const widths=[],front=new Map()
          const original=Face.prototype.pane
          try{
            Face.prototype.pane=function(x,y,w,h,d,i,c){
              if((id===47497166||id===475839945)&&this.length>60&&h>1.45&&h<2.1&&w>1.2)front.set(y,(front.get(y)??0)+1)
              if(h>=1.45&&w>1.2&&this.length>25)widths.push(id===475839945?w:w/(this.length/Math.floor(this.length/2.7)))
              return original.call(this,x,y,w,h,d,i,c)
            }
            const group=buildBuildings([b],world.height,lod,world.doors,[],(x,z,r)=>world.wall(x,z,r))
            group.traverse(o=>o.geometry?.dispose())
          }finally{Face.prototype.pane=original}
          widths.sort((a,b)=>a-b)
          result.push([id,lod,[...front.values()],widths[Math.floor(widths.length/2)]])
        }
      }
      return result
    }`
  const {sample}=await importSource(source)
  const rows=sample(surveyWorld.city)
  for(const [id,lod,front,share] of rows){
    if(id===47497166)assert.deepEqual(front,[24,24,24],'unbroken classroom rows at LOD '+lod)
    if(id===475839945){
      // The replacement uses a fixed light width and independent wing grids.
      assert.deepEqual(front,[17,17,17],'three rows on the long wing at LOD '+lod)
      assert.ok(Math.abs(share-1.76)<.015,`${id} lod ${lod} pane width ${share}`)
    }else assert.ok(Math.abs(share-.65)<.015,`${id} lod ${lod} width share ${share}`)
  }
})

test('numbered school signs sit above a rendered door and never repeat on blind walls',async()=>{
  const source=`
    import {surveyWorld} from './qa/surveyWorld.ts'
    import {Face} from './src/masonry.ts'
    import {schools} from './src/schoolSites.ts'
    import {buildBuildings} from './src/buildings.ts'
    export function inspect(city){
      const world=surveyWorld.world,rows=[]
      const box=Face.prototype.box,pane=Face.prototype.pane,text=Face.prototype.text
      try{
        for(const b of world.city.buildings){
          if(!schools.has(b.id)||b.id===164367166)continue
          for(const lod of [0,1]){
            const doors=[],signs=[],boards=[],windows=[],portals=[],plaques=[]
            let porticoDoors=0
            Face.prototype.box=function(x,y,w,h,d,depth,color,...args){
              if(color===0xead9b6&&w===2.76&&h===3.1)porticoDoors++
              if(color===0x71b7a1&&w===3.35&&h===3.76)portals.push([this,x])
              if(color===0x344a50&&w===.48&&h===.26)plaques.push([this,x])
              if(color===0x244838)boards.push([this,x,y,w,h])
              // schoolDoor draws a recessed frame around two off-centre
              // leaves. Measure its centre, not a residential glass pane.
              if(color===0x49463e&&h===2.48&&Math.abs(w-2.01)<.001)doors.push([this,x])
              return box.call(this,x,y,w,h,d,depth,color,...args)
            }
            Face.prototype.pane=function(x,y,w,h,...args){
              if(args[0]===.041)windows.push([this,x,y,w,h])
              return pane.call(this,x,y,w,h,...args)
            }
            Face.prototype.text=function(str,x,...args){
              if(str.startsWith('ШКОЛА №'))signs.push([this,x])
              return text.call(this,str,x,...args)
            }
            const group=buildBuildings([b],world.height,lod,world.doors,[],(x,z,r)=>world.wall(x,z,r))
            const clear=boards.length===signs.length&&boards.every(([wall,x,y,w,h])=>
              !windows.some(([f,u,v,a,b])=>wall===f&&Math.abs(x-u)<(w+a)/2+.08&&v<y+h&&v+b>y))
            // The lyceum uses a mint portal with matching plaques on either jamb.
            // Verify both sides even though no generic school board is expected.
            if(b.id===164362734){
              const ok=portals.length===1&&plaques.length===2&&[-1,1].every(side=>
                plaques.some(([f,u])=>f===portals[0][0]&&Math.abs(u-portals[0][1]-side*1.23)<.001))
              if(!ok)throw Error('Lyceum portal or plaques missing at LOD '+lod)
            }
            rows.push([b.id,lod,signs.length,signs.every(([wall,u])=>doors.some(([f,v])=>f===wall&&u===v)),clear,porticoDoors])
            group.traverse(o=>o.geometry?.dispose())
          }
        }
      }finally{Face.prototype.box=box;Face.prototype.pane=pane;Face.prototype.text=text}
      return rows
    }`
  const {inspect}=await importSource(source)
  const rows=inspect(surveyWorld.city)
  // #1, #46 and the hand-modelled gymnasium #50 supplement the original 31
  // numbered blocks. Require both close and middle views of each.
  const added=[60905951,311086256,901653413,
    99145195,99256205,51014156,50884890,200241943,
    91462310,22206015,87141213,154159415,
    1586481,112579543,112678890,112565559,
    195056875,195056876,195056747,158438473]
  assert.equal(rows.filter(([id]:number[])=>!added.includes(id)).length,62)
  for(const id of [...added,gymnasium11])assert.deepEqual(rows.filter(([n]:number[])=>n===id).map((r:number[])=>r[1]),[0,1])
  // School 49 (98977339) now has its full doorway bay west of the old map edge.
  for(const [id,lod,n,aligned,clear,porticoDoors] of rows){
    // The photographed school porches and gymnasium have their
    // own entrance treatments. Never add a generic board to a second facade there.
    if(id===gymnasium11){
      // The corner entrance has an ivory door frame. No dated sign was
      // found for this portico (docs/places/gymnasium11.md).
      assert.equal(porticoDoors,1,'Gymnasium 11 doorway at '+lod)
      assert.equal(n,0,'unexpected generic board at Gymnasium 11, LOD '+lod)
    }else if([163207055,379096451,103801287,273097791,901653413,164362734,91462310,99256205,112678890,1586481,112579543,112565559,195056875,87141213,22206015,154159415,98977339].includes(id))assert.equal(n,0,'custom porch '+id)
    else assert.equal(n,1,id+' sign count at '+lod)
    assert.ok(clear,id+' sign overlaps classroom at '+lod)
    assert.ok(aligned,id+' sign alignment at '+lod)
  }
})
