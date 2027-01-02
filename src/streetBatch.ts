import {winter} from './season.ts'
import {bind,owners,pageProps,type Prop,type Panel} from './damageParts.ts'
import type {Kind} from './streetDamage.ts'
import type {Swing} from './swing.ts'
import * as T from 'three'
import {distance,type World} from './geography.ts'
import type {streetPlan} from './streetPlan.ts'
import {earth} from './rootSoil.ts'
import {lensMaterial} from './signalHeads.ts'
import {glow} from './lampGlow.ts'
import {subCells,visibilityRange} from './furnitureCull.ts'
import {slope} from './groundShade.ts'
import {leaves,leafShadow,unifiedLeaves} from './foliage.ts'
import {sunflecks} from './sunflecks.ts'
import {noWireShadow,wireMaterial,wiresLast} from './thinWires.ts'
import {windBanner} from './flagCloth.ts'
import {materialVariant} from './materialVariant.ts'
import type {Parked} from './vehicle.ts'

// A parked car's blocks name its drawn pose, so a push can free it.
// `fence` is the height of a fence made of these, see fenceClimb.ts.
export type Blocker=[x:number,z:number,r:number,mass?:number,car?:Parked,fence?:number]
export const up=new T.Vector3(0,1,0)
const depth=new T.Vector3(0,0,1)
export const box=new T.BoxGeometry(),plane=new T.PlaneGeometry()
export const metal=new T.MeshStandardMaterial({roughness:.71,metalness:.14})
const wired=wireMaterial(metal)
function contact(){
  const c=document.createElement('canvas');c.width=c.height=128
  const g=c.getContext('2d')!,grad=g.createRadialGradient(64,64,1,64,64,64)
  grad.addColorStop(0,'#000000bb');grad.addColorStop(.45,'#00000060');grad.addColorStop(1,'#00000000')
  g.fillStyle=grad;g.fillRect(0,0,128,128)
  return new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,opacity:.69,polygonOffset:true,polygonOffsetFactor:-2})
}
const ao=contact()
type Stamp=[T.Matrix4,T.Color]
export class Batch {
  constructor(private ground?:World['height']){}
  // The map camera looks down on crowns, so its batch asks for fuller tops.
  readonly overhead:boolean=false
  swing?:Swing
  private moving?:Map<T.Matrix4,Swing>
  bins=new Map<T.Material,Map<T.BufferGeometry,Stamp[]>>()
  group=new T.Group()
  plank?:number
  private boards=new WeakMap<T.Matrix4,number>()
  private active?:Prop
  private marked=new WeakMap<T.Matrix4,Prop>()
  beginProp(kind:Kind,x:number,y:number,z:number,panel?:Panel,bearing?:number){
    if(this.overhead)return
    this.active={kind,x,y,z,parts:[],panel,bearing}
  }
  surface(record:NonNullable<Prop['record']>,width:number,height:number){
    if(this.active){
      this.active.record=record
      this.active.front={angle:record.angle??0,width,height}
    }
  }
  endProp(blocks:Blocker[]=[],start=0,light?:T.Vector3){
    const prop=this.active
    if(!prop)return
    this.active=undefined
    prop.light=light
    for(let i=start;i<blocks.length;i++)owners.set(blocks[i],prop)
    let list=pageProps.get(this.group)
    if(!list)pageProps.set(this.group,list=[])
    list.push(prop)
  }
  stamp(geo:T.BufferGeometry,m:T.Material,x:number,y:number,z:number,sx:number,sy:number,sz:number,q:T.Quaternion,color:T.ColorRepresentation){
    if(!this.bins.has(m))this.bins.set(m,new Map())
    const bin=this.bins.get(m)!
    if(!bin.has(geo))bin.set(geo,[])
    const matrix=new T.Matrix4().compose(new T.Vector3(x,y,z),q,new T.Vector3(sx,sy,sz))
    if(this.swing)(this.moving??=new Map()).set(matrix,this.swing)
    bin.get(geo)!.push([matrix,new T.Color(color)])
    if(this.active&&!(this.active.kind==='signal'&&geo.type==='PlaneGeometry'&&m!==lensMaterial)){
      this.marked.set(matrix,this.active)
      if(this.plank!==undefined)this.boards.set(matrix,this.plank)
    }
    return matrix
  }
  block(x:number,y:number,z:number,sx:number,sy:number,sz:number,color:number,a=0,geo:T.BufferGeometry=box){
    return this.stamp(geo,metal,x,y,z,sx,sy,sz,new T.Quaternion().setFromAxisAngle(up,a),color)
  }
  // A box turned to `yaw`, then leaned about its own depth axis.
  lean(x:number,y:number,z:number,sx:number,sy:number,sz:number,color:number,yaw:number,roll:number){
    this.stamp(box,metal,x,y,z,sx,sy,sz,new T.Quaternion().setFromAxisAngle(up,yaw).multiply(new T.Quaternion().setFromAxisAngle(depth,roll)),color)
  }
  rod(x:number,y:number,z:number,x2:number,y2:number,z2:number,d:number,color:number,width=d){
    const v=new T.Vector3(x2-x,y2-y,z2-z)
    this.stamp(box,metal,(x+x2)/2,(y+y2)/2,(z+z2)/2,width,v.length(),d,new T.Quaternion().setFromUnitVectors(up,v.normalize()),color)
  }
  shadow(x:number,y:number,z:number,d:number,b=d,a=0){
    // The decal is unlit. A black gradient only darkens, so it never glows
    // above night asphalt or the unlit park tracks.
    const matrix=this.stamp(plane,ao,x,y+.036,z,d,b,1,new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,a,0,'YXZ')),0xffffff)
    if(this.ground){
      const [dx,dz]=slope(this.ground,x,z,a,d,b)
      matrix.elements[1]=dx
      matrix.elements[5]=dz
    }
  }
  // Page furniture is culled by sub-cell and visibility range. Other batches
  // keep one draw per material and geometry.
  finish(near:boolean,cull=false,flecks=near){
    const steps=this.finishSteps(near,cull,flecks)
    for(;;){
      const step=steps.next()
      if(step.done)return step.value
    }
  }
  *finishSteps(near:boolean,cull:boolean,flecks:boolean){
    let work=0
    for(const [m,types] of this.bins)for(const [geo,all] of types)for(const stamps of cull?subCells(geo,all):[all]){
      // Every page draws its boxes with the wire material, so distant pages
      // still merge them into one draw.
      const lines=cull&&m===metal&&geo===box
      const receives=near&&m!==ao&&m!==glow&&m!==lensMaterial
      const baseMat=lines?wired:geo.userData.windBanner?windBanner(m):m
      const variantKey=(receives?'':'noShadow')+(geo.attributes.uv?'':'-noUv')
      const mat=variantKey&&m!==ao&&m!==glow&&m!==lensMaterial?materialVariant(baseMat,variantKey):baseMat
      const mesh=new T.InstancedMesh(geo,mat,stamps.length)
      if(lines)mesh.renderOrder=1
      ;(lines?wiresLast(stamps):stamps).forEach(([matrix,c],i)=>{
        mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,c)
        this.moving?.get(matrix)?.bind(mesh,i,matrix)
        const prop=this.marked.get(matrix)
        if(prop)bind(prop,mesh,i,m===ao||m===glow||m===lensMaterial,this.boards.get(matrix))
      })
      // A graded soil fringe must never cast an opaque disk onto the lawn.
      mesh.receiveShadow=receives
      mesh.castShadow=mesh.receiveShadow&&m!==earth&&!m.userData.thin
      if(mesh.castShadow){
        const leafDepth=leafShadow(m)
        if(leafDepth)mesh.customDepthMaterial=leafDepth
        if(lines)noWireShadow(mesh)
      }
      this.group.add(cull?visibilityRange(mesh,stamps,near):mesh)
      // Allow the district to yield between complete meshes. A page remains
      // off scene until every material and all shadow data are ready.
      work+=stamps.length+24
      if(work>=480){work=0;yield}
    }
    // Pages within shadow range light their tree shade with sunflecks.
    // Forward unified canopy bins under leaves[0] so sunflecks.ts picks them up.
    let fleckBins=this.bins
    const unified=this.bins.get(unifiedLeaves)
    if(unified){
      fleckBins=new Map(this.bins)
      const existing=fleckBins.get(leaves[0])
      if(existing){
        const merged=new Map(existing)
        for(const [geo,stamps] of unified)merged.set(geo,stamps)
        fleckBins.set(leaves[0],merged)
      }else fleckBins.set(leaves[0],unified)
    }
    // Aerial winter projections extend beyond the last page with ground
    // decals. Overhead maps use a separate canopy and skip that extension.
    const project=winter&&cull&&!this.overhead
    const fleckMesh=(flecks||project)&&this.ground?sunflecks(fleckBins,this.ground):undefined
    if(fleckMesh)this.group.add(fleckMesh)
    return this.group
  }
}

