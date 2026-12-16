import {overlapsBlock} from './blockContact.ts'
import {closeFacades,stride} from './frontageLod.ts'
import type {PorchLamp} from './porchLights.ts'
import {vista,across} from './damba.ts'
import {courtyard} from './courtyard.ts'
import {enclosures} from './enclosures.ts'
import * as T from 'three'
import {World,key,size} from './geography.ts'
import {buildBuildings} from './buildings.ts'
import {terrain} from './surface.ts'
import {street,type Blocker} from './street.ts'
type Lod=0|1|2
interface Page {ground:ReturnType<typeof terrain>;lod:Lod;architecture:Lod;group:T.Group;blocks:Blocker[];lamps:T.Vector3[];porches:PorchLamp[]}
interface Request {i:number;j:number;lod:Lod;architecture?:Lod;priority:number}
function release({group}:Page){
  group.removeFromParent()
  // Instanced templates and architecture materials are shared across pages. Only
  // instance attributes, generated triangles and the local ground mask expire here.
  // Wall material clones borrow every surface texture from the palette.
  // Release their shared occlusion texture only once, after the last mesh.
  let shade:T.Texture|undefined
  group.traverse(o=>{
    if(o instanceof T.InstancedMesh)o.dispose()
    else if(o instanceof T.Mesh){
      o.geometry.dispose()
      if(o.material.userData?.wallShade){
        shade=o.material.aoMap
        o.material.dispose()
      }
      if(o.material.userData?.page){o.material.map.dispose();o.material.dispose()}
    }
  })
  shade?.dispose()
}
export class District{
  lamps:T.Vector3[]=[]
  porches:PorchLamp[]=[]
  shadowRevision=0
  pages=new Map<number,Page>()
  queue:Request[]=[]
  last=''
  scene:T.Scene
  world:World
  constructor(w:World,scene:T.Scene){this.world=w;this.scene=scene}
  update(x:number,z:number,yaw:number,quality:number){
    const id=[Math.floor(x/stride),Math.floor(z/stride),Math.round(yaw*4),quality].join(',')
    if(this.last===id)return
    this.last=id
    const keep=new Set<number>(),radius=[315,475,640][quality]
    // Keep the opposite skyline visible through a narrow strip. Loading a
    // full 1 km disc would needlessly stream the entire valley behind us.
    const reach=radius+vista(x,z)*(quality===0?680:852)
    const close=closeFacades(this.world,x,z)
    this.queue=[]
    for(let i=Math.floor((x-reach)/size);i<=(x+reach)/size;i++)for(let j=Math.floor((z-reach)/size);j<=(z+reach)/size;j++){
      const dx=(i+.5)*size-x,dz=(j+.5)*size-z,d=Math.hypot(dx,dz)
      const facing=(dx*Math.sin(yaw)-dz*Math.cos(yaw))/(d||1)
      const k=key(i,j),near=close.has(k)
      if(!near&&(d>radius+52&&(d>reach||facing<.35||Math.abs(across(x+dx,z+dz))>292)||d>253&&facing<-.35))continue
      const prev=this.pages.get(k)
      const lod:Lod=d<[130,168,194][quality]?0:d<318?1:2
      keep.add(k)
      // Promote only the architecture. Road surfaces, vegetation and
      // street furniture keep the original budget on remote owner tiles.
      const architecture=near?0:lod
      if(!prev||prev.lod!==lod||prev.architecture!==architecture){
        this.queue.push({i,j,lod,architecture,priority:near?Math.min(100,d):d*(1-.36*facing)+(prev?125:0)})
      }
    }
    for(const [k,page] of this.pages)if(!keep.has(k)){release(page);this.pages.delete(k);this.shadowRevision++}
    this.refreshLights()
    this.queue.sort((a,b)=>a.priority-b.priority)
  }
  private refreshLights(){
    const pages=[...this.pages.values()]
    this.lamps=pages.flatMap(p=>p.lamps)
    this.porches=pages.flatMap(p=>p.porches)
  }
  load(budget=7){
    const stop=performance.now()+budget
    while(this.queue.length){
      const {i,j,lod,architecture=lod}=this.queue.shift()!
      const k=key(i,j),old=this.pages.get(k),cell=this.world.at(i,j),blocks:Blocker[]=[],lamps:T.Vector3[]=[],porches:PorchLamp[]=[]
      const group=new T.Group()
      const ground=terrain(this.world,cell,lod)
      group.add(ground,buildBuildings(cell.buildings,this.world.height,architecture,this.world.doors,porches,(x,z,r)=>this.world.wall(x,z,r)),street(this.world,cell,lod,blocks,lamps),enclosures(this.world,cell,lod,blocks),courtyard(this.world,cell,lod,blocks))
      if(old)release(old)
      this.pages.set(k,{group,ground,lod,architecture,blocks,lamps,porches});this.refreshLights();this.scene.add(group);this.shadowRevision++
      if(performance.now()>stop&&this.queue[0]?.priority>147)break
    }
  }
  obstacle=(x:number,z:number,r:number)=>overlapsBlock(this.pages,x,z,r)
}
