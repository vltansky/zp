import * as T from 'three'
import type {World} from '../../../../geography.ts'
import {solidBox} from '../../scene.ts'
import {slabCoat,slabTile} from '../../slabs.ts'

const surface=slabCoat(1)

/** Local axes on the ground: x along (u,v), d to its outward side, as in Face. */
export interface Plot {x:number;z:number;u:number;v:number}
export const spot=({x,z,u,v}:Plot,a:number,d:number)=>[x+a*u-d*v,z+a*v+d*u] as const

/** What stands on the plan between x0 and x1, d0 and d1, as a solid box. */
export const planBox=(id:string,plot:Plot,x0:number,x1:number,d0:number,d1:number)=>
  solidBox(id,[...spot(plot,(x0+x1)/2,(d0+d1)/2)],x1-x0,d1-d0,plot.u,plot.v)

/** Flags laid over open ground that the map leaves unpaved. The tint of a cell
 * is asked at its centre, and undefined leaves the lawn. */
export function paving(w:World,out:T.Group,plot:Plot,[x0,x1,d0,d1]:readonly [number,number,number,number],step:number,tint:(x:number,d:number)=>number|undefined){
  const position:number[]=[],color:number[]=[],normal:number[]=[],uv:number[]=[],c=new T.Color()
  for(let i=0;x0+i*step<x1;i++)for(let j=0;d0+j*step<d1;j++){
    const a=x0+i*step,b=Math.min(x1,a+step),e=d0+j*step,g=Math.min(d1,e+step)
    const col=tint((a+b)/2,(e+g)/2)
    if(col===undefined)continue
    c.set(col)
    for(const [x,d] of [[a,e],[a,g],[b,g],[a,e],[b,g],[b,e]]){
      const [px,pz]=spot(plot,x,d)
      position.push(px-plot.x,w.ground(px,pz)+.05,pz-plot.z)
      color.push(c.r,c.g,c.b);normal.push(0,1,0);uv.push(x/slabTile,d/slabTile)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(position,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(color,3))
  geometry.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const mesh=new T.Mesh(geometry,surface)
  mesh.position.set(plot.x,0,plot.z)
  mesh.receiveShadow=true
  out.add(mesh)
}