// A strip can span a whole block. Keep the same stone order across slices.
export function* drawStrips(batch:Batch,w:World,strips:ReturnType<typeof streetPlan>['strips'],castStone:T.Material,near:boolean){
  let laid=0
  for(const {yaw,stones,yard,paint} of strips){
    for(const [p,q] of stones){
      if(++laid%48===0)yield
      const x=(p[0]+q[0])/2,z=(p[1]+q[1])/2,len=distance(p,q)
      const h=w.height(...p),k=w.height(...q)
      const rot=new T.Quaternion().setFromEuler(new T.Euler(0,yaw,Math.atan2(k-h,len),'YXZ'))
      const color=[0x837e76,0x7a766c,0x726d66,0x817d70][Math.floor(x*11+z*3)&3]
      if(yard){
        const mix=Math.sin(71*x+233*z),tone=1.22+.23*mix+.31*Math.cos(x+z*.7)
        const tint=paint===undefined?new T.Color(tone*.83,tone,tone*1.39):new T.Color(paint).multiplyScalar(1.85)
        batch.stamp(box,castStone,x,(h+k)*.5,z,Math.hypot(len,k-h)-.012,.157+mix*.018,.154,rot,tint)
        if(near)batch.shadow(x,(h+k)*.5,z,len*1.65,.46,yaw)
      }else batch.stamp(box,metal,x,(h+k)*.5,z,len-.022,.098,.118,rot,color)
    }
  }
}
