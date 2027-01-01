import {test} from 'node:test'
import assert from 'node:assert/strict'
import {importSource} from './mount.mjs'
import {surveyWorld} from './surveyWorld.ts'

test('school forecourts and the medical block retain their door through all three meshes',async()=>{
  const source=`
    import {surveyWorld} from './qa/surveyWorld.ts'
    import {Face} from './src/masonry.ts'
    import {buildBuildings} from './src/buildings.ts'
    import {institutions} from './src/institutionPlan.ts'
    import {isSchool} from './src/schoolSites.ts'
    export function inspect(city){
      const world=surveyWorld.world,rows=[]
      const original=Face.prototype.box,pane=Face.prototype.pane,text=Face.prototype.text
      const signs=new Map([[60905800,'ЗНТУ  КОРПУС №2'],[60905904,'СПОРТКОМПЛЕКС ЗНУ'],
        [353802201,'КЛАСИЧНИЙ ПРИВАТНИЙ УНІВЕРСИТЕТ'],[354865179,'ЗДМУ']])
      const portals=[]
      try{
        for(const b of city.buildings){
          const i=institutions.get(b),front=i?.front,medical=b.id===354865190,gate=b.id===311086256
          const title=signs.get(b.id)
          if(!title&&!medical&&!gate&&(!front||i.kind!=='school'||!isSchool(b)||b.entrances?.length))continue
          const target=medical||gate?b.entrances[0]:world.doors.get(b)?.[0]?.p??front.door
          for(const lod of [0,1,2]){
            const doors=[],letters=[],leaves=[]
            Face.prototype.text=function(str,x,y,height,...args){
              // The ministry plaque can repeat the name below the two large signs.
              if(height>.1)letters.push(str)
              return text.call(this,str,x,y,height,...args)
            }
            Face.prototype.pane=function(x,y,w,h,d,index,...args){
              if(b.id===112565559&&w===.96&&h===2.36)leaves.push([this,x])
              if(medical&&index>=12)throw Error('Non-window atlas cell '+index+' in medical glazing')
              return pane.call(this,x,y,w,h,d,index,...args)
            }
            Face.prototype.box=function(x,y,w,h,d,depth,color,...args){
              if(color===0x49463e&&h===2.48){
                const a=this.x+x*this.u,c=this.z+x*this.v
                doors.push([Math.hypot(a-target[0],c-target[1]),world.wall(a-this.v*.75,c+this.u*.75,.32)])
              }
              return original.call(this,x,y,w,h,d,depth,color,...args)
            }
            const group=buildBuildings([b],world.height,lod,world.doors,[],(x,z,r)=>world.wall(x,z,r))
            // School 110 has paired glass leaves in a recessed entrance.
            if(b.id===112565559){
              if(leaves.length!==2||leaves[0][0]!==leaves[1][0]||Math.abs(leaves[1][1]-leaves[0][1]-1.02)>.001)
                throw Error('School 110 glass doors at LOD '+lod)
              const f=leaves[0][0],x=(leaves[0][1]+leaves[1][1])/2
              const a=f.x+x*f.u,c=f.z+x*f.v
              doors.push([Math.hypot(a-target[0],c-target[1]),world.wall(a-f.v*.75,c+f.u*.75,.32)])
            }
            group.traverse(o=>o.geometry?.dispose())
            if(title)portals.push({id:b.id,lod,count:letters.filter(s=>s===title).length})
            else rows.push({id:b.id,lod,doors})
          }
        }
      }finally{Face.prototype.box=original;Face.prototype.pane=pane;Face.prototype.text=text}
      return {rows,portals}
    }`
  const {inspect}=await importSource(source)
  const {rows,portals}=inspect(surveyWorld.city)
  assert.equal(portals.length,4*3)
  for(const {id,lod,count} of portals)assert.equal(count,lod===2?0:2,id+' lettering LOD '+lod)
  // Expanding the city can add campuses. Keep the original coverage floor
  // and require all three distances at each central reference building.
  assert.ok(rows.length>=48*3)
  for(const id of [49037742,60908526,164367176,103801283,194727930,354865190,311086256,112565559]){
    assert.deepEqual(rows.filter((r:{id:number})=>r.id===id).map((r:{lod:number})=>r.lod),[0,1,2])
  }
  for(const {id,lod,doors} of rows){
    assert.equal(doors.length,1,id+' LOD '+lod)
    assert.ok(doors[0][0]<.05&&!doors[0][1],JSON.stringify({id,lod,doors}))
  }
})
