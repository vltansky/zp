import * as T from 'three'
import type {Pool} from './busFleet.ts'

// Objects on this layer are drawn only by shadow cameras that enable it.
// The main camera, window probes and other lights keep the default layer.
export const shadowLayer=1
export function castsProxyShadows(light:T.DirectionalLight){
  light.shadow.camera.layers.enable(shadowLayer)
}

export type HullPart={geometry:T.BufferGeometry;matrix:T.Matrix4}

// A position-only lofted hull, after Godot's separate shadow mesh. Each ring
// is the cross-section's extreme vertex in each of `sides` directions, taken
// from a window along the length (X). The vertices are real surface points,
// pulled `inset` metres inward so the hull never shades the painted body.
// Long flat sides in low sun need more of it, or their paint turns corrugated.
// The map keeps the underside. Mudflaps drew it down to the road, where the
// bias swallowed it: sun lay under the car and its shadow began half a metre
// behind the bumper. `floor` holds the underside above that bias.
export function shadowHull(parts:HullPart[],rings=8,sides=8,inset=.03,floor=-Infinity){
  let total=0
  for(const {geometry} of parts)total+=geometry.attributes.position.count
  if(!total)throw new Error('Shadow hull without vertices')
  const xs=new Float32Array(total),ys=new Float32Array(total),zs=new Float32Array(total),v=new T.Vector3()
  let n=0,x0=Infinity,x1=-Infinity
  for(const {geometry,matrix} of parts){
    const p=geometry.attributes.position
    for(let i=0;i<p.count;i++,n++){
      v.fromBufferAttribute(p,i).applyMatrix4(matrix)
      xs[n]=v.x;ys[n]=v.y;zs[n]=v.z
      x0=Math.min(x0,v.x);x1=Math.max(x1,v.x)
    }
  }
  const step=(x1-x0)/(rings-1)
  const ring:[number,number][][]=[],at:number[]=[]
  for(let r=0;r<rings;r++){
    const x=x0+step*r
    // End windows are half as long, so the bumper ring is the bumper itself.
    const near:number[]=[]
    for(let i=0;i<total;i++)if(Math.abs(xs[i]-x)<=step/2+1e-6)near.push(i)
    let cy=0,cz=0
    for(const i of near){cy+=ys[i];cz+=zs[i]}
    cy/=near.length||1;cz/=near.length||1
    const out:[number,number][]=[]
    for(let k=0;k<sides;k++){
      const a=k/sides*Math.PI*2,dy=Math.sin(a),dz=Math.cos(a)
      let best=-Infinity,y=cy,z=cz
      for(const i of near){
        const s=(ys[i]-cy)*dy+(zs[i]-cz)*dz
        if(s>best){best=s;y=ys[i];z=zs[i]}
      }
      const len=Math.hypot(y-cy,z-cz),keep=len>inset?1-inset/len:0
      out.push([Math.max(floor,cy+(y-cy)*keep),cz+(z-cz)*keep])
    }
    ring.push(out);at.push(x)
  }
  const position:number[]=[],index:number[]=[]
  for(let r=0;r<rings;r++)for(const [y,z] of ring[r])position.push(at[r],y,z)
  // Wind outward. Three draws the back faces of a front-sided caster into the
  // shadow map, so the stored depth is the far side of the hull, never the
  // lit side of the body.
  for(let r=0;r+1<rings;r++)for(let k=0;k<sides;k++){
    const a=r*sides+k,b=r*sides+(k+1)%sides,c=a+sides,d=b+sides
    index.push(a,c,b,b,c,d)
  }
  const last=(rings-1)*sides
  for(let k=1;k+1<sides;k++)index.push(0,k,k+1,last,last+k+1,last+k)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setIndex(index)
  g.computeBoundingSphere()
  return g
}

const proxyMaterial=new T.MeshBasicMaterial()
// One instanced caster per vehicle model on the shadow-only layer.
export function shadowProxy(pool:Pool,hull:T.BufferGeometry){
  const batch=pool(hull,proxyMaterial,1,true)
  batch.receiveShadow=false
  batch.layers.set(shadowLayer)
  batch.name='shadow-proxy'
  return batch
}
