import * as T from 'three'
import type {Pool,Stage} from './busFleet.ts'
import {carErrors,lodGeometry,lodReady} from './vehicleLod.ts'
import {shadowHull,shadowProxy,type HullPart} from './shadowProxy.ts'
import {bogieBase,type Pivot,type Tram} from './trams.ts'

// Contact wire about 6.2 m over the street (src/tramSupports.ts), so the
// collector shoe rises to about 6.1 m above the rail head.
const shoeHeight=6.1
// The folded pantograph from assets/tram.glb: its base frame stays on the
// roof, the shoe rises rigidly and the arms between stretch.
const base=3.15,shoe=.08
function raise(g:T.BufferGeometry,top:number){
  const out=g.clone(),p=out.attributes.position
  g.computeBoundingBox()
  const folded=g.boundingBox!.max.y,lift=top-folded
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)
    if(y<=base)continue
    if(y>=folded-shoe)p.setY(i,y+lift)
    else p.setY(i,base+(y-base)*(folded-shoe+lift-base)/(folded-shoe-base))
  }
  out.computeVertexNormals()
  out.computeBoundingSphere()
  return out
}

// Colours are in the model's materials. The body takes the bus finish.
function material(m:T.MeshStandardMaterial){
  const glass=m.name==='glass'
  return new T.MeshStandardMaterial({
    name:m.name,color:m.color,side:T.DoubleSide,
    metalness:glass?.3:m.name==='paint'||m.name==='cream'?.17:.25,
    roughness:glass?.14:m.name==='paint'||m.name==='cream'?.39:.6,
  })
}

const white=new T.Color(),align=new T.Matrix4().makeRotationY(-Math.PI/2)
const local=new T.Matrix4(),pivotPose=new T.Matrix4()
const ax=new T.Vector3(),ay=new T.Vector3(),az=new T.Vector3(),up=new T.Vector3(0,1,0)
type Part={tiers:T.InstancedMesh[];node:'body'|'front'|'rear'}

// One pool per part for every tram. A pose has +X forward and +Z right,
// as for the buses and cars in movingCars.ts.
export function tramFleet(source:T.Group,pool:Pool,stage:Stage){
  const root=source.getObjectByName('KTM5')
  if(!root)throw new Error('Missing tram KTM5')
  const parts:Part[]=[],hull:HullPart[]=[],identity=new T.Matrix4().copy(align)
  root.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    const holder=o.parent!.name
    const node=holder==='KTM5_bogieFront'?'front':holder==='KTM5_bogieRear'?'rear':'body'
    const geometry=holder==='KTM5_pantograph'?raise(o.geometry,shoeHeight):o.geometry
    const m=material(o.material as T.MeshStandardMaterial)
    const batch=pool(geometry,m,1,false,true)
    batch.name=o.name
    // The body casts through one low-poly hull. The pantograph and the
    // bogies under the body add nothing a sun shadow would show.
    if(holder==='KTM5_body'&&m.name!=='glass'&&m.name!=='lamp')hull.push({geometry,matrix:identity})
    const tiers=carErrors.map(()=>batch)
    parts.push({tiers,node})
    lodReady.then(()=>{
      for(let t=1;t<tiers.length;t++){
        const g=lodGeometry(geometry,carErrors[t])
        if(g!==geometry)(tiers[t]=pool(g,m,1,false,true)).name=o.name
      }
    },e=>console.error('Tram LOD',e))
  })
  const proxy=shadowProxy(pool,shadowHull(hull,14))
  // The pose of a bogie: along the track under it, pitched with the body.
  function bogie(out:T.Matrix4,p:Pivot,y:number,pitch:number){
    ax.set(p.u*Math.cos(pitch),Math.sin(pitch),p.v*Math.cos(pitch))
    az.crossVectors(ax,up).normalize();ay.crossVectors(az,ax)
    return out.makeBasis(ax,ay,az).setPosition(p.x,y,p.z)
  }
  return (t:Tram,pose:T.Matrix4,front:number,rear:number,tier=0)=>{
    const pitch=Math.atan2(front-rear,bogieBase)
    stage(proxy,pose,white)
    for(const {tiers,node} of parts){
      if(node==='body')stage(tiers[tier],local.multiplyMatrices(pose,align),white)
      else{
        const p=node==='front'?t.front:t.rear
        bogie(pivotPose,p,node==='front'?front:rear,pitch)
        stage(tiers[tier],local.multiplyMatrices(pivotPose,align),white)
      }
    }
  }
}

// Body pose: centred between the bogie pivots at their mean rail height,
// +X from the rear pivot to the front one.
export function tramPose(out:T.Matrix4,t:Tram,front:number,rear:number){
  ax.set(t.front.x-t.rear.x,front-rear,t.front.z-t.rear.z).normalize()
  az.crossVectors(ax,up).normalize();ay.crossVectors(az,ax)
  return out.makeBasis(ax,ay,az).setPosition(t.x,(front+rear)/2,t.z)
}
