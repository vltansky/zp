import * as T from 'three'
import {ownSnow} from '../snowCover.ts'

// Static furniture merged into one mesh. The room has no lights of its own,
// they would reach the street through the walls. Each vertex gets the light of
// the lamps and of the window once, while the room is being built.
export type Lamp={a:number;y:number;e:number;power:number;tint?:number}
type V=readonly [a:number,y:number,e:number]
const unit=new T.BoxGeometry(),can=new T.CylinderGeometry(.5,.5,1,10),ball=new T.SphereGeometry(.5,14,10),cone=new T.ConeGeometry(.5,1,10)
export const shapes={can,ball,cone}
export function builder(lamps:readonly Lamp[],ambient:number){
  const xyz:number[]=[],rgb:number[]=[],indices:number[]=[]
  const c=new T.Color(),tint=new T.Color(),m=new T.Matrix4(),turn=new T.Quaternion(),spin=new T.Euler()
  const p=new T.Vector3(),n=new T.Vector3(),inverse=new T.Matrix3()
  function vertex(x:number,y:number,z:number,nx:number,ny:number,nz:number,glow:boolean){
    let r=ambient*(.9+.1*ny),g=r,b=r
    if(!glow)for(const lamp of lamps){
      const dx=lamp.a-x,dy=lamp.y-y,dz=-lamp.e-z,d=Math.hypot(dx,dy,dz)||1
      const k=lamp.power*(.32+.68*Math.max(0,(dx*nx+dy*ny+dz*nz)/d))/(1+.22*d*d)
      tint.set(lamp.tint??0xffffff)
      r+=k*tint.r;g+=k*tint.g;b+=k*tint.b
    }
    else r=g=b=1
    xyz.push(x,y,z);rgb.push(c.r*r,c.g*g,c.b*b)
  }
  function solid(shape:T.BufferGeometry,at:V,size:V,color:number,yaw=0,glow=false,roll=0){
    m.compose(p.set(at[0],at[1],-at[2]),turn.setFromEuler(spin.set(0,yaw,roll)),n.set(size[0],size[1],size[2]))
    inverse.getNormalMatrix(m)
    c.set(color)
    const from=xyz.length/3,q=shape.attributes.position,w=shape.attributes.normal
    for(let i=0;i<q.count;i++){
      p.fromBufferAttribute(q,i).applyMatrix4(m)
      n.fromBufferAttribute(w,i).applyMatrix3(inverse).normalize()
      vertex(p.x,p.y,p.z,n.x,n.y,n.z,glow)
    }
    for(const i of shape.index!.array)indices.push(from+i)
  }
  return {
    solid,
    // Edges, not a centre: left, right, bottom, top, near, far.
    box(l:number,r:number,b:number,t:number,near:number,far:number,color:number,glow=false){
      solid(unit,[(l+r)/2,(b+t)/2,(near+far)/2],[r-l,t-b,far-near],color,0,glow)
    },
    // A large surface in cells, so that the light falls off across it.
    sheet(at:V,u:V,v:V,normal:V,cell:number,color:number|((i:number,j:number)=>number)){
      const size=(q:V)=>Math.hypot(...q),nu=Math.max(1,Math.round(size(u)/cell)),nv=Math.max(1,Math.round(size(v)/cell))
      for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
        c.set(typeof color==='number'?color:color(i,j))
        const from=xyz.length/3
        for(const [s,t] of [[i,j],[i+1,j],[i+1,j+1],[i,j+1]]){
          const q=(k:0|1|2)=>at[k]+u[k]*s/nu+v[k]*t/nv
          vertex(q(0),q(1),-q(2),normal[0],normal[1],-normal[2],false)
        }
        indices.push(from,from+1,from+2,from,from+2,from+3)
      }
    },
    mesh(){
      const geometry=new T.BufferGeometry()
      geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
      geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
      geometry.setIndex(indices)
      return new T.Mesh(geometry,ownSnow(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})))
    }
  }
}
export type Builder=ReturnType<typeof builder>

/** A flat picture: paper, price list or sign. */
export function picture(w:number,h:number,shade:number,draw:(g:CanvasRenderingContext2D)=>void){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const g=canvas.getContext('2d')!
  draw(g)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return new T.Mesh(new T.PlaneGeometry(),ownSnow(new T.MeshBasicMaterial({map,color:new T.Color(shade,shade,shade)})))
}
