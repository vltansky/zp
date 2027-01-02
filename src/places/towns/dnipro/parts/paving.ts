import * as T from 'three'
import {device} from '../../../../deviceProfile.ts'
import type {Edge,World} from '../../../../geography.ts'
import type {Point} from '../../../../types.ts'

/** A level plan: local x runs along `u`, local z to its right, in metres from `p`. */
export interface Plan{p:Point;u:Point}
export const spot=({p,u}:Plan,x:number,z:number):Point=>[p[0]+x*u[0]-z*u[1],p[1]+x*u[1]+z*u[0]]
export const turn=({u}:Plan)=>-Math.atan2(u[1],u[0])

const lift=.07,tile=1.9
// Small grey setts in courses, as on the photos of the square.
function setts(){
  const n=128,data=new Uint8Array(n*n*4)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const row=y>>4,at=(x+(row%2)*12)%n,joint=y%16===0||at%24===0
    const v=joint?126:168+((at/24|0)*7+row*5)%5*5+(x*73^y*151)%9
    data.set([v,v-1,v-5,255],(y*n+x)*4)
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
const surface=new T.MeshStandardMaterial({map:setts(),color:new T.Color(.45,.47,.51),roughness:.93,
  polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})

const walked=new Set(['footway','pedestrian','path','steps'])
function carriageway(w:World,x:number,z:number){
  let best=Infinity
  for(const e of w.near(x,z).edges as Iterable<Edge>){
    if(walked.has(e.r.type))continue
    const u=e.b[0]-e.a[0],v=e.b[1]-e.a[1]
    const t=Math.max(0,Math.min(1,((x-e.a[0])*u+(z-e.a[1])*v)/(u*u+v*v||1)))
    best=Math.min(best,Math.hypot(x-e.a[0]-t*u,z-e.a[1]-t*v)-e.r.w/2)
  }
  return best
}

/** Setts over a rectangle of the plan. Cells next to a road or a tram track stay as mapped. */
export function pave(w:World,plan:Plan,[x0,x1]:Point,[z0,z1]:Point,cell=1){
  const position:number[]=[],uv:number[]=[],columns=Math.round((x1-x0)/cell),rows=Math.round((z1-z0)/cell)
  const nodes=Array.from({length:(columns+1)*(rows+1)},(_,k)=>{
    const p=spot(plan,x0+(k%(columns+1))*(x1-x0)/columns,z0+Math.floor(k/(columns+1))*(z1-z0)/rows)
    return {p,y:w.ground(...p)+lift,free:carriageway(w,...p)>1.9}
  })
  for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
    const k=j*(columns+1)+i,quad=[k,k+1,k+columns+1,k+columns+2]
    if(quad.some(q=>!nodes[q].free))continue
    for(const c of [0,2,1,1,2,3]){
      const {p,y}=nodes[quad[c]]
      position.push(p[0],y,p[1]);uv.push((i+(c&1))*cell/tile,(j+(c>>1))*cell/tile)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,surface)
  mesh.receiveShadow=true
  mesh.matrixAutoUpdate=false
  return mesh
}
