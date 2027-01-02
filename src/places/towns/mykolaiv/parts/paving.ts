import * as T from 'three'
import {device} from '../../../../deviceProfile.ts'
import {diffuse} from '../../../../surface.ts'
import type {Edge,World} from '../../../../geography.ts'
import type {Point} from '../../../../types.ts'

const lift=.06,tile=3.2
// Sixteen slabs with joints, in the grey of the stock pavement.
function jointed(){
  const n=128,cell=n/4,data=new Uint8Array(n*n*4)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const slab=(x/cell|0)*7+(y/cell|0)*5,grain=(x*73^y*151)%11
    const v=x%cell<1||y%cell<1?112:168+slab*13%17+grain
    data.set([v,v-2,v-7,255],(y*n+x)*4)
  }
  const map=new T.DataTexture(data,n,n)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.anisotropy=Math.min(8,device.anisotropy)
  map.needsUpdate=true
  return map
}
const coat=(map:T.Texture,color:T.Color)=>new T.MeshStandardMaterial({map,color,roughness:.95,
  polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
export const slabs=coat(jointed(),new T.Color(.72,.73,.74))
export const redPavers=coat(diffuse[6],new T.Color(1.35,1.15,1.3))

/** Paving laid over the lawn. Every corner follows the ground. */
export class Paving{
  private position:number[]=[]
  private uv:number[]=[]
  private w:World
  constructor(w:World){this.w=w}
  quad(a:Point,b:Point,c:Point,d:Point){
    // Single-sided, so both halves must wind to face the sky.
    const up=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])+(c[0]-a[0])*(d[1]-a[1])-(c[1]-a[1])*(d[0]-a[0])<0
    for(const [x,z] of up?[a,b,c,a,c,d]:[a,c,b,a,d,c]){
      this.position.push(x,this.w.ground(x,z)+lift,z)
      this.uv.push(x/tile,z/tile)
    }
  }
  mesh(material:T.Material){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.position,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    geo.computeVertexNormals()
    const mesh=new T.Mesh(geo,material)
    mesh.receiveShadow=true
    mesh.matrixAutoUpdate=false
    return mesh
  }
}

/**
 * Fills an outline around its lawns. Rows break at every corner, so the edges
 * inside one row never cross and each trapezoid ends exactly on them.
 */
export function paveAround(paving:Paving,outline:readonly Point[],lawns:readonly (readonly Point[])[],step=3){
  const rings=[outline,...lawns]
  const corners=rings.flat().map(p=>p[1]),low=Math.min(...corners),high=Math.max(...corners)
  const rows=[...new Set([...corners,...Array.from({length:Math.floor((high-low)/step)},(_,k)=>low+k*step)])].sort((a,b)=>a-b)
  for(let r=1;r<rows.length;r++){
    const z0=rows[r-1],z1=rows[r],mid=(z0+z1)/2
    if(z1-z0<.02)continue
    const cuts:{at:(z:number)=>number;x:number}[]=[]
    for(const ring of rings)for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length]
      if(a[1]>mid===b[1]>mid)continue
      const at=(z:number)=>a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1])
      cuts.push({at,x:at(mid)})
    }
    cuts.sort((a,b)=>a.x-b.x)
    for(let i=1;i<cuts.length;i+=2){
      const l=cuts[i-1],h=cuts[i],n=Math.ceil((h.x-l.x)/step)
      const x=(k:number,z:number)=>l.at(z)+(h.at(z)-l.at(z))*k/n
      // Rows split at different points; a small lap hides the cracks between them.
      const z2=z1+.04
      for(let k=0;k<n;k++)paving.quad([x(k,z0),z0],[x(k+1,z0),z0],[x(k+1,z2),z2],[x(k,z2),z2])
    }
  }
}

const walked=new Set(['footway','pedestrian','path','steps','cycleway','track'])
/** Distance from the nearest carriageway edge or tram rail. */
export function toCarriageway(w:World,x:number,z:number){
  let best=Infinity
  for(const e of w.near(x,z).edges as Iterable<Edge>){
    if(walked.has(e.r.type))continue
    const u=e.b[0]-e.a[0],v=e.b[1]-e.a[1]
    const t=Math.max(0,Math.min(1,((x-e.a[0])*u+(z-e.a[1])*v)/(u*u+v*v||1)))
    best=Math.min(best,Math.hypot(x-e.a[0]-t*u,z-e.a[1]-t*v)-e.r.w/2)
  }
  return best
}
