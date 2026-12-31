import * as T from 'three'
import {coat} from './carFinish.ts'
import type {Corner} from './carFittings.ts'

// A patch shares normals across its bends but keeps a crisp seam against
// its neighbours. Rows are ordered along the vehicle, points across it.
export class Panels{
  private positions:number[]=[]
  private indices:number[]=[]
  add(rows:Corner[][],flip=false){
    const n=rows[0].length,start=this.positions.length/3
    rows.forEach((row,i)=>row.forEach(([x,y,z],j)=>{
      const k=start+i*n+j
      this.positions.push(x,y,z)
      if(i&&j){
        if(flip)this.indices.push(k-n-1,k-n,k,k-n-1,k,k-1)
        else this.indices.push(k-n-1,k-1,k,k-n-1,k,k-n)
      }
    }))
  }
  geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    return g
  }
  mesh(glass=false){
    const g=this.geometry()
    const m=new T.MeshStandardMaterial({color:glass?0x27323d:0xffffff,roughness:glass?.18:.32,metalness:.24,side:T.DoubleSide})
    m.name=glass?'Glass':'Sedan enamel'
    coat(m,glass?'glass':'paint')
    const part=new T.Mesh(g,m)
    part.castShadow=!glass
    part.receiveShadow=true
    return part
  }
}
