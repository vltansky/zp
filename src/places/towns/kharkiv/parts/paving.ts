import * as T from 'three'
import type {Site} from '../../../../landmarks.ts'
import type {World} from '../../../../geography.ts'
import type {Point} from '../../../../types.ts'
import {slabCoat,slabTile} from '../../slabs.ts'

/** A flat plan laid on sloping ground: local x and z in metres, turned by `yaw` about `p`. */
export interface Plan{
  p:Point
  yaw:number
  x:readonly [number,number]
  z:readonly [number,number]
  /** Paver size. Vertices sit on this grid. */
  cell:number
  /** Colour of the paver centred at x,z, or undefined where the ground stays as mapped. */
  tint:(x:number,z:number,i:number,j:number)=>number|undefined
}

// Draws on both sides of the kerb line would fight with the ground below this.
const lift=.085
const stone=slabCoat(0)

export const within=(x:number,z:number,ring:readonly Point[])=>{
  let inside=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [ax,az]=ring[i],[bx,bz]=ring[j]
    if(az>z!==bz>z&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside
  }
  return inside
}

/** Local plan coordinates of `plan` to world metres. */
export const spot=({p,yaw}:Pick<Plan,'p'|'yaw'>,x:number,z:number):Point=>{
  const c=Math.cos(yaw),n=Math.sin(yaw)
  return [p[0]+x*c+z*n,p[1]-x*n+z*c]
}

export function pave(w:World,s:Site,plan:Plan){
  const {p,yaw,cell}=plan,origin=w.ground(...p)
  const columns=Math.round((plan.x[1]-plan.x[0])/cell),rows=Math.round((plan.z[1]-plan.z[0])/cell)
  const heights=new Map<number,number>()
  const grade=(i:number,j:number)=>{
    const key=i*(rows+1)+j
    let y=heights.get(key)
    if(y===undefined){
      y=w.ground(...spot(plan,plan.x[0]+i*cell,plan.z[0]+j*cell))-origin+lift
      heights.set(key,y)
    }
    return y
  }
  const positions:number[]=[],colors:number[]=[],uv:number[]=[],tint=new T.Color()
  for(let i=0;i<columns;i++)for(let j=0;j<rows;j++){
    const x=plan.x[0]+i*cell,z=plan.z[0]+j*cell
    const corners=[0,1,2,3].filter(k=>plan.tint(x+(k&1)*cell,z+(k>>1)*cell,i,j)!==undefined).length
    if(!corners)continue
    // Pavers on the edge are cut small, so curves and diagonals do not step.
    const cuts=corners<4?6:1,size=cell/cuts
    const near=grade(i,j),right=grade(i+1,j),far=grade(i,j+1),last=grade(i+1,j+1)
    for(let a=0;a<cuts;a++)for(let b=0;b<cuts;b++){
      const hue=plan.tint(x+(a+.5)*size,z+(b+.5)*size,i,j)
      if(hue===undefined)continue
      tint.setHex(hue).multiplyScalar(.97+.045*Math.sin(i*83+j*37))
      for(const k of [0,2,1,1,2,3]){
        const u=(a+(k&1))/cuts,v=(b+(k>>1))/cuts
        positions.push(x+u*cell,(near*(1-u)+right*u)*(1-v)+(far*(1-u)+last*u)*v,z+v*cell)
        colors.push(tint.r,tint.g,tint.b)
        uv.push((x+u*cell)/slabTile,(z+v*cell)/slabTile)
      }
    }
  }
  const tiles=new T.BufferGeometry()
  tiles.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  tiles.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  tiles.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  tiles.computeVertexNormals()
  s.at(p[0],origin,p[1],yaw)
  s.put(0,0,0,1,1,1,0xffffff,tiles,stone)
}
