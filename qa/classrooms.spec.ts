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
      for(const id of [47497166,49037742,60905820,475839945]){
        const b=world.city.buildings.find(b=>b.id===id)
        for(const lod of [0,1,2]){
          const widths=[],front=new Map()
          const original=Face.prototype.pane
          try{
            Face.prototype.pane=function(x,y,w,h,d,i,c){
              if(id===47497166&&this.length>60&&h>1.45&&h<2.1&&w>1.2)front.set(y,(front.get(y)??0)+1)
              if(h>=1.45&&w>1.2&&this.length>25)widths.push(w/(this.length/Math.floor(this.length/(b.type==='school'?2.7:3.44))))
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
    const expected=id===475839945?.689:.65
    assert.ok(Math.abs(share-expected)<.015,`${id} lod ${lod} width ${share}`)
  }
})
