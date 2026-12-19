import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'

// Sample actual pane widths at each LOD. Check ordinary schools and the
// photographed block separately from the individually modelled neighbours.
test('regular classroom bays preserve masonry between windows at three distances',async()=>{
  const source=`
    import {World} from './src/geography.ts'
    import {Face} from './src/masonry.ts'
    import {buildBuildings} from './src/buildings.ts'
    export function sample(city){
      const world=new World(city),result=[]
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
  const result=await build({stdin:{contents:source,resolveDir:process.cwd()},bundle:true,write:false,
    format:'esm',platform:'node',loader:{'.webp':'empty','.jpg':'empty','.png':'empty'}})
  const {sample}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
  const rows=sample(JSON.parse(readFileSync('data/city.json','utf8')))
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
    import {World} from './src/geography.ts'
    import {Face} from './src/masonry.ts'
    import {schools} from './src/schoolSites.ts'
    import {buildBuildings} from './src/buildings.ts'
    export function inspect(city){
      const world=new World(city),rows=[]
      const box=Face.prototype.box,pane=Face.prototype.pane,text=Face.prototype.text
      try{
        for(const b of world.city.buildings){
          if(!schools.has(b.id)||b.id===164367166)continue
          for(const lod of [0,1]){
            const doors=[],signs=[],boards=[],windows=[],portals=[],plaques=[]
            Face.prototype.box=function(x,y,w,h,d,depth,color,...args){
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
            rows.push([b.id,lod,signs.length,signs.every(([wall,u])=>doors.some(([f,v])=>f===wall&&u===v)),clear])
            group.traverse(o=>o.geometry?.dispose())
          }
        }
      }finally{Face.prototype.box=box;Face.prototype.pane=pane;Face.prototype.text=text}
      return rows
    }`
  const bundle=await build({stdin:{contents:source,resolveDir:process.cwd()},bundle:true,write:false,
    format:'esm',platform:'node',loader:{'.webp':'empty','.jpg':'empty','.png':'empty'}})
  const {inspect}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
  const rows=inspect(JSON.parse(readFileSync('data/city.json','utf8')))
  // #1 and the hand-modelled gymnasium #50 supplement the original 31
  // numbered blocks. Require both close and middle views of each.
  assert.equal(rows.filter(([id]:number[])=>id!==60905951&&id!==901653413).length,62)
  for(const id of [60905951,901653413])assert.deepEqual(rows.filter(([n]:number[])=>n===id).map((r:number[])=>r[1]),[0,1])
  // The western clip leaves just three metres of school 49. Its map
  // label survives but there is no full doorway bay in the playable area.
  for(const [id,lod,n,aligned,clear] of rows){
    // The photographed school porches and gymnasium have their
    // own plaques. Never add a generic board to a second facade there.
    if([379096451,103801287,273097791,901653413,164362734].includes(id))assert.equal(n,0,'custom porch '+id)
    else assert.equal(n,id===98977339?0:1,id+' sign count at '+lod)
    assert.ok(clear,id+' sign overlaps classroom at '+lod)
    assert.ok(aligned,id+' sign alignment at '+lod)
  }
})
